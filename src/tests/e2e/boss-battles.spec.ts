import { expect, test } from '@playwright/test'

import { createClass } from './classes'
import { pick } from './radio'
import { signUpTeacher } from './sign-up'

test('the teacher builds the question bank of a battle', async ({ page }) => {
  test.slow()
  await signUpTeacher(page)
  await createClass(page)

  await page.getByRole('link', { name: 'Batalhas' }).click()
  await page.getByRole('link', { name: 'Nova batalha' }).click()
  await page.getByLabel('Nome').fill('O dragão da tabuada')
  await page.getByLabel('HP do chefe').fill('10')
  await page.getByLabel('XP da vitória').fill('30')
  await page.getByRole('button', { name: 'Criar batalha' }).click()

  await expect(
    page.getByRole('heading', { name: 'O dragão da tabuada' })
  ).toBeVisible()
  await page.getByRole('link', { name: 'Nova pergunta' }).click()
  await page.getByLabel('Pergunta').fill('Quanto é 2 + 2?')
  await page.getByRole('textbox', { name: 'Opção 1', exact: true }).fill('3')
  await page.getByRole('textbox', { name: 'Opção 3 (opcional)' }).fill('4')
  const fourth = page.getByRole('textbox', { name: 'Opção 4 (opcional)' })
  await fourth.fill('3')
  await pick(page, 'Resposta certa', 'Opção 3')
  await page.getByRole('button', { name: 'Criar pergunta' }).click()
  await expect(fourth).toHaveAccessibleDescription('Esta opção repete outra.')

  await fourth.fill('5')
  await page.getByRole('button', { name: 'Criar pergunta' }).click()

  const question = page
    .getByRole('listitem')
    .filter({ hasText: 'Quanto é 2 + 2?' })
  await expect(question.getByText('4 (certa)')).toBeVisible()
  await expect(question.getByText('5', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Voltar às batalhas' }).click()
  await expect(page.getByText('1 pergunta')).toBeVisible()
})
