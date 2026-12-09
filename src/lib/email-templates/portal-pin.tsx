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
    preview="Use seu PIN para acessar o portal."
    title="Seu código de acesso"
    code={portalPin(code)}
    security="Se você não solicitou este cadastro ou acesso, ignore esta mensagem. Não compartilhe códigos ou links."
  >
    <EmailText>
      Olá, {name || "cliente"}! Use este código no portal{businessName ? ` de ${businessName}` : ""}{" "}
      para continuar o acesso.
    </EmailText>
    {expiresInMinutes && expiresInMinutes > 0 ? (
      <EmailText>Validade: {expiresInMinutes} minutos.</EmailText>
    ) : null}
  </EmailLayout>
);
export const template = {
  component: Email,
  subject: "Seu PIN de acesso ao portal LavaFlow",
  displayName: "Seu código de acesso — Portal do cliente",
  previewData: {
    name: "Marina",
    businessName: "Lava-rápido Exemplo",
    code: "482913",
    confirmationUrl: "https://lavaflow.dev/",
    expiresInMinutes: 10,
  },
} satisfies TemplateEntry;
