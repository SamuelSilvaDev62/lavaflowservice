import * as React from "react";
import { EmailLayout, EmailText } from "./email-layout";

interface Props {
  siteName: string;
  siteUrl: string;
  recipient: string;
  confirmationUrl: string;
}
export const SignupEmail = ({ siteName, confirmationUrl }: Props) => (
  <EmailLayout
    preview="Confirme seu e-mail no LavaFlow"
    title="Confirme seu e-mail"
    action={{ label: "Confirmar e-mail", url: confirmationUrl }}
    security="Se você não criou esta conta, ignore esta mensagem. Não compartilhe este link."
  >
    <EmailText>
      Recebemos seu cadastro no {siteName}. Confirme seu endereço de e-mail para concluir o acesso à
      sua conta.
    </EmailText>
  </EmailLayout>
);
export default SignupEmail;
