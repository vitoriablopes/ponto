# Ligar o Ponto ao Notion

O Ponto manda tudo que você cria nas listas para um banco "Ponto" no Notion. Do Notion para cá, só quando você pede ("Notion" na página do dia ou da semana, ou Ajustes › Notion › Trazer do Notion).

O navegador não pode falar direto com o Notion, então você monta um conector pequeno e gratuito na Cloudflare. Leva uns 10 minutos, uma vez só.

## Jeito 1 (recomendado): "Conectar com o Notion"
Você entra com a sua conta do Notion numa janela e escolhe quais páginas o Ponto pode ver. Depois, em Ajustes › Notion › "Escolher entre meus bancos…", é só tocar no banco (sem colar link).

O navegador não pode falar direto com a API do Notion, então ainda é preciso um conector seu na Cloudflare (gratuito, uma vez só).

1. **Conector**: crie uma conta em https://dash.cloudflare.com › Workers & Pages › Create › Worker › nome `ponto-notion` › Deploy › Edit code: cole o `notion-worker.js` › Deploy. Copie o endereço (`https://ponto-notion.SEU-NOME.workers.dev`).
2. **Integração do Notion**: https://www.notion.so/profile/integrations › Nova integração › tipo **Pública** (OAuth).
   - URL de redirecionamento: `https://ponto-notion.SEU-NOME.workers.dev/oauth/callback`
   - Se pedir site, política de privacidade e termos, use o endereço do Ponto no GitHub Pages.
   - Copie o **Client ID** e o **Client Secret**.
3. No Worker › Settings › Variables and Secrets, adicione (tipo Secret): `NOTION_CLIENT_ID` e `NOTION_CLIENT_SECRET`.
4. No Ponto: Ajustes › Notion › cole o endereço do conector › **Conectar com o Notion**. Marque as páginas/bancos que quer usar.
5. **Escolher entre meus bancos…** › toque no banco. Para criar um banco novo, cole o link de uma página e toque em "Criar banco novo nesta página".

A conexão fica salva na sua conta, então vale para todos os aparelhos. Para dar acesso a mais páginas depois: "Trocar páginas que o Ponto vê".

## Jeito 2: token próprio (sem login)
1. https://www.notion.so/profile/integrations › Nova integração › **Interna** › copie o token. No Notion, em cada página/banco: `•••` › Conexões › adicione a integração.
2. No Worker, adicione os Secrets `NOTION_TOKEN` (o token) e `PONTO_KEY` (uma senha que você inventa).
3. No Ponto: Ajustes › Notion › endereço do conector › "Ou usar um token próprio" › cole a `PONTO_KEY` › Testar.
4. Conecte bancos colando o link.

> Se publicar o Ponto em outro endereço que não `vitoriablopes.github.io`, acrescente esse endereço em `ALLOWED_ORIGINS` no `notion-worker.js`.

## Um banco para as tarefas, outros para listas
- **Banco das tarefas** (Ajustes › Notion): é UM só e fica ligado à **masterlist** inteira. Toda tarefa do Ponto, de qualquer grade, das rotinas, das recorrentes, vai e volta dele. Não existe mais "ligar uma grade de tarefas a um banco".
- Na atualização, o Ponto escolheu sozinho o banco que as suas listas mais usavam. Dá para trocar em Ajustes › Notion (“deixar de usar para as tarefas” e escolher outro).
- **Tarefas das rotinas também**: ligado por padrão; desligue se não quiser as rotinas no Notion.
- **Enviar sozinho** (padrão) ou só quando você mandar (**Enviar…**: não concluídas, concluídas ou todas; um símbolo; prazo; uma propriedade; só as novas ou atualizar também).
- **Trazer…**: hoje, esta semana, próximos 7 dias, este mês, entre datas ou tudo. Cada tarefa entra na masterlist com o dia dela (a data do Notion). As sem data, se você pedir, entram sem dia. **Trazer sozinho**: ao abrir o app e a cada 15 minutos.
- Se a data de uma tarefa mudar no Notion, ela muda de dia no Ponto.
- **Bancos para listas**: os outros bancos conectados servem para **listas comuns** (ex.: livros que já li). Numa grade do tipo **Lista**, lápis › ⋯ › Notion › escolha o banco. A lista mostra o que está lá, atualiza sozinha ao abrir e o que você escreve nela vai para lá. O banco das tarefas não aparece para listas, e os livros nunca entram na masterlist.
- Regras, template padrão e fórmulas são de cada banco. Nas fórmulas, {folha}, {caderno} e {grade} são de onde a tarefa nasceu; {data} é o dia dela.

## Propriedades casadas
Em cada banco › "Regras, templates e fórmulas" › **Propriedades casadas**: ligue um campo do Ponto (prazo, notas, símbolo, feito, concluída em, criada em, folha, dia, ou uma propriedade sua) a uma coluna do Notion. Mudou aqui, muda lá; ao trazer, vem de lá para cá. Dá para escolher só "ao enviar" ou só "ao trazer".
- A coluna precisa ser do mesmo tipo (prazo ↔ data, feito ↔ caixinha/status, símbolo ↔ seleção/status/relação…). Colunas de outro tipo aparecem marcadas "não combina" e não são enviadas (antes isso podia dar erro e travar o envio).
- Se não existir uma coluna do tipo certo, o botão "Criar coluna … no Notion" cria.
- Feito ↔ status usa as opções que já existem no seu status (ex.: "Concluída" / "Não iniciada").
- Nos detalhes de uma tarefa, "No Notion" mostra os valores que vieram de lá da última vez que você trouxe.

## Regras
"Se no Ponto [campo] [condição] [valor] → no Notion [coluna] = [valor]". Condições: é, não é, contém, está vazio, está preenchido; para datas: tem data, é hoje, está atrasada, é nesta semana, antes de, depois de; para números: =, ≠, >, <.
Colunas de seleção, status, caixinha e relação mostram a lista de opções (na relação, as páginas do banco ligado). Também dá para usar uma fórmula: o Notion recebe o resultado no tipo da coluna; numa relação, o resultado é o nome da página (ex.: `{prop:Matéria}`).

## Regras de mão dupla
Em **Ajustes › Notion › Regras**, cada regra liga uma coisa do Ponto a uma propriedade do Notion:

| No Ponto | No Notion | Direção |
|---|---|---|
| Símbolo = Faculdade | Área = Faculdade | ↔ os dois |
| Feito = sim | Status = Concluído | → ao enviar |
| Símbolo = Compromisso | Tipo = Evento | ← ao trazer |
| Caderno = Reditus | Template: "Tarefa Reditus" | → ao enviar |

- **→ ao enviar**: quando a tarefa aqui bate com o lado do Ponto, a propriedade vai preenchida no Notion.
- **← ao trazer**: quando a tarefa do Notion tem aquela propriedade com aquele valor, aqui ela ganha o símbolo (ou fica feita, ou preenche uma propriedade sua).
- **↔ os dois**: vale nas duas direções.
- Vale a primeira regra que bater. Sem regra, o símbolo vem pelo nome em "Categoria".
- Propriedades que você criar em Ajustes › Propriedades e que tenham o mesmo nome de uma coluna do Notion vão e voltam sozinhas.
- Toque em **atualizar colunas do Notion** depois de criar colunas novas lá: o Ponto aprende o tipo de cada uma (seleção, status, caixinha, número, data, texto) e manda o valor no formato certo.

## Templates do Notion
- Em **Ajustes › Notion › Template ao criar**, escolha "Sem template", o template padrão do banco ou um template específico.
- Cada regra também pode escolher um template: se a tarefa bater com a regra, a página nasce desse template no Notion. Vale a primeira regra que bater.
- Os templates só se aplicam quando a página é criada; depois disso o Ponto só atualiza as propriedades.
- Criou um template novo no Notion? Toque em **atualizar colunas e templates**.

## Fórmulas
Ao digitar `{` no valor de uma regra aparecem os campos, suas propriedades e as colunas do Notion para tocar, e uma prévia "Fica assim:" com uma tarefa de verdade.
- `{prazo|dd/mm}`, `{texto|maiusculas}`: formatos (maiusculas, minusculas, inicial, dd/mm, dd/mm/aaaa, semana, mes)
- `{feito ? Concluída : Pendente}`: escolhe pela condição; `{simbolo = Faculdade ? Estudo : Outro}` compara
- `{notion:Coluna}`: o valor que veio do Notion na última vez que a tarefa foi trazida

No valor de uma regra você pode escrever texto normal ou usar campos entre chaves:
`{texto} {simbolo} {feito} {data} {prazo} {criada} {concluida} {notas} {folha} {caderno} {grade} {hoje} {prop:Nome da sua propriedade}`.
Datas aceitam dias a mais ou a menos: `{prazo-2}`, `{hoje+7}`. Exemplos: `{caderno} · {grade}` numa coluna de texto, `{prazo-1}` numa coluna de data.

As condições do lado do Ponto podem ser: sempre, símbolo, feito, caderno, folha (nome, ou "dia", "semana", "mês"), título da grade, ou uma propriedade sua.

## Trazer do Notion
- **Esta semana**: da segunda-feira passada (ou hoje, se for segunda) até o domingo que vem. No domingo, vem a semana que está acabando e a próxima.
- **Período**: escolha "De" e "Até".
- Vem tudo que tem **Data** ou **Prazo** no período. Cada tarefa entra na página do dia dela; as que já estão aqui são atualizadas.

## Ligações rápidas e colunas que não dá para ligar
- Em Ajustes › Notion › banco › Propriedades casadas, "Ligar rápido" liga Concluída (símbolo marcado) a uma caixinha, e Data, Concluída em, Criada em e Notas às colunas do mesmo tipo.
- Colunas de fórmula, rollup, criado/editado em, ID único e botão são calculadas pelo próprio Notion. Elas aparecem na lista marcadas como "não dá para ligar" e o Ponto nunca tenta escrever nelas.

## Trazer automaticamente (opcional, desligado por padrão)
Em Ajustes › Notion › banco › "Trazer do Notion automaticamente", escolha **Ligado**. Depois escolha:
- **O quê:** hoje, esta semana, os próximos 7 dias ou este mês.
- **Quando:** só ao abrir o app, ou também a cada 15 minutos ou a cada hora enquanto ele está aberto.

As tarefas com data no período vão para as páginas dos dias; o que já existe no Ponto é atualizado. Se você definiu condições em Trazer… › "Só o que no Notion…", elas valem aqui também. Voltar ao app depois de mais de 10 minutos fora conta como abrir de novo.

## Colunas que o Ponto cria
- Num banco que já existe, o Ponto só cria a coluna **ID Ponto**, que serve para reconhecer as tarefas dos dois lados. Nenhuma outra coluna é criada sozinha.
- Para as tarefas virem do Notion para os dias certos, ligue sua coluna de data à **Data** em Propriedades casadas (o nome da coluna pode ser qualquer um). Sem isso, o Ponto usa uma coluna chamada Data ou Prazo, se houver, ou a primeira coluna de data do banco.
- Ao trazer, só muda no Ponto o que tem coluna no Notion (casada ou com o nome padrão). O que não tem coluna fica como está, e nada é apagado.
- No "Trazer…", vêm também as tarefas sem data nenhuma: vão para o dia de hoje, ou para a grade escolhida em "Onde colocar". O trazer automático continua trazendo só as que têm data no período.
- Se nada vier, confira as condições em "Só o que no Notion…" do Trazer…: elas também valem para o trazer automático.

## Trazer…
1. **O quê:** hoje, esta semana, próximos 7 dias, este mês, entre datas ou tudo.
   - O período é filtrado por **uma** coluna de data, que aparece na tela e dá para trocar. Por padrão é a ligada à Data.
   - As tarefas sem data só vêm se você ligar "Também as que não têm data"; elas vão para hoje.
2. **Filtros do Notion:** condições nas colunas, valendo todas ou basta uma.
3. **O que vem de cada tarefa:**
   - cada coluna → campo do Ponto, ou "não trazer";
   - **Símbolo:** "se no Notion [coluna] for [valor] → símbolo [z]". Vale a primeira regra que bater.

**Onde as tarefas ficam (uma fonte só):**
- Cada tarefa trazida mora na lista do dia dela; as sem data vão para hoje.
- Se você abrir o "Trazer…" a partir de uma lista do dia, as tarefas daquele dia entram nessa lista.
- Numa folha de caderno (sem data), entram na própria grade.
- Para ver as tarefas em outra grade, use o ⋯ da lista › Mostrar › "Todas as tarefas dos dias". Ela junta as tarefas de todas as listas do dia, da semana, do mês, do ano ou do período da página, com filtros e cores. Marcar ali marca na lista do dia, e o que você escreve entra na lista de hoje.
- Trazer a partir de uma lista vazia numa página de semana, mês, ano ou período faz essa lista passar a mostrar as tarefas dos dias.

A **prévia** aparece sozinha e muda junto com as escolhas: quantas tarefas, quais (nome, símbolo, dia), quais são novas e quais já estão no Ponto. O botão diz "Trazer N tarefas". Em "Tudo", ainda pede confirmação e para escrever CONFIRMAR.

## Trazer sozinho
- Roda ao abrir o app, ao atualizar a página e ao voltar para o app depois de um minuto fora. Também roda a cada 15 minutos com o app aberto.
- Se a conexão ainda não estiver pronta ao abrir, tenta de novo algumas vezes nos primeiros segundos.
- Usa o período escolhido, a mesma coluna de data, os filtros, as propriedades e as regras de símbolo do "Trazer…". Não traz as sem data.
- Quando traz algo, aparece um aviso curto (ex.: "Do Notion: 2 novas").
