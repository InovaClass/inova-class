import { z } from 'zod'

import { UnauthorizedError, ValidationError } from '@/infra/errors'

export const wrongPassword = () =>
  new z.ZodError([
    {
      code: 'custom',
      path: ['password'],
      message: 'Senha incorreta.',
      input: undefined
    }
  ])

export const staleSessionToDelete = () =>
  new UnauthorizedError({
    message: 'Por segurança, entre de novo antes de excluir a conta.',
    action: 'Saia, entre com o Google e tente outra vez.'
  })

export const staleSessionToDisconnect = () =>
  new UnauthorizedError({
    message: 'Por segurança, entre de novo antes de desconectar.',
    action: 'Saia, entre de novo e tente outra vez.'
  })

export const lastSignInMethod = () =>
  new ValidationError({
    message: 'Esta é a única forma de entrar na sua conta.',
    action: 'Conecte outra antes de desconectar esta.'
  })

export const signInMethodNotConnected = () =>
  new ValidationError({
    message: 'Esta forma de entrar não está conectada à sua conta.',
    action: 'Atualize a página para ver as formas conectadas.'
  })

export const googleUnavailable = () =>
  new ValidationError({
    message: 'O acesso com o Google não está disponível.',
    action: 'Continue usando sua senha.'
  })

type ErrorCopy = { message: string; action: string }

const GOOGLE_LINK_FAILED: ErrorCopy = {
  message: 'Não foi possível conectar o Google.',
  action: 'Tente novamente em instantes.'
}

// OAuth callback codes we expect, received as `?error=` when linking Google fails
const GOOGLE_LINK_ERRORS: Record<string, ErrorCopy> = {
  account_already_linked_to_different_user: {
    message: 'Esta conta do Google já está conectada a outra conta.',
    action: 'Escolha outra conta do Google.'
  },
  // Better Auth only links a Google account whose email Google verified
  unable_to_link_account: {
    message: 'Não foi possível conectar esta conta do Google.',
    action: 'Confirme o e-mail desta conta no Google ou escolha outra.'
  },
  access_denied: {
    message: 'A conexão com o Google foi cancelada.',
    action: 'Tente novamente quando quiser.'
  }
}

export const googleLinkErrorFromCode = (code: string): ErrorCopy =>
  GOOGLE_LINK_ERRORS[code] || GOOGLE_LINK_FAILED

export const studentNotDeletable = () =>
  new ValidationError({
    message: 'Não é possível excluir a conta deste aluno.',
    action: 'Para tirar o aluno desta turma, use “Remover”.'
  })
