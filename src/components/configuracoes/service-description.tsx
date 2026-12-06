import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  answerLabels,
  applyItems,
  editableItems,
  emptyDetails,
  itemKey,
  serviceTemplate,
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
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState("");
  const details = form.vitrine_detalhes ?? emptyDetails();
  const items = editableItems(form);
  const template = serviceTemplate(form.nome, form.categoria);
  const pendingItems = template.items.filter(
    ({ item }) => !items.some((a) => itemKey(a.item) === itemKey(item)),
  );
  const canChangeTo = (state: Answer["estado"], item?: string) =>
    items.filter(
      (a) =>
        a.item !== item &&
        (state === "incluso" || state === "extra"
          ? a.estado === state
          : a.estado === "indisponivel" || a.estado === "desconhecido"),
    ).length < 32;
  const updateItems = (next: Answer[]) => update(applyItems(next, details));
  const updateFaq = (duvidas: typeof details.duvidas) =>
    update({ vitrine_detalhes: { ...details, duvidas } });
  const customItem = custom.trim();
  const canAdd =
    customItem &&
    canChangeTo("desconhecido") &&
    !items.some((a) => itemKey(a.item) === itemKey(customItem));
  const showSuggestions =
    pendingItems.length > 0 || (!form.descricao?.trim() && template.description);
  return (
    <section className="space-y-4 rounded-xl border p-3">
      <h4 className="font-semibold">Descrição para o cliente</h4>
      {showSuggestions && (
        <Button
          className="h-auto min-h-11 w-full whitespace-normal"
          variant="outline"
          type="button"
          onClick={() => {
            const next = [...items];
            for (const a of pendingItems) {
              // Only default the core item on a new, empty list. Never reinterpret existing extras.
              const estado = items.length > 0 && a.estado === "incluso" ? "desconhecido" : a.estado;
              if (
                next.filter((row) =>
                  estado === "incluso"
                    ? row.estado === estado
                    : row.estado === "indisponivel" || row.estado === "desconhecido",
                ).length < 32
              ) {
                next.push({ ...a, estado });
              }
            }
            update({
              ...applyItems(next, details),
              descricao: form.descricao?.trim() ? form.descricao : template.description,
            });
          }}
        >
          Usar sugestões para este serviço
        </Button>
      )}
      <label className="block space-y-1 text-sm">
        <span>Descrição curta</span>
        <Textarea
          rows={2}
          maxLength={1000}
          value={form.descricao ?? ""}
          placeholder="Ex.: Para manter o carro limpo no dia a dia."
          onChange={(e) => update({ descricao: e.target.value })}
        />
      </label>
      <div className="space-y-2">
        <h5 className="text-sm font-semibold">Itens do serviço</h5>
        <p className="text-xs text-muted-foreground">
          Confira as sugestões. Só itens inclusos ou cobrados à parte aparecem no agendamento.
        </p>
        {items.map(({ item, estado }) => (
          <div
            key={item}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-1.5 rounded-lg border p-2"
          >
            <label className="min-w-0 text-sm">
              <span className="block break-words pb-1">{item}</span>
              <select
                className="block min-h-11 w-full rounded-md border bg-background px-2"
                aria-label={item}
                value={estado}
                onChange={(e) => {
                  const next = e.target.value as Answer["estado"];
                  updateItems(items.map((a) => (a.item === item ? { item, estado: next } : a)));
                }}
              >
                {Object.entries(answerLabels).map(([value, label]) => (
                  <option
                    key={value}
                    value={value}
                    disabled={value !== estado && !canChangeTo(value as Answer["estado"], item)}
                  >
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 px-2"
              aria-label={`Remover ${item}`}
              onClick={() => updateItems(items.filter((a) => a.item !== item))}
            >
              Remover
            </Button>
          </div>
        ))}
        {adding ? (
          <div className="space-y-2">
            <label className="block space-y-1 text-sm">
              <span>Nome do item</span>
              <Input
                value={custom}
                maxLength={100}
                onChange={(e) => setCustom(e.target.value)}
                placeholder="Ex.: Limpeza do porta-malas"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={!canAdd}
                onClick={() => {
                  updateItems([...items, { item: customItem, estado: "desconhecido" }]);
                  setCustom("");
                  setAdding(false);
                }}
              >
                Adicionar
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setAdding(false);
                  setCustom("");
                }}
              >
                Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={!canChangeTo("desconhecido")}
            onClick={() => setAdding(true)}
          >
            Adicionar outro item
          </Button>
        )}
      </div>
      <details
        className="space-y-3 rounded-lg border p-3"
        open={details.duvidas.length > 0 || undefined}
      >
        <summary className="cursor-pointer text-sm font-semibold">
          Dúvidas sobre o serviço (opcional)
        </summary>
        <p className="text-xs text-muted-foreground">
          Explique o resultado, os limites ou os cuidados. Não repita os itens acima.
        </p>
        {details.duvidas.map((q, i) => (
          <fieldset key={i} className="space-y-2 rounded-lg border p-2 text-sm">
            <legend className="px-1 font-semibold">Dúvida {i + 1}</legend>
            <label className="block">
              <span>Pergunta</span>
              <Input
                maxLength={180}
                value={q.pergunta}
                onChange={(e) =>
                  updateFaq(
                    details.duvidas.map((row, j) =>
                      i === j ? { ...row, pergunta: e.target.value } : row,
                    ),
                  )
                }
              />
            </label>
            <label className="block">
              <span>Resposta</span>
              <Textarea
                rows={2}
                maxLength={400}
                value={q.resposta}
                onChange={(e) =>
                  updateFaq(
                    details.duvidas.map((row, j) =>
                      i === j ? { ...row, resposta: e.target.value } : row,
                    ),
                  )
                }
              />
            </label>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => updateFaq(details.duvidas.filter((_, j) => i !== j))}
            >
              Remover dúvida
            </Button>
          </fieldset>
        ))}
        {details.duvidas.length < 3 && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => updateFaq([...details.duvidas, { pergunta: "", resposta: "" }])}
            >
              Adicionar dúvida
            </Button>
            {template.faq &&
              !details.duvidas.some(
                (q) => itemKey(q.pergunta) === itemKey(template.faq!.pergunta),
              ) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    if (template.faq) updateFaq([...details.duvidas, template.faq]);
                  }}
                >
                  Usar pergunta sugerida
                </Button>
              )}
          </div>
        )}
      </details>
      <div className="space-y-1">
        <Button type="submit" variant="secondary" disabled={!form.nome.trim()}>
          Salvar e ver prévia
        </Button>
        <p className="text-xs text-muted-foreground">
          Salva um rascunho. O agendamento só muda quando você toca em “Salvar serviço”.
        </p>
      </div>
    </section>
  );
}
