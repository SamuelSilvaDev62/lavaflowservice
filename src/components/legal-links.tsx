import { Link } from "@tanstack/react-router";
import { providerCnpj, providerName, supportEmail } from "@/lib/legal";

export function LegalLinks() {
  return (
    <nav aria-label="Informações legais" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
      <Link to="/termos-de-uso" className="underline underline-offset-4">Termos de Uso</Link>
      <Link to="/politica-de-privacidade" className="underline underline-offset-4">Privacidade</Link>
      <Link to="/politica-de-privacidade" hash="cookies" className="underline underline-offset-4">Cookies e armazenamento</Link>
      {supportEmail && <a href={`mailto:${supportEmail}`} className="underline underline-offset-4">Suporte</a>}
    </nav>
  );
}

export function ProviderIdentity() {
  if (!providerName) return null;
  return <p>{providerName}{providerCnpj ? ` · CNPJ ${providerCnpj}` : ""}</p>;
}
