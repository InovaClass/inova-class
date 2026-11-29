import { NotFoundError } from '@/infra/errors'

// Same answer for a battle of another teacher's class and a removed one, so the id reveals nothing
export const bossBattleNotFound = () =>
  new NotFoundError({
    message: 'Não encontramos essa batalha.',
    action: 'Volte à lista de batalhas da turma.'
  })

export const bossQuestionNotFound = () =>
  new NotFoundError({
    message: 'Não encontramos essa pergunta.',
    action: 'Volte à batalha para ver as perguntas.'
  })
