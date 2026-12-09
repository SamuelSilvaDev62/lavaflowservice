import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { RegisteredCustomer } from "@/lib/customer-registration";

type Props = {
  id?: string;
  customers?: RegisteredCustomer[];
  value: string;
  onValueChange: (id: string, customer: RegisteredCustomer) => void;
  onSearch: (query: string) => Promise<{ clientes: RegisteredCustomer[] }>;
  disabled?: boolean;
};

export function CustomerCombobox({ id, customers = [], value, onValueChange, onSearch, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<RegisteredCustomer[]>(customers);
  const [selectedCustomer, setSelectedCustomer] = useState<RegisteredCustomer | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const onSearchRef = useRef(onSearch);
  const listId = useId();

  useEffect(() => { onSearchRef.current = onSearch; }, [onSearch]);
  const selected = customers.find(c => c.id === value) ?? (selectedCustomer?.id === value ? selectedCustomer : results.find(c => c.id === value));
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError(false);
    const timer = window.setTimeout(async () => {
      try {
        const response = await onSearchRef.current(query.trim());
        if (active) setResults(response.clientes);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }, query.trim() ? 300 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [open, query, retryKey]);
  const close = () => { setOpen(false); setQuery(""); };
  return <div className="space-y-1" onKeyDown={e => { if (e.key === "Escape" && open) { e.stopPropagation(); close(); } }}>
    <Button id={id} type="button" variant="outline" disabled={disabled} aria-expanded={open} aria-controls={listId}
      className="min-h-11 w-full justify-between gap-2 font-normal" onClick={() => { if (open) close(); else setOpen(true); }}>
      <span className="truncate">{selected?.nome ?? "Selecione o cliente"}</span><ChevronDown className="h-4 w-4 shrink-0" />
    </Button>
    {open && <div id={listId} className="space-y-2 rounded-xl border bg-popover p-2">
      <Input autoFocus maxLength={120} aria-label="Pesquisar cliente por nome ou telefone" placeholder="Buscar nome ou telefone..." value={query}
        onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === "Enter") e.preventDefault(); }} />
      {loading ? <p role="status" className="p-2 text-sm">Buscando clientes...</p> : error ?
        <div role="alert" className="space-y-2 p-2 text-sm">Não foi possível pesquisar os clientes.
          <Button type="button" variant="outline" onClick={() => setRetryKey(key => key + 1)}>Tentar novamente</Button></div> :
        <div className="max-h-[min(30dvh,15rem)] overflow-y-auto overscroll-contain" role="group" aria-label="Resultados da pesquisa">
          {results.map(c => <button key={c.id} type="button" aria-pressed={value === c.id}
            className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 py-1 text-left hover:bg-accent focus-visible:outline-primary"
            onClick={() => { setSelectedCustomer(c); onValueChange(c.id, c); close(); }}>
            <span className="min-w-0"><span className="block truncate text-sm font-medium">{c.nome}</span>
              {c.telefone && <span className="block text-xs text-muted-foreground">{c.telefone}</span>}</span>
            {value === c.id && <Check className="h-4 w-4 shrink-0" />}
          </button>)}
          {!results.length && <p role="status" className="p-2 text-sm text-muted-foreground">Nenhum cliente encontrado.</p>}
          {results.length === 30 && <p className="p-2 text-xs text-muted-foreground">Mostrando até 30 resultados. Refine a busca.</p>}
        </div>}
    </div>}
  </div>;
}
