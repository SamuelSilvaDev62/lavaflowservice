import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { Car } from "lucide-react";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [canReset, setCanReset] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    let mounted = true;

    // O link de recuperação do Supabase chega como #access_token=...&type=recovery.
    // O cliente do Supabase detecta essa sessão e dispara PASSWORD_RECOVERY.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === "PASSWORD_RECOVERY" && session) {
        setCanReset(true);
        setChecking(false);
      }
    });

    // Não basta existir uma sessão: só o evento PASSWORD_RECOVERY autoriza
    // a redefinição nesta tela. Isso impede que uma sessão comum abra o formulário.

    // Se nenhuma sessão de recuperação for detectada, o link está expirado/inválido.
    const timer = window.setTimeout(() => {
      if (mounted) setChecking(false);
    }, 2000);

    return () => {
      mounted = false;
      subscription.unsubscribe();
      window.clearTimeout(timer);
    };
  }, []);

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) return toast.error("A senha precisa ter no mínimo 8 caracteres.");
    if (newPassword !== confirmPassword) return toast.error("As senhas não coincidem.");
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Senha atualizada! Entrando...");
    navigate({ to: "/dashboard", replace: true });
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6">
      <div className="flex items-center gap-2 mb-8">
        <div className="h-9 w-9 rounded-lg bg-primary grid place-content-center">
          <Car className="h-5 w-5 text-primary-foreground" />
        </div>
        <span className="font-display text-xl font-bold">Lava<span className="text-primary">Flow</span></span>
      </div>
      <Card className="w-full max-w-md">
        <CardContent className="pt-6">
          {checking ? (
            <div className="space-y-3">
              <h2 className="font-display text-2xl font-bold mb-1">Redefinir senha</h2>
              <p className="text-sm text-muted-foreground">Verificando seu link de recuperação...</p>
            </div>
          ) : !canReset ? (
            <div className="space-y-3">
              <h2 className="font-display text-2xl font-bold mb-1">Link inválido ou expirado</h2>
              <p className="text-sm text-muted-foreground">
                Esse link de recuperação expirou ou já foi usado. Peça um novo link na página de login.
              </p>
              <Link to="/auth" className="block">
                <Button className="w-full">Pedir um novo link de recuperação</Button>
              </Link>
            </div>
          ) : (
            <>
              <h2 className="font-display text-2xl font-bold mb-1">Criar nova senha</h2>
              <p className="text-sm text-muted-foreground mb-6">Escolha uma senha com no mínimo 8 caracteres.</p>
              <form onSubmit={handleReset} className="space-y-3">
                <div><Label>Nova senha</Label><Input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></div>
                <div><Label>Confirmar nova senha</Label><Input type="password" required minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} /></div>
                <Button type="submit" disabled={loading} className="w-full">Salvar nova senha</Button>
              </form>
            </>
          )}
        </CardContent>
      </Card>
      <Link to="/auth" className="text-xs text-muted-foreground mt-6 hover:underline">← Voltar para entrar</Link>
    </div>
  );
}
