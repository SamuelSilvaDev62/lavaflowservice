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
    preview="Seu cadastro no portal foi realizado."
    title="Cadastro realizado"
    security="Se você não solicitou este cadastro ou acesso, ignore esta mensagem. Não compartilhe códigos ou links."
  >
    <EmailText>
      Olá, {name || "cliente"}! Seu cadastro{businessName ? ` em ${businessName}` : ""} foi
      realizado.
    </EmailText>
    <EmailText>
      Para acessar o portal, siga a confirmação de e-mail ou o código de acesso solicitado. O
      cadastro, sozinho, não libera seu histórico.
    </EmailText>
    {expiresInMinutes && expiresInMinutes > 0 ? (
      <EmailText>Validade: {expiresInMinutes} minutos.</EmailText>
    ) : null}
  </EmailLayout>
);
export const template = {
  component: Email,
  subject: "Cadastro no portal LavaFlow",
  displayName: "Cadastro realizado — Portal do cliente",
  previewData: {
    name: "Marina",
    businessName: "Lava-rápido Exemplo",
    code: "482913",
    confirmationUrl: "https://lavaflow.dev/",
    expiresInMinutes: 10,
  },
} satisfies TemplateEntry;
