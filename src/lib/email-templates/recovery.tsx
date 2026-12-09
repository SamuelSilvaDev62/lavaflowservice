import * as React from "react";
import { EmailLayout, EmailText } from "./email-layout";

interface Props {
  siteName: string;
  confirmationUrl: string;
}
export const RecoveryEmail = ({ siteName, confirmationUrl }: Props) => (
  <EmailLayout
    preview="Redefina sua senha do LavaFlow"
    title="Redefinir senha"
    action={{ label: "Redefinir senha", url: confirmationUrl }}
    security="Se você não solicitou esta alteração, ignore este e-mail. Sua senha não será alterada. Nunca compartilhe este link."
  >
    <EmailText>
      Recebemos uma solicitação para redefinir sua senha no {siteName}. Use o botão abaixo para
      escolher uma nova senha.
    </EmailText>
  </EmailLayout>
);
export default RecoveryEmail;
