import { rank } from '@/models/enrollment/ranking'

// A team's XP is the sum of its active members', so a student who left the class takes theirs along
export const rankTeams = <Team extends { id: string; name: string }>(
  teams: Team[],
  students: { teamId: string | null; xp: number }[]
) =>
  rank(
    teams.map((team) => {
      const members = students.filter(({ teamId }) => teamId === team.id)
      return {
        ...team,
        xp: members.reduce((total, { xp }) => total + xp, 0),
        memberCount: members.length
      }
    })
  )
