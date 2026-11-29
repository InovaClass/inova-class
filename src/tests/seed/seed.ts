import { HP_MAX } from '@/constants/game'
import { behaviorModel } from '@/models/behavior/model'
import { bossBattleModel } from '@/models/boss-battle/model'
import type { BossQuestionInput } from '@/models/boss-battle/schema'
import { classModel } from '@/models/class/model'
import { enrollmentModel } from '@/models/enrollment/model'
import type { MissionMapId } from '@/models/mission/maps'
import { missionModel } from '@/models/mission/model'
import { objectiveSubmissionModel } from '@/models/objective-submission/model'
import { powerRequestModel } from '@/models/power-request/model'
import { rewardOrderModel } from '@/models/reward-order/model'
import { teamModel } from '@/models/team/model'

import { appendCredentials } from './credentials'
import { runOnLocalDatabase } from './local-database'
import {
  awardRandomBehaviors,
  createClass,
  createUsers,
  enroll,
  invitePendingStudent,
  SEED_PASSWORD,
  type SeedClass,
  type SeedUser,
  USER_HEADER,
  userRows
} from './seeder'

const awardRepeatedly = async (
  teacher: SeedUser,
  schoolClass: SeedClass,
  behaviorName: string,
  student: SeedUser,
  times: number
) => {
  const behaviors = await behaviorModel.list(teacher.id, schoolClass.id)
  const behavior = behaviors.find(({ name }) => name === behaviorName)
  if (!behavior) throw new Error(`No behavior named ${behaviorName}`)
  for (let award = 0; award < times; award++) {
    await behaviorModel.award(teacher.id, schoolClass.id, behavior.id, [
      student.id
    ])
  }
}

const requestFirstPower = async (schoolClass: SeedClass, student: SeedUser) => {
  const listed = await powerRequestModel.listForStudent(
    student.id,
    schoolClass.id
  )
  const power = listed?.powers.find(
    ({ unlocked, affordable }) => unlocked && affordable
  )
  if (!power) throw new Error(`No power ${student.username} can request`)
  await powerRequestModel.request(student.id, schoolClass.id, power.id)
  return power
}

const buyFirstReward = async (schoolClass: SeedClass, student: SeedUser) => {
  const listed = await rewardOrderModel.listForStudent(
    student.id,
    schoolClass.id
  )
  const reward = listed?.rewards.find(
    ({ soldOut, affordable }) => !soldOut && affordable
  )
  if (!reward) throw new Error(`No reward ${student.username} can buy`)
  await rewardOrderModel.purchase(student.id, schoolClass.id, reward.id)
  return reward
}

// Before the fall, so the teammates of the student without HP take the team damage
const createTeam = async (
  teacher: SeedUser,
  schoolClass: SeedClass,
  name: string,
  members: SeedUser[]
) => {
  const team = await teamModel.create(teacher.id, schoolClass.id, { name })
  for (const member of members) {
    await teamModel.assign(teacher.id, schoolClass.id, member.id, team.id)
  }
  return team
}

const SEED_OBJECTIVES = [
  {
    name: 'O mapa rasgado',
    story:
      'Um mercador deixou metade de um mapa na taverna. Descubra para onde ele leva.',
    dueOn: '',
    xpReward: '20',
    coinReward: '5',
    latePenaltyCoins: '',
    latePenaltyHp: ''
  },
  {
    name: 'A ponte do rio',
    story: 'A ponte caiu na última tempestade. Planeje como atravessar o rio.',
    dueOn: '2026-12-15',
    xpReward: '30',
    coinReward: '',
    latePenaltyCoins: '5',
    latePenaltyHp: '5'
  },
  {
    name: 'O guardião da torre',
    story: 'O guardião só abre o portão para quem responder ao seu enigma.',
    dueOn: '',
    xpReward: '50',
    coinReward: '10',
    latePenaltyCoins: '',
    latePenaltyHp: ''
  }
]

const createMission = async (
  teacher: SeedUser,
  schoolClass: SeedClass,
  {
    name,
    map,
    objectives,
    publish
  }: { name: string; map: MissionMapId; objectives: number; publish: boolean }
) => {
  const mission = await missionModel.create(teacher.id, schoolClass.id, {
    name,
    description: 'Uma aventura em várias etapas.',
    map
  })
  const objectiveIds: string[] = []
  for (const objective of SEED_OBJECTIVES.slice(0, objectives)) {
    const { id } = await missionModel.createObjective(
      teacher.id,
      schoolClass.id,
      mission.id,
      objective
    )
    objectiveIds.push(id)
  }
  if (publish) {
    await missionModel.publish(teacher.id, schoolClass.id, mission.id)
  }
  return { name, id: mission.id, objectiveIds }
}

const SEED_BOSS_QUESTIONS = [
  {
    statement: 'Quanto é 7 × 8?',
    options: ['54', '56', '58', '64'],
    correctOption: '1'
  },
  {
    statement: 'Qual é o maior planeta do Sistema Solar?',
    options: ['Saturno', 'Terra', 'Júpiter', ''],
    correctOption: '2'
  },
  {
    statement: 'A água ferve a 100 °C ao nível do mar.',
    options: ['Verdadeiro', 'Falso', '', ''],
    correctOption: '0'
  }
] satisfies BossQuestionInput[]

const createBossBattle = async (teacher: SeedUser, schoolClass: SeedClass) => {
  const name = 'O dragão do conhecimento'
  const battle = await bossBattleModel.create(teacher.id, schoolClass.id, {
    name,
    description: 'Cada resposta certa enfraquece o dragão.',
    bossHp: '10',
    xp: '40',
    coins: '10'
  })
  for (const question of SEED_BOSS_QUESTIONS) {
    await bossBattleModel.createQuestion(
      teacher.id,
      schoolClass.id,
      battle.id,
      question
    )
  }
  return { name, questionCount: SEED_BOSS_QUESTIONS.length }
}

const submitObjective = async (
  student: SeedUser,
  schoolClass: SeedClass,
  objectiveId: string
) =>
  objectiveSubmissionModel.submit(student.id, schoolClass.id, objectiveId, {
    text: 'Pesquisei na biblioteca e anotei o caminho no caderno.',
    link: 'https://example.com/trabalho'
  })

// One student per state of a submission, so the teacher's list and the history have one of each
const submitMissionWork = async (
  teacher: SeedUser,
  schoolClass: SeedClass,
  mission: { id: string; objectiveIds: string[] },
  [pendingFirst, approvedFirst, returnedFirst, completedFirst]: SeedUser[]
) => {
  const [first, second] = mission.objectiveIds as [string, string]
  await submitObjective(pendingFirst!, schoolClass, first)

  const approved = await submitObjective(approvedFirst!, schoolClass, first)
  await objectiveSubmissionModel.approve(
    teacher.id,
    schoolClass.id,
    approved.id
  )
  await submitObjective(approvedFirst!, schoolClass, second)

  const returned = await submitObjective(returnedFirst!, schoolClass, first)
  await objectiveSubmissionModel.returnSubmission(
    teacher.id,
    schoolClass.id,
    returned.id,
    { comment: 'Faltou dizer para onde o mapa leva.' }
  )

  await objectiveSubmissionModel.complete(
    teacher.id,
    schoolClass.id,
    mission.id,
    first,
    { studentIds: [completedFirst!.id] }
  )
}

await runOnLocalDatabase(async () => {
  const [firstTeacher, secondTeacher] = (await createUsers('teacher', 2)) as [
    SeedUser,
    SeedUser
  ]
  const students = await createUsers('student', 12)
  const [leveledUp, fallen, removed, withoutCharacter] = [0, 1, 6, 7].map(
    (index) => students[index]
  )

  const fullClass = await createClass(firstTeacher)
  await enroll(fullClass, students.slice(0, 7))
  await enroll(fullClass, [withoutCharacter!], { withCharacter: false })
  await awardRandomBehaviors(
    firstTeacher.id,
    fullClass.id,
    students.slice(0, 8).map(({ id }) => id),
    30
  )
  await awardRepeatedly(
    firstTeacher,
    fullClass,
    'Superou um desafio',
    leveledUp!,
    12
  )
  const fallenTeam = await createTeam(firstTeacher, fullClass, 'Dragões', [
    leveledUp!,
    fallen!,
    students[2]!
  ])
  const otherTeam = await createTeam(firstTeacher, fullClass, 'Fênix', [
    students[3]!,
    students[4]!
  ])
  await awardRepeatedly(
    firstTeacher,
    fullClass,
    'Desrespeitou um colega',
    fallen!,
    Math.ceil(HP_MAX / 15)
  )
  const requestedPower = await requestFirstPower(fullClass, leveledUp!)
  const boughtReward = await buyFirstReward(fullClass, leveledUp!)
  await enrollmentModel.remove(firstTeacher.id, fullClass.id, removed!.id)
  const pending = await invitePendingStudent(firstTeacher, fullClass)
  const publishedMission = await createMission(firstTeacher, fullClass, {
    name: 'A torre perdida',
    map: 'forest',
    objectives: 3,
    publish: true
  })
  const draftMission = await createMission(firstTeacher, fullClass, {
    name: 'O vale das sombras',
    map: 'snow',
    objectives: 1,
    publish: false
  })
  const missionStudents = students.slice(2, 6) as SeedUser[]
  await submitMissionWork(
    firstTeacher,
    fullClass,
    publishedMission,
    missionStudents
  )

  const bossBattle = await createBossBattle(firstTeacher, fullClass)

  const second = await createClass(firstTeacher)
  await enroll(second, students.slice(8, 10))
  await awardRandomBehaviors(
    firstTeacher.id,
    second.id,
    students.slice(8, 10).map(({ id }) => id),
    5
  )

  const archived = await createClass(firstTeacher)
  await enroll(archived, students.slice(10, 11))
  await classModel.archive(firstTeacher.id, archived.id)

  const other = await createClass(secondTeacher)
  await enroll(other, [...students.slice(10, 12), leveledUp!])
  await awardRandomBehaviors(
    secondTeacher.id,
    other.id,
    [...students.slice(10, 12), leveledUp!].map(({ id }) => id),
    10
  )

  console.log('Seeded 2 teachers, 13 students and 4 classes')
  await appendCredentials('db:seed', {
    password: SEED_PASSWORD,
    sections: [
      {
        title: 'Contas',
        header: USER_HEADER,
        rows: userRows([firstTeacher, secondTeacher, ...students])
      },
      {
        title: 'Turmas',
        header: ['Turma', 'Professor', 'Código de entrada', 'Situação', 'ID'],
        rows: [
          [
            fullClass.name,
            firstTeacher.email,
            fullClass.joinCode,
            'Histórico completo',
            fullClass.id
          ],
          [
            second.name,
            firstTeacher.email,
            second.joinCode,
            'Poucos alunos',
            second.id
          ],
          [
            archived.name,
            firstTeacher.email,
            archived.joinCode,
            'Arquivada',
            archived.id
          ],
          [
            other.name,
            secondTeacher.email,
            other.joinCode,
            'Outro professor',
            other.id
          ]
        ]
      },
      {
        title: 'Casos',
        header: ['Aluno', 'Situação'],
        rows: [
          [
            leveledUp!.username!,
            `Subiu de nível em ${fullClass.name} e também está em ${other.name}`
          ],
          [
            leveledUp!.username!,
            `Pediu o poder ${requestedPower.name} em ${fullClass.name}`
          ],
          [
            leveledUp!.username!,
            `Comprou ${boughtReward.name} em ${fullClass.name}, à espera da entrega`
          ],
          [
            fallen!.username!,
            `Sem HP em ${fullClass.name}, o que tirou HP da equipe ${fallenTeam.name}`
          ],
          [
            students[3]!.username!,
            `Na equipe ${otherTeam.name} em ${fullClass.name}`
          ],
          [withoutCharacter!.username!, `Sem personagem em ${fullClass.name}`],
          [removed!.username!, `Removido de ${fullClass.name}`],
          [
            missionStudents[0]!.username!,
            `Enviou o 1º objetivo de ${publishedMission.name}, à espera da aprovação`
          ],
          [
            missionStudents[1]!.username!,
            `Teve o 1º objetivo de ${publishedMission.name} aprovado e enviou o 2º`
          ],
          [
            missionStudents[2]!.username!,
            `Teve o 1º objetivo de ${publishedMission.name} devolvido com comentário`
          ],
          [
            missionStudents[3]!.username!,
            `Teve o 1º objetivo de ${publishedMission.name} concluído pelo professor`
          ]
        ]
      },
      {
        title: 'Missões',
        header: ['Missão', 'Turma', 'Situação'],
        rows: [
          [publishedMission.name, fullClass.name, 'Publicada, com 3 objetivos'],
          [draftMission.name, fullClass.name, 'Rascunho, com 1 objetivo']
        ]
      },
      {
        title: 'Batalhas',
        header: ['Batalha', 'Turma', 'Situação'],
        rows: [
          [
            bossBattle.name,
            fullClass.name,
            `${bossBattle.questionCount} perguntas`
          ]
        ]
      },
      {
        title: 'Convite pendente',
        header: ['Nome', 'E-mail', 'Usuário', 'Link'],
        rows: [[pending.name, pending.email, pending.username, pending.link]]
      }
    ]
  })
})
