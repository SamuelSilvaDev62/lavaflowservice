import { getBookingPublicLinks } from "@/lib/booking-public-links";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Check, ArrowRight, Copy, ExternalLink, AlertTriangle } from "lucide-react";
import { getPilotReadiness, markBookingLinkCopied } from "@/lib/pilot.functions";

/** "Deixe seu lava-rápido pronto": 7 etapas reais, some ao chegar em 100%. */
export function SetupChecklist() {
  const fetchState = useServerFn(getPilotReadiness);
  const markCopied = useServerFn(markBookingLinkCopied);
  const qc = useQueryClient();
  const [tested, setTested] = useState(false);
  const { data } = useQuery({ queryKey: ["pilot-readiness"], queryFn: () => fetchState() });
  const copy = useMutation({
    mutationFn: () => markCopied(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["pilot-readiness"] }),
  });

  if (!data) return null;
  const { steps, linkProblems, slug } = data;
  const completed = steps.filter((s) => s.done).length;
  if (completed === steps.length) return null;
  const pct = Math.round((completed / steps.length) * 100);
  const bookingLink = getBookingPublicLinks(slug);
  const url = bookingLink?.shareUrl;

  async function copyLink() {
    if (!url) return;
    if (linkProblems.length > 0) { setTested(true); toast.warning("Resolva os pontos abaixo antes de enviar o link."); return; }
    try { await navigator.clipboard.writeText(url); } catch { toast.info(url); }
    copy.mutate(undefined, { onSuccess: () => toast.success("Link copiado. Envie para seus clientes."), onError: (e) => toast.error(e.message) });
  }

  return (
    <Card className="border-primary/30">
      <CardContent className="p-5">
        <h2 className="font-display font-semibold">Deixe seu lava-rápido pronto</h2>
        <p className="mt-1 text-xs text-muted-foreground">{completed} de {steps.length} etapas · {pct}%</p>
        <Progress value={pct} className="my-4 h-2" aria-label="Progresso da configuração" />
        <ul className="space-y-1">
          {steps.map((s) => (
            <li key={s.id}>
              <Link to={s.to} className="grid min-h-11 grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-md px-3 py-2 transition hover:bg-accent">
                <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-content-center rounded-full ${s.done ? "bg-success text-success-foreground" : "border-2 border-muted-foreground/30"}`}>
                  {s.done && <Check className="h-3 w-3" />}
                </span>
                <span className="min-w-0">
                  <span className={`block text-sm ${s.done ? "text-muted-foreground line-through" : "font-medium"}`}>{s.label}</span>
                  {!s.done && <span className="mt-0.5 block text-xs text-muted-foreground">{s.hint}</span>}
                </span>
                {!s.done && <ArrowRight className="mt-1 h-3 w-3 shrink-0 text-muted-foreground" />}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <Button variant="outline" className="min-h-11" disabled={!url} onClick={() => { setTested(true); if (bookingLink) window.open(bookingLink.path, "_blank", "noopener"); }}>
            <ExternalLink className="mr-2 h-4 w-4" /> Testar meu link
          </Button>
          <Button className="min-h-11" disabled={!url || copy.isPending} onClick={copyLink}>
            <Copy className="mr-2 h-4 w-4" /> Copiar link de agendamento
          </Button>
        </div>
        {(tested || !url) && linkProblems.length > 0 && (
          <div role="alert" className="mt-3 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
            <p className="flex items-center gap-2 font-medium"><AlertTriangle className="h-4 w-4 shrink-0" /> Seu cliente ainda não consegue reservar:</p>
            <ul className="mt-1 list-disc pl-6 text-xs">{linkProblems.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        )}
        {tested && linkProblems.length === 0 && <p className="mt-3 text-xs text-success">Link pronto: serviços e horários disponíveis para reserva.</p>}
      </CardContent>
    </Card>
  );
}
