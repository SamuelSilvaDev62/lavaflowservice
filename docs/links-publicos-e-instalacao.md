# Links públicos e app no celular

- Equipe: `https://lavaflow.dev/equipe/nome-da-loja`, com QR Code. Continua exigindo o PIN de um colaborador autorizado.
- Agenda: `https://lavaflow.dev/agenda/nome-da-loja`, sem QR Code. A rota antiga `/agendar/...` e os identificadores já divulgados continuam funcionando.
- Ao preencher um nome real nas configurações, os endereços gerados pelo sistema ganham um alias normalizado. Em caso de homônimos, o banco reserva o primeiro endereço disponível (por exemplo, `-2`). O alias permanece estável depois de alterações no nome da loja. Um endereço amigável já personalizado é preservado. A implantação não altera links privados.
- Aplicar a migração e confirmar o resultado antes de publicar o código. Ela acrescenta um alias derivado do nome comercial à consulta pública existente; não toca no armazenamento de arquivos, nos PINs nem nas permissões de agenda.
- No Android, abrir `lavaflow.dev` diretamente no Chrome, escolher **Instalar**, e abrir pelo ícone novo. **Criar atalho** pode abrir uma aba comum. No iPhone, Safari → Compartilhar → Adicionar à Tela de Início → **Abrir como App da Web**, se o sistema exibir a opção.
- Conferir em celular real: abrir pelo ícone sem a barra do navegador, entrar com e-mail e com Google, e voltar ao app depois do login externo. Um site externo pode abrir fora do app; o LavaFlow não força a remoção da barra nessa etapa.
