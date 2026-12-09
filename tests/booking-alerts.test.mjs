import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { createECDH, randomBytes } from "node:crypto";
import { sendBookingWebPush } from "../src/lib/booking-alert-transport.server.ts";
import { bookingAlertPayload, isWebPushEndpoint } from "../src/lib/booking-alerts.ts";

const id = "12345678-1111-2222-3333-0123456789ab";
const booking = {
  id,
  data_agendada: "2030-05-10",
  hora_agendada: "14:30:00",
  status: "agendado",
  nome: "Pessoa de teste",
  telefone: "0000000000",
  placa: "AAA0000",
};
const endpoint = "https://fcm.googleapis.com/fcm/send/ficticio";

test("only official test-browser endpoints are accepted and payload contains no customer details", () => {
  assert.equal(isWebPushEndpoint(endpoint), true);
  assert.equal(isWebPushEndpoint("https://web.push.apple.com/123"), true);
  assert.equal(isWebPushEndpoint("https://fcm.googleapis.com/anything"), false);
  assert.equal(isWebPushEndpoint("https://fcm.googleapis.com.example.com/fcm/send/1"), false);
  assert.equal(isWebPushEndpoint("https://elsewhere.example/fcm/send/1"), false);
  const data = bookingAlertPayload(booking);
  assert.deepEqual(data, {
    type: "booking",
    id,
    date: "2030-05-10",
    time: "14:30",
    confirmed: false,
  });
  assert.equal(bookingAlertPayload({ ...booking, status: "confirmado" }).confirmed, true);
});

test("the exact pilot message is encrypted for an enrolled device", async () => {
  const client = createECDH("prime256v1");
  const sender = createECDH("prime256v1");
  const pub = sender.generateKeys().toString("base64url");
  const keys = {
    p256dh: client.generateKeys().toString("base64url"),
    auth: randomBytes(16).toString("base64url"),
  };
  const body = JSON.stringify(bookingAlertPayload(booking));
  const subscription = { endpoint, expirationTime: null, keys };
  const vapid = {
    subject: "https://example.com",
    publicKey: pub,
    privateKey: sender.getPrivateKey().toString("base64url"),
  };
  const accepted = await sendBookingWebPush(body, subscription, vapid, async (url, request) => {
    assert.equal(url, endpoint);
    const headers = new Headers(request.headers);
    assert.equal(request.method.toUpperCase(), "POST");
    assert.equal(request.redirect, "manual");
    assert.ok(request.signal instanceof AbortSignal);
    assert.equal(headers.get("content-encoding"), "aes128gcm");
    assert.match(headers.get("authorization"), /^vapid /i);
    const wire = Buffer.from(await new Response(request.body).arrayBuffer());
    assert.ok(wire.byteLength > body.length);
    assert.equal(wire.includes(Buffer.from(id)), false);
    return new Response(null, { status: 201 });
  });
  assert.deepEqual(accepted, { outcome: "accepted", status: 201 });

  const calls = [];
  const redirected = await sendBookingWebPush(body, subscription, vapid, async (url, request) => {
    calls.push([url, request.redirect]);
    return new Response(null, { status: 307, headers: { Location: "https://example.com/not-a-provider" } });
  });
  assert.deepEqual(calls, [[endpoint, "manual"]]);
  assert.deepEqual(redirected, { outcome: "redirect", status: 307 });
  const expired = await sendBookingWebPush(body, subscription, vapid, async () => new Response(null, { status: 410 }));
  assert.deepEqual(expired, { outcome: "provider-error", status: 410 });
  const unavailable = await sendBookingWebPush(body, subscription, vapid, async () => { throw new TypeError("offline"); });
  assert.deepEqual(unavailable, { outcome: "network-error" });
});

test("push renders localized copy and only opens the fixed authenticated Agenda route", async () => {
  const handlers = {};
  let options, title;
  const opened = [];
  const self = {
    location: { origin: "https://lavaflow.dev" },
    addEventListener: (event, cb) => {
      handlers[event] = cb;
    },
    registration: {
      showNotification: async (a, b) => {
        title = a;
        options = b;
      },
    },
    clients: { matchAll: async () => [], openWindow: async (url) => opened.push(url) },
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL });
  let task;
  const waitUntil = (promise) => {
    task = promise;
  };
  handlers.push({
    data: {
      json: () => ({
        ...bookingAlertPayload(booking),
        body: "ignore",
        redirect: "https://external.example",
      }),
    },
    waitUntil,
  });
  await task;
  assert.equal(title, "Novo agendamento pra revisar");
  assert.equal(options.body, "Reserva às 14:30. Toque pra abrir a Agenda.");
  assert.equal(options.tag, `reserva-${id}`);
  const url = new URL(options.data.url);
  assert.equal(url.origin, "https://lavaflow.dev");
  assert.equal(url.pathname, "/agendamentos");
  assert.equal(url.searchParams.get("aviso"), id);
  assert.equal(url.searchParams.get("dia"), booking.data_agendada);
  handlers.notificationclick({ notification: { close() {}, data: options.data }, waitUntil });
  await task;
  assert.deepEqual(opened, [url.href]);
  handlers.notificationclick({
    notification: { close() {}, data: { url: "https://external.example" } },
    waitUntil,
  });
  await task;
  assert.equal(opened.length, 1);
});
