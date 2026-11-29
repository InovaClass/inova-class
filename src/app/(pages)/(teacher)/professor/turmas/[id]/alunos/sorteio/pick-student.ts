export type PickedStudent<TStudent> = {
  student: TStudent
  newRound: boolean
}

export const pickStudent = <TStudent extends { id: string }>(
  students: readonly TStudent[],
  skipIds: ReadonlySet<string>,
  random: () => number = Math.random
): PickedStudent<TStudent> | undefined => {
  const remaining = students.filter(({ id }) => !skipIds.has(id))
  const newRound = remaining.length === 0
  const pool = newRound ? students : remaining
  const student = pool[Math.floor(random() * pool.length)]
  return student && { student, newRound }
}

export const pickedIdsAfter = (
  pickedIds: readonly string[],
  { student, newRound }: PickedStudent<{ id: string }>
) =>
  newRound
    ? [student.id]
    : [...pickedIds.filter((id) => id !== student.id), student.id]
