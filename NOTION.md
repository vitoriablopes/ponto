# Ligar o Ponto ao Notion

O Ponto manda tudo que você cria nas listas para um banco "Ponto" no Notion. Do Notion para cá, só quando você pede ("Notion" na página do dia ou da semana, ou Ajustes › Notion › Trazer do Notion).

O navegador não pode falar direto com o Notion, então você monta um conector pequeno e gratuito na Cloudflare. Leva uns 10 minutos, uma vez só.

## 1. Criar a integração no Notion
1. Abra https://www.notion.so/profile/integrations › **Nova integração**.
2. Nome: `Ponto`. Tipo: interna. Salve.
3. Copie o **token** (começa com `ntn_`). Guarde para o passo 2.
4. No Notion, abra a página onde o banco vai morar (ex.: "Tarefas"). Menu `•••` › **Conexões** › adicione `Ponto`.
   Se for usar um banco que já existe, faça isso na página do banco.

## 2. Criar o conector na Cloudflare
1. Crie uma conta grátis em https://dash.cloudflare.com.
2. **Workers & Pages › Create › Worker** › nome `ponto-notion` › Deploy.
3. **Edit code**: apague tudo, cole o conteúdo de `notion-worker.js` e clique em **Deploy**.
4. Volte ao Worker › **Settings › Variables and Secrets** › adicione dois do tipo **Secret**:
   - `NOTION_TOKEN` = o token do passo 1
   - `PONTO_KEY` = uma senha inventada por você (ex.: 20 letras e números aleatórios)
5. Copie o endereço do Worker (algo como `https://ponto-notion.SEU-NOME.workers.dev`).

> O Ponto usa a versão atual da API do Notion (com "data sources"), que é a que permite templates. Se você já tinha criado o Worker antes, cole o código de novo.
>
> Se for publicar o Ponto em outro endereço que não `vitoriablopes.github.io`, acrescente esse endereço em `ALLOWED_ORIGINS` no `notion-worker.js`.

## Vários bancos
- Em **Ajustes › Notion** você conecta quantos bancos quiser (um de tarefas da faculdade, um do Reditus…).
- Grades ficam **só no app** até você ligar uma a um banco: lápis › ⋯ da grade › **Notion**. Isso vale também para as grades dos modelos (ligue a lista do modelo do dia, por exemplo, e todo dia novo já nasce ligado).
- Em cada banco: **Envio automático** (o padrão: tudo que entra nas grades ligadas vai na hora) ou **Só quando eu mandar**. No segundo caso, use **Enviar…** e escolha: não concluídas, concluídas ou todas; um símbolo; prazo (com prazo, desta semana, atrasadas); uma característica (propriedade = valor); só as que ainda não foram ou atualizar também. Na grade, "Enviar…" também pode mandar só o que o filtro dela mostra.
- **Trazer…** (no banco ou na grade): esta semana, tudo, ou de uma data até outra. Pela grade, você escolhe se entra nela mesma ou na página do dia de cada tarefa.
- Regras, template padrão e fórmulas são de cada banco.

## 3. No Ponto
1. **Ajustes › Notion**: cole o endereço do conector e a chave (`PONTO_KEY`). Toque em **Testar conexão**.
2. Escolha um:
   - **Criar banco novo nesta página**: cole o link da página do passo 1.4. O banco é criado lá dentro com as colunas Nome, Feito, Categoria, Data, Prazo, Concluída em, Criada em, Notas, Folha e ID Ponto.
   - **Usar este banco**: cole o link de um banco que já existe. As colunas que faltarem são criadas; as que você já tem não mudam de tipo.
3. Se já tinha tarefas no Ponto, use **Enviar…** com "Todas".

A chave e o endereço ficam salvos na sua conta, então basta configurar uma vez para todos os aparelhos.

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
No valor de uma regra você pode escrever texto normal ou usar campos entre chaves:
`{texto} {simbolo} {feito} {data} {prazo} {criada} {concluida} {notas} {folha} {caderno} {grade} {hoje} {prop:Nome da sua propriedade}`.
Datas aceitam dias a mais ou a menos: `{prazo-2}`, `{hoje+7}`. Exemplos: `{caderno} · {grade}` numa coluna de texto, `{prazo-1}` numa coluna de data.

As condições do lado do Ponto podem ser: sempre, símbolo, feito, caderno, folha (nome, ou "dia", "semana", "mês"), título da grade, ou uma propriedade sua.

## Trazer do Notion
- **Esta semana**: da segunda-feira passada (ou hoje, se for segunda) até o domingo que vem. No domingo, vem a semana que está acabando e a próxima.
- **Período**: escolha "De" e "Até".
- Vem tudo que tem **Data** ou **Prazo** no período. Cada tarefa entra na página do dia dela; as que já estão aqui são atualizadas.
