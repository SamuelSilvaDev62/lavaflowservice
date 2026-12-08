# Plano — Fase de testes em negócios reais (piloto)

## Estado atual verificado
- 7 estabelecimentos cadastrados, 1 marcado como demonstração (Lava Jato Itapeva). Base atual: 73 clientes, 55 agendamentos, 341 OS.
- Sem erros registrados na prévia no momento da verificação.
- Pendências em aberto: portal do cliente por e-mail (falta remetente de e-mail), limite por endereço de acesso (falta confirmação do proxy), conferência da Presença Digital logado na conta Demo.
- Divergências da Stripe identificadas antes: preço Growth cadastrado como R$179 (copy diz R$99) e duas assinaturas ativas duplicadas para um mesmo cliente. Precisam ser resolvidas antes de cobrar negócios reais.

## Onde o fluxo pode se perder
1. Primeiro acesso: estabelecimento novo entra num painel vazio sem saber o que fazer primeiro (serviços, horários, equipe, link de agendamento).
2. Link público de agendamento: se horários/serviços não estiverem configurados, o cliente final vê página vazia ou sem horários e desiste.
3. Agendamento → OS → entrega: muitos passos em telas diferentes (Agendamentos, Fila, Ordens); atendente pode não saber onde iniciar o atendimento.
4. Cobrança: preço divergente e assinatura duplicada podem gerar cobrança errada logo no primeiro cliente pagante.
5. Free → Growth: o usuário pode não entender por que algo está bloqueado ou como testar os 7 dias.
6. WhatsApp manual: sem retorno de entrega, o dono acha que a mensagem foi enviada.
7. Portal do cliente desligado: o cliente final não consegue consultar histórico.
8. Suporte: não há canal claro dentro do app para o piloto relatar problemas.
9. Sem medição: hoje não sabemos onde cada piloto trava (0 visitas registradas no site no período analisado).

## Etapas

### Etapa 1 — Bloqueadores antes do primeiro piloto (obrigatório)
- Corrigir na Stripe o preço do Growth para R$99 e resolver a assinatura duplicada (ação manual do proprietário; o app só valida).
- Checagem automática no app: alerta para administradores se o preço configurado não bater com o plano.
- Conferir a Presença Digital logado na conta Demo.
- Rodar varredura de segurança completa antes de publicar.
- Publicar e testar o site publicado: cadastro, login, link público de agendamento, celular.

### Etapa 2 — Primeiro acesso guiado
- Checklist "Deixe seu lava-rápido pronto" no Painel: serviços com preço, horário de funcionamento, capacidade, equipe, link de agendamento copiado, primeiro cliente, primeira OS.
- Progresso visível até concluir; some depois de 100%.
- Botão "Testar meu link" que abre a página pública e avisa se faltam horários ou serviços.

### Etapa 3 — Fluxo do dia sem se perder
- Na reserva, botão único "Iniciar atendimento" levando direto à OS criada.
- Na OS, próximo passo sempre destacado (em andamento → pronto → entregue) e lembrete de convite de avaliação ao entregar.
- Mensagens vazias com ação clara em Agendamentos, Fila, Ordens e Clientes.
- Revisar telas no celular (360px) para atendentes.

### Etapa 4 — Clareza comercial
- Tela de Planos: o que está incluso no Free, trial de 7 dias, quando acaba, o que acontece depois.
- Aviso 2 dias antes do fim do trial.
- Mensagem de bloqueio sempre explicando o benefício e com botão de iniciar teste.

### Etapa 5 — Feedback e suporte do piloto
- Botão "Relatar problema / sugestão" em todas as telas, salvando a tela atual, o estabelecimento e a mensagem, com lista para o administrador.
- Pergunta rápida de satisfação após 7 dias de uso.

### Etapa 6 — Medição do piloto
- Indicadores por estabelecimento real (excluindo a Demo): concluiu configuração, primeiro agendamento, primeira OS, uso semanal, link público usado.
- Painel interno simples do LavaFlow Admin com esses marcos, para saber quem está travando e onde.

### Etapa 7 — Pendências que dependem de terceiros
- Portal do cliente por e-mail com código: assim que um domínio de e-mail for configurado.
- Limite por endereço de acesso: após confirmar o comportamento do proxy.

## Detalhes técnicos
- Checklist de ativação derivado de consultas existentes (servicos, horarios, funcionarios, agendamentos, ordens_servico) por owner_id; sem nova tabela.
- Feedback: nova tabela `pilot_feedback` (owner_id, user_id, route, message, created_at) com RLS por dono e leitura administrativa via role; GRANTs explícitos.
- Métricas do piloto: agregar apenas via `admin_real_tenants` (regra do AGENTS.md).
- Validação do preço Stripe: leitura somente (GET) no servidor, comparando com `src/lib/plans.ts`.
- Testes: regra de checklist de ativação, exclusão da Demo nas métricas, permissão do feedback.

## Optional ideas
- Vídeo curto de boas-vindas no primeiro acesso.
- Importação de clientes por planilha.
