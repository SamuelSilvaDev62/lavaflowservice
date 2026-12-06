import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resolveOwnerScope } from "@/lib/entitlements.server";
import { cleanDetails, type ServiceForm } from "./service-showcase";

const optionalPrice = z.number().finite().nonnegative().nullable();
const line = z.string().trim().max(100);
const formSchema = z.object({
  nome: z.string().trim().min(1, "Informe o nome do serviço.").max(80),
  categoria: z.string().trim().max(80).nullable(),
  descricao: z.string().trim().max(1000).nullable(),
  foto_url: z.string().max(500).nullable(),
  preco_padrao: optionalPrice,
  preco_pequeno: optionalPrice.optional(),
  preco_medio: optionalPrice.optional(),
  preco_grande: optionalPrice.optional(),
  tempo_estimado_min: z.number().int().min(1).max(1440).nullable(),
  pontos_gerados: z.number().int().min(0).max(100000),
  comissao_tipo: z.enum(["fixo", "percentual"]).nullable(),
  comissao_valor: z.number().min(0).max(100000),
  ativo: z.boolean(),
  disponivel_online: z.boolean(),
  respostas: z
    .array(
      z.object({
        item: line.min(1),
        estado: z.enum(["incluso", "extra", "indisponivel", "desconhecido"]),
      }),
    )
    .max(32),
  sugestao_pendente: z.boolean(),
  vitrine_detalhes: z
    .object({
      inclusos: z.array(line).max(32),
      extras: z.array(line).max(32),
      duvidas: z
        .array(
          z.object({ pergunta: z.string().trim().max(180), resposta: z.string().trim().max(400) }),
        )
        .max(3),
    })
    .nullable(),
});

export type CatalogEntry = {
  id: string;
  revisao: number;
  pendente: boolean;
  confirmado: boolean;
  form: ServiceForm;
};

export const getCatalogoServicos = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CatalogEntry[]> => {
    const { supabase, userId } = context;
    const { ownerId, role } = await resolveOwnerScope(supabase, userId);
    if (role !== "owner" && role !== "admin")
      throw new Error("Sem permissão para editar o catálogo.");
    const [catalog, edits] = await Promise.all([
      supabase.from("servicos").select("*").eq("owner_id", ownerId).order("nome"),
      supabase
        .from("servico_vitrine_edicoes")
        .select("id, revisao, rascunho, respostas_publicadas")
        .eq("owner_id", ownerId),
    ]);
    if (catalog.error || edits.error) throw new Error("Não foi possível carregar o catálogo.");
    const entries = new Map<string, CatalogEntry>();
    for (const s of catalog.data) {
      entries.set(s.id, {
        id: s.id,
        revisao: 0,
        pendente: false,
        confirmado: true,
        form: formSchema.parse({
          ...s,
          vitrine_detalhes: cleanDetails(s.vitrine_detalhes),
          respostas: [],
          sugestao_pendente: false,
        }),
      });
    }
    for (const edit of edits.data) {
      const entry = entries.get(edit.id);
      if (edit.rascunho) {
        entries.set(edit.id, {
          id: edit.id,
          revisao: edit.revisao,
          pendente: true,
          confirmado: Boolean(entry),
          form: formSchema.parse(edit.rascunho),
        });
      } else if (entry) {
        entry.revisao = edit.revisao;
        entry.form.respostas = formSchema.shape.respostas.parse(edit.respostas_publicadas);
      }
    }
    return [...entries.values()].sort((a, b) => a.form.nome.localeCompare(b.form.nome, "pt-BR"));
  });

export const salvarCatalogoServico = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: { id: string; revisao: number; publicar: boolean; form: ServiceForm }) =>
    z
      .object({
        id: z.string().uuid(),
        revisao: z.number().int().nonnegative(),
        publicar: z.boolean(),
        form: formSchema,
      })
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const { form, publicar } = data;
    if (publicar) {
      if (form.sugestao_pendente)
        throw new Error("Gere a sugestão com as respostas atuais antes de confirmar.");
      if (form.preco_padrao === null || form.tempo_estimado_min === null)
        throw new Error("Informe o preço padrão e a duração.");
      if (form.vitrine_detalhes?.duvidas.some((q) => Boolean(q.pergunta) !== Boolean(q.resposta)))
        throw new Error("Complete a pergunta e a resposta de cada dúvida.");
      form.vitrine_detalhes = cleanDetails(form.vitrine_detalhes);
    }
    const result = await context.supabase.rpc("salvar_vitrine_servico", {
      p_id: data.id,
      p_revisao: data.revisao,
      p_publicar: publicar,
      p_form: form,
    });
    if (result.error) throw new Error(result.error.message);
    return { revisao: result.data };
  });
