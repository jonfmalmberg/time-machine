/* Shows a sign when a friend has written, and opens the conversation when it is tapped. That is all it does: it keeps no files and answers
   no requests, so the site is always the newest one. */
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('push', e => {
  let m = {};
  try {
    m = e.data.json();
  } catch (x) {}
  e.waitUntil(
    (async () => {
      await registration.showNotification(m.t || 'World Music Time Machine', {
        body: m.b || 'A friend has written to you.',
        icon: '/icon-192.png',
        tag: m.g || 'friend', // a second one from the same friend takes the place of the first
        renotify: true,
        data: { to: m.u || '/friends' },
      });
      const L = await registration.getNotifications();
      await navigator.setAppBadge?.(L.length || 1).catch(() => {});
    })(),
  );
});
addEventListener('notificationclick', e => {
  const to = new URL(e.notification.data?.to || '/friends', location.origin).href;
  e.notification.close();
  e.waitUntil(
    (async () => {
      const [c] = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (!c) return clients.openWindow(to);
      await c.focus().catch(() => {});
      c.postMessage({ go: to }); // the page changes its screen itself, so that music goes on
    })(),
  );
});
