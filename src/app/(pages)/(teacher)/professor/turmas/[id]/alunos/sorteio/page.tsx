import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { linkButtonVariants } from '@/app/components/ui/8bit/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle
} from '@/app/components/ui/8bit/empty'
import { requireRole } from '@/entry/session'
import { classModel } from '@/models/class/model'
import { enrollmentModel } from '@/models/enrollment/model'

import { StudentPicker } from './_components/student-picker'

export const metadata: Metadata = { title: 'Sortear aluno' }

const StudentPickerPage = async ({
  params
}: PageProps<'/professor/turmas/[id]/alunos/sorteio'>) => {
  const { id: classId } = await params
  const { user } = await requireRole('teacher')
  const schoolClass = await classModel.findOwned(user.id, classId)
  if (!schoolClass) notFound()
  const students = await enrollmentModel.listRoster(user.id, classId)

  return (
    <>
      <Link
        href={`/professor/turmas/${classId}`}
        className="w-fit text-xs underline underline-offset-4"
      >
        Voltar à turma
      </Link>
      <header className="flex flex-col gap-2">
        <h1 className="text-sm leading-relaxed">Sortear aluno</h1>
        <p className="text-xs leading-relaxed wrap-anywhere text-muted-foreground">
          {schoolClass.name}
        </p>
      </header>
      {students.length === 0 ? (
        <Empty className="p-0 md:p-0">
          <EmptyHeader>
            <EmptyTitle className="text-sm leading-relaxed">
              Nenhum aluno
            </EmptyTitle>
            <EmptyDescription className="text-xs leading-relaxed">
              Convide os alunos ou passe o código da turma para sortear um
              deles.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="p-1.5">
            <Link
              href={`/professor/turmas/${classId}/alunos/novo`}
              className={linkButtonVariants({ variant: 'outline' })}
            >
              Convidar alunos
            </Link>
          </EmptyContent>
        </Empty>
      ) : (
        <StudentPicker
          classId={classId}
          students={students.map(({ id, name }) => ({ id, name }))}
        />
      )}
    </>
  )
}

export default StudentPickerPage
