# Google Agenda e notificações

As duas coisas usam o mesmo conector (Cloudflare Worker) do Notion. Atualize o código do Worker com o `notion-worker.js` desta versão antes de começar.

## Google Agenda

**O que são os "secrets":** quando você cadastra o Ponto no Google, ele te dá duas coisas: o **ID do cliente** (funciona como o "nome de usuário" do app no Google) e a **chave secreta do cliente** (a "senha" do app). Elas ficam guardadas no conector (Cloudflare), e não no site, porque o site é público e qualquer pessoa poderia ver a senha.

1. Entre em https://console.cloud.google.com e escolha o projeto **atelier-cebcb** no seletor do topo (é o mesmo do Firebase).
2. Menu ☰ › **APIs e serviços › Biblioteca**. Procure **Google Calendar API** e clique em **Ativar**.
3. Menu ☰ › **Google Auth Platform** (em português pode aparecer como "Plataforma de autenticação do Google"). Se aparecer "ainda não configurado", clique em **Começar** e preencha o nome do app (Ponto) e o seu e-mail. Em Público, escolha **Externo**.
   - **Público (Audience):** clique em **Publicar app** para ficar "Em produção". Se o app ficar em "Teste", o Google desconecta a agenda a cada 7 dias. No login vai aparecer "O Google não verificou este app": toque em **Avançado › Acessar Ponto (não seguro)**. Para uso pessoal, isso é normal.
   - **Acesso a dados (Data Access):** em **Adicionar ou remover escopos**, adicione `https://www.googleapis.com/auth/calendar` e salve.
4. Em **Google Auth Platform › Clientes (Clients)**, clique em **Criar cliente**:
   - Tipo: **Aplicativo da Web**. Nome: Ponto.
   - **URIs de redirecionamento autorizados › Adicionar URI**: `https://SEU-WORKER.workers.dev/google/callback`. Use o mesmo endereço do conector que está em Ajustes › Notion; o botão "Verificar conexão" do Ponto mostra esse endereço pronto para copiar.
   - Clique em **Criar**. Aparecem o **ID do cliente** e a **Chave secreta do cliente**. Copie os dois. A chave só aparece inteira nessa hora; se perder, dá para criar outra no mesmo lugar.
5. No Cloudflare: **Workers & Pages** › seu Worker › **Settings › Variables and Secrets › + Add**:
   - Tipo **Secret**, nome `GOOGLE_CLIENT_ID`, valor: o ID do cliente.
   - Tipo **Secret**, nome `GOOGLE_CLIENT_SECRET`, valor: a chave secreta.
   - Clique em **Deploy** para salvar.
6. Em **Edit code**, troque o código pelo `notion-worker.js` desta versão e clique em **Deploy**.
7. No Ponto: **Ajustes › Google Agenda › Verificar conexão** (tudo deve ficar ✓, menos o login) e depois **Conectar Google Agenda**. Escolha quais agendas aparecem.
8. Num calendário do mês, abra o ⋯ (no lápis) e, em **Ao tocar num dia**, escolha **Mostrar o dia aqui**. Ao tocar num dia, você vê os eventos e as tarefas daquele dia, cria e edita eventos e tem o botão **Ir para o dia**.
9. Para mandar uma tarefa para a agenda, abra a tarefa e toque em **Enviar para o Google Agenda…**.
10. As tarefas só aparecem nos calendários se o símbolo delas estiver marcado com **aparecer nos calendários** (em **Ajustes › Símbolos**). Por padrão, não aparecem.

### Se não funcionar
Em **Ajustes › Google Agenda**, toque em **Verificar conexão**. O app confere, passo a passo:
- se o conector está com o código novo;
- se as variáveis do Google estão no Worker;
- se o endereço do app é permitido;
- se o login é válido;
- se a Google Calendar API está ativada.

Ele também mostra o endereço exato de redirecionamento para colar no Google Cloud.

## Notificações 3x ao dia

1. Abra `https://SEU-WORKER.workers.dev/push/genkeys` no navegador. Aparecem duas chaves.
2. No Worker, em **Settings › Variables and Secrets**, adicione `VAPID_PUBLIC` e `VAPID_PRIVATE` (como **Secret**) com os valores que apareceram. Gere as chaves uma vez só: se você trocar as chaves depois, precisa ligar as notificações de novo em cada aparelho.
3. Em **Storage & Databases › KV**, crie um namespace (ex.: `ponto-avisos`). No Worker, em **Settings › Bindings › Add › KV namespace**, ligue o namespace com o nome de variável **PONTO_KV**.
4. No Worker, em **Settings › Triggers › Cron Triggers**, adicione `*/15 * * * *`.
5. No Ponto: **Ajustes › Notificações**, escolha os três horários e toque em **Ligar notificações**. Use **Mandar um de teste** para conferir.
   - No Android, funciona pelo Chrome ou pelo app instalado.
   - No iPhone, primeiro instale o Ponto na tela de início (Compartilhar › Adicionar à Tela de Início) e ligue as notificações abrindo o app por lá.
   - Cada aparelho liga as próprias notificações.

O aviso chega na hora escolhida (com até 15 minutos de diferença, por causa do gatilho), no fuso do aparelho. Tocar no aviso abre o Ponto.
