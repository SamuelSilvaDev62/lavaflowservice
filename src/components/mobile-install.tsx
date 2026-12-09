import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Smartphone } from "lucide-react";

type InstallPrompt = Event & {
  prompt: () => Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function MobileInstall() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  const [target, setTarget] = useState<"android" | "ios" | null>(null);
  const [install, setInstall] = useState<InstallPrompt | null>(null);
  const [done, setDone] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    if (window.self !== window.top || window.location.origin !== "https://lavaflow.dev") return;
    const media = window.matchMedia("(display-mode: standalone)");
    const os = /Android/i.test(navigator.userAgent)
      ? "android"
      : /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
          (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
        ? "ios"
        : null;
    if (!os) return;
    const sync = () => {
      const standalone =
        media.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      setTarget(standalone ? null : os);
    };
    const capture = (event: Event) => {
      if (os !== "android") return;
      // Leave the browser's own install mechanism available, too.
      setInstall(event as InstallPrompt);
    };
    const installed = () => {
      setDone(true);
      setInstall(null);
    };
    sync();
    media.addEventListener("change", sync);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", installed);
    return () => {
      media.removeEventListener("change", sync);
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  if (!target || done || (path !== "/auth" && path !== "/dashboard")) return null;

  async function onInstall() {
    if (!install) {
      setHelp((value) => !value);
      return;
    }
    setInstall(null);
    try {
      await install.prompt();
      const choice = await install.userChoice;
      if (choice.outcome === "accepted") setDone(true);
    } catch {
      setHelp(true);
    }
  }

  return (
    <aside className="mx-auto w-full max-w-md px-4 py-3 text-center">
      <button
        type="button"
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium text-primary hover:bg-primary/10"
        onClick={() => void onInstall()}
        aria-expanded={install ? undefined : help}
      >
        <Smartphone className="h-4 w-4" aria-hidden /> Instalar LavaFlow no celular
      </button>
      {help && (
        <p className="mx-auto max-w-xs text-sm text-muted-foreground">
          {target === "android"
            ? "Abra lavaflow.dev no Chrome. No menu ⋮, toque em Adicionar à tela inicial e escolha Instalar, não Criar atalho."
            : "Abra lavaflow.dev no Safari. Toque em Compartilhar, escolha Adicionar à Tela de Início e ative Abrir como App da Web."}
        </p>
      )}
    </aside>
  );
}
