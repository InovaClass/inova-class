'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

import { DASHBOARD_PATHS } from '@/constants/user'
import { formAction, type FormState, formSuccess } from '@/entry/form-action'
import { requireSession } from '@/entry/session'
import type { SignInMethod } from '@/models/account/constants'
import { accountModel } from '@/models/account/model'

const accountPathOf = (role: keyof typeof DASHBOARD_PATHS) =>
  `${DASHBOARD_PATHS[role]}/conta`

const DISCONNECTED: Record<SignInMethod, string> = {
  password: 'Senha desconectada.',
  google: 'Google desconectado.'
}

export const connectGoogle = async (): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireSession()
    const accountPath = accountPathOf(user.role)
    const url = await accountModel.connectGoogle({
      headers: await headers(),
      callbackURL: `${accountPath}?google=conectado`,
      // `?origem=` as on the sign-in pages, so the page tells the callback's error apart
      errorCallbackURL: `${accountPath}?origem=google`
    })
    redirect(url)
  })

export const disconnectSignInMethod = async (
  method: SignInMethod
): Promise<FormState> =>
  formAction({}, async () => {
    const { user } = await requireSession()
    await accountModel.disconnect(user.id, method, {
      headers: await headers()
    })
    revalidatePath(accountPathOf(user.role))
    return formSuccess(DISCONNECTED[method])
  })
