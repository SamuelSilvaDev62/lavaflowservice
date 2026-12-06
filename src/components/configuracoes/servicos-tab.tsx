import { useRef, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouteContext } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ImageUploadField } from "@/components/image-upload-field";
import { ServiceCard, VehicleSizeField } from "@/components/service-card";
import { ServiceDescription } from "./service-description";
import {
  getCatalogoServicos,
  salvarCatalogoServico,
  type CatalogEntry,
} from "@/lib/service-catalog.functions";
import {
  newService,
  prepareEditorForm,
  sizes,
  sizeLabels,
  type ServiceForm,
  type VehicleSize,
} from "@/lib/service-showcase";
import { getBookingBranding } from "@/lib/lavaflow.functions";
import { bookingThemeStyle, DEFAULT_BOOKING_BRANDING } from "@/lib/booking-branding";
import { brl } from "@/lib/format";

function freshEntry(): CatalogEntry {
  return {
    id: crypto.randomUUID(),
    revisao: 0,
    pendente: false,
    confirmado: false,
    form: newService(),
  };
}

export function ServicosTab() {
  const { user } = useRouteContext({ from: "/_authenticated" });
  return <CatalogEditor key={user.id} userId={user.id} />;
}

function CatalogEditor({ userId }: { userId: string }) {
  const list = useServerFn(getCatalogoServicos);
  const save = useServerFn(salvarCatalogoServico);
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["catalogo-servicos", userId], queryFn: () => list() });
  const getBranding = useServerFn(getBookingBranding);
  const branding = useQuery({
    queryKey: ["booking-branding", userId],
    queryFn: () => getBranding(),
  });
  const [entry, setEntry] = useState(freshEntry);
  const [size, setSize] = useState<VehicleSize | null>(null);
  const editor = useRef<HTMLFormElement>(null);
  const preview = useRef<HTMLDetailsElement>(null);
  const description = useRef<HTMLDivElement>(null);
  const showPreview = () => {
    if (!preview.current) return;
    preview.current.open = true;
    preview.current.querySelector("summary")?.focus({ preventScroll: true });
    preview.current.scrollIntoView({ block: "start" });
  };
  const { form } = entry;
  const update = (fields: Partial<ServiceForm>) =>
    setEntry((e) => ({ ...e, form: { ...e.form, ...fields } }));
  const edit = (next: CatalogEntry) => {
    setEntry({ ...next, form: prepareEditorForm(next.form) });
    if (preview.current) preview.current.open = false;
    setSize(null);
    editor.current?.scrollIntoView({ block: "start" });
    editor.current
      ?.querySelector<HTMLInputElement>("#catalogo-nome")
      ?.focus({ preventScroll: true });
  };
  const mut = useMutation({
    mutationFn: (publicar: boolean) =>
      save({ data: { id: entry.id, revisao: entry.revisao, form, publicar } }),
    onSuccess: async (_result, publicar) => {
      setEntry(freshEntry());
      setSize(null);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["catalogo-servicos"] }),
        qc.invalidateQueries({ queryKey: ["servicos"] }),
        qc.invalidateQueries({ queryKey: ["empresa-publica"] }),
      ]);
      toast.success(publicar ? "Serviço salvo." : "Rascunho salvo.");
    },
    onError: (e: Error) => {
      toast.error(e.message || "Erro ao salvar serviço");
      void qc.invalidateQueries({ queryKey: ["catalogo-servicos"] });
    },
  });
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
      <Card className="min-w-0 self-start">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display font-semibold">Catálogo de serviços</h3>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={mut.isPending}
              onClick={() => edit(freshEntry())}
            >
              Novo serviço
            </Button>
          </div>
          {query.isPending && (
            <p role="status" className="text-sm">
              Carregando serviços…
            </p>
          )}
          {query.isError && (
            <Button type="button" variant="outline" onClick={() => query.refetch()}>
              Tentar carregar o catálogo novamente
            </Button>
          )}
          {query.data?.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum serviço cadastrado ainda.</p>
          )}
          {query.data?.map((s) => (
            <article
              aria-label={s.form.nome}
              key={s.id}
              className="space-y-2 rounded-lg border p-3"
            >
              <h4 className="break-words font-medium">{s.form.nome}</h4>
              <div className="flex flex-wrap gap-1">
                {s.form.categoria && <Badge variant="outline">{s.form.categoria}</Badge>}
                {s.pendente && (
                  <Badge variant="secondary">
                    {s.confirmado ? "Alterações em rascunho" : "Rascunho"}
                  </Badge>
                )}
                {!s.form.ativo && <Badge variant="secondary">Arquivado</Badge>}
                {!s.form.disponivel_online && <Badge variant="secondary">Offline</Badge>}
              </div>
              <p className="text-sm text-muted-foreground">
                {[
                  s.form.preco_padrao != null && brl(s.form.preco_padrao),
                  s.form.tempo_estimado_min && `${s.form.tempo_estimado_min} min`,
                  `${s.form.pontos_gerados} pts`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {s.form.descricao && (
                <p className="line-clamp-2 break-words text-sm">{s.form.descricao}</p>
              )}
              <div className="flex gap-2">
                <Button
                  type="button"
                  disabled={mut.isPending}
                  size="sm"
                  variant="outline"
                  onClick={() => edit(s)}
                >
                  Editar
                </Button>
                <Button
                  type="button"
                  disabled={mut.isPending}
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    edit({
                      ...freshEntry(),
                      form: { ...s.form, nome: `${s.form.nome.slice(0, 72)} (cópia)` },
                    })
                  }
                >
                  Duplicar
                </Button>
              </div>
            </article>
          ))}
        </CardContent>
      </Card>
      <Card className="min-w-0">
        <CardContent className="p-4">
          <form
            ref={editor}
            key={entry.id}
            className="scroll-mt-20"
            onSubmit={(e) => {
              e.preventDefault();
              mut.mutate(false);
            }}
          >
            <fieldset disabled={mut.isPending} className="min-w-0 space-y-4">
              <h3 className="font-display font-semibold">
                {entry.revisao || entry.confirmado ? "Editar serviço" : "Novo serviço"}
              </h3>
              <label className="block space-y-1 text-sm">
                <span>Nome do serviço</span>
                <Input
                  id="catalogo-nome"
                  required
                  maxLength={80}
                  value={form.nome}
                  onChange={(e) => update({ nome: e.target.value })}
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span>Categoria</span>
                <Input
                  placeholder="Ex.: Lavagem"
                  maxLength={80}
                  value={form.categoria ?? ""}
                  onChange={(e) => update({ categoria: e.target.value })}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-sm">
                  <span>Preço padrão (R$)</span>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={form.preco_padrao ?? ""}
                    onChange={(e) =>
                      update({
                        preco_padrao: e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label className="text-sm">
                  <span>Duração (min)</span>
                  <Input
                    type="number"
                    min="1"
                    max="1440"
                    value={form.tempo_estimado_min ?? ""}
                    onChange={(e) =>
                      update({
                        tempo_estimado_min: e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                  />
                </label>
              </div>
              <details className="rounded-lg border p-3">
                <summary className="cursor-pointer text-sm font-semibold">Preços por porte</summary>
                <p className="my-2 text-xs text-muted-foreground">
                  O porte sem valor próprio usa o preço padrão.
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {sizes.map((s) => (
                    <label className="text-sm" key={s}>
                      <span>{sizeLabels[s]} (R$)</span>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        inputMode="decimal"
                        placeholder="Padrão"
                        value={form[`preco_${s}`] ?? ""}
                        onChange={(e) =>
                          update({
                            [`preco_${s}`]: e.target.value === "" ? null : Number(e.target.value),
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              </details>
              <div ref={description} tabIndex={-1} className="scroll-mt-4">
                <ServiceDescription
                  key={entry.id}
                  form={form}
                  update={update}
                  showPreview={showPreview}
                />
              </div>
              <details className="space-y-3 rounded-lg border p-3">
                <summary className="cursor-pointer text-sm font-semibold">
                  Foto, pontos e comissão
                </summary>
                <ImageUploadField
                  preservePreviousFile
                  bucket="service-images"
                  label="Foto do serviço"
                  aspect="video"
                  value={form.foto_url || null}
                  onChange={(url) => update({ foto_url: url })}
                />
                <label className="block text-sm">
                  <span>Pontos gerados</span>
                  <Input
                    type="number"
                    min={0}
                    max={100000}
                    value={form.pontos_gerados}
                    onChange={(e) => update({ pontos_gerados: Number(e.target.value) })}
                  />
                </label>
                <label className="block text-sm">
                  <span>Tipo de comissão</span>
                  <select
                    value={form.comissao_tipo ?? ""}
                    className="block min-h-11 w-full rounded-md border bg-background px-2"
                    onChange={(e) =>
                      update({
                        comissao_tipo: (e.target.value || null) as ServiceForm["comissao_tipo"],
                      })
                    }
                  >
                    <option value="">Sem comissão</option>
                    <option value="fixo">Valor fixo</option>
                    <option value="percentual">Percentual</option>
                  </select>
                </label>
                {form.comissao_tipo && (
                  <label className="block text-sm">
                    <span>Valor da comissão</span>
                    <Input
                      type="number"
                      min={0}
                      max={100000}
                      step="0.01"
                      value={form.comissao_valor}
                      onChange={(e) => update({ comissao_valor: Number(e.target.value) })}
                    />
                  </label>
                )}
              </details>
              <div className="flex flex-wrap gap-4 text-sm">
                <label>
                  <input
                    type="checkbox"
                    checked={form.disponivel_online}
                    onChange={(e) => update({ disponivel_online: e.target.checked })}
                  />{" "}
                  Disponível online
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={form.ativo}
                    onChange={(e) => update({ ativo: e.target.checked })}
                  />{" "}
                  Serviço ativo
                </label>
              </div>
              <details ref={preview} className="space-y-3 scroll-mt-4 rounded-lg border p-3">
                <summary className="cursor-pointer text-sm font-semibold">
                  Prévia do agendamento
                </summary>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    description.current?.focus({ preventScroll: true });
                    description.current?.scrollIntoView({ block: "start" });
                  }}
                >
                  Voltar a editar a descrição
                </Button>
                <VehicleSizeField value={size} onChange={setSize} />
                <div style={bookingThemeStyle(branding.data ?? DEFAULT_BOOKING_BRANDING)}>
                  <ServiceCard
                    service={form}
                    size={size}
                    onChoose={() =>
                      toast.info("No agendamento, o cliente segue para a escolha da data.")
                    }
                  />
                </div>
                {(!form.ativo || !form.disponivel_online) && (
                  <p className="text-xs">
                    Ative o serviço e a disponibilidade online para exibi-lo na vitrine.
                  </p>
                )}
              </details>
              <div className="grid gap-2">
                <Button type="submit" variant="outline" disabled={!form.nome.trim()}>
                  Salvar como rascunho
                </Button>
                <Button
                  type="button"
                  disabled={
                    !form.nome.trim() ||
                    form.preco_padrao === null ||
                    form.tempo_estimado_min === null ||
                    form.sugestao_pendente
                  }
                  onClick={() => {
                    if (editor.current?.reportValidity()) mut.mutate(true);
                  }}
                >
                  Salvar serviço
                </Button>
              </div>
            </fieldset>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
