import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { requestPilotAccess } from "@/lib/pilot-access.functions";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Car, TrendingUp, Sparkles, Users } from "lucide-react";

export const Route = createFileRoute("/auth")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { acesso?: "solicitar" } =>
    search.acesso === "solicitar" ? { acesso: "solicitar" } : {},
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { acesso } = Route.useSearch();
  const [showForgot, setShowForgot] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  async function signInGoogle() {
    setLoading(true);
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/dashboard" });
    if (result.error) { toast.error("Não foi possível entrar com Google. Se ainda não tem conta, solicite acesso ao piloto."); setLoading(false); return; }
    if (!result.redirected) navigate({ to: "/dashboard", replace: true });
  }

  async function signInEmail(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return toast.error(error.message);
    navigate({ to: "/dashboard", replace: true });
  }

  async function requestPasswordReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + "/reset-password",
    });
    setLoading(false);
    if (error) return toast.error(error.message);
    setResetSent(true);
    toast.success("Verifique seu e-mail para redefinir a senha.");
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Lado esquerdo — pitch */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-primary via-primary to-primary/70 text-primary-foreground">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-lg bg-white/15 grid place-content-center">
            <Car className="h-5 w-5" />
          </div>
          <span className="font-display text-xl font-bold">LavaFlow</span>
        </div>
        <div className="space-y-6 max-w-md">
          <h1 className="font-display text-4xl font-bold leading-tight">
            O sistema que aumenta o faturamento do seu lava-rápido.
          </h1>
          <p className="text-primary-foreground/85 text-lg">
            Organize clientes, agenda, ordens de serviço, fila e equipe em um só lugar.
            As novas lojas entram no piloto por convite.
          </p>
          <ul className="space-y-3 text-sm">
            <li className="flex gap-3"><Users className="h-5 w-5 shrink-0" /> Free organiza sua operação do dia</li>
            <li className="flex gap-3"><Sparkles className="h-5 w-5 shrink-0" /> Growth (opcional, R$ 99/mês) encontra oportunidades nos seus dados</li>
            <li className="flex gap-3"><TrendingUp className="h-5 w-5 shrink-0" /> Você decide quando evoluir — nada é ativado no cadastro</li>
          </ul>
        </div>
        <p className="text-xs text-primary-foreground/70">© LavaFlow · feito para crescer com você</p>
      </div>

      {/* Lado direito — form */}
      <div className="flex flex-col items-center justify-center p-6 lg:p-12">
        <div className="lg:hidden flex items-center gap-2 mb-8">
          <div className="h-9 w-9 rounded-lg bg-primary grid place-content-center">
            <Car className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-display text-xl font-bold">Lava<span className="text-primary">Flow</span></span>
        </div>
        <Card className="w-full max-w-md">
          <CardContent className="pt-6">
            <h2 className="font-display text-2xl font-bold mb-1">Entrar</h2>
            <p className="text-sm text-muted-foreground mb-6">Acesse seu painel de crescimento.</p>

            <Button onClick={signInGoogle} disabled={loading} variant="outline" className="w-full mb-4">
              <svg className="h-4 w-4 mr-2" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
              Entrar com Google
            </Button>

            <div className="relative my-4"><div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div><div className="relative flex justify-center text-xs"><span className="bg-card px-2 text-muted-foreground">ou com email</span></div></div>

            <Tabs defaultValue={acesso === "solicitar" ? "request" : "signin"} onValueChange={(value) => { if (value !== "signin") { setShowForgot(false); setResetSent(false); } }}>
              <TabsList className="grid grid-cols-2 mb-4">
                <TabsTrigger value="signin">Entrar</TabsTrigger>
                <TabsTrigger value="request">Solicitar acesso</TabsTrigger>
              </TabsList>
              <TabsContent value="signin">
                {showForgot ? (
                  resetSent ? (
                    <div className="space-y-3">
                      <div className="rounded-xl border bg-muted/40 p-3">
                        <p className="text-sm font-semibold">E-mail enviado!</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Se existir uma conta com <strong>{email}</strong>, você vai receber um link para criar uma nova senha. Verifique também a caixa de spam.
                        </p>
                      </div>
                      <Button type="button" variant="outline" className="w-full" onClick={() => { setShowForgot(false); setResetSent(false); }}>
                        Voltar para entrar
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={requestPasswordReset} className="space-y-3">
                      <p className="text-sm font-semibold">Recuperar senha</p>
                      <p className="text-xs text-muted-foreground">
                        Informe o e-mail da sua conta e vamos enviar um link para você criar uma nova senha.
                      </p>
                      <div><Label>Email</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                      <Button type="submit" disabled={loading} className="w-full">Enviar link de recuperação</Button>
                      <Button type="button" variant="ghost" className="w-full" onClick={() => { setShowForgot(false); setResetSent(false); }}>
                        Voltar para entrar
                      </Button>
                    </form>
                  )
                ) : (
                  <form onSubmit={signInEmail} className="space-y-3">
                    <div><Label>Email</Label><Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                    <div><Label>Senha</Label><Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                    <div className="flex justify-end">
                      <button type="button" onClick={() => setShowForgot(true)} className="text-xs text-primary hover:underline">
                        Esqueci minha senha
                      </button>
                    </div>
                    <Button type="submit" disabled={loading} className="w-full">Entrar</Button>
                  </form>
                )}
              </TabsContent>
              <TabsContent value="request">
                <PilotAccessForm />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
        <Link to="/lp" className="text-xs text-muted-foreground mt-6 hover:underline">← Voltar</Link>
      </div>
    </div>
  );
}


function PilotAccessForm() {
  const submitRequest = useServerFn(requestPilotAccess);
  const [request, setRequest] = useState({ name: "", shop: "", email: "" });
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (sending || sent) return;
    setSending(true);
    try {
      await submitRequest({ data: request });
      setRequest({ name: "", shop: "", email: "" });
      setSent(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar agora. Tente novamente.");
    } finally {
      setSending(false);
    }
  }

  if (sent) return (
    <div role="status" className="rounded-xl border bg-muted/40 p-4">
      <p className="text-sm font-semibold">Solicitação recebida.</p>
      <p className="mt-1 text-sm text-muted-foreground">Se sua loja for selecionada, você recebe um convite por e-mail. Ainda não há uma conta nova.</p>
    </div>
  );
  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-muted-foreground">Conte pra gente quem você é. As novas lojas entram no piloto por convite.</p>
      <div className="space-y-1"><Label htmlFor="pilot-name">Seu nome</Label><Input id="pilot-name" autoComplete="name" required minLength={2} maxLength={80} value={request.name} onChange={e => setRequest(prev => ({ ...prev, name: e.target.value }))} /></div>
      <div className="space-y-1"><Label htmlFor="pilot-shop">Nome do estabelecimento</Label><Input id="pilot-shop" autoComplete="organization" required minLength={2} maxLength={100} value={request.shop} onChange={e => setRequest(prev => ({ ...prev, shop: e.target.value }))} /></div>
      <div className="space-y-1"><Label htmlFor="pilot-email">Seu e-mail</Label><Input id="pilot-email" type="email" autoComplete="email" required maxLength={254} value={request.email} onChange={e => setRequest(prev => ({ ...prev, email: e.target.value }))} /></div>
      <p className="text-xs text-muted-foreground">Usamos esses dados para avaliar sua participação e, se aprovada, enviar o convite. Não precisamos de senha agora.</p>
      <Button type="submit" disabled={sending} className="w-full">{sending ? "Enviando…" : "Enviar solicitação"}</Button>
    </form>
  );
}
