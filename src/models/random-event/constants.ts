export const RANDOM_EVENT_NAME_MAX_LENGTH = 80
export const RANDOM_EVENT_DESCRIPTION_MAX_LENGTH = 200
export const RANDOM_EVENT_XP_MAX = 100
export const RANDOM_EVENT_COINS_MAX = 100

export const DEFAULT_RANDOM_EVENTS = [
  {
    name: 'Lugar livre',
    description: 'Hoje todos podem sentar onde quiserem.',
    xp: 0,
    hp: 0,
    coins: 0
  },
  {
    name: 'Música ambiente',
    description: 'A turma pode ouvir música baixinho durante as atividades.',
    xp: 0,
    hp: 0,
    coins: 0
  },
  {
    name: 'Pergunta relâmpago',
    description:
      'O professor faz uma pergunta surpresa, e quem acertar primeiro escolhe a próxima atividade.',
    xp: 0,
    hp: 0,
    coins: 0
  },
  {
    name: 'Vento favorável',
    description: 'Todos ganham XP para começar bem a aula.',
    xp: 10,
    hp: 0,
    coins: 0
  },
  {
    name: 'Baú do tesouro',
    description: 'A turma encontrou um baú, e cada um leva algumas moedas.',
    xp: 0,
    hp: 0,
    coins: 5
  },
  {
    name: 'Fonte de cura',
    description: 'Todos recuperam um pouco de HP.',
    xp: 0,
    hp: 10,
    coins: 0
  },
  {
    name: 'Chuva de meteoros',
    description: 'Ninguém escapou: todos perdem um pouco de HP.',
    xp: 0,
    hp: -5,
    coins: 0
  },
  {
    name: 'Imposto do rei',
    description: 'O rei cobrou seu imposto, e todos pagam algumas moedas.',
    xp: 0,
    hp: 0,
    coins: -3
  }
]
