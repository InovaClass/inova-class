import { expect, test } from '@playwright/test'

import { HP_MAX } from '@/constants/game'
import { TEAM_FALL_DAMAGE } from '@/models/team/constants'
import { orchestrator } from '@/tests/orchestrator'

import { createClass } from './classes'
import { signUpTeacher } from './sign-up'

test('a student who falls takes HP from the teammates', async ({ page }) => {
  test.slow()
  await signUpTeacher(page)
  await createClass(page)

  await page.getByRole('link', { name: 'Comportamentos' }).click()
  await page.getByRole('link', { name: 'Novo comportamento' }).click()
  await page.getByLabel('Nome').fill('Perdeu todo o HP')
  await page.getByLabel('HP').fill(`-${HP_MAX}`)
  await page.getByRole('button', { name: 'Criar comportamento' }).click()
  await expect(
    page.getByRole('link', { name: 'Editar Perdeu todo o HP' })
  ).toBeVisible()
  await page.getByRole('link', { name: 'Voltar à turma' }).click()

  await page.getByRole('link', { name: 'Equipes' }).click()
  await page.getByRole('link', { name: 'Nova equipe' }).click()
  await page.getByLabel('Nome da equipe').fill('Dragões')
  await page.getByRole('button', { name: 'Criar equipe' }).click()
  await expect(page.getByText('Sem alunos')).toBeVisible()
  await page.getByRole('link', { name: 'Voltar à turma' }).click()

  const fallen = orchestrator.newUser()
  const teammate = orchestrator.newUser()
  await page.getByRole('link', { name: 'Convidar alunos' }).click()
  await page
    .getByLabel('Alunos')
    .fill(
      `${fallen.name}, ${fallen.email}\n${teammate.name}, ${teammate.email}`
    )
  await page.getByRole('button', { name: 'Enviar convites' }).click()
  await page.getByRole('link', { name: 'Voltar à turma' }).click()

  for (const student of [fallen, teammate]) {
    const row = page.getByRole('listitem').filter({ hasText: student.email })
    await row.getByRole('button', { name: /Trocar equipe/ }).click()
    await page
      .getByRole('dialog', { name: 'Trocar equipe' })
      .getByRole('button', { name: 'Dragões' })
      .click()
    await expect(row.getByText('Equipe: Dragões')).toBeVisible()
  }

  const fallenRow = page.getByRole('listitem').filter({ hasText: fallen.email })
  const teammateRow = page
    .getByRole('listitem')
    .filter({ hasText: teammate.email })
  await fallenRow.getByRole('checkbox', { name: /Selecionar/ }).click()
  await page.getByRole('button', { name: 'Aplicar comportamento' }).click()
  await page
    .getByRole('dialog', { name: 'Aplicar comportamento' })
    .getByRole('button', { name: /Perdeu todo o HP/ })
    .click()

  await expect(fallenRow.getByText('Sem HP')).toBeVisible()
  await expect(
    teammateRow.getByText(`HP ${HP_MAX - TEAM_FALL_DAMAGE}/${HP_MAX}`)
  ).toBeVisible()

  await page.getByRole('link', { name: 'Ranking' }).click()
  await expect(
    page.getByRole('heading', { name: 'Equipes por XP' })
  ).toBeVisible()
})
