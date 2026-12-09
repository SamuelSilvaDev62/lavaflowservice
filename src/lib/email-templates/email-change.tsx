import * as React from "react";
import { EmailLayout, EmailText } from "./email-layout";

interface Props {
  siteName: string;
  oldEmail: string;
  email: string;
  newEmail: string;
  confirmationUrl: string;
}
export const EmailChangeEmail = ({ siteName, oldEmail, newEmail, confirmationUrl }: Props) => (
  <EmailLayout
    preview="Confirme a alteração de e-mail no LavaFlow"
    title="Confirmar alteração de e-mail"
    action={{ label: "Confirmar alteração", url: confirmationUrl }}
    security="Se você não solicitou esta alteração, não use o link e revise a segurança da sua conta."
  >
    <EmailText>
      Foi solicitada a alteração do e-mail da sua conta no {siteName}
      {oldEmail ? ` de ${oldEmail}` : ""}
      {newEmail ? ` para ${newEmail}` : ""}.
    </EmailText>
    <EmailText>Confirme somente se você solicitou esta alteração.</EmailText>
  </EmailLayout>
);
export default EmailChangeEmail;
