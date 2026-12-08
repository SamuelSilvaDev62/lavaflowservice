import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Award,
  BarChart3,
  Bot,

  CalendarDays,
  Car,
  ClipboardList,
  CreditCard,
  Megaphone,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Lock,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Target,
  Sparkles,
  Image as ImageIcon,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { WelcomeModal } from "@/components/welcome-modal";
import { GuidedTour } from "@/components/guided-tour";
import { OperationalAlerts } from "@/components/operational-alerts";
import { FeedbackButton, SatisfactionSurvey, TrialEndingBanner } from "@/components/pilot-widgets";
import { useRole } from "@/hooks/use-role";
import { ADMINS, GESTAO, OPERACIONAL, type AppRole, ROLE_LABELS } from "@/lib/rbac";
import { useEntitlement } from "@/hooks/use-entitlement";
import type { FeatureKey } from "@/lib/plans";

type NavItem = { to: string; label: string; icon: any; tour?: string; roles: AppRole[]; feature?: FeatureKey; bloqueado?: boolean };
type NavGroup = { label: string; items: NavItem[] };

const groupsAll: NavGroup[] = [
  { label: "Operação", items: [
    { to: "/dashboard", label: "Painel", icon: LayoutDashboard, tour: "dashboard", roles: GESTAO },
    { to: "/agendamentos", label: "Agenda", icon: CalendarDays, roles: OPERACIONAL },
    { to: "/fila", label: "Fila", icon: ListChecks, roles: OPERACIONAL },
    { to: "/ordens", label: "OS", icon: ClipboardList, roles: OPERACIONAL },
  ]},
  { label: "Relacionamento", items: [
    { to: "/clientes", label: "Clientes", icon: Users, tour: "clientes", roles: OPERACIONAL },
    { to: "/fidelidade", label: "Fidelidade", icon: Award, roles: ADMINS, feature: "fidelidade" },
    { to: "/assinaturas", label: "Assinaturas", icon: CreditCard, tour: "assinaturas", roles: GESTAO, feature: "assinaturas" },
    { to: "/campanhas", label: "Campanhas", icon: Megaphone, roles: GESTAO, feature: "campanhas" },
    { to: "/oportunidades", label: "Oportunidades", icon: Target, roles: GESTAO, feature: "oportunidades" },
  ]},
  { label: "Gestão", items: [
    { to: "/equipe", label: "Equipe", icon: UsersRound, roles: GESTAO },
    { to: "/relatorios", label: "Relatórios", icon: BarChart3, roles: GESTAO, feature: "relatorios_avancados" },
    { to: "/assistente", label: "Consultor IA", icon: Bot, roles: GESTAO, feature: "ai_assistant" },
    { to: "/planos", label: "Planos", icon: Sparkles, roles: ADMINS },
    { to: "/midia", label: "Mídia", icon: ImageIcon, roles: ADMINS },
    { to: "/configuracoes", label: "Configurações", icon: Settings, roles: ADMINS },
  ]},

];

const BOTTOM_TAB_ROUTES = ["/dashboard", "/agendamentos", "/fila", "/ordens"] as const;

export function AppLayout({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const router = useRouter();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { role } = useRole();
  const { can, isLoading: loadingPlano } = useEntitlement();

  useEffect(() => setOpen(false), [pathname]);

  // Desktop preference only. On mobile the existing hamburger menu remains unchanged.
  useEffect(() => {
    try { setSidebarHidden(window.localStorage.getItem("lavaflow-sidebar-hidden") === "true"); }
    catch { /* Storage may be disabled in private browsing. */ }
  }, []);

  function toggleDesktopSidebar() {
    setSidebarHidden((current) => {
      const next = !current;
      try { window.localStorage.setItem("lavaflow-sidebar-hidden", String(next)); }
      catch { /* Sidebar still works without storage. */ }
      return next;
    });
  }

  const groups: NavGroup[] = groupsAll
    .map((g) => ({
      ...g,
      // Recursos Growth nunca desaparecem: aparecem com cadeado (motor de conversão).
      items: g.items
        .filter((it) => !role || it.roles.includes(role))
        .map((it) => ({
          ...it,
          bloqueado: !!it.feature && !loadingPlano && !can(it.feature),
        })),
    }))
    .filter((g) => g.items.length > 0);

  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      await qc.cancelQueries();
      qc.clear();
      setOpen(false);
      await router.navigate({ to: "/auth", replace: true });
    } catch (error) {
      console.error("[auth] não foi possível encerrar a sessão", error);
      // Não navega para /auth enquanto a sessão antiga permanecer ativa.
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between bg-background/80 backdrop-blur-xl px-4 h-16 shadow-[var(--shadow-neo-sm)]">
        <Link to="/dashboard" className="inline-flex items-center gap-2 font-display text-lg font-bold leading-none tracking-tight">
          <span className="grid h-9 w-9 place-content-center rounded-2xl bg-gradient-to-br from-primary to-primary/70 shadow-[var(--shadow-neo-sm)]">
            <Car className="h-4 w-4 text-primary-foreground" />
          </span>
          <span className="whitespace-nowrap"><span>Lava</span><span className="text-primary">Flow</span></span>
        </Link>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-10 gap-1.5 px-2.5 text-xs"
            onClick={signOut}
            disabled={signingOut}
            aria-label="Trocar conta: sair e entrar com outro usuário"
          >
            <LogOut className="h-4 w-4" />
            <span>Trocar conta</span>
          </Button>
          <button type="button" onClick={() => setOpen(!open)} className="grid h-11 w-11 place-content-center rounded-2xl bg-card shadow-[var(--shadow-neo-sm)] transition-all duration-200 hover:shadow-[var(--shadow-neo)] active:shadow-[var(--shadow-neo-inset)]" aria-label="Menu" aria-expanded={open}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      <aside id="lavaflow-sidebar" inert={sidebarHidden && !open} aria-hidden={sidebarHidden && !open} className={cn(
        "fixed inset-y-0 left-0 z-40 w-64 bg-sidebar text-sidebar-foreground transform transition-transform duration-300 ease-out shadow-[var(--shadow-neo)]",
        open ? "translate-x-0" : "-translate-x-full",
        sidebarHidden ? "lg:-translate-x-full" : "lg:translate-x-0",
      )}>
        <div className="h-20 flex items-center gap-3 px-6">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-primary to-primary/70 grid place-content-center shadow-[var(--shadow-neo-sm)]">
            <Car className="h-5 w-5 text-primary-foreground" />
          </div>
          <Link to="/dashboard" className="font-display text-xl font-bold tracking-tight">
            <span className="whitespace-nowrap"><span>Lava</span><span className="text-primary">Flow</span></span>
          </Link>
        </div>
        {role && (
          <div className="px-6 pb-3 flex flex-wrap gap-2">
            <span className="inline-block text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-full bg-sidebar-accent/70 text-sidebar-accent-foreground font-semibold">
              {ROLE_LABELS[role]}
            </span>
          </div>
        )}
        <nav className="px-4 py-3 space-y-6 overflow-y-auto h-[calc(100dvh-15rem)] lg:h-[calc(100dvh-10rem)]">
          {groups.map((g) => (
            <div key={g.label}>
              <p className="px-3 pb-2 text-[10px] font-semibold tracking-widest uppercase text-muted-foreground">{g.label}</p>
              <ul className="space-y-1">
                {g.items.map((it) => {
                  const Icon = it.icon;
                  const active = pathname === it.to || (it.to !== "/dashboard" && pathname.startsWith(it.to));
                  return (
                    <li key={it.to}>
                      <Link to={it.to} data-tour={it.tour} className={cn(
                        "group relative flex items-center gap-3 px-3 py-2.5 rounded-2xl text-sm font-medium transition-all duration-250",
                        active
                          ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-[var(--shadow-neo-inset)]"
                          : "text-sidebar-foreground/75 hover:text-sidebar-accent-foreground hover:bg-sidebar-accent/40",
                      )}>
                        {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-1 rounded-r-full bg-primary" />}
                        <Icon className={cn("h-5 w-5 transition-transform duration-200 group-hover:scale-110", active && "text-primary")} />
                        <span className="flex-1">{it.label}</span>
                        {(it as any).bloqueado && (
                          <Lock className="h-3.5 w-3.5 text-primary/70" aria-label="Recurso Growth" />
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="absolute bottom-20 lg:bottom-0 inset-x-0 p-4">
          <Button variant="outline" size="sm" onClick={signOut} className="w-full justify-start gap-2">
            <LogOut className="h-4 w-4" /> Sair
          </Button>
        </div>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm lg:hidden animate-in fade-in duration-200" onClick={() => setOpen(false)} />}

      <main className={cn("min-h-screen pb-20 transition-[padding] duration-300 lg:pb-0", sidebarHidden ? "lg:pl-0" : "lg:pl-64")}>
        <div className="sticky top-0 z-20 hidden h-11 items-center border-b border-border/40 bg-background/90 px-5 backdrop-blur-xl lg:flex lg:px-10">
          <button
            type="button"
            onClick={toggleDesktopSidebar}
            aria-expanded={!sidebarHidden}
            aria-controls="lavaflow-sidebar"
            aria-label={sidebarHidden ? "Mostrar menu lateral" : "Ocultar menu lateral"}
            title={sidebarHidden ? "Mostrar menu lateral" : "Ocultar menu lateral"}
            className="inline-flex h-8 items-center gap-2 rounded-lg px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {sidebarHidden ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
            {sidebarHidden ? "Mostrar menu" : "Ocultar menu"}
          </button>
        </div>
        <div className="mx-auto max-w-7xl animate-in fade-in px-4 py-6 duration-300 lg:px-10 lg:py-7">
          <TrialEndingBanner />
          {pathname === "/dashboard" && <SatisfactionSurvey />}
          {children}
          <div className="mt-8 flex justify-center"><FeedbackButton /></div>
        </div>
      </main>

      {(() => {
        const opGroup = groups.find((g) => g.label === "Operação");
        const tabs = (opGroup?.items ?? []).filter((it) => BOTTOM_TAB_ROUTES.includes(it.to as any))
          .sort((a, b) => BOTTOM_TAB_ROUTES.indexOf(a.to as any) - BOTTOM_TAB_ROUTES.indexOf(b.to as any));
        if (tabs.length < 2) return null;
        return (
          <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-background/95 backdrop-blur-xl border-t shadow-[0_-4px_20px_-8px_rgba(0,0,0,0.15)] pb-[env(safe-area-inset-bottom)]">
            <ul className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
              {tabs.map((it) => {
                const Icon = it.icon;
                const active = pathname === it.to || (it.to !== "/dashboard" && pathname.startsWith(it.to));
                return (
                  <li key={it.to}>
                    <Link to={it.to} className={cn(
                      "relative flex flex-col items-center justify-center gap-1 h-16 text-[10px] font-medium transition-colors",
                      active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                    )}>
                      {active && <span className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-8 rounded-b-full bg-primary" />}
                      <Icon className={cn("h-5 w-5", active && "scale-110")} />
                      <span className="leading-none">{it.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        );
      })()}


      <WelcomeModal />
      <GuidedTour />
      <OperationalAlerts />
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
      <div>
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-display font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground mt-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
