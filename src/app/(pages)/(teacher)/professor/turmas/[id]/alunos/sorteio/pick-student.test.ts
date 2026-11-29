import { describe, expect, it } from 'vitest'

import { pickedIdsAfter, pickStudent } from './pick-student'

const students = [{ id: 'ana' }, { id: 'bia' }, { id: 'caio' }]

describe('pickStudent', () => {
  it('picks among the students not picked yet', () => {
    const picked = pickStudent(students, new Set(['ana', 'caio']), () => 0.99)

    expect(picked).toEqual({ student: { id: 'bia' }, newRound: false })
  })

  it('picks from the whole class once everyone was picked', () => {
    const picked = pickStudent(
      students,
      new Set(['ana', 'bia', 'caio']),
      () => 0.5
    )

    expect(picked).toEqual({ student: { id: 'bia' }, newRound: true })
  })

  it('ignores picked ids of students no longer in the class', () => {
    const picked = pickStudent(students, new Set(['gone']), () => 0)

    expect(picked).toEqual({ student: { id: 'ana' }, newRound: false })
  })

  it('never repeats a student until the round is over', () => {
    let pickedIds: string[] = []
    for (let round = 0; round < students.length; round++) {
      const picked = pickStudent(students, new Set(pickedIds))!
      pickedIds = pickedIdsAfter(pickedIds, picked)
    }

    expect(pickedIds.toSorted((a, b) => a.localeCompare(b))).toEqual([
      'ana',
      'bia',
      'caio'
    ])
  })

  it('picks nobody from an empty class', () => {
    expect(pickStudent([], new Set())).toBeUndefined()
  })
})

describe('pickedIdsAfter', () => {
  it('adds the student to the round', () => {
    expect(
      pickedIdsAfter(['ana'], { student: { id: 'bia' }, newRound: false })
    ).toEqual(['ana', 'bia'])
  })

  it('moves a student picked again to the end', () => {
    expect(
      pickedIdsAfter(['ana', 'bia'], {
        student: { id: 'ana' },
        newRound: false
      })
    ).toEqual(['bia', 'ana'])
  })

  it('starts a new round with the student', () => {
    expect(
      pickedIdsAfter(['ana', 'bia', 'caio'], {
        student: { id: 'caio' },
        newRound: true
      })
    ).toEqual(['caio'])
  })
})
