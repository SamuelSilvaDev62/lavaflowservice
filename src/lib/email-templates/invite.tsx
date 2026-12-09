import * as React from "react";
import { EmailLayout, EmailText } from "./email-layout";

interface Props {
  siteName: string;
  siteUrl: string;
  confirmationUrl: string;
}
export const InviteEmail = ({ siteName, confirmationUrl }: Props) => (
  <EmailLayout
    preview="Você recebeu um convite para o LavaFlow"
    title="Seu convite chegou"
    action={{ label: "Aceitar convite", url: confirmationUrl }}
    security="Se você não esperava este convite, ignore esta mensagem."
  >
    <EmailText>
      Você recebeu um convite para participar do {siteName}. Aceite o convite para concluir seu
      cadastro.
    </EmailText>
  </EmailLayout>
);
export default InviteEmail;
