import { describe, expect, test } from 'vitest'

import { TEAM_FALL_DAMAGE } from '@/models/team/constants'

import { hasFallen, planTeamDamage } from './team-damage'

const balances = (hp: number) => ({ xp: 0, hp, coins: 0 })

describe('hasFallen', () => {
  test.each([
    [10, 0, true],
    [0, 0, false],
    [10, 5, false]
  ])('from %d HP to %d HP is a fall: %s', (before, after, expected) => {
    expect(hasFallen(balances(before), balances(after))).toBe(expected)
  })
})

const fallOf = (enrollmentId: string, teamId: string | null = 'team') => ({
  enrollmentId,
  teamId,
  entryId: `entry-of-${enrollmentId}`,
  before: balances(5),
  after: balances(0)
})

describe('planTeamDamage', () => {
  const members = [
    { id: 'fallen', teamId: 'team' },
    { id: 'mate', teamId: 'team' },
    { id: 'other', teamId: 'other-team' }
  ]

  test('damages each teammate of the student who fell, and no one else', () => {
    const { damages, balances: next } = planTeamDamage(
      [fallOf('fallen')],
      members,
      new Map([
        ['fallen', balances(0)],
        ['mate', balances(30)],
        ['other', balances(30)]
      ])
    )

    expect(damages).toEqual([
      {
        enrollmentId: 'mate',
        parentEntryId: 'entry-of-fallen',
        sourceId: 'fallen',
        hpDelta: -TEAM_FALL_DAMAGE
      }
    ])
    expect(next.get('mate')!.hp).toBe(30 - TEAM_FALL_DAMAGE)
    expect(next.get('other')!.hp).toBe(30)
  })

  test('causes nothing for an entry that leaves HP, nor for one of a student already without HP', () => {
    const { damages } = planTeamDamage(
      [
        { ...fallOf('fallen'), after: balances(1) },
        { ...fallOf('fallen'), before: balances(0) }
      ],
      members,
      new Map([
        ['fallen', balances(0)],
        ['mate', balances(30)]
      ])
    )

    expect(damages).toEqual([])
  })

  test('causes nothing for a student without a team', () => {
    const { damages } = planTeamDamage(
      [fallOf('fallen', null)],
      members,
      new Map([
        ['fallen', balances(0)],
        ['mate', balances(30)]
      ])
    )

    expect(damages).toEqual([])
  })

  test('takes only the HP the teammate has, with no further round when they fall too', () => {
    const team = [...members, { id: 'third', teamId: 'team' }]
    const { damages, balances: next } = planTeamDamage(
      [fallOf('fallen')],
      team,
      new Map([
        ['fallen', balances(0)],
        ['mate', balances(TEAM_FALL_DAMAGE - 3)],
        ['third', balances(30)]
      ])
    )

    expect(
      damages.map(({ enrollmentId, hpDelta }) => [enrollmentId, hpDelta])
    ).toEqual([
      ['mate', -(TEAM_FALL_DAMAGE - 3)],
      ['third', -TEAM_FALL_DAMAGE]
    ])
    expect(next.get('mate')!.hp).toBe(0)
  })

  test('gives no entry to a teammate already without HP', () => {
    const { damages } = planTeamDamage(
      [fallOf('fallen')],
      members,
      new Map([
        ['fallen', balances(0)],
        ['mate', balances(0)]
      ])
    )

    expect(damages).toEqual([])
  })

  test('adds the damage of every fall of the transaction', () => {
    const team = [...members, { id: 'third', teamId: 'team' }]
    const { damages, balances: next } = planTeamDamage(
      [fallOf('fallen'), fallOf('mate')],
      team,
      new Map([
        ['fallen', balances(0)],
        ['mate', balances(0)],
        ['third', balances(30)]
      ])
    )

    expect(
      damages.map(({ enrollmentId, parentEntryId }) => [
        enrollmentId,
        parentEntryId
      ])
    ).toEqual([
      ['third', 'entry-of-fallen'],
      ['third', 'entry-of-mate']
    ])
    expect(next.get('third')!.hp).toBe(30 - 2 * TEAM_FALL_DAMAGE)
  })
})
