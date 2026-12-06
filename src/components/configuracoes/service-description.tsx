import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  answerLabels,
  emptyDetails,
  generateShowcase,
  serviceQuestions,
  type Answer,
  type ServiceForm,
} from "@/lib/service-showcase";

export function ServiceDescription({
  form,
  update,
}: {
  form: ServiceForm;
  update: (fields: Partial<ServiceForm>) => void;
}) {
  const [open, setOpen] = useState(form.sugestao_pendente);
  const [custom, setCustom] = useState("");
  const details = form.vitrine_detalhes ?? emptyDetails();
  const questions = [
    ...new Set([
      ...serviceQuestions(form.nome, form.categoria),
      ...form.respostas.map((a) => a.item),
    ]),
  ];
  const answer = (item: string, estado: Answer["estado"]) => {
    const respostas = form.respostas.filter((a) => a.item !== item);
    update({ respostas: [...respostas, { item, estado }], sugestao_pendente: true });
  };
  const customItem = custom.trim();
  const canAdd =
    customItem.length > 0 &&
    !questions.some((q) => q.localeCompare(customItem, "pt-BR", { sensitivity: "base" }) === 0) &&
    form.respostas.length < 28;
  const updateFaq = (index: number, fields: Partial<(typeof details.duvidas)[number]>) =>
    update({
      vitrine_detalhes: {
        ...details,
        duvidas: details.duvidas.map((q, i) => (i === index ? { ...q, ...fields } : q)),
      },
    });

  return (
    <section className="space-y-3 rounded-xl border p-3">
      <h4 className="font-semibold">Descrição para o cliente</h4>
      <Button
        className="h-auto min-h-11 w-full whitespace-normal"
        variant="outline"
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Me ajude a descrever este serviço
      </Button>
      {open && (
        <div className="space-y-3 border-b pb-4">
          {questions.map((q) => (
            <label key={q} className="block space-y-1 text-sm">
              <span>O serviço inclui {q.toLocaleLowerCase("pt-BR")}?</span>
              <select
                className="block min-h-11 w-full rounded-md border bg-background px-2"
                value={form.respostas.find((a) => a.item === q)?.estado ?? "desconhecido"}
                onChange={(e) => answer(q, e.target.value as Answer["estado"])}
              >
                {Object.entries(answerLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label className="block space-y-1 text-sm">
            <span>Item próprio</span>
            <Input
              value={custom}
              maxLength={100}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="Ex.: Limpeza do porta-malas"
            />
          </label>
          <Button
            type="button"
            variant="outline"
            disabled={!canAdd}
            onClick={() => {
              answer(customItem, "desconhecido");
              setCustom("");
            }}
          >
            Adicionar item
          </Button>
          <p className="text-xs text-muted-foreground">
            Gerar a sugestão substitui a descrição e os detalhes abaixo. Você pode editar o
            resultado.
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              update({ ...generateShowcase(form.respostas), sugestao_pendente: false });
              setOpen(false);
            }}
          >
            Gerar sugestão
          </Button>
        </div>
      )}
      {form.sugestao_pendente && (
        <div className="space-y-1">
          <p role="status" className="text-sm">
            Gere a sugestão para aplicar suas respostas ou salve o rascunho.
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              update({ respostas: [], sugestao_pendente: false });
              setOpen(false);
            }}
          >
            Descartar respostas e manter meu texto
          </Button>
        </div>
      )}
      <label className="block space-y-1 text-sm">
        <span>Descrição curta</span>
        <Textarea
          rows={3}
          maxLength={1000}
          value={form.descricao ?? ""}
          onChange={(e) => update({ descricao: e.target.value })}
        />
      </label>
      <details className="space-y-3">
        <summary className="cursor-pointer py-1 text-sm font-semibold">
          Editar itens e dúvidas
        </summary>
        {(
          [
            ["inclusos", "O que está incluso"],
            ["extras", "Cobrado à parte"],
          ] as const
        ).map(([key, label]) => (
          <label className="block space-y-1 text-sm" key={key}>
            <span>{label} (um item por linha)</span>
            <Textarea
              rows={2}
              value={details[key].join("\n")}
              onChange={(e) =>
                update({
                  vitrine_detalhes: {
                    ...details,
                    [key]: e.target.value
                      .split("\n")
                      .slice(0, 32)
                      .map((s) => s.slice(0, 100)),
                  },
                })
              }
            />
          </label>
        ))}
        {details.duvidas.map((q, i) => (
          <fieldset key={i} className="space-y-2 rounded-lg border p-3 text-sm">
            <legend className="px-1 font-semibold">Dúvida {i + 1}</legend>
            <label className="block">
              <span>Pergunta</span>
              <Input
                maxLength={180}
                value={q.pergunta}
                onChange={(e) => updateFaq(i, { pergunta: e.target.value })}
              />
            </label>
            <label className="block">
              <span>Resposta</span>
              <Textarea
                rows={2}
                maxLength={400}
                value={q.resposta}
                onChange={(e) => updateFaq(i, { resposta: e.target.value })}
              />
            </label>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                update({
                  vitrine_detalhes: {
                    ...details,
                    duvidas: details.duvidas.filter((_, j) => j !== i),
                  },
                })
              }
            >
              Remover dúvida
            </Button>
          </fieldset>
        ))}
        {details.duvidas.length < 3 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              update({
                vitrine_detalhes: {
                  ...details,
                  duvidas: [...details.duvidas, { pergunta: "", resposta: "" }],
                },
              })
            }
          >
            Adicionar dúvida
          </Button>
        )}
      </details>
    </section>
  );
}
