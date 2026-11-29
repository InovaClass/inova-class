import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { ClassEventsRefresh } from '@/app/components/blocks/class/class-events-refresh'
import { linkButtonVariants } from '@/app/components/ui/8bit/button'
import { ToastProvider } from '@/app/components/ui/8bit/toast'
import { requireRole } from '@/entry/session'
import { behaviorModel } from '@/models/behavior/model'
import { classModel } from '@/models/class/model'
import { enrollmentModel } from '@/models/enrollment/model'
import { objectiveSubmissionModel } from '@/models/objective-submission/model'
import { powerRequestModel } from '@/models/power-request/model'
import { rewardOrderModel } from '@/models/reward-order/model'
import { teamModel } from '@/models/team/model'

import {
  awardBehavior,
  changeCharacterClass,
  changeTeam,
  deleteStudentAccount,
  regenerateJoinCode,
  removeStudent,
  setJoinCodeEnabled,
  setStudentMuted,
  undoAward
} from './_components/action'
import { ClassShell } from './_components/class-shell'
import { JoinCodePanel } from './_components/join-code-panel'
import { StudentRoster } from './_components/student-roster'

export const metadata: Metadata = { title: 'Turma' }

const ClassPage = async ({ params }: PageProps<'/professor/turmas/[id]'>) => {
  const { id: classId } = await params
  const { user } = await requireRole('teacher')
  const schoolClass = await classModel.findOwned(user.id, classId)
  if (!schoolClass) notFound()
  const [
    students,
    behaviors,
    pendingRequests,
    pendingOrders,
    pendingSubmissions,
    teams
  ] = await Promise.all([
    enrollmentModel.listRoster(user.id, classId),
    behaviorModel.list(user.id, classId),
    powerRequestModel.countPending(user.id, classId),
    rewardOrderModel.countPending(user.id, classId),
    objectiveSubmissionModel.countPending(user.id, classId),
    teamModel.list(user.id, classId)
  ])

  return (
    <ClassShell
      schoolClass={schoolClass}
      pendingRequests={pendingRequests}
      pendingOrders={pendingOrders}
      pendingSubmissions={pendingSubmissions}
    >
      <ClassEventsRefresh
        classId={classId}
        events={[
          'ledger',
          'power-request',
          'reward-order',
          'mission',
          'message'
        ]}
      />
      <ToastProvider>
        <StudentRoster
          classId={classId}
          students={students}
          behaviors={behaviors}
          teams={teams.map(({ id, name }) => ({ id, name }))}
          awardAction={awardBehavior.bind(null, classId)}
          undoAction={undoAward.bind(null, classId)}
          removeAction={removeStudent.bind(null, classId)}
          deleteAccountAction={deleteStudentAccount.bind(null, classId)}
          changeCharacterClassAction={changeCharacterClass.bind(null, classId)}
          muteAction={setStudentMuted.bind(null, classId)}
          changeTeamAction={changeTeam.bind(null, classId)}
        />
      </ToastProvider>
      {/* The frame is drawn outside the link, so it needs room for it */}
      <div className="p-1.5">
        <Link
          href={`/professor/turmas/${classId}/alunos/novo`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Convidar alunos
        </Link>
      </div>
      <JoinCodePanel
        joinCode={schoolClass.joinCode}
        enabled={schoolClass.joinCodeEnabled}
        regenerateAction={regenerateJoinCode.bind(null, classId)}
        toggleAction={setJoinCodeEnabled.bind(
          null,
          classId,
          !schoolClass.joinCodeEnabled
        )}
      />
    </ClassShell>
  )
}

export default ClassPage
