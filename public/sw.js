// This worker is deliberately a checked-in public asset. No operational HTML,
// service data, credentials, or private files are saved to Cache Storage.
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.mode !== "navigate") return;
  if (new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(request));
});

self.addEventListener("push", (event) => {
  let data;
  try {
    data = event.data?.json();
  } catch {
    return;
  }
  if (
    data?.type !== "booking" ||
    typeof data.id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.id) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(data.date) ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(data.time)
  )
    return;
  const url = new URL("/agendamentos", self.location.origin);
  url.searchParams.set("dia", data.date);
  url.searchParams.set("aviso", data.id);
  const title =
    data.confirmed === true ? "Novo agendamento confirmado" : "Novo agendamento pra revisar";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: `Reserva às ${data.time}. Toque pra abrir a Agenda.`,
      icon: "/icons/icon-192.png",
      tag: `reserva-${data.id}`,
      data: { url: url.href },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  let url;
  try {
    url = new URL(event.notification.data?.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin || url.pathname !== "/agendamentos") return;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const existing = windows.find((client) => {
        const current = new URL(client.url);
        return (
          current.origin === url.origin &&
          ["/agendamentos", "/dashboard"].includes(current.pathname)
        );
      });
      if (existing) {
        const updated = await existing.navigate(url.href);
        if (updated) {
          await updated.focus();
          return;
        }
      }
      await self.clients.openWindow(url.href);
    })(),
  );
});
