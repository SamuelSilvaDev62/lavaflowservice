import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalLinks, ProviderIdentity } from "@/components/legal-links";
import { privacyEmail } from "@/lib/legal";

export const Route = createFileRoute("/politica-de-privacidade")({
  head: () => ({ meta: [{ title: "Política de Privacidade | LavaFlow" }] }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-5 py-12 text-foreground sm:px-8">
      <Link to="/lp" className="text-sm underline underline-offset-4">Voltar ao LavaFlow</Link>
      <h1 className="text-3xl font-bold">Política de Privacidade</h1>
      <ProviderIdentity />
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Dados da sua conta LavaFlow</h2>
        <p>Usamos dados como nome, e-mail, informações do estabelecimento, permissões e registros técnicos para autenticar usuários, operar a plataforma, manter a segurança e prestar suporte. Para assinaturas pagas, a Stripe processa o pagamento; o LavaFlow usa referências e o status da assinatura para gerenciar o acesso ao plano.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Dados de clientes do estabelecimento</h2>
        <p>Na agenda e no atendimento, o sistema pode tratar nome, telefone, dados do veículo, agendamentos, ordens de serviço e anexos incluídos pela equipe. Quando o lava-rápido define como usa esses dados para prestar seu serviço, ele é responsável por esse tratamento, e o LavaFlow processa os dados para oferecer a plataforma conforme suas instruções.</p>
        <p>Para questões sobre um agendamento ou atendimento específico, procure também o estabelecimento que recebeu o pedido.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Provedores e recursos opcionais</h2>
        <p>A plataforma usa serviços de hospedagem, banco de dados e autenticação, incluindo Lovable e Supabase. Ao escolher entrar com Google ou contratar uma assinatura via Stripe, você também usa o respectivo provedor. O envio de e-mails transacionais e recursos opcionais, como notificações ou assistência por IA, podem envolver provedores conforme o recurso usado.</p>
      </section>
      <section className="space-y-2" id="cookies">
        <h2 className="text-xl font-semibold">Cookies e armazenamento no navegador</h2>
        <p>O LavaFlow usa armazenamento no navegador para manter a sessão de login e funções do aplicativo web. Serviços acessados por escolha do usuário, como login com Google ou checkout da Stripe, podem aplicar suas próprias regras de armazenamento. Limpar os dados do site pode encerrar a sessão e remover preferências deste navegador.</p>
        <p>O aceite dos Termos de Uso não autoriza rastreamento publicitário.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Retenção e seus direitos</h2>
        <p>O prazo depende da finalidade, do tipo de registro e das obrigações aplicáveis. A exclusão pode ter exceções quando a guarda for necessária, por exemplo, para atender obrigação legal.</p>
        {privacyEmail ? (
          <p>Para solicitar acesso, correção, exclusão ou informações sobre o tratamento de seus dados, fale com <a href={`mailto:${privacyEmail}`} className="underline">{privacyEmail}</a>. Podemos confirmar sua identidade antes de atender ao pedido. Não envie senhas ou dados completos de cartão.</p>
        ) : (
          <p role="note">Prévia: o canal de privacidade ainda não está configurado nesta versão.</p>
        )}
      </section>
      <LegalLinks />
    </main>
  );
}
