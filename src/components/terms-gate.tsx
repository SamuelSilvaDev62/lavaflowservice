import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { TERMS_VERSION } from "@/lib/legal";

async function currentTerms(accept: boolean) {
  const { data, error } = await supabase.rpc("lavaflow_current_terms", {
    p_version: TERMS_VERSION,
    p_accept: accept,
  });
  if (error) throw error;
  return data === true;
}

export function TermsGate({ userId, children }: { userId: string; children: ReactNode }) {
  const [checked, setChecked] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);
  const navigate = useNavigate();
  const cache = useQueryClient();
  const queryKey = ["legal-terms", userId, TERMS_VERSION] as const;
  const status = useQuery({
    queryKey,
    queryFn: () => currentTerms(false),
    staleTime: Infinity,
    retry: false,
  });
  const accept = useMutation({
    mutationFn: async () => {
      if (!checked || !(await currentTerms(true))) throw new Error("Aceite não registrado");
    },
    onSuccess: () => cache.setQueryData(queryKey, true),
  });

  async function leave() {
    setSigningOut(true);
    setSignOutError(false);
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
      cache.removeQueries({ queryKey });
      await navigate({ to: "/auth", replace: true });
    } catch {
      setSignOutError(true);
    } finally {
      setSigningOut(false);
    }
  }

  if (status.data === true) return children;
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 px-5 py-10">
      <h1 className="text-2xl font-bold">Antes de abrir o LavaFlow</h1>
      {status.isPending && <p role="status">Conferindo o aceite dos Termos de Uso…</p>}
      {status.isError && <>
        <p role="alert">Não foi possível conferir os termos. Tente novamente.</p>
        <Button type="button" variant="outline" disabled={status.isFetching} onClick={() => void status.refetch()}>Tentar novamente</Button>
      </>}
      {status.isSuccess && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (checked) accept.mutate(); }}>
          <p>Leia os <Link to="/termos-de-uso" className="underline" target="_blank" rel="noopener noreferrer">Termos de Uso</Link> e conheça a <Link to="/politica-de-privacidade" className="underline" target="_blank" rel="noopener noreferrer">Política de Privacidade</Link>. Os links abrem em outra aba.</p>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" required checked={checked} disabled={accept.isPending} onChange={(e) => setChecked(e.target.checked)} className="size-4 shrink-0 accent-primary" />
            <span>Li e aceito os Termos de Uso.</span>
          </label>
          {accept.isError && <p role="alert">Não foi possível registrar o aceite. Tente novamente. Se os termos mudaram, recarregue a página.</p>}
          <Button type="submit" className="w-full" disabled={!checked || accept.isPending || signingOut}>
            {accept.isPending ? "Registrando…" : "Aceitar e continuar"}
          </Button>
        </form>
      )}
      {signOutError && <p role="alert">Não foi possível sair. Tente novamente.</p>}
      <Button type="button" variant="ghost" disabled={accept.isPending || signingOut} onClick={() => void leave()}>Sair sem aceitar</Button>
    </main>
  );
}
