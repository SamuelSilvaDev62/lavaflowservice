import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, CheckCircle2, RotateCw } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getPilotAdmin } from "@/lib/pilot.functions";
import { PilotAccessInbox } from "@/components/pilot-access-inbox";
import { dateTimeBr } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/admin-piloto")({
  head: () => ({ meta: [{ title: "Piloto · LavaFlow Admin" }, { name: "robots", content: "noindex" }] }),
  component: AdminPiloto,
});

const PRICE_MSG: Record<string, string> = {
  nao_configurado: "Preço do Growth não configurado neste ambiente. Assinaturas ficam indisponíveis.",
  stripe_indisponivel: "Não foi possível consultar a Stripe agora.",
};

function AdminPiloto() {
  const fn = useServerFn(getPilotAdmin);
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["pilot-admin"], queryFn: () => fn() });

  if (isLoading) return <div className="h-64 animate-pulse rounded-3xl bg-muted" role="status" aria-label="Carregando" />;
  if (isError || !data) return (
    <Card><CardContent className="p-6 text-center">
      <p className="font-medium">Não foi possível carregar o painel do piloto.</p>
      <Button variant="outline" className="mt-3 min-h-11" onClick={() => refetch()}><RotateCw className="mr-2 h-4 w-4" />Tentar novamente</Button>
    </CardContent></Card>
  );
  if (!data.allowed) return <Card><CardContent className="p-6 text-center text-sm">Esta área é restrita à equipe do LavaFlow.</CardContent></Card>;

  const gp = data.growthPrice;
  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-display text-2xl font-bold">Piloto · estabelecimentos reais</h1>
        <p className="text-sm text-muted-foreground">A conta de demonstração não entra nestes números.</p>
      </header>

      <Card className={gp.status === "ok" ? "" : "border-destructive/40"}>
        <CardContent className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 p-4 text-sm">
          {gp.status === "ok" ? <CheckCircle2 className="h-5 w-5 text-success" /> : <AlertTriangle className="h-5 w-5 text-destructive" />}
          <div className="min-w-0">
            <p className="font-medium">Preço do Growth na Stripe</p>
            {gp.status === "ok" && <p className="text-muted-foreground">Confere com R$ 99/mês ({gp.priceId}).</p>}
            {gp.status === "divergente" && (
              <p className="text-muted-foreground">
                Divergente de R$ 99/mês: valor {gp.unitAmount != null ? `R$ ${(gp.unitAmount / 100).toFixed(2)}` : "—"}, moeda {gp.currency ?? "—"}, intervalo {gp.interval ?? "—"}, {gp.active === false ? "inativo" : "ativo"}. Assinaturas ficam bloqueadas até corrigir na Stripe.
              </p>
            )}
            {(gp.status === "nao_configurado" || gp.status === "stripe_indisponivel") && <p className="text-muted-foreground">{PRICE_MSG[gp.status]}</p>}
          </div>
        </CardContent>
      </Card>

      <PilotAccessInbox />

      <section aria-label="Estabelecimentos" className="grid gap-3 md:grid-cols-2">
        {data.tenants.length === 0 && <p className="text-sm text-muted-foreground">Nenhum estabelecimento real ainda.</p>}
        {data.tenants.map((t) => (
          <Card key={t.ownerId}><CardContent className="space-y-2 p-4 text-sm">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
              <p className="truncate font-semibold">{t.nome}</p>
              <Badge variant={t.stuckAt === "Em uso" ? "default" : "secondary"}>{t.stuckAt}</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <dt>Configuração</dt><dd className="text-foreground">{t.setupDone}/{t.setupTotal}</dd>
              <dt>1º agendamento</dt><dd className="text-foreground">{t.firstBookingAt ? dateTimeBr(t.firstBookingAt) : "—"}</dd>
              <dt>1ª OS</dt><dd className="text-foreground">{t.firstOrderAt ? dateTimeBr(t.firstOrderAt) : "—"}</dd>
              <dt>Reservas pelo link</dt><dd className="text-foreground">{t.publicBookings}</dd>
              <dt>Dias com uso (7 dias)</dt><dd className="text-foreground">{t.activeDaysLast7}</dd>
            </dl>
          </CardContent></Card>
        ))}
      </section>

      <section aria-label="Relatos">
        <h2 className="mb-2 font-display text-lg font-semibold">Relatos e pesquisas</h2>
        {data.feedback.length === 0 ? <p className="text-sm text-muted-foreground">Nenhum relato recebido ainda.</p> : (
          <ul className="space-y-2">
            {data.feedback.map((f: any) => (
              <li key={f.id}><Card><CardContent className="p-3 text-sm">
                <p className="text-xs text-muted-foreground">{f.nome} · {f.route || "—"} · {dateTimeBr(f.created_at)}</p>
                <p className="mt-1"><Badge variant="outline" className="mr-2">{f.kind === "pesquisa" ? `Nota ${f.score}` : f.kind === "problema" ? "Problema" : "Sugestão"}</Badge>{f.message}</p>
              </CardContent></Card></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
