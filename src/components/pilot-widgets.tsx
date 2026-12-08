import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { MessageSquareWarning, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useEntitlement } from "@/hooks/use-entitlement";
import { trialEndingNotice } from "@/lib/pilot";
import { getPilotSurveyState, submitPilotFeedback } from "@/lib/pilot.functions";

export function TrialEndingBanner() {
  const { entitlement } = useEntitlement();
  const notice = trialEndingNotice(entitlement.trialEndsAt, entitlement.isTrial && !entitlement.isDemo);
  if (!notice) return null;
  return (
    <div role="status" className="mb-4 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-2xl border border-warning/40 bg-warning/10 p-4 text-sm sm:flex sm:items-center">
      <Clock className="mt-0.5 h-4 w-4 shrink-0" />
      <p className="min-w-0 flex-1">
        Seu teste do Growth termina em {notice.daysLeft === 1 ? "1 dia" : `${notice.daysLeft} dias`}. Depois disso a conta volta ao Free: clientes, agenda, fila e OS continuam funcionando; Oportunidades, Campanhas e o Consultor ficam bloqueados.
      </p>
      <Button asChild size="sm" className="col-span-2 min-h-11 sm:col-span-1"><Link to="/planos">Ver planos</Link></Button>
    </div>
  );
}

export function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"problema" | "sugestao">("problema");
  const [message, setMessage] = useState("");
  const route = useRouterState({ select: (s) => s.location.pathname });
  const send = useServerFn(submitPilotFeedback);
  const mut = useMutation({
    mutationFn: () => send({ data: { kind, route, message } }),
    onSuccess: () => { toast.success("Recebemos seu relato. Obrigado!"); setMessage(""); setOpen(false); },
    onError: (e) => toast.error(e.message || "Não foi possível enviar."),
  });
  return (
    <>
      <Button type="button" variant="outline" size="sm" className="min-h-11 gap-2" onClick={() => setOpen(true)}>
        <MessageSquareWarning className="h-4 w-4" /> Relatar problema ou sugestão
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Relatar problema ou sugestão</DialogTitle>
            <DialogDescription>Enviamos junto o nome desta tela para entender onde aconteceu.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Tipo">
            {(["problema", "sugestao"] as const).map((k) => (
              <Button key={k} type="button" role="radio" aria-checked={kind === k} variant={kind === k ? "default" : "outline"} className="min-h-11" onClick={() => setKind(k)}>
                {k === "problema" ? "Problema" : "Sugestão"}
              </Button>
            ))}
          </div>
          <Textarea aria-label="Descrição" maxLength={2000} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="O que aconteceu ou o que poderia melhorar?" />
          <Button className="min-h-11" disabled={message.trim().length < 3 || mut.isPending} onClick={() => mut.mutate()}>
            {mut.isPending ? "Enviando…" : "Enviar"}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function SatisfactionSurvey() {
  const [open, setOpen] = useState(false);
  const getState = useServerFn(getPilotSurveyState);
  const send = useServerFn(submitPilotFeedback);
  const qc = useQueryClient();
  const [comment, setComment] = useState("");
  const { data } = useQuery({ queryKey: ["pilot-survey"], queryFn: () => getState(), staleTime: 10 * 60_000 });
  const mut = useMutation({
    mutationFn: (score: number) => send({ data: { kind: "pesquisa", route: "/pesquisa", message: comment, score } }),
    onSuccess: () => { toast.success("Obrigado pela avaliação!"); qc.setQueryData(["pilot-survey"], { due: false }); },
    onError: (e) => toast.error(e.message || "Não foi possível enviar."),
  });
  const key = data && "storageKey" in data && data.due ? data.storageKey : undefined;
  useEffect(() => {
    if (!key) return;
    try {
      const now = Date.now();
      if (Number(localStorage.getItem(key)) > now) return;
      localStorage.setItem(key, String(now + 30 * 86400000));
      setOpen(true);
    } catch { /* Skip the prompt when the browser cannot remember it. */ }
  }, [key]);
  if (!key || !open) return null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Como foi seu mês com o LavaFlow?</DialogTitle>
          <DialogDescription>De 0 a 10, quanto você recomendaria o LavaFlow a outro lava-rápido? Toque em uma nota para enviar.</DialogDescription>
        </DialogHeader>
      <Textarea aria-label="Comentário opcional" maxLength={2000} rows={2} className="mt-2" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Comentário (opcional)" />
      <div className="mt-3 grid grid-cols-6 gap-1 sm:grid-cols-11">
        {Array.from({ length: 11 }, (_, n) => (
          <Button key={n} type="button" variant="outline" className="min-h-11 px-0" disabled={mut.isPending} onClick={() => mut.mutate(n)}>{n}</Button>
        ))}
      </div>
      <Button variant="ghost" onClick={() => setOpen(false)}>Agora não</Button>
      </DialogContent>
    </Dialog>
  );
}
