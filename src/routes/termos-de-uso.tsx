import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalLinks, ProviderIdentity } from "@/components/legal-links";
import { TERMS_VERSION, supportEmail } from "@/lib/legal";

export const Route = createFileRoute("/termos-de-uso")({
  head: () => ({ meta: [{ title: "Termos de Uso | LavaFlow" }] }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-5 py-12 text-foreground sm:px-8">
      <Link to="/lp" className="text-sm underline underline-offset-4">Voltar ao LavaFlow</Link>
      <h1 className="text-3xl font-bold">Termos de Uso</h1>
      <p className="text-sm text-muted-foreground">Versão {TERMS_VERSION}</p>
      <ProviderIdentity />
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">A plataforma</h2>
        <p>O LavaFlow ajuda lava-rápidos e estéticas automotivas a organizar agendamentos, atendimentos e ordens de serviço. O serviço contratado pelo consumidor com o estabelecimento é distinto da assinatura da plataforma.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Conta e uso da equipe</h2>
        <p>Mantenha os dados da conta atualizados e não compartilhe senhas ou códigos de acesso. O estabelecimento deve conceder à equipe apenas as permissões necessárias e revogar acessos que não forem mais usados.</p>
        <p>Não use a plataforma para acessar dados sem autorização, enviar mensagens abusivas ou prejudicar o funcionamento do serviço.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Planos, renovação e cancelamento</h2>
        <p>Criar uma conta gratuita não contrata um plano pago. Antes de confirmar uma assinatura, confira o preço, a periodicidade e as condições exibidas na contratação. Se não quiser renovar, acesse Configurações → Assinatura → Gerenciar assinatura. Cancelar a renovação e solicitar reembolso são ações distintas.</p>
        {supportEmail &&
          <p>Para dificuldades com cancelamento ou pedidos de reembolso, escreva para <a className="underline" href={`mailto:${supportEmail}`}>{supportEmail}</a>. Nenhuma condição destes Termos restringe direitos previstos na legislação aplicável.</p>}
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">Dados e privacidade</h2>
        <p>Cadastre somente os dados necessários de clientes e equipe. A <Link to="/politica-de-privacidade" className="underline">Política de Privacidade</Link> explica como esses dados são tratados e como solicitar atendimento.</p>
      </section>
      <LegalLinks />
    </main>
  );
}
