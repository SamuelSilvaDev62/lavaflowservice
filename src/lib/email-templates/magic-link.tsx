import * as React from "react";
import { EmailLayout, EmailText } from "./email-layout";

interface Props {
  siteName: string;
  confirmationUrl: string;
}
export const MagicLinkEmail = ({ siteName, confirmationUrl }: Props) => (
  <EmailLayout
    preview="Seu link de acesso ao LavaFlow"
    title="Seu acesso ao LavaFlow"
    action={{ label: "Acessar minha conta", url: confirmationUrl }}
    security="Se você não solicitou este acesso, ignore esta mensagem. Não compartilhe o link."
  >
    <EmailText>
      Use o botão abaixo para entrar no {siteName}. Este link é pessoal e tem validade limitada.
    </EmailText>
  </EmailLayout>
);
export default MagicLinkEmail;
