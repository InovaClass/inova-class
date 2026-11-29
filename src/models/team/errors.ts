import { NotFoundError } from '@/infra/errors'

// Same answer for a team of another teacher's class and a removed one, so the id reveals nothing
export const teamNotFound = () =>
  new NotFoundError({
    message: 'Não encontramos essa equipe.',
    action: 'Volte à lista de equipes da turma.'
  })
