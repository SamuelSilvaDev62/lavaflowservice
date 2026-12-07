import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFeature } from "@/hooks/use-entitlement";
import { getCompanyReviewLink, saveDigitalPresence } from "@/lib/digital-presence.functions";
import { isGoogleReference } from "@/lib/digital-presence";
import { getEmpresa } from "@/lib/lavaflow.functions";

export function GoogleReviewLink() {
  const { allowed } = useFeature("oportunidades");
  const company = useServerFn(getEmpresa);
  const { data } = useQuery({ queryKey: ["empresa"], queryFn: () => company() });
  return allowed && data?.ownerId ? <ReviewLinkForm key={data.ownerId} ownerId={data.ownerId} /> : null;
}

function ReviewLinkForm({ ownerId }: { ownerId: string }) {
  const load = useServerFn(getCompanyReviewLink);
  const save = useServerFn(saveDigitalPresence);
  const qc = useQueryClient();
  const key = ["company-google-review-link", ownerId];
  const query = useQuery({ queryKey: key, queryFn: () => load() });
  const [draft, setDraft] = useState<string | null>(null);
  const saved = query.data?.reviewUrl ?? "";
  const value = draft ?? saved;
  const url = value.trim();
  const invalid = !isGoogleReference(url);
  const mutation = useMutation({
    mutationFn: (reviewUrl: string) => save({ data: { reviewUrl } }),
    onSuccess: (_result, reviewUrl) => {
      qc.setQueryData(key, { reviewUrl });
      setDraft(null);
      void qc.invalidateQueries({ queryKey: ["digital-presence"] });
      toast.success(reviewUrl ? "Link de avaliações salvo." : "Link de avaliações removido.");
    },
    onError: () => toast.error("Não foi possível salvar o link de avaliações."),
  });

  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <h3 className="font-display text-lg font-semibold">Avaliações no Google</h3>
        <p id="empresa-google-review-help" className="text-sm text-muted-foreground">
          Opcional. Com este link, o aviso manual de veículo pronto pode convidar o cliente a avaliar a loja.
          Sem link, o aviso funciona normalmente.
        </p>
        {query.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">Carregando link…</p>
        ) : query.isError ? (
          <div className="space-y-2">
            <p role="alert" className="text-sm">Não foi possível carregar o link salvo.</p>
            <Button type="button" variant="outline" onClick={() => void query.refetch()}>
              Tentar novamente
            </Button>
          </div>
        ) : (
          <form className="space-y-2" onSubmit={(event) => {
            event.preventDefault();
            if (!invalid && url !== saved && !mutation.isPending) mutation.mutate(url);
          }}>
            <Label htmlFor="empresa-google-review">Link de avaliações</Label>
            <Input
              id="empresa-google-review"
              value={value}
              disabled={mutation.isPending}
              aria-invalid={invalid}
              aria-describedby={invalid ? "empresa-google-review-help empresa-google-review-error" : "empresa-google-review-help"}
              autoComplete="off"
              inputMode="url"
              placeholder="https://g.page/r/…/review"
              maxLength={500}
              onChange={(event) => setDraft(event.target.value)}
            />
            {invalid && <p id="empresa-google-review-error" className="text-sm text-destructive">Cole um link HTTPS de avaliações do Google.</p>}
            <Button type="submit" size="sm" disabled={invalid || url === saved || mutation.isPending}>
              {mutation.isPending ? "Salvando…" : "Salvar link"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
