export type NotifyPermission = 'default' | 'granted' | 'denied' | 'unsupported';

export function permission(): NotifyPermission {
  if (typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestPermission(): Promise<NotifyPermission> {
  if (typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
}

export function notify(title: string, body: string, path?: string): boolean {
  if (permission() !== 'granted') {
    return false;
  }
  try {
    const n = new Notification(title, { body, tag: path ?? 'callback' });
    if (path) {
      n.addEventListener('click', () => {
        window.focus();
        location.hash = `#${path}`;
        n.close();
      });
    }
    return true;
  } catch {
    return false;
  }
}
