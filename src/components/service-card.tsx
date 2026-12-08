import { useId } from "react";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { brl } from "@/lib/format";
import {
  cleanShowcase,
  priceForSize,
  sizeLabels,
  sizes,
  type ShowcaseService,
  type VehicleSize,
} from "@/lib/service-showcase";
import { cn } from "@/lib/utils";

export function VehicleSizeField({
  value,
  onChange,
}: {
  value: VehicleSize | null;
  onChange: (size: VehicleSize | null) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-semibold">
        Porte do veículo
      </label>
      <select
        id={id}
        className="block min-h-11 w-full rounded-md border bg-background px-3 text-sm"
        value={value ?? ""}
        onChange={(e) => onChange((e.target.value || null) as VehicleSize | null)}
      >
        <option value="">Selecione o porte</option>
        {sizes.map((s) => (
          <option key={s} value={s}>
            {sizeLabels[s]}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ServiceCard({
  service,
  size,
  selected,
  onChoose,
}: {
  service: ShowcaseService;
  size: VehicleSize | null;
  selected?: boolean;
  onChoose?: () => void;
}) {
  const price = priceForSize(service, size);
  const {
    details: { inclusos, extras, duvidas },
    description,
  } = cleanShowcase(service);
  return (
    <article
      aria-label={service.nome || "Serviço"}
      className={cn(
        "min-w-0 space-y-3 rounded-2xl border bg-card p-4 shadow-sm",
        selected && "ring-2 ring-primary",
      )}
    >
      {service.foto_url && (
        <img
          src={service.foto_url}
          alt=""
          loading="lazy"
          className="aspect-[2.5] w-full rounded-lg object-cover"
        />
      )}
      {service.categoria && (
        <Badge variant="secondary" className="max-w-full whitespace-normal break-words">
          {service.categoria}
        </Badge>
      )}
      <h3 className="break-words font-display text-lg font-semibold leading-tight">
        {service.nome}
      </h3>
      {description.trim() && (
        <p className="whitespace-pre-line break-words text-sm text-muted-foreground">
          {description}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        {!size && price !== null ? (
          <span>Preço único para todos os portes</span>
        ) : price !== null ? (
          <strong className="text-primary">{brl(price)}</strong>
        ) : (
          <span>
            {size || service.preco_padrao === null
              ? "Preço a informar"
              : "O preço varia conforme o porte"}
          </span>
        )}
        {service.tempo_estimado_min != null && (
          <span className="inline-flex items-center gap-1">
            <Clock className="size-4" aria-hidden />
            {service.tempo_estimado_min} min
          </span>
        )}
      </div>
      {inclusos.length + extras.length + duvidas.length > 0 && (
        <details className="rounded-lg border px-3">
          <summary className="cursor-pointer py-3 text-sm font-semibold">Ver detalhes</summary>
          <div className="space-y-3 pb-3 text-sm">
            {(
              [
                ["O que está incluso", inclusos],
                ["Cobrado à parte", extras],
              ] as const
            ).map(
              ([title, items]) =>
                items.length > 0 && (
                  <div key={title}>
                    <h4 className="font-semibold">{title}</h4>
                    <ul className="list-disc space-y-1 break-words pl-5">
                      {items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ),
            )}
            {duvidas.length > 0 && (
              <div>
                <h4 className="font-semibold">Dúvidas comuns</h4>
                <dl className="space-y-2 break-words">
                  {duvidas.map((faq, i) => (
                    <div key={i}>
                      <dt className="font-medium">{faq.pergunta}</dt>
                      <dd className="text-muted-foreground">{faq.resposta}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </details>
      )}
      <Button
        type="button"
        className="min-h-11 w-full whitespace-normal"
        disabled={price === null || !onChoose}
        onClick={onChoose}
      >
        Escolher e ver horários
      </Button>
    </article>
  );
}
