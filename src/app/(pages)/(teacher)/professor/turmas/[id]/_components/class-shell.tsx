import Link from 'next/link'
import type { ReactNode } from 'react'

import { linkButtonVariants } from '@/app/components/ui/8bit/button'
import { ConfirmActionDialog } from '@/app/components/ui/custom/confirm-action-dialog'

import { archiveClass } from './action'

type ClassShellProps = {
  schoolClass: { id: string; name: string; description: string | null }
  pendingRequests: number
  pendingOrders: number
  pendingSubmissions: number
  children: ReactNode
}

// A component rather than a layout, since the edit page under this route doesn't use the shell
export const ClassShell = ({
  schoolClass,
  pendingRequests,
  pendingOrders,
  pendingSubmissions,
  children
}: ClassShellProps) => (
  <>
    <Link
      href="/professor"
      className="w-fit text-xs underline underline-offset-4"
    >
      Voltar ao painel
    </Link>
    <header className="flex flex-wrap items-start justify-between gap-6">
      <div className="flex min-w-0 flex-1 basis-64 flex-col gap-2">
        <h1 className="text-sm leading-relaxed wrap-anywhere">
          {schoolClass.name}
        </h1>
        {schoolClass.description && (
          <p className="text-xs leading-relaxed wrap-anywhere text-muted-foreground">
            {schoolClass.description}
          </p>
        )}
      </div>
      {/* The frame is drawn outside the buttons, so the row needs room for it */}
      <div className="flex flex-wrap gap-6 p-1.5">
        <Link
          href={`/professor/turmas/${schoolClass.id}/eventos/sorteio`}
          className={linkButtonVariants()}
        >
          Sortear evento do dia
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/alunos/sorteio`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Sortear aluno
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/cronometro`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Cronômetro
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/comportamentos`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Comportamentos
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/consequencias`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Consequências
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/equipes`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Equipes
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/eventos`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Eventos
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/poderes`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Poderes
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/pedidos`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          {pendingRequests > 0 ? `Pedidos (${pendingRequests})` : 'Pedidos'}
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/missoes`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Missões
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/missoes/entregas`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          {pendingSubmissions > 0
            ? `Entregas de missões (${pendingSubmissions})`
            : 'Entregas de missões'}
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/batalhas`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Batalhas
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/recompensas`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Recompensas
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/entregas`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          {pendingOrders > 0 ? `Entregas (${pendingOrders})` : 'Entregas'}
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/ranking`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Ranking
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/mural`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Mural
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/historico`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Histórico
        </Link>
        <Link
          href={`/professor/turmas/${schoolClass.id}/editar`}
          className={linkButtonVariants({ variant: 'outline' })}
        >
          Editar
        </Link>
        <ConfirmActionDialog
          triggerLabel="Arquivar"
          title="Arquivar turma?"
          description={`${schoolClass.name} sairá do seu painel. Os dados da turma serão mantidos.`}
          confirmLabel="Arquivar"
          confirmPendingLabel="Arquivando"
          action={archiveClass.bind(null, schoolClass.id)}
        />
      </div>
    </header>
    {children}
  </>
)
