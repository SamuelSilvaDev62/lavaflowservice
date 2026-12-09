import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { dateTimeBr } from "@/lib/format";
import { listPilotAccessRequests, markPilotInviteSent } from "@/lib/pilot-access.functions";

const inboxKey = ["pilot-access-requests"] as const;

export function PilotAccessInbox() {
  const list = useServerFn(listPilotAccessRequests);
  const mark = useServerFn(markPilotInviteSent);
  const queryClient = useQueryClient();
  const inbox = useQuery({ queryKey: inboxKey, queryFn: () => list() });
  const decision = useMutation({
    mutationFn: (id: string) => mark({ data: { id } }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: inboxKey }); toast.success("Envio do convite registrado."); },
    onError: () => toast.error("Não foi possível registrar o convite."),
  });

  return (
    <section aria-label="Solicitações de acesso" className="space-y-3">
      <div>
        <h2 className="font-display text-lg font-semibold">Solicitações de acesso</h2>
        <p className="text-sm text-muted-foreground">Depois de avaliar a loja, envie o convite pelo Lovable em Mais → Usuários → Adicionar usuário → Enviar convite. Registre o envio só depois.</p>
      </div>
      {inbox.isPending && <p role="status" className="text-sm text-muted-foreground">Carregando solicitações…</p>}
      {inbox.isError && <Button variant="outline" onClick={() => inbox.refetch()}>Recarregar solicitações</Button>}
      {inbox.data?.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma solicitação pendente.</p>}
      {inbox.data?.map((item) => (
        <Card key={item.id}><CardContent className="space-y-2 p-3 text-sm">
          <div className="min-w-0 break-words">
            <p className="font-semibold">{item.shop}</p>
            <p className="text-muted-foreground">{item.name} · {item.email} · {dateTimeBr(item.created_at)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={async () => {
              try { await navigator.clipboard.writeText(item.email); toast.success("E-mail copiado."); }
              catch { toast.error("Não foi possível copiar. Selecione o e-mail acima."); }
            }}>Copiar e-mail</Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="outline" disabled={decision.isPending}>Marcar como enviado</Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Você já enviou o convite?</AlertDialogTitle>
                  <AlertDialogDescription>Isso só registra que o convite foi enviado para {item.email}. Não envia e-mail nem cria uma conta.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Voltar</AlertDialogCancel>
                  <AlertDialogAction onClick={() => decision.mutate(item.id)}>Registrar envio</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CardContent></Card>
      ))}
    </section>
  );
}
