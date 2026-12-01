import { formError, formSuccess } from '@/entry/form-action'
import { googleLinkErrorFromCode } from '@/models/account/errors'

export const signInMethodsNoticeFrom = (
  { error, origem, google }: Record<string, string | string[] | undefined>,
  { isGoogleConnected }: { isGoogleConnected: boolean }
) => {
  if (origem === 'google' && typeof error === 'string') {
    return formError(googleLinkErrorFromCode(error))
  }
  // The param stays in the URL, so a reload after disconnecting would bring the notice back
  if (google === 'conectado' && isGoogleConnected) {
    return formSuccess(
      'Google conectado. Agora você também pode entrar com ele.'
    )
  }
}
