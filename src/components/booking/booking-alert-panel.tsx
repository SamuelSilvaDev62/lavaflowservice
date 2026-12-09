import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bell, BellOff } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BOOKING_ALERT_QUERY_KEY } from "@/lib/booking-alerts";
import {
  getBookingAlerts,
  removeBookingPushDevice,
  saveBookingPushDevice,
} from "@/lib/booking-alerts.functions";
import { dateBr } from "@/lib/format";

function decodeAppServerKey(key: string) {
  const base64 = (key + "=".repeat((4 - (key.length % 4)) % 4))
    .replaceAll("-", "+")
    .replaceAll("_", "/");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

export function BookingAlertPanel() {
  const getAlerts = useServerFn(getBookingAlerts);
  const saveDevice = useServerFn(saveBookingPushDevice);
  const removeDevice = useServerFn(removeBookingPushDevice);
  const query = useQuery({
    queryKey: BOOKING_ALERT_QUERY_KEY,
    queryFn: () => getAlerts(),
    refetchInterval: (query) => (query.state.data ? 20_000 : false),
    retry: false,
  });
  const alerts = query.data;
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  useEffect(() => {
    if (!alerts?.publicKey || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    let active = true;
    void navigator.serviceWorker.ready
      .then(async (reg) => {
        const current = await reg.pushManager.getSubscription();
        if (active) {
          setRegistration(reg);
          setSubscription(current);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [alerts?.publicKey]);

  if (!alerts) return null;

  async function toggle() {
    if (!registration || !alerts?.publicKey) return;
    setBusy(true);
    setMessage(undefined);
    try {
      if (subscription) {
        await removeDevice({ data: { endpoint: subscription.endpoint } });
        await subscription.unsubscribe();
        setSubscription(null);
        setMessage("Notificações desativadas neste aparelho.");
        return;
      }
      if ("Notification" in window && Notification.permission === "denied") {
        setMessage("As notificações estão bloqueadas. Libere nas configurações do navegador.");
        return;
      }
      const created = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeAppServerKey(alerts.publicKey),
      });
      try {
        const keys = created.toJSON().keys;
        await saveDevice({
          data: { endpoint: created.endpoint, p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" },
        });
      } catch (error) {
        await created.unsubscribe().catch(() => {});
        throw error;
      }
      setSubscription(created);
      setMessage("Você receberá avisos de novas reservas neste aparelho.");
    } catch {
      setMessage(
        "Não consegui ativar ou desativar neste aparelho. As reservas continuam aparecendo aqui.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="mb-4">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Bell className="h-4 w-4 text-primary" aria-hidden />
          <h2 className="font-semibold">Novos agendamentos online</h2>
          <span
            className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums"
            aria-live="polite"
          >
            {alerts.total}
          </span>
        </div>
        {alerts.bookings.length ? (
          <ul className="divide-y">
            {alerts.bookings.map((a) => (
              <li key={a.id}>
                <Link
                  to="/agendamentos"
                  search={{ aviso: a.id, dia: a.dia }}
                  className="flex min-h-11 flex-wrap items-center justify-between gap-1 rounded-sm px-1 text-sm hover:bg-muted"
                >
                  <span className="font-medium">
                    {dateBr(a.dia)} às {a.hora.slice(0, 5)}
                  </span>
                  <span className="text-muted-foreground">
                    {a.status === "confirmado" ? "Confirmado" : "Revisar reserva"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhuma reserva nova pra revisar.</p>
        )}
        {alerts.publicKey &&
          (registration ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => void toggle()}
            >
              {subscription ? (
                <BellOff className="mr-1 h-4 w-4" />
              ) : (
                <Bell className="mr-1 h-4 w-4" />
              )}
              {subscription ? "Desativar neste aparelho" : "Ativar notificações"}
            </Button>
          ) : (
            <p className="text-xs text-muted-foreground">
              No Android, abra no Chrome. No iPhone, abra o LavaFlow pelo ícone na tela inicial.
            </p>
          ))}
        {message && (
          <p role="status" className="text-sm text-muted-foreground">
            {message}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
