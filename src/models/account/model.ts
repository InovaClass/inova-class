import { isAPIError } from 'better-auth/api'
import { z } from 'zod'

import { auth, isGoogleSignInEnabled } from '@/infra/auth'
import { UnauthorizedError } from '@/infra/errors'
import { classNotFound } from '@/models/class/errors'
import { classModel } from '@/models/class/model'
import { classEventModel } from '@/models/class-event/model'
import { accountRepo } from '@/repositories/account-repo'
import { messageRepo } from '@/repositories/message-repo'

import type { SignInMethod } from './constants'
import {
  googleUnavailable,
  lastSignInMethod,
  signInMethodNotConnected,
  staleSessionToDelete,
  staleSessionToDisconnect,
  studentNotDeletable,
  wrongPassword
} from './errors'
import { deleteAccountSchema, signInMethodSchema } from './schema'

type RequestContext = { headers: Headers }

const PROVIDER_IDS: Record<SignInMethod, string> = {
  password: 'credential',
  google: 'google'
}

const isId = (id: string) => z.uuid().safeParse(id).success

// The roster, the requests, the orders, the ranking and the board of each class lose the student
const announce = async (classIds: string[]) => {
  for (const classId of classIds) {
    await classEventModel.publish(classId, 'ledger')
    await classEventModel.publish(classId, 'power-request')
    await classEventModel.publish(classId, 'reward-order')
    await classEventModel.publish(classId, 'message')
  }
}

const deletionSummary = async (user: { id: string; role: string }) => {
  const [hasPassword, totals, messageCount] = await Promise.all([
    accountRepo.hasPassword(user.id),
    user.role === 'teacher'
      ? accountRepo.countClassesAndStudents(user.id)
      : accountRepo.countStudentClasses(user.id),
    messageRepo.countByAuthor(user.id)
  ])
  return { hasPassword, ...totals, messageCount }
}

const verifyPassword = async (
  password: string,
  { headers }: RequestContext
) => {
  try {
    await auth.api.verifyPassword({ body: { password }, headers })
  } catch (error) {
    if (isAPIError(error) && error.body?.code === 'INVALID_PASSWORD') {
      throw wrongPassword()
    }
    throw error
  }
}

// Without a password, a recent sign-in stands in for it, as in Better Auth's own `deleteUser`
const requireFreshSession = async (
  { headers }: RequestContext,
  staleSession: () => Error
) => {
  const [session, context] = await Promise.all([
    auth.api.getSession({ headers }),
    auth.$context
  ])
  if (!session) throw new UnauthorizedError()
  const ageInMs = Date.now() - new Date(session.session.createdAt).getTime()
  if (ageInMs >= context.sessionConfig.freshAge * 1000) throw staleSession()
}

const listSignInMethods = async (userId: string) => {
  const providers = await accountRepo.listProviders(userId)
  return {
    password: providers.includes(PROVIDER_IDS.password),
    google: providers.includes(PROVIDER_IDS.google),
    canDisconnect: providers.length > 1
  }
}

const connectGoogle = async ({
  headers,
  callbackURL,
  errorCallbackURL
}: RequestContext & { callbackURL: string; errorCallbackURL: string }) => {
  if (!isGoogleSignInEnabled) throw googleUnavailable()
  const { url } = await auth.api.linkSocialAccount({
    body: {
      provider: 'google',
      callbackURL,
      errorCallbackURL,
      disableRedirect: true
    },
    headers
  })
  return url
}

// Not Better Auth's `unlinkAccount`: its check for the last method and the removal are separate
// queries, so two removals at once could leave the account without any (#45)
const disconnect = async (
  userId: string,
  input: unknown,
  context: RequestContext
) => {
  const providerId = PROVIDER_IDS[signInMethodSchema.parse(input)]
  await requireFreshSession(context, staleSessionToDisconnect)
  await accountRepo.unlinkProvider(userId, providerId, (linkedProviders) => {
    if (!linkedProviders.includes(providerId)) throw signInMethodNotConnected()
    if (linkedProviders.length === 1) throw lastSignInMethod()
  })
}

// Not Better Auth's `deleteUser`: its hooks run outside the deletion, so the stock, the invites and
// the pending students would be cleaned up in separate writes (#26)
const deleteOwn = async (
  user: { id: string; role: string },
  input: unknown,
  context: RequestContext
) => {
  if (await accountRepo.hasPassword(user.id)) {
    const { password } = deleteAccountSchema.parse(input)
    await verifyPassword(password, context)
  } else {
    await requireFreshSession(context, staleSessionToDelete)
  }
  const { classIds } =
    user.role === 'teacher'
      ? await accountRepo.deleteTeacher(user.id)
      : await accountRepo.deleteStudent(user.id)
  await auth.api.signOut({ headers: context.headers })
  await announce(classIds)
}

const deleteInvitedStudent = async (
  teacherId: string,
  classId: string,
  studentId: string
) => {
  const schoolClass = await classModel.findOwned(teacherId, classId)
  if (!schoolClass) throw classNotFound()
  // The id comes from the client, and Postgres rejects a value that isn't a UUID
  const deleted = isId(studentId)
    ? await accountRepo.deleteInvitedStudent(teacherId, classId, studentId)
    : undefined
  if (!deleted) throw studentNotDeletable()
  await announce(deleted.classIds)
}

export const accountModel = {
  listSignInMethods,
  connectGoogle,
  disconnect,
  deletionSummary,
  deleteOwn,
  deleteInvitedStudent
}
