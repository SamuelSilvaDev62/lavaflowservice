import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useSyncExternalStore } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { consultarAcompanhamento } from "@/lib/tracking.functions";

export const Route = createFileRoute("/acompanhar/$slug")({
  component: Tracking,
  head: () => ({ meta: [{ title: "Acompanhar meu serviço | LavaFlow" }, { name: "robots", content: "noindex,nofollow" }, { name: "referrer", content: "no-referrer" }] }),
});

const stages = [
  ["confirmado", "Agendamento confirmado"], ["recebido", "Recebido"],
  ["lavagem", "Em lavagem"], ["pronto", "Pronto para retirada"], ["entregue", "Entregue"],
];
const labels: Record<string,string> = {
  ...Object.fromEntries(stages), solicitado: "Aguardando confirmação do agendamento",
  cancelado: "Agendamento cancelado", ausente: "Não comparecimento registrado",
  concluido: "Agendamento concluído", em_andamento: "Agendamento em andamento",
};
function subscribe(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}
function Tracking() {
  const { slug } = Route.useParams();
  const token = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");
  const read = useServerFn(consultarAcompanhamento);
  const valid = /^[A-Za-z0-9_-]{43}$/.test(token);
  const q = useQuery({
    queryKey: ["acompanhamento", slug, token], queryFn: () => read({ data: { slug, token } }),
    enabled: (query) => valid && query.state.data !== null,
    staleTime: 0, gcTime: 0, retry: 1, refetchInterval: 10000, refetchOnWindowFocus: true,
  });
  const status = q.data;
  const title = !valid ? "Link indisponível" : q.isError ? "Não foi possível atualizar o acompanhamento" :
    q.isPending ? "Consultando atendimento…" : status ? labels[status] : "Link indisponível";
  return <main className="mx-auto min-h-dvh max-w-md space-y-5 bg-background p-4 pt-10">
    <h1 className="font-display text-2xl font-bold">Acompanhar meu serviço</h1>
    <Card><CardContent className="space-y-5 p-5">
      <p role="status" className="text-lg font-semibold">{title}</p>
      {q.isError && <button onClick={() => q.refetch()} className="text-primary underline">Tentar novamente</button>}
      {!q.isError && status && !["cancelado","ausente","concluido"].includes(status) && <ol className="space-y-4 border-l pl-5">
        {stages.map(([key, label]) => <li key={key} aria-current={key === status ? "step" : undefined}
          className={key === status ? "font-bold text-primary" : "text-muted-foreground"}>{label}</li>)}
      </ol>}
    </CardContent></Card>
  </main>;
}
