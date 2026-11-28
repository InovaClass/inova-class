import { expect, test } from '@playwright/test'

import { DEFAULT_RANDOM_EVENTS } from '@/models/random-event/constants'
import { orchestrator } from '@/tests/orchestrator'

import { createClass } from './classes'
import { signUpTeacher } from './sign-up'

test('a teacher draws the event of the day for the class and undoes its points', async ({
  page
}) => {
  test.slow()
  await signUpTeacher(page)
  await createClass(page)
  const student = orchestrator.newUser()
  await page.getByRole('link', { name: 'Convidar alunos' }).click()
  await page.getByLabel('Alunos').fill(`${student.name}, ${student.email}`)
  await page.getByRole('button', { name: 'Enviar convites' }).click()
  await page.getByRole('link', { name: 'Voltar à turma' }).click()
  const row = page.getByRole('listitem').filter({ hasText: student.email })
  const coins = row.locator('[data-slot="coin-counter"]')
  await expect(coins).toContainText('0')

  // Only the new event is left, so the draw always picks it
  await page.getByRole('link', { name: 'Eventos', exact: true }).click()
  for (const { name } of DEFAULT_RANDOM_EVENTS) {
    await page.getByRole('button', { name: `Remover ${name}` }).click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Remover' })
      .click()
    await expect(
      page.getByRole('button', { name: `Remover ${name}` })
    ).toBeHidden()
  }
  await page.getByRole('link', { name: 'Novo evento' }).click()
  await page.getByLabel('Nome').fill('Baú da turma')
  await page.getByLabel('Descrição (opcional)').fill('Cada um leva moedas.')
  await page.getByLabel('Moedas').fill('7')
  await page.getByRole('button', { name: 'Criar evento' }).click()
  await expect(page.getByText('+7 moedas')).toBeVisible()

  await page.getByRole('link', { name: 'Sortear evento do dia' }).click()
  await page.getByRole('button', { name: 'Sortear evento' }).click()

  await expect(page.getByText('Cada um leva moedas.')).toBeVisible()
  await expect(page.getByText('Aplicado ao aluno da turma.')).toBeVisible()
  await expect(page.getByText('Pontos aplicados.')).toBeVisible()

  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(page.getByText('Desfeito: os pontos voltaram.')).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Sortear de novo' })
  ).toBeVisible()

  await page.getByRole('link', { name: 'Voltar à turma' }).click()
  await expect(coins).toContainText('0')
  await page.getByRole('link', { name: 'Histórico', exact: true }).click()
  await expect(page.getByText('Evento do dia: Baú da turma')).toBeVisible()
})
