import { expect, type Page, test } from '@playwright/test'

import { JOIN_CODE_ALPHABET, JOIN_CODE_LENGTH } from '@/models/class/constants'

import { createClass } from './classes'
import { pick } from './radio'
import { signUpStudent, signUpTeacher } from './sign-up'

// The route subscribes before it answers, so an event published after the response reaches the page
const waitForClassEvents = (page: Page) =>
  page.waitForResponse((response) =>
    new URL(response.url()).pathname.endsWith('/eventos')
  )

test('the class defeats the boss in a round played live', async ({
  page: teacherPage,
  browser
}) => {
  // Two sign-ups, plus routes compiled by `pnpm dev` on their first request
  test.slow()
  await signUpTeacher(teacherPage)
  await createClass(teacherPage)
  const classUrl = teacherPage.url()
  const code =
    (await teacherPage
      .getByText(new RegExp(`^[${JOIN_CODE_ALPHABET}]{${JOIN_CODE_LENGTH}}$`))
      .textContent()) ?? ''

  await teacherPage.goto(`${classUrl}/batalhas/nova`)
  await teacherPage.getByLabel('Nome').fill('O dragão da tabuada')
  await teacherPage.getByLabel('HP do chefe').fill('1')
  await teacherPage.getByLabel('XP da vitória').fill('30')
  await teacherPage.getByRole('button', { name: 'Criar batalha' }).click()
  await teacherPage.getByRole('link', { name: 'Nova pergunta' }).click()
  await teacherPage.getByLabel('Pergunta').fill('Quanto é 2 + 2?')
  await teacherPage
    .getByRole('textbox', { name: 'Opção 1', exact: true })
    .fill('3')
  await teacherPage
    .getByRole('textbox', { name: 'Opção 2', exact: true })
    .fill('4')
  await pick(teacherPage, 'Resposta certa', 'Opção 2')
  await teacherPage.getByRole('button', { name: 'Criar pergunta' }).click()
  await expect(teacherPage.getByText('4 (certa)')).toBeVisible()

  const studentContext = await browser.newContext()
  const studentPage = await studentContext.newPage()
  await signUpStudent(studentPage)
  // Only the hydrated form rejects an empty code on the client, so that error proves it's ready
  await expect(async () => {
    await studentPage.getByRole('button', { name: 'Entrar na turma' }).click()
    await expect(
      studentPage.getByLabel('Código da turma')
    ).toHaveAccessibleDescription(/Informe o código/, { timeout: 1000 })
  }).toPass()
  await studentPage.getByLabel('Código da turma').fill(code)
  const studentEvents = waitForClassEvents(studentPage)
  await studentPage.getByRole('button', { name: 'Entrar na turma' }).click()
  await studentEvents

  await teacherPage.getByRole('link', { name: 'Batalha ao vivo' }).click()
  const teacherEvents = waitForClassEvents(teacherPage)
  await teacherPage.getByRole('button', { name: 'Iniciar batalha' }).click()
  await teacherEvents
  await expect(
    teacherPage.getByRole('heading', { name: 'Pergunta 1 de 1' })
  ).toBeVisible()
  await expect(teacherPage.getByText('0 de 1 aluno respondeu.')).toBeVisible()

  await studentPage.getByRole('link', { name: /^Entrar na batalha/ }).click()
  await expect(studentPage.getByText('Quanto é 2 + 2?')).toBeVisible()
  await pick(studentPage, 'Sua resposta', 'B) 4')
  await studentPage.getByRole('button', { name: 'Responder' }).click()
  await expect(
    studentPage.getByText(
      'Resposta enviada. Aguarde o professor revelar a resposta.'
    )
  ).toBeVisible()

  await expect(teacherPage.getByText('1 de 1 aluno respondeu.')).toBeVisible()
  await teacherPage.getByRole('button', { name: 'Revelar resposta' }).click()

  await expect(
    teacherPage.getByRole('heading', {
      name: 'Vitória! O chefe foi derrotado.'
    })
  ).toBeVisible()
  await expect(
    studentPage.getByText('Você respondeu e ganhou a recompensa da vitória.')
  ).toBeVisible()
  await expect(studentPage.getByText('XP 30/100')).toBeVisible()

  // A visit rather than a click, which a refresh from a late event could cancel
  await studentPage.goto(studentPage.url().replace(/\/batalha$/, '/historico'))
  await expect(
    studentPage.getByText('Vitória na batalha: O dragão da tabuada')
  ).toBeVisible()

  await studentContext.close()
})
