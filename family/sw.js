/* عائلة عادل service worker v22:
   wakes the closed tablet/iPhone page on Web Push, keeps the red
   badge count in a STABLE state cache (v19 kept it in the versioned
   cache, so every update wiped the count), rings calls with a
   persistent notification + answer/decline, re-subscribes when the
   browser rotates the subscription, and reports its state to the
   in-page diagnostics. */
const C = 'adel-family-v22';
const STATE = 'adel-family-state';
async function stateGet(key) {
  try {
    const c = await caches.open(STATE);
    const r = await c.match(key);
    return r ? await r.text() : null;
  } catch (_) { return null; }
}
async function statePut(key, value) {
  try {
    const c = await caches.open(STATE);
    await c.put(key, new Response(String(value)));
  } catch (_) {}
}
async function badgeCount() {
  const v = await stateGet('badge-count');
  return v ? parseInt(v, 10) || 0 : 0;
}
async function setBadge(n) {
  n = Math.max(0, n | 0);
  await statePut('badge-count', n);
  var supported = !!(self.navigator && navigator.setAppBadge);
  var okBadge = false;
  try {
    if (supported) {
      if (n > 0) await navigator.setAppBadge(n);
      else if (navigator.clearAppBadge) await navigator.clearAppBadge();
      okBadge = true;
    }
  } catch (_) {}
  await statePut('badge-state', JSON.stringify(
    {supported: supported, ok: okBadge, count: n, at: Date.now()}));
  return n;
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(C)
    .then(c => c.addAll(['.', 'index.html', 'icon.png', 'icon-192.png',
                         'manifest.json']))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks
      .filter(k => k.indexOf('adel-family-v') === 0 && k !== C)
      .map(k => caches.delete(k))))
    .then(() => self.clients.claim())
    .then(async () => { await setBadge(await badgeCount()); }));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  let url;
  try { url = new URL(e.request.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('version.json') >= 0) return; /* never cache */
  e.respondWith(fetch(e.request).then(r => {
    if (r && r.ok) {
      const cp = r.clone();
      caches.open(C).then(c => c.put(e.request, cp)).catch(() => {});
    }
    return r;
  }).catch(async () => {
    const hit = await caches.match(e.request);
    if (hit) return hit;
    if (e.request.mode === 'navigate') {
      const idx = await caches.match('index.html');
      if (idx) return idx;
    }
    throw new Error('offline');
  }));
});
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) {}
  e.waitUntil((async () => {
    const tickle = !d.kind;
    const isCall = d.kind === 'call';
    let n = await badgeCount();
    if (d.kind === 'msg' || tickle) { n += 1; await setBadge(n); }
    else if (isCall && n < 1) { n = 1; await setBadge(n); }
    await statePut('last-push', JSON.stringify({
      at: Date.now(), kind: d.kind || 'tickle',
      title: d.title || '', conv: d.conv || '', callId: d.callId || ''}));
    const body = (d.body || (tickle
      ? '📞 مكالمة أو رسالة من العائلة — افتح عائلة عادل'
      : 'رسالة جديدة')) +
      (n > 0 ? ' — 🔴 ' + n + ' غير مقروءة' : '');
    /* v22 (Hanin tablet): notification must NOT flash and vanish
       silently. Always persistent until opened/answered, always
       renotify + silent:false + strong vibration, a FRESH tag for
       every ring repeat so Android re-alerts instead of silently
       replacing, and the unread count in the title itself so the
       number is visible even if the launcher draws no badge. */
    const title = (n > 0 && !isCall ? '🔴 ' + n + ' — ' : '') +
      (d.title || '👨‍👩‍👧‍👦 عائلة عادل');
    await self.registration.showNotification(title, {
        body: body, icon: 'icon.png', badge: 'icon.png',
        tag: isCall ? ('adel-family-call-' + (d.callId || '') + '-' +
                       Date.now())
                    : ('adel-family-msg-' + Date.now()),
        renotify: true, silent: false, dir: 'rtl', lang: 'ar',
        timestamp: Date.now(),
        requireInteraction: true,
        vibrate: (isCall || tickle)
          ? [800, 250, 800, 250, 800, 250, 800, 250, 800]
          : [350, 150, 350, 150, 500],
        actions: isCall ? [{action: 'answer', title: '📞 رد'},
                           {action: 'decline', title: '📵 رفض'}] : [],
        data: {conv: d.conv || '', kind: d.kind || 'msg',
               callId: d.callId || '', from: d.from || '',
               video: !!d.video}
      });
  })());
});
self.addEventListener('periodicsync', e => {
  /* wake-up check only: record it; real alerts arrive by Push */
  e.waitUntil(statePut('last-periodic-sync', String(Date.now())));
});
self.addEventListener('pushsubscriptionchange', e => {
  /* Browser rotated/expired the subscription: re-subscribe with the
     same key at once and tell any open page to publish the new one
     to the family room (the page also re-checks on every open). */
  e.waitUntil((async () => {
    try {
      const key = (e.oldSubscription && e.oldSubscription.options &&
                   e.oldSubscription.options.applicationServerKey) || null;
      const sub = await self.registration.pushManager.subscribe({
        userVisibleOnly: true, applicationServerKey: key});
      await statePut('last-sub-change', JSON.stringify({
        at: Date.now(), endpoint: sub && sub.endpoint || ''}));
    } catch (err) {
      await statePut('last-error', 'pushsubscriptionchange: ' +
        ((err && err.name) || err));
    }
    try {
      const cs = await clients.matchAll(
        {type: 'window', includeUncontrolled: true});
      cs.forEach(c => c.postMessage({type: 'pushSubChanged'}));
    } catch (_) {}
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (self.registration.getNotifications) {
    self.registration.getNotifications().then(ns => ns.forEach(x => {
      if (x.tag && x.tag.indexOf('adel-family-') === 0) x.close();
    })).catch(() => {});
  }
  const d = e.notification.data || {};
  const conv = d.conv || '';
  const action = e.action || '';
  let url = './';
  if (d.kind === 'call' && d.callId) {
    url = './?callId=' + encodeURIComponent(d.callId) +
      '&conv=' + encodeURIComponent(conv) +
      '&from=' + encodeURIComponent(d.from || '') +
      '&video=' + (d.video ? '1' : '0') +
      '&action=' + (action === 'decline' ? 'decline' : 'answer');
  } else if (conv) {
    url = './?conv=' + encodeURIComponent(conv);
  }
  e.waitUntil((async () => {
    if (d.kind !== 'call') await setBadge(0);
    const cs = await clients.matchAll(
      {type: 'window', includeUncontrolled: true});
    for (const c of cs) {
      if ('focus' in c) {
        await c.focus();
        c.postMessage({type: 'notifyClick', conv: conv,
          kind: d.kind || 'msg', callId: d.callId || '',
          from: d.from || '', video: !!d.video,
          action: action === 'decline' ? 'decline'
                : (d.kind === 'call' ? 'answer' : '')});
        return;
      }
    }
    if (clients.openWindow) return clients.openWindow(url);
  })());
});
self.addEventListener('message', e => {
  const d = e.data || {};
  if (d.type === 'badge') e.waitUntil(setBadge(d.count || 0));
  if (d.type === 'SKIP_WAITING') self.skipWaiting();
  if (d.type === 'closeCall' && self.registration.getNotifications) {
    e.waitUntil(self.registration.getNotifications()
      .then(ns => ns.forEach(n => {
        if (n.tag && n.tag.indexOf('adel-family-call-') === 0) n.close();
      })).catch(() => {}));
  }
  if (d.type === 'testNotify') {
    /* v22 sound test: a real system notification now, persistent,
       silent:false, strong vibration, badge 3 — so Adel/Hanin can
       HEAR whether the tablet notification sound is on. */
    e.waitUntil((async () => {
      await setBadge(3);
      await self.registration.showNotification(
        '🔴 3 — 🔊 اختبار صوت إشعار عائلة عادل', {
          body: 'سمعت صوت الإشعار؟ إن لم تسمعه فصوت إشعارات التابلت ' +
                'صامت — ارفعه من إعدادات التابلت ← الإشعارات',
          icon: 'icon.png', badge: 'icon.png',
          tag: 'adel-family-test-' + Date.now(),
          renotify: true, silent: false, dir: 'rtl', lang: 'ar',
          timestamp: Date.now(), requireInteraction: true,
          vibrate: [500, 200, 500, 200, 700],
          data: {conv: '', kind: 'msg', callId: '', from: ''}
        });
    })());
  }
  if (d.type === 'getState') {
    e.waitUntil((async () => {
      let lastPush = null;
      try { lastPush = JSON.parse(await stateGet('last-push') || 'null'); }
      catch (_) {}
      let badgeState = null;
      try { badgeState = JSON.parse(
        await stateGet('badge-state') || 'null'); } catch (_) {}
      const reply = {type: 'state', badge: await badgeCount(),
        badgeSupported: !!(self.navigator && navigator.setAppBadge),
        badgeState: badgeState,
        lastPush: lastPush,
        lastError: await stateGet('last-error'),
        version: '22'};
      if (e.ports && e.ports[0]) e.ports[0].postMessage(reply);
      else if (e.source) e.source.postMessage(reply);
    })());
  }
});
