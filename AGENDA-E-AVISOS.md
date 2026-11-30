# Google Agenda e notificações

As duas coisas usam o mesmo conector (Cloudflare Worker) do Notion. Atualize o código do Worker com o `notion-worker.js` desta versão antes de começar.

## Google Agenda

1. Entre em https://console.cloud.google.com e escolha o projeto **atelier-cebcb** (o mesmo do Firebase).
2. Em **APIs e serviços › Biblioteca**, procure **Google Calendar API** e clique em **Ativar**.
3. Em **APIs e serviços › Tela de permissão OAuth**:
   - Tipo: **Externo**. Nome do app: Ponto. E-mail de suporte: o seu.
   - Em **Escopos**, adicione `https://www.googleapis.com/auth/calendar`.
   - Em **Status de publicação**, clique em **Publicar app** ("Em produção"). Sem isso, o Google desconecta a agenda a cada 7 dias. Como o app não passou pela verificação do Google, no login aparece "O Google não verificou este app": toque em **Avançado › Acessar Ponto**. Para uso pessoal, isso é normal.
4. Em **APIs e serviços › Credenciais › Criar credenciais › ID do cliente OAuth**:
   - Tipo: **Aplicativo da Web**.
   - **URIs de redirecionamento autorizados**: `https://SEU-WORKER.workers.dev/google/callback`
   - Copie o **ID do cliente** e a **Chave secreta do cliente**.
5. No Cloudflare, no seu Worker, em **Settings › Variables and Secrets**, adicione:
   - `GOOGLE_CLIENT_ID` = o ID do cliente
   - `GOOGLE_CLIENT_SECRET` = a chave secreta (como **Secret**)
6. No Ponto: **Ajustes › Google Agenda › Conectar** e escolha quais agendas aparecem.
7. Num calendário do mês, abra o ⋯ (no lápis) e, em **Ao tocar num dia**, escolha **Mostrar o dia aqui**. Ao tocar num dia, você vê os eventos e as tarefas daquele dia, cria e edita eventos (título, horário ou dia todo, agenda, cor, local, descrição, lembrete e repetição) e tem o botão **Ir para o dia**.
8. Para mandar uma tarefa para a agenda, abra a tarefa e toque em **Enviar para o Google Agenda…**.
9. Para um tipo de tarefa não aparecer nos calendários, vá em **Ajustes › Símbolos** e marque **não mostrar nos calendários** nele.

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
