/** Regras puras do piloto: prontidão, aviso de trial, pesquisa e marcos. */

export type ReadinessInput = {
  empresa: { nome_fantasia?: string | null; whatsapp?: string | null; telefone?: string | null; slug?: string | null; public_alias?: string | null } | null;
  servicosOnlineComPreco: number;
  agenda: { dias_semana?: number[] | null; capacidade_simultanea?: number | null; hora_inicio?: string | null; hora_fim?: string | null } | null;
  funcionariosAtivos: number;
  linkCopiado: boolean;
  clientes: number;
  ordens: number;
};

export type ReadinessStep = { id: string; label: string; hint: string; to: string; done: boolean };

export const PUBLIC_AGENDA_DEFAULT = { hora_inicio: "08:00", hora_fim: "18:00", dias_semana: [1, 2, 3, 4, 5, 6], capacidade_simultanea: 1 };

export const LINK_COPIED_STEP = "link_agendamento_copiado";

/** Problemas reais que impedem o cliente final de reservar pelo link público. */
export function bookingLinkProblems(i: ReadinessInput): string[] {
  const p: string[] = [];
  if (!(i.empresa?.public_alias ?? i.empresa?.slug)) p.push("O estabelecimento ainda não tem endereço de agendamento.");
  if (i.servicosOnlineComPreco === 0) p.push("Nenhum serviço ativo, com preço e disponível online.");
  // A página pública usa este padrão quando o horário nunca foi salvo.
  const a = i.agenda ?? PUBLIC_AGENDA_DEFAULT;
  const dias = a.dias_semana ?? [];
  if (dias.length === 0) p.push("Horário de funcionamento sem dias de atendimento.");
  else if (!a.hora_inicio || !a.hora_fim || a.hora_inicio >= a.hora_fim) p.push("Horário de abertura e fechamento inválido.");
  if ((a.capacidade_simultanea ?? 0) < 1) p.push("Capacidade por horário precisa ser pelo menos 1.");
  return p;
}

export function readinessSteps(i: ReadinessInput): ReadinessStep[] {
  const nome = (i.empresa?.nome_fantasia ?? "").trim();
  const contato = !!(i.empresa?.whatsapp || i.empresa?.telefone);
  const horariosOk = !!i.agenda && (i.agenda.dias_semana ?? []).length > 0 && !!i.agenda.hora_inicio && !!i.agenda.hora_fim && i.agenda.hora_inicio < i.agenda.hora_fim;
  return [
    { id: "servicos", label: "Empresa e serviços com preço", hint: "Nome, WhatsApp e ao menos um serviço ativo, com preço e disponível online.", to: "/configuracoes", done: i.servicosOnlineComPreco > 0 && nome.length > 0 && nome !== "Meu Lava-Rápido" && contato },
    { id: "horarios", label: "Horário de funcionamento", hint: "Defina dias e horário de abertura e fechamento.", to: "/configuracoes", done: horariosOk },
    { id: "capacidade", label: "Capacidade por horário", hint: "Quantos carros você atende ao mesmo tempo.", to: "/configuracoes", done: !!i.agenda && (i.agenda.capacidade_simultanea ?? 0) >= 1 },
    { id: "equipe", label: "Equipe", hint: "Cadastre quem atende para registrar responsáveis.", to: "/equipe", done: i.funcionariosAtivos > 0 },
    { id: "link", label: "Link de agendamento pronto e copiado", hint: "Teste e copie seu link para enviar aos clientes.", to: "/dashboard", done: i.linkCopiado && bookingLinkProblems(i).length === 0 },
    { id: "cliente", label: "Primeiro cliente", hint: "Cadastre um cliente real ou de teste.", to: "/clientes", done: i.clientes > 0 },
    { id: "ordem", label: "Primeira OS", hint: "Coloque um veículo na fila e veja o fluxo funcionando.", to: "/ordens", done: i.ordens > 0 },
  ];
}

const DAY = 86_400_000;

/** Aviso a partir de 2 dias antes do fim do teste, só enquanto ainda está ativo. */
export function trialEndingNotice(trialEndsAt: string | null, isTrial: boolean, now: number = Date.now()): { daysLeft: number } | null {
  if (!isTrial || !trialEndsAt) return null;
  const left = new Date(trialEndsAt).getTime() - now;
  if (!Number.isFinite(left) || left <= 0 || left > 2 * DAY) return null;
  return { daysLeft: Math.max(1, Math.ceil(left / DAY)) };
}

/** Pesquisa de satisfação: 30 dias desde o cadastro ou a avaliação mais recente. */
export function surveyDue(lastSurveyOrSignup: string | null, now: number = Date.now()): boolean {
  if (!lastSurveyOrSignup) return false;
  const t = new Date(lastSurveyOrSignup).getTime();
  return Number.isFinite(t) && now - t >= 30 * DAY;
}

export type TenantMilestoneInput = {
  ownerId: string;
  setupDone: number;
  setupTotal: number;
  firstBookingAt: string | null;
  firstOrderAt: string | null;
  publicBookings: number;
  activeDaysLast7: number;
};

/** Onde o estabelecimento travou, na ordem do funil do piloto. */
export function stuckAt(m: TenantMilestoneInput): string {
  if (m.setupDone < m.setupTotal) return "Configuração";
  if (!m.firstBookingAt) return "Primeiro agendamento";
  if (!m.firstOrderAt) return "Primeira OS";
  if (m.activeDaysLast7 === 0) return "Sem uso nesta semana";
  return "Em uso";
}
