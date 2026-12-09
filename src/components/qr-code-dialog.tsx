import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Download, Copy } from "lucide-react";
import { toast } from "sonner";

export function QrCodeDialog({
  open, onOpenChange, url, title = "Compartilhe seu plano",
  description = "Escaneie o QR Code ou copie o link.",
  filename = "qrcode-plano.png",
}: {
  open: boolean; onOpenChange: (o: boolean) => void; url: string;
  title?: string; description?: string; filename?: string;
}) {
  const [result, setResult] = useState<{ url: string; png: string | null } | null>(null);
  const current = result?.url === url ? result : null;
  useEffect(() => {
    if (!open || !url) return;
    let cancelled = false;
    // Generate on the device only when needed. No external QR service.
    import("qrcode")
      .then(({ default: QRCode }) => QRCode.toDataURL(url, { width: 400, margin: 4 }))
      .then(png => { if (!cancelled) setResult({ url, png }); })
      .catch(() => { if (!cancelled) setResult({ url, png: null }); });
    return () => { cancelled = true; };
  }, [open, url]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copiado");
    } catch {
      toast.error("Não foi possível copiar. Selecione e copie o endereço abaixo.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%_-_2rem)] max-w-sm gap-3">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {current?.png ? (
            <img src={current.png} alt={title} width={240} height={240} className="mx-auto h-auto w-full max-w-[240px] rounded-lg border bg-white" />
          ) : current ? (
            <p role="alert" className="rounded-lg bg-muted p-3 text-sm">Não foi possível gerar o QR Code. Você ainda pode copiar o link.</p>
          ) : (
            <p role="status" className="rounded-lg bg-muted p-3 text-sm">Gerando QR Code…</p>
          )}
          <div className="select-all rounded-lg bg-muted p-3 text-xs [overflow-wrap:anywhere]">{url}</div>
          <div className="grid grid-cols-1 gap-2 min-[340px]:grid-cols-2">
            <Button type="button" variant="outline" className="min-h-11" onClick={copyLink}><Copy className="h-4 w-4 mr-1" />Copiar link</Button>
            {current?.png && (
              <Button asChild variant="outline" className="min-h-11"><a href={current.png} download={filename}><Download className="h-4 w-4 mr-1" />Baixar QR</a></Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
