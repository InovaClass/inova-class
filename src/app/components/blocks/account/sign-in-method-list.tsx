'use client'

import Link from 'next/link'
import { type ReactNode, useState } from 'react'

import { ActionButton } from '@/app/components/ui/custom/action-button'
import { ConfirmActionDialog } from '@/app/components/ui/custom/confirm-action-dialog'
import { FormMessage } from '@/app/components/ui/custom/form-message'
import type { FormState } from '@/entry/form-action'

import { connectGoogle, disconnectSignInMethod } from './sign-in-methods-action'

type SignInMethodListProps = {
  password: boolean
  google: boolean
  canDisconnect: boolean
  showGoogle: boolean
  notice?: FormState
}

const IDLE_STATE: FormState = { status: 'idle' }

type MethodRowProps = {
  name: string
  status: string
  children?: ReactNode
}

const MethodRow = ({ name, status, children }: MethodRowProps) => (
  <li className="flex flex-wrap items-center justify-between gap-4">
    <div className="flex min-w-0 flex-1 basis-40 flex-col gap-2">
      <p className="text-xs leading-relaxed">{name}</p>
      <p className="text-xs leading-relaxed text-muted-foreground">{status}</p>
    </div>
    {/* The frame is drawn outside the buttons, so the row needs room for it */}
    {children && <div className="p-1.5">{children}</div>}
  </li>
)

export const SignInMethodList = ({
  password,
  google,
  canDisconnect,
  showGoogle,
  notice
}: SignInMethodListProps) => {
  // The row of the button that ran the action changes with the result, so the list shows it
  const [result, setResult] = useState<FormState>(notice ?? IDLE_STATE)

  return (
    <>
      <FormMessage state={result} />
      {/* Tailwind's `list-style: none` makes Safari drop the list semantics */}
      <ul role="list" className="flex flex-col gap-6">
        <MethodRow
          name="Senha"
          status={password ? 'Conectada' : 'Não conectada'}
        >
          {password && canDisconnect && (
            <ConfirmActionDialog
              triggerLabel={
                <>
                  Desconectar<span className="sr-only"> a senha</span>
                </>
              }
              title="Desconectar a senha?"
              description="Você só poderá entrar com o Google. Para voltar a usar uma senha, peça uma nova em “Esqueci minha senha”."
              confirmLabel="Desconectar"
              confirmPendingLabel="Desconectando"
              action={() => disconnectSignInMethod('password')}
              onSuccess={setResult}
            />
          )}
        </MethodRow>
        {showGoogle && (
          <MethodRow
            name="Google"
            status={google ? 'Conectado' : 'Não conectado'}
          >
            {google ? (
              canDisconnect && (
                <ConfirmActionDialog
                  triggerLabel={
                    <>
                      Desconectar<span className="sr-only"> o Google</span>
                    </>
                  }
                  title="Desconectar o Google?"
                  description="Você só poderá entrar com sua senha, até conectar o Google de novo."
                  confirmLabel="Desconectar"
                  confirmPendingLabel="Desconectando"
                  action={() => disconnectSignInMethod('google')}
                  onSuccess={setResult}
                />
              )
            ) : (
              <ActionButton
                pendingLabel="Abrindo o Google"
                variant="outline"
                action={connectGoogle}
                onResult={setResult}
              >
                Conectar<span className="sr-only"> o Google</span>
              </ActionButton>
            )}
          </MethodRow>
        )}
      </ul>
      {!password && (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Para usar uma senha, crie uma em{' '}
          <Link
            href="/esqueci-a-senha"
            className="underline underline-offset-4"
          >
            Esqueci minha senha
          </Link>
          .
        </p>
      )}
    </>
  )
}
