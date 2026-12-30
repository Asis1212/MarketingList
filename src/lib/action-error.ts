import { isRedirectError } from 'next/dist/client/components/redirect-error'

export { isRedirectError }

/**
 * Classifies an error thrown by a Server Action call into a user-facing Hebrew message.
 *
 * Next.js strips the real server-side error from the client for security.
 * TypeError means the HTTP request itself failed (network down / server unreachable).
 * Any other Error means the server received the request but threw an unhandled exception.
 */
export function getActionErrorMessage(e: unknown): string {
  if (e instanceof TypeError) {
    return 'אין חיבור לשרת. בדוק את החיבור לאינטרנט ונסה שוב.'
  }
  return 'שגיאת שרת. נסה שוב מאוחר יותר.'
}
