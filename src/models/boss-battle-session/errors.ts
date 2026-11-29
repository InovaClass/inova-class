import { NotFoundError, ValidationError } from '@/infra/errors'

export const noQuestionsToStart = () =>
  new ValidationError({
    message: 'A batalha não tem perguntas.',
    action: 'Cadastre uma pergunta antes de iniciar a batalha.'
  })

export const battleAlreadyRunning = () =>
  new ValidationError({
    message: 'Já há uma batalha em andamento nesta turma.',
    action: 'Encerre a batalha em andamento antes de iniciar outra.'
  })

export const battleSessionNotFound = () =>
  new NotFoundError({
    message: 'Não há batalha em andamento nesta turma.',
    action: 'Atualize a página para ver o estado da batalha.'
  })

export const questionAlreadyRevealed = () =>
  new ValidationError({
    message: 'A resposta desta pergunta já foi revelada.',
    action: 'Atualize a página para ver o estado da batalha.'
  })

export const questionNotRevealed = () =>
  new ValidationError({
    message: 'Revele a resposta antes de passar à próxima pergunta.',
    action: 'Clique em "Revelar resposta" e depois avance.'
  })

// The question may have changed while the student read it, and the answer would go to the wrong one
export const questionClosed = () =>
  new ValidationError({
    message: 'Esta pergunta não aceita mais respostas.',
    action: 'Atualize a página para ver a pergunta atual.'
  })

export const alreadyAnswered = () =>
  new ValidationError({
    message: 'Você já respondeu a esta pergunta.',
    action: 'Aguarde o professor revelar a resposta.'
  })
