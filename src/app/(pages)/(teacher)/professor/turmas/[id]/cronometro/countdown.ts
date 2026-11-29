export const TIMER_PRESETS_IN_MINUTES = [1, 3, 5, 10] as const

export const TIMER_MAX_MINUTES = 99

export const minutesToMs = (minutes: number) => minutes * 60_000

// Rounded up, so the display reaches 00:00 only when the time is over
export const formatRemaining = (remainingMs: number) => {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

// Spoken as words, since a screen reader may read "05:00" as a time of day
export const describeRemaining = (remainingMs: number) => {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  const parts = [
    minutes > 0 && (minutes === 1 ? '1 minuto' : `${minutes} minutos`),
    seconds > 0 && (seconds === 1 ? '1 segundo' : `${seconds} segundos`)
  ].filter(Boolean)
  return parts.length > 0 ? parts.join(' e ') : '0 segundos'
}

export const parseMinutes = (value: string) => {
  const trimmed = value.trim()
  if (!/^\d+$/.test(trimmed)) return
  const minutes = Number(trimmed)
  return minutes >= 1 && minutes <= TIMER_MAX_MINUTES ? minutes : undefined
}
