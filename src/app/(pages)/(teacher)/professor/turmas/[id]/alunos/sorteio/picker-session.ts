export type PickerSession = {
  skipPicked: boolean
  pickedIds: string[]
}

const DEFAULT_SESSION = JSON.stringify({
  skipPicked: true,
  pickedIds: []
} satisfies PickerSession)

const storageKeyOf = (classId: string) => `inova-class:picker:${classId}`

const listeners = new Set<() => void>()
// Keeps the session for this tab when the browser blocks the storage (private mode, blocked site
// data, a full quota), as the sound preference does
const inMemory = new Map<string, string>()
const failedWrites = new Set<string>()

// A string, so useSyncExternalStore gets the same snapshot until the session changes
export const readPickerSession = (classId: string) => {
  if (failedWrites.has(classId)) return inMemory.get(classId) ?? DEFAULT_SESSION
  try {
    return sessionStorage.getItem(storageKeyOf(classId)) ?? DEFAULT_SESSION
  } catch {
    return inMemory.get(classId) ?? DEFAULT_SESSION
  }
}

export const defaultPickerSession = () => DEFAULT_SESSION

export const parsePickerSession = (raw: string): PickerSession => {
  try {
    const { skipPicked, pickedIds } = JSON.parse(raw) as PickerSession
    return {
      skipPicked: skipPicked !== false,
      pickedIds: Array.isArray(pickedIds)
        ? pickedIds.filter((id) => typeof id === 'string')
        : []
    }
  } catch {
    return JSON.parse(DEFAULT_SESSION) as PickerSession
  }
}

export const writePickerSession = (classId: string, session: PickerSession) => {
  const raw = JSON.stringify(session)
  inMemory.set(classId, raw)
  try {
    sessionStorage.setItem(storageKeyOf(classId), raw)
    failedWrites.delete(classId)
  } catch {
    failedWrites.add(classId)
  }
  for (const listener of listeners) listener()
}

export const subscribeToPickerSession = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
