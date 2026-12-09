import * as React from "react";
import { EmailLayout, EmailText } from "./email-layout";
import { portalActionUrl, portalPin } from "./portal-email-policy";
import type { TemplateEntry } from "./registry";

interface Props {
  name?: string;
  businessName?: string;
  code?: string;
  confirmationUrl?: string;
  expiresInMinutes?: number;
}
const Email = ({ name, businessName, code, confirmationUrl, expiresInMinutes }: Props) => (
  <EmailLayout
    preview="Confirme seu e-mail para continuar no portal."
    title="Confirme seu e-mail"
    action={
      portalActionUrl(confirmationUrl)
        ? { label: "Confirmar e-mail", url: portalActionUrl(confirmationUrl) ?? "" }
        : undefined
    }
    security="Se você não solicitou este cadastro ou acesso, ignore esta mensagem. Não compartilhe códigos ou links."
  >
    <EmailText>
      Olá, {name || "cliente"}! Confirme seu endereço de e-mail para continuar no portal
      {businessName ? ` de ${businessName}` : ""}.
    </EmailText>
    {expiresInMinutes && expiresInMinutes > 0 ? (
      <EmailText>Validade: {expiresInMinutes} minutos.</EmailText>
    ) : null}
  </EmailLayout>
);
export const template = {
  component: Email,
  subject: "Confirme seu e-mail no portal LavaFlow",
  displayName: "Confirme seu e-mail — Portal do cliente",
  previewData: {
    name: "Marina",
    businessName: "Lava-rápido Exemplo",
    code: "482913",
    confirmationUrl: "https://lavaflow.dev/",
    expiresInMinutes: 10,
  },
} satisfies TemplateEntry;
