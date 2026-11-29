import { ValidationError } from '@/infra/errors'

// Another tab or a second click already ended it, so ending the new one would leave it empty
export const seasonAlreadyEnded = () =>
  new ValidationError({
    message: 'Essa temporada já foi encerrada.',
    action: 'Atualize a página para ver a temporada atual.'
  })
