# E-mails do portal — homologação

## Entregue
- Remetente: LavaFlow <noreply@lavaflow.dev>; domínio ativo confirmado em 09/12/2026.
- Três mensagens de app: cadastro, PIN temporário de acesso, confirmação de e-mail.
- Seis mensagens de autenticação gerenciada: cadastro/confirmação, convite, link de acesso, redefinição de senha, alteração de e-mail, confirmação de identidade.
- Texto PT-BR, layout compartilhado, fundo branco, identidade visual LavaFlow e avisos de segurança sem conteúdo promocional.
- PIN de exemplo e prazo aparecem apenas nas prévias. O modelo não gera credenciais, não redefine o PIN permanente da equipe e não define o prazo de expiração do serviço de autenticação.
- URLs de autenticação permanecem exatamente as fornecidas pelo serviço. URLs das mensagens próprias do portal aceitam apenas HTTPS em lavaflow.dev/www.lavaflow.dev, sem credenciais ou porta alternativa.
- Autenticação/assinatura do webhook preservada pelo handler gerenciado. Não há endpoint público de envio genérico nem nova tabela de e-mail.

## Evidências
- 2 testes de segurança passaram em `tests/portal-email-policy.test.mjs` (destino dos links e validade/formato do PIN).
- Playwright: três prévias de app e seis de autenticação renderizadas em 360 × 800 sem rolagem horizontal.
- Prévia sem credencial retornou 401. Webhook sem assinatura foi rejeitado.
- Capturas do PIN e redefinição revisadas visualmente; nenhum envio real realizado.
- Compilação da prévia: build OK. Lint específico sem erros; avisos de fast refresh nos três modelos decorrem do contrato de exportação `template` do serviço de e-mail.

## Limites e ativação
- Esta entrega prepara as mensagens; não implementa o fluxo OTP do portal nem telas de solicitação/alteração de senha.
- Histórico público por telefone permanece bloqueado; permissões, Stripe e registros de clientes não foram alterados.
- As três mensagens próprias do portal ainda não têm gatilhos de envio. Ao implementar o fluxo, validar identidade e vínculo ao estabelecimento, aplicar limites distribuídos existentes, usar evento verificado como chave idempotente e checar a política Demo antes de enviar; nunca aceitar destinatário/modelo arbitrários do navegador.
- Customização dos e-mails de autenticação é ativada na primeira publicação autorizada após aceitar o draft; nada foi publicado nesta rodada.
- Descadastro das mensagens próprias é gerenciado pelo serviço e não pode ser removido. Não se deve usar essas mensagens como substituto da entrega gerenciada dos e-mails de autenticação.
