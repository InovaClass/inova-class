import type { Metadata } from 'next'

import { DeleteAccountSection } from '@/app/components/blocks/account/delete-account-section'
import { signInMethodsNoticeFrom } from '@/app/components/blocks/account/sign-in-methods-notice'
import { SignInMethodsSection } from '@/app/components/blocks/account/sign-in-methods-section'
import { requireRole } from '@/entry/session'
import { isGoogleSignInEnabled } from '@/infra/auth'
import { accountModel } from '@/models/account/model'

export const metadata: Metadata = { title: 'Minha conta' }

const TeacherAccountPage = async ({
  searchParams
}: PageProps<'/professor/conta'>) => {
  const { user } = await requireRole('teacher')
  const [summary, methods] = await Promise.all([
    accountModel.deletionSummary(user),
    accountModel.listSignInMethods(user.id)
  ])

  return (
    <>
      <h1 className="text-sm leading-relaxed">Minha conta</h1>
      <SignInMethodsSection
        methods={methods}
        isGoogleSignInEnabled={isGoogleSignInEnabled}
        notice={signInMethodsNoticeFrom(await searchParams, {
          isGoogleConnected: methods.google
        })}
      />
      <DeleteAccountSection role="teacher" summary={summary} />
    </>
  )
}

export default TeacherAccountPage
