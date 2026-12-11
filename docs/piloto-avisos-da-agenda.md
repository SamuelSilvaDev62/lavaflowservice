# Piloto isolado: avisos de agendamento

Sem WhatsApp, envio a clientes ou implantação em produção. Android Chrome e iPhone (LavaFlow adicionado à tela inicial) são os alvos do piloto.

## Ativação restrita
1. Subir um ambiente HTTPS isolado, com Supabase e credenciais separados da produção. Não usar as credenciais do banco do LavaFlow publicado nem um iframe de prévia do editor. Criar duas lojas fictícias, com contas de proprietário e reservas de teste.
2. Aplicar somente a migração `0012_booking_alert_pilot` ao banco isolado. Configure `PUSH_PILOT_OWNER_IDS` com o UUID da conta autenticada do proprietário fictício em `auth.users.id` (não o ID do cadastro da empresa) e `PUSH_PILOT_STARTED_AT` com data/hora UTC de início (ISO 8601). Sem esses valores, a funcionalidade não aparece e nenhum push é enviado. A segunda loja fica fora do piloto.
3. Gere um par VAPID exclusivo do ambiente com Node, use os resultados no gerenciador de segredos como `PUSH_VAPID_PUBLIC_KEY` e `PUSH_VAPID_PRIVATE_KEY`. Não salvar em Git, no cliente, nem compartilhar a chave privada. A chave pública é retornada somente ao dono habilitado.
   ```sh
   node -e 'const c=require("node:crypto").createECDH("prime256v1"); console.log("PUBLIC:",c.generateKeys().toString("base64url")); console.log("PRIVATE:",c.getPrivateKey().toString("base64url"));'
   ```

## Teste no aparelho
1. Entre como dono de teste, abra **Agenda → Ativar notificações**, conceda permissão e bloqueie a tela. No iPhone, use o PWA aberto pelo ícone da tela inicial.
2. De outro navegador, crie uma reserva fictícia pelo link público da primeira loja. Confira um alerta sem nome, telefone ou placa. Toque nele: a Agenda deve focar a reserva correta; o status não muda automaticamente.
3. Faça outra reserva com as notificações desativadas. O pedido ainda deve aparecer no contador da Agenda. Repita na segunda loja e com uma reserva interna: nenhuma dessas duas ações deve disparar push para a primeira.
4. Com a permissão ativa, teste reservar pelo link em Android e iPhone (inclusive retorno ao app a partir da tela bloqueada). Não divulgar a funcionalidade como validada nesses dispositivos antes desse teste.

## Escopo de segurança
A inscrição do dispositivo é privada (RLS, acesso de serviço somente) e a API resolve o dono a partir da sessão autenticada. O servidor não aceita destinos arbitrários, não segue redirecionamentos e não envia dados do cliente. Reservas salvas continuam disponíveis na Agenda mesmo que o push falhe; a tentativa não é repetida no piloto. Até cinco aparelhos recentes são usados por dono. Para desligar o envio, remova a loja da lista de habilitação.

## Diagnóstico de entrega
O teste separado confirmou recebimento e abertura da reserva no Android. Isso não equivale ao teste ponta a ponta desta branch: repita o roteiro acima na Agenda do LavaFlow em homologação antes de publicar. O envio usa um prazo próprio após compor o aviso, não segue redirecionamentos e registra apenas a classe de erro e, quando houver, o código HTTP. Aceite do provedor não confirma que o sistema operacional exibiu o aviso.
