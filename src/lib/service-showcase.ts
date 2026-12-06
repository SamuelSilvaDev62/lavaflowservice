export const sizeLabels = { pequeno: "Pequeno", medio: "Médio", grande: "Grande" } as const;
export type VehicleSize = keyof typeof sizeLabels;
export const sizes = Object.keys(sizeLabels) as VehicleSize[];

export type CatalogPrices = {
  preco_padrao: number | null;
  preco_pequeno?: number | null;
  preco_medio?: number | null;
  preco_grande?: number | null;
};

export function priceForSize(service: CatalogPrices, size: VehicleSize | null): number | null {
  if (size) return service[`preco_${size}`] ?? service.preco_padrao;
  const varies = sizes.some(
    (s) =>
      (service[`preco_${s}`] ?? service.preco_padrao) !==
      (service.preco_pequeno ?? service.preco_padrao),
  );
  return varies ? null : (service.preco_pequeno ?? service.preco_padrao);
}

export const answerLabels = {
  desconhecido: "Não informado",
  incluso: "Incluso",
  extra: "Cobrado à parte",
  indisponivel: "Não oferecido",
} as const;
export type Answer = { item: string; estado: keyof typeof answerLabels };
export type Details = {
  inclusos: string[];
  extras: string[];
  duvidas: { pergunta: string; resposta: string }[];
};
export type ShowcaseService = CatalogPrices & {
  nome: string;
  descricao: string | null;
  categoria: string | null;
  foto_url: string | null;
  tempo_estimado_min: number | null;
  vitrine_detalhes: Details | null;
};
export type ServiceForm = ShowcaseService & {
  pontos_gerados: number;
  comissao_tipo: "fixo" | "percentual" | null;
  comissao_valor: number;
  disponivel_online: boolean;
  ativo: boolean;
  respostas: Answer[];
  sugestao_pendente: boolean;
};

export function emptyDetails(): Details {
  return { inclusos: [], extras: [], duvidas: [] };
}

export function newService(): ServiceForm {
  return {
    nome: "",
    categoria: "",
    preco_padrao: null,
    tempo_estimado_min: null,
    descricao: "",
    preco_pequeno: null,
    preco_medio: null,
    preco_grande: null,
    pontos_gerados: 0,
    comissao_tipo: null,
    comissao_valor: 0,
    foto_url: null,
    ativo: true,
    disponivel_online: true,
    respostas: [],
    sugestao_pendente: false,
    vitrine_detalhes: emptyDetails(),
  };
}

const normalized = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

export function serviceQuestions(name: string, category: string | null): string[] {
  const kind = normalized(`${name} ${category ?? ""}`);
  if (/higieniza.*banco|higieniza.*intern|estofad/.test(kind))
    return [
      "Aspiração dos bancos",
      "Limpeza dos tecidos",
      "Limpeza dos tapetes",
      "Limpeza do teto",
    ];
  if (/polimento|vitrifica/.test(kind))
    return [
      "Lavagem preparatória",
      "Descontaminação da pintura",
      "Polimento da pintura",
      "Aplicação de proteção",
    ];
  if (/lavagem|lavacao/.test(kind))
    return [
      "Aspiração interna",
      "Limpeza das rodas",
      "Limpeza dos cantos das portas",
      "Higienização dos bancos",
    ];
  return ["Limpeza externa", "Limpeza interna", "Acabamento"];
}

export function generateShowcase(answers: Answer[]): {
  descricao: string;
  vitrine_detalhes: Details;
} {
  const known = answers.filter((a) => a.estado !== "desconhecido" && a.item.trim());
  const items = (state: Answer["estado"]) =>
    known.filter((a) => a.estado === state).map((a) => a.item.trim());
  const inclusos = items("incluso");
  const extras = items("extra");
  const priorities = { extra: 0, indisponivel: 1, incluso: 2, desconhecido: 3 };
  const replies = {
    incluso: "Sim. Faz parte do serviço.",
    extra: "É cobrado à parte.",
    indisponivel: "Este serviço não oferece esse item.",
    desconhecido: "",
  };
  const duvidas = [...known]
    .sort((a, b) => priorities[a.estado] - priorities[b.estado])
    .slice(0, 3)
    .map((a) => ({
      pergunta: `O serviço inclui ${a.item.trim().toLocaleLowerCase("pt-BR")}?`,
      resposta: replies[a.estado],
    }));
  const group = inclusos.length ? inclusos : extras.length ? extras : items("indisponivel");
  const prefix = inclusos.length
    ? "Inclui"
    : extras.length
      ? "O serviço oferece à parte"
      : "O serviço não oferece";
  const listed = group
    .slice(0, 2)
    .map((s) => s.toLocaleLowerCase("pt-BR"))
    .join(" e ");
  const descricao = listed ? `${prefix} ${listed}.` : "";
  return { descricao, vitrine_detalhes: { inclusos, extras, duvidas } };
}

export function cleanDetails(value: unknown): Details {
  if (typeof value !== "object" || value === null) return emptyDetails();
  const data = value as Record<string, unknown>;
  const lines = (items: unknown): string[] =>
    Array.isArray(items)
      ? [
          ...new Set(
            items
              .filter((s): s is string => typeof s === "string")
              .map((s) => s.trim())
              .filter(Boolean),
          ),
        ]
      : [];
  const duvidas = Array.isArray(data.duvidas)
    ? data.duvidas
        .flatMap((q) => {
          if (typeof q?.pergunta !== "string" || typeof q?.resposta !== "string") return [];
          const pergunta = q.pergunta.trim(),
            resposta = q.resposta.trim();
          return pergunta && resposta ? [{ pergunta, resposta }] : [];
        })
        .slice(0, 3)
    : [];
  return { inclusos: lines(data.inclusos), extras: lines(data.extras), duvidas };
}
