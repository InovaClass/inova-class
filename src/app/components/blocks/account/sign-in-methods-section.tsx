import { Card, CardHeader } from '@/app/components/ui/8bit/card'
import { CardContent, CardTitle } from '@/app/components/ui/shadcn/card'
import type { FormState } from '@/entry/form-action'

import { SignInMethodList } from './sign-in-method-list'

type SignInMethodsSectionProps = {
  methods: { password: boolean; google: boolean; canDisconnect: boolean }
  isGoogleSignInEnabled: boolean
  notice?: FormState
}

export const SignInMethodsSection = ({
  methods,
  isGoogleSignInEnabled,
  notice
}: SignInMethodsSectionProps) => (
  <Card className="w-full max-w-md">
    <CardHeader>
      <CardTitle>
        <h2 className="text-sm leading-relaxed">Formas de entrar</h2>
      </CardTitle>
    </CardHeader>
    <CardContent className="flex flex-col gap-6">
      <SignInMethodList
        {...methods}
        // Without the credentials the row would only offer a button that fails, but a Google
        // already connected can still be taken out
        showGoogle={methods.google || isGoogleSignInEnabled}
        notice={notice}
      />
    </CardContent>
  </Card>
)
