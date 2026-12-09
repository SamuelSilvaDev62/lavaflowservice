import * as React from "react";
import { EmailLayout, EmailText } from "./email-layout";

interface Props {
  token: string;
}
export const ReauthenticationEmail = ({ token }: Props) => (
  <EmailLayout
    preview="Seu código de confirmação do LavaFlow"
    title="Confirme sua identidade"
    code={token}
    security="Este código tem validade limitada. Não compartilhe com ninguém. Se não solicitou, ignore este e-mail."
  >
    <EmailText>
      Use este código no LavaFlow para confirmar sua identidade e continuar a operação solicitada.
    </EmailText>
  </EmailLayout>
);
export default ReauthenticationEmail;
