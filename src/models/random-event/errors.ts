import { NotFoundError, ValidationError } from '@/infra/errors'

// Same answer for an event of another teacher's class and a removed one, so the id reveals nothing
export const randomEventNotFound = () =>
  new NotFoundError({
    message: 'Não encontramos esse evento.',
    action: 'Volte à lista de eventos da turma.'
  })

export const noRandomEventsToDraw = () =>
  new ValidationError({
    message: 'Esta turma não tem eventos para sortear.',
    action: 'Cadastre um evento e tente novamente.'
  })
