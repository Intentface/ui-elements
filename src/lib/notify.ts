/**
 * How a widget tells the reader something went wrong that it cannot show in
 * place (the clipboard refused a copy). The default logs it; a host with a
 * toast system plugs it in once at startup:
 *
 *   import { toast } from 'sonner'
 *   setNotifier({ error: (message) => toast.error(message) })
 */
export interface Notifier {
  error: (message: string) => void
}

let notifier: Notifier = {
  error: (message) => console.warn(message),
}

export function setNotifier(next: Notifier): void {
  notifier = next
}

export function notifyError(message: string): void {
  notifier.error(message)
}
