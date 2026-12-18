/** S-04: browser notifications. In the product the extension sends them; here the page does, after permission. */
export type NotifyPermission = 'default' | 'granted' | 'denied' | 'unsupported';

export function permission(): NotifyPermission {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission as NotifyPermission;
}

export async function requestPermission(): Promise<NotifyPermission> {
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    return (await Notification.requestPermission()) as NotifyPermission;
  } catch {
    return 'denied';
  }
}

/** `path`: where a click on it leads in Callback. */
export function notify(title: string, body: string, path?: string): boolean {
  if (permission() !== 'granted') return false;
  try {
    const n = new Notification(title, { body, tag: path ?? 'callback' });
    if (path) n.onclick = () => { window.focus(); location.hash = `#${path}`; n.close(); };
    return true;
  } catch {
    return false;
  }
}
