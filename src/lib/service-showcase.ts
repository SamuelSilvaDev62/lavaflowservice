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

const templates = {
  bancos: {
    description: "Para remover a sujeira acumulada nos bancos do veículo.",
    items: ["Limpeza dos bancos", "Aspiração dos bancos", "Limpeza dos tapetes"],
    faq: { pergunta: "Quanto tempo os bancos levam para secar?", resposta: "" },
  },
  polimento: {
    description: "Para recuperar o brilho e melhorar o aspecto da pintura.",
    items: [
      "Polimento da pintura",
      "Lavagem preparatória",
      "Descontaminação da pintura",
      "Aplicação de proteção",
    ],
    faq: {
      pergunta: "Que tipo de risco o polimento pode melhorar?",
      resposta:
        "Pode reduzir marcas superficiais na pintura. Riscos profundos precisam de avaliação. Polimento não corrige amassados.",
    },
  },
  lavagem: {
    description: "Para manter o carro limpo no dia a dia.",
    items: [
      "Lavagem externa",
      "Limpeza das rodas",
      "Aspiração interna",
      "Limpeza dos cantos das portas",
      "Higienização dos bancos",
    ],
    faq: null,
  },
  outro: { description: "", items: [], faq: null },
};

function templateKind(label: string): keyof typeof templates {
  const kind = normalized(label);
  if (/higieniza.*banco|lavag.*banco|higieniza.*intern|estofad/.test(kind)) return "bancos";
  if (/polimento/.test(kind)) return "polimento";
  if (/lavagem|lavacao/.test(kind) && !/motor|chassi|tecnic/.test(kind)) return "lavagem";
  return "outro";
}

export function serviceTemplate(name: string, category: string | null) {
  const kind = templateKind(name);
  const fallback = /vitrifica|motor|chassi|tecnic/.test(normalized(name))
    ? "outro"
    : templateKind(category ?? "");
  const key = kind === "outro" ? fallback : kind;
  const { description, items, faq } = templates[key];
  return {
    description:
      key === "lavagem" && /detalhad|complet/.test(normalized(name))
        ? "Para quem quer uma limpeza mais cuidadosa do veículo."
        : description,
    faq,
    items: items.map((item, i): Answer => ({
      item,
      estado: i === 0 ? "incluso" : "desconhecido",
    })),
  };
}

export const itemKey = normalized;

const oldReplies = [
  "sim. faz parte do servico.",
  "e cobrado a parte.",
  "este servico nao oferece esse item.",
];

export function cleanShowcase(service: ShowcaseService) {
  const details = cleanDetails(service.vitrine_detalhes);
  // Hide only the canned questions produced by the old wizard, not custom explanations.
  details.duvidas = details.duvidas.filter(
    (faq) =>
      !(
        /^o servico inclui .+\?$/.test(normalized(faq.pergunta)) &&
        oldReplies.includes(normalized(faq.resposta))
      ),
  );
  const oldDescription = (
    [
      [details.inclusos, "Inclui"],
      [details.extras, "O serviço oferece à parte"],
    ] as const
  ).some(
    ([items, prefix]) =>
      items.length > 0 &&
      normalized(service.descricao ?? "") ===
        normalized(prefix + " " + items.slice(0, 2).join(" e ") + "."),
  );
  return {
    details,
    description: oldDescription
      ? serviceTemplate(service.nome, service.categoria).description
      : (service.descricao ?? ""),
  };
}

export function editableItems(form: ServiceForm): Answer[] {
  const details = cleanDetails(form.vitrine_detalhes);
  const items = new Map<string, Answer>();
  for (const estado of ["incluso", "extra"] as const) {
    for (const item of estado === "incluso" ? details.inclusos : details.extras) {
      if (!items.has(itemKey(item))) items.set(itemKey(item), { item, estado });
    }
  }
  // Published lists are authoritative; old drafts may still have unapplied choices.
  for (const answer of form.respostas) {
    const key = itemKey(answer.item);
    const publicItem = answer.estado === "incluso" || answer.estado === "extra";
    if (
      (form.sugestao_pendente && answer.estado !== "desconhecido") ||
      (!publicItem && !items.has(key))
    ) {
      items.set(key, answer);
    }
  }
  return [...items.values()];
}

export function applyItems(items: Answer[], details: Details): Partial<ServiceForm> {
  return {
    respostas: items.filter(({ estado }) => estado === "indisponivel" || estado === "desconhecido"),
    sugestao_pendente: false,
    vitrine_detalhes: {
      inclusos: items.filter(({ estado }) => estado === "incluso").map(({ item }) => item),
      extras: items.filter(({ estado }) => estado === "extra").map(({ item }) => item),
      duvidas: details.duvidas,
    },
  };
}

export function prepareEditorForm(form: ServiceForm): ServiceForm {
  const { details, description } = cleanShowcase(form);
  return { ...form, ...applyItems(editableItems(form), details), descricao: description };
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
