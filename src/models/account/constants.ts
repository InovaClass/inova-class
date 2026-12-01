export const SIGN_IN_METHODS = ['password', 'google'] as const

export type SignInMethod = (typeof SIGN_IN_METHODS)[number]
