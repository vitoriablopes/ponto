# Ponto

Bullet journal simples: fundo off-white, letras pretas, grades flexíveis (estilo Grid Diary e xTiles), listas com símbolos que se preenchem, calendários, hábitos, relógio, contagem regressiva, cadernos com capa, sincronização entre aparelhos e envio para o Notion.

## Publicar no GitHub Pages
1. Crie um repositório novo chamado `ponto` (público).
2. Envie todos os arquivos desta pasta (Add file › Upload files).
3. **Settings › Pages**: Source = Deploy from a branch, Branch = `main`, pasta `/ (root)`.
4. Abra `https://vitoriablopes.github.io/ponto/`. No celular: menu do navegador › **Instalar app** / **Adicionar à tela inicial**.

O login usa o mesmo projeto do Firebase do Atelier e da Oficina (`js/config.js`). As regras que já estão publicadas (`usuarios/{uid}/{documento=**}`) cobrem o Ponto, e `vitoriablopes.github.io` já está nos domínios autorizados, então não precisa mexer no Firebase.

## Como usar
- **Modo escuro**: Ajustes › Aparência (claro, escuro ou igual ao celular).
- **Barra de baixo**: casinha (Bom dia + estante de cadernos), Dia, Semana, Mês, ajustes.
- **Lápis** no alto de qualquer página: mostra o ⋯ de cada grade (tipo, tamanho, título, fonte, cor, filtro, ordem, Notion) e a barra para adicionar grades, mudar o título da página e definir a página onde o app abre. Fora do lápis, tudo fica limpo.
- **Tamanho da grade**: largura (1/3, 1/2, 2/3, inteira) e altura. Com altura escolhida, você decide o que acontece quando o conteúdo passa: a grade cresce, você rola dentro dela, ou toca no ícone do canto para ampliar. Calendários se ajustam ao tamanho da grade.
- **Grades ligadas**: no ⋯ de uma grade, "Ligar a uma grade de outra página" faz ela mostrar e editar a mesma lista, texto, contador ou hábitos de outra página.
- **Contadores**: tipo de grade Contador (total, por dia, semana ou mês, com meta). Crie em Ajustes › Contadores ou direto na grade.
- **Símbolos fixos**: em Ajustes › Símbolos, "Ao tocar no símbolo" pode ser concluir, sempre vazado ou sempre preenchido (bom para notas, ideias, eventos).
- **Modelos** valem do período atual para frente; o que já passou fica como estava.
- **Novos tipos**: texto fixo (com **negrito**, *itálico*, # título, - lista, > citação), imagem, humor (mês ou ano em pixels), resumo do período (tarefas, hábitos, contadores, humor), timer/pomodoro (pode somar num contador a cada foco).
- **Contadores**: cada +1 fica guardado no dia; a grade mostra o dia ou a soma da semana, mês, ano ou total, com média por dia, meta e histórico.
- **Caber na tela**: no lápis, "Tamanho das grades › Caber na tela" divide a tela entre as grades sem rolar; com uma grade só, ela ocupa a página inteira.
- **Listas**: o + no canto inferior direito abre o campo para escrever.
- **Ícones**: 1.500 ícones (Phosphor) com busca em português, cada um vazado e preenchido.
- **Tipos de grade**: lista (símbolos, caixinha, marcadores ou números), texto/pergunta, calendário do mês, semana, hábitos (mensal ou semanal), relógio (analógico ou digital), contagem regressiva.
- **Reordenar**: segure uma tarefa por meio segundo e arraste.
- **Barra de baixo**: Ajustes › Barra de baixo escolhe quais páginas (casa, dia, semana, mês, ano, cadernos, folhas, ajustes) aparecem, em que ordem, e se cada uma é texto ou ícone.
- **Símbolos**: 57 formas, ou qualquer letra/emoji.
- **Tarefas**: toque no símbolo para concluir; toque no texto para ver detalhes (data, concluída em, criada em, notas, suas propriedades, levar para amanhã).
- **Atalhos**: em Ajustes › Símbolos, cada símbolo tem um atalho. Numa lista, escreva `/fac` + espaço e o próximo item já entra com aquele símbolo.
- **Modelos**: Ajustes › Modelos (ou lápis › "Usar como modelo") define como nasce cada dia, semana, mês e ano, daquele período em diante.
- **Capas**: dentro de um caderno, toque na capa.
- **Mover e redimensionar** (lápis): arraste a alça ⠿ no topo da grade para mudar de lugar; arraste a borda direita, a de baixo ou o canto para mudar largura (1/6 a inteira) e altura. As grades que ficam alinhadas com a que você está mexendo ganham uma linha vermelha.
- **Modelo se adapta à página**: ao aplicar um modelo salvo de uma página, as datas das tarefas andam junto (o que era do dia do modelo vira do dia desta página). As grades ligadas à semana, ao mês ou ao ano da página de origem passam a apontar para a semana, o mês ou o ano desta página.
- **Tamanho e encaixe** (no ⋯ da grade): largura e altura; o que fazer se o conteúdo não couber, na largura (espalhar, diminuir ou rolar) e na altura (crescer, diminuir, rolar ou abrir); versão reduzida dos widgets; e a posição do conteúdo (em cima ou no meio, à esquerda ou no meio). Uma frase embaixo resume como a grade vai ficar.
- **Caber na grade** (antigo): no ⋯ da grade, escolha separadamente para a largura (conteúdo se ajusta, encolhe para caber ou rola para o lado) e para a altura (grade cresce, conteúdo encolhe, rola ou toca para ampliar).
- **Filtro por propriedade**: no ⋯ de uma lista, Filtro e ordem › Propriedades. O que você adiciona numa lista filtrada já entra com o símbolo, a data e as propriedades do filtro. "Propriedades ao lado da tarefa" mostra os valores na lista.
- **Relação do Notion**: crie uma propriedade do tipo "Relação do Notion" (ou case uma propriedade com uma coluna de relação) e, na tarefa, toque em "escolher" para ver e buscar as páginas.
- **Rotinas**: Ajustes › Rotinas. Tarefas fixas que entram sozinhas na lista do dia nos dias da semana escolhidos, de hoje em diante. No ⋯ de qualquer lista: "Pôr uma rotina agora" e em qual lista do dia as rotinas entram.
- **Abre na hora**: o app guarda uma foto da página inicial e mostra essa foto assim que você abre, antes de carregar o resto. Depois carrega as outras páginas e sincroniza. Sem internet, funciona com o que já está no aparelho e sincroniza quando a conexão volta.
- **Períodos livres**: Ajustes › Períodos. Crie listas (ex.: Faculdade com 2026.2, 2027.1…; Trimestres; Férias) com começo e fim de cada período. Cada período tem uma página, com setas para o anterior e o próximo e "ir para hoje". O calendário dessas páginas mostra só os dias do período: mês a mês ou todos de uma vez (no ⋯ do calendário). No lápis, "Usar como modelo" define as grades dos próximos períodos daquela lista. A lista pode ficar na barra de baixo, que agora cabe até 7 itens.
- **Computador e celular deitado**: a página tem o mesmo jeito do celular em pé, mas as grades se arrumam sozinhas na tela.
  - No computador, a página vira 2 colunas lado a lado (3 em telas muito largas), cada uma com a arrumação do celular. A ordem de leitura se mantém, e a página pode rolar.
  - No celular deitado, as grades se distribuem em colunas e diminuem o necessário para tudo caber na tela, sem rolar (a ordem pode mudar).
  - Para arrumar do seu jeito uma página num desses modos: no lápis, em "Arrumação no …", escolha **Personalizada**. Mover e redimensionar passa a valer só naquele modo, com as mesmas grades e o mesmo conteúdo. "Automática" volta ao jeito automático.
  - A arrumação feita no modelo padrão do dia, da semana, do mês ou do ano vale para as páginas novas.
- **Atalhos no topo**: no dia, "semana · mês · ano" e o período de cada lista em que o dia está (ex.: "Q4"); na semana, "mês · ano"; no mês, "ano".
- **Filtros "da página"**: valem para a página que está mostrando a lista, inclusive numa lista ligada a outra página.
  - **Relativos à página:** dia, semana, mês, ano, o período de uma lista de períodos ou um dia da semana dela.
  - **Datas fixas:** uma data, ou entre duas datas.
  - **Calendário por período:** o calendário pode mostrar o período de uma lista em que a página está (ex.: o semestre do dia).
- **Modelos levam a arrumação**: salvar como modelo guarda também a arrumação personalizada do celular deitado e do computador, e ela é aplicada junto. O nome dos modelos dá para mudar em Ajustes › Modelos.
- **Filtro por data relativa à página**: "Dia da página", "Semana da página" ou um dia da semana (ex.: S = a segunda daquela semana). Bom para modelos.
- **Widgets**: hábitos "só o dia" (cabe num quadradinho 1×1 só com o símbolo), humor "só o dia", contadores reduzidos. Em ⋯ › "Em espaço pequeno": versão reduzida automática, sempre reduzida, ou só diminuir até caber. Conteúdo encolhido pode ficar no topo ou centralizado.
- **Hábitos do mês por semana**: no ⋯ de hábitos mensais, em "Dias do mês", escolha "Por semana" para ver os dias de 7 em 7, alinhados com os dias da semana.
- **Diminuir para caber**: o conteúdo agora é redesenhado no tamanho menor (nítido) e se reorganiza na largura que sobra, em vez de só ser encolhido como uma imagem. Abaixo de um tamanho mínimo legível, ele para de diminuir e passa a rolar.
- **Humores**: de 2 a 9, com nomes e cores, em Ajustes › Humor.
- **Metas dos contadores**: por dia, semana, mês, ano e total, separadas.
- **Enviar pela grade**: no ⋯ de uma lista ligada ao Notion, "Enviar agora o que esta grade mostra" (respeita o filtro) e a opção de um botão de enviar na própria grade.
- **Regras com e/ou**: nas regras do Notion e nos modelos, várias condições juntadas com "e" ou "ou". Nos modelos, escolha se vale a ordem (o de cima ganha) ou se o modelo junta embaixo do outro.
- **Trazer do Notion com condições**: no Trazer…, "Só o que no Notion…" filtra por colunas de lá (ex.: desta semana com a caixinha Ponto marcada).
- **Exportar planilha**: Ajustes › Exportar e cópia de segurança. Escolha o período e se entram dias, semanas, meses, anos e folhas.
- **Google Agenda e notificações**: veja AGENDA-E-AVISOS.md.
- **Tocar num dia do calendário** (do mês, da semana ou do período): abre um resumo do dia por cima da página, com os eventos da agenda, as tarefas do dia (inclusive as de outras páginas com data nesse dia, dos símbolos marcados com "aparecer nos calendários") e o botão "Ir para o dia". Para ir direto para o dia, escolha isso no ⋯ do calendário.
- **Agenda do dia** (tipo de grade em Tempo): mostra os eventos do Google Agenda em ordem (dia todo primeiro, depois por horário, com uma linha vermelha na hora atual) e as tarefas do dia. As setas mudam o dia; tocar num evento abre para editar.
- **Carta**: uma grade em forma de envelope. Dentro vai qualquer outro tipo de grade (lista, texto, imagem…), que só aparece quando você toca no envelope. Dá para pôr senha (Ajustes da grade › Senha) e escolher a cor do envelope e o selo (estrela, um desenho, uma letra ou sem selo) e a cor dele. A carta se fecha sozinha quando você sai da página. A senha impede que o conteúdo apareça para quem pegar o app, mas não criptografa os dados.
- **Cada calendário escolhe o que mostra**: no ⋯ de um calendário (mês, só o dia, período ou semana), escolha quais tipos de tarefa e quais agendas do Google aparecem nele. Sem escolha própria, o mês e o dia seguem os símbolos marcados em Ajustes, a semana mostra tudo, e as agendas do Google são as escolhidas em Ajustes.
- **Tarefa → evento**: nos detalhes de uma tarefa, "Enviar para o Google Agenda…" abre o evento já com o texto, a data e as notas da tarefa. Você ajusta horário, agenda (qualquer uma em que possa escrever), cor, local, lembrete e repetição. Depois o botão vira "Ver evento no Google Agenda".
- **Exportar um caderno**: dentro do caderno, "Exportar planilha" (todas as folhas dele). Na exportação geral, dá para marcar cadernos e períodos também.
- **Vários modelos**: Ajustes › Modelos › Outros modelos. Cada um tem regra de quando usar (dias da semana, dia do mês, 1ª segunda do mês, primeira/última semana do mês, meses); vale o de cima. No lápis de qualquer página: "Aplicar modelo…" (trocar ou juntar no fim) e "Salvar como modelo…".
- **Deslize** para os lados para mudar de dia/semana/mês. No computador, as setas do teclado fazem o mesmo.

## Rapidez
O app abre na hora com o que está salvo no aparelho e sincroniza com a conta em segundo plano. Depois da primeira visita funciona offline. Quando você publicar uma versão nova, ela aparece na segunda vez que abrir o app.

## Notion
Veja `NOTION.md` (conector na Cloudflare, vários bancos, regras, templates, fórmulas, enviar e trazer).

## Arquivos
- `index.html`, `css/app.css`, `js/app.js` — interface
- `js/store.js` — dados no aparelho + sincronização Firebase
- `js/notion.js` — envio e importação do Notion
- `js/covers.js` — capas dos cadernos · `js/shapes.js` — símbolos
- `notion-worker.js` — conector para colar na Cloudflare
- `sw.js`, `manifest.webmanifest`, `icons/` — app instalável e offline

## Organização dos ajustes (dezembro)
- **Ajustes da grade (⋯):** o tipo da grade vem recolhido no alto, em grupos (Escrever, Tempo, Acompanhar). As opções ficam em seções que abrem e fecham: Conteúdo, Título e texto, Tamanho e encaixe, Ligar a outra página e Notion. As seções que você abriu continuam abertas enquanto mexe.
- **Lápis da página:** as opções estão em grupos: adicionar grades, tamanho, título, esta página e modelos. Os botões do modelo padrão ganharam nomes mais claros: "Usar esta página como padrão", "Voltar ao padrão" e "Editar o padrão".
- **Símbolos:** cada símbolo mostra numa linha como se comporta (por exemplo, "conclui ao tocar · risca · fora dos calendários"). Tocando nessa linha, aparecem as opções.

## Condições e cores por condição

- **Listas › Filtro e ordem:** depois de escolher uma data, dá para mostrar o que **não** é aquilo (ex.: tudo que não é da semana da página). Em "Mais condições" você junta quantas quiser com **e** / **ou**, e cada uma pode ser invertida com **não**. Os campos são data, concluída em, criada em, estado, símbolo, texto e as propriedades. As datas podem ser: dia, semana, mês, ano ou período da página; um dia da semana da página; antes ou depois do dia da página; hoje; esta semana; uma data fixa ou um intervalo.
- **Calendários (mês, semana, agenda do dia, período):** têm o mesmo filtro por condições, que vale também no resumo que abre ao tocar num dia.
- **Cores por condição (listas e calendários):** pinta o texto, ou o texto e o símbolo, quando a condição é cumprida. Ex.: em cinza o que tem data e não é do período da página. Se mais de uma regra servir, vale a de cima.

## Tarefas recorrentes e rotinas

- **Tarefas recorrentes** (Ajustes › Tarefas recorrentes): uma tarefa que se repete. Só existe a próxima, que entra no dia dela; quando esse dia passa, entra a seguinte. Ela vai para a primeira lista do dia, ou para a lista marcada no ⋯ da grade. Se essa lista manda sozinha para o Notion, a recorrente vai junto.
- **Rotinas** (Ajustes › Rotinas): uma lista com nome e itens em ordem, com caixinhas, símbolos, números ou marcadores.
  - Aparece como grade nos dias em que acontece.
  - Em "Mesma lista", os dias do mesmo grupo (semana, mês ou período) dividem a mesma lista; no grupo seguinte começa uma lista nova.
  - Cada item pode ter o dia da semana em que precisa ser feito, mostrado ao lado como dia da semana ou como data, ou nada.
- **Grade "Rotina"** (tipo, no ⋯): escolha a rotina e, em cada grade, se mostra todas as tarefas, só as do dia, ou as do dia e as sem dia.
- **Quando acontece:** além de dias da semana, dia do mês e "1ª segunda do mês", há "a nª [dia] depois de…". O "depois de" pode ser a nª [dia] do mês, um dia do mês ou uma data. Vale também para os modelos.

## Períodos na página dos cadernos

- Ao lado de "Hoje · Esta semana · Este mês · Este ano" aparece "Este [nome]" (ou "Esta", que se escolhe em Ajustes › Períodos) de cada lista de períodos, levando ao período de hoje.
- Esses atalhos ficam depois dos cadernos favoritos e antes dos outros.
- Em Ajustes › Períodos, "arquivar" tira a lista da página dos cadernos. Ela vai para "Arquivadas", onde dá para desarquivar.

## Calendário: dias vizinhos e cores

- O calendário do mês completa a primeira e a última semana com os dias do mês anterior e do seguinte. No calendário de período, só aparecem os que estão dentro do período. Dá para desligar.
- Em ⋯ › Dias vizinhos e cores dos dias, escolhe-se a cor dos dias vizinhos, do sábado e do domingo. O calendário da semana também tem as cores de sábado e domingo.

## Recolher grades

- No ⋯ da grade › Título e texto › Recolher › "Pode recolher": um toque no título recolhe a grade, deixando só o título com uma setinha; outro toque abre. Se a grade não tem título, aparece o nome do tipo.
- Cada grade lembra se está recolhida. No modo de edição ela aparece aberta, para dar para mexer.
- Na página que rola, o que está abaixo sobe. Na página que preenche a tela (paisagem ou "Caber na tela"), nenhuma grade troca de lugar: a grade logo abaixo da recolhida, na mesma coluna, cresce para ocupar o espaço. Se não houver grade abaixo, cresce a de cima.

## Modelos e arrumação personalizada

- "Usar esta página como padrão" e o "Usar como modelo" dos períodos agora guardam também a arrumação personalizada do computador e da paisagem. "Voltar ao padrão" a aplica.
- No modelo de períodos, os próximos períodos da lista mudam junto, inclusive os que já foram abertos, e o que já estava escrito neles fica. Não mudam os que você personalizou: grades ou arrumação diferentes das do modelo, ou algo escrito numa grade que o novo modelo não tem.

## Apagar itens das listas

- Em Ajustes › Exportar, cópia e apagar › "Apagar itens das listas…": apaga as tarefas e os itens de todas as listas, inclusive as das cartas e das rotinas. Pede confirmação duas vezes; na segunda é preciso escrever APAGAR.
- Ficam os modelos, as grades das páginas, os textos, hábitos, humor, contadores, ajustes e aplicativos conectados. Nada é apagado no Notion nem no Google Agenda.
- As tarefas recorrentes voltam a pôr a próxima.

## Revisão geral (30/11)

- Grade sem buracos: cada grade ocupa exatamente a sua altura. Uma grade de altura fixa ao lado de uma automática não deixa mais linhas vazias embaixo.
- Na lista, a data de uma tarefa não aparece quando é o próprio dia da página.
- Paisagem mais compacta (títulos, espaçamento e linhas das listas), para o conteúdo encolher menos. Lá, as grades são medidas pelo conteúdo, não pela altura do celular.
- Folha da tarefa: "Concluída em" só aparece quando a tarefa está concluída, e "Criada em" só quando há data.
- Ao tocar em "+", o campo "Nova linha" fica logo abaixo da última tarefa.
- Notion: o cartão do banco mostra qual coluna é a Data e qual é a Concluída, e um toque liga as que faltam. Uma tarefa sem data própria vai para o Notion com o dia da página onde está. A "Esta semana" do Trazer… segue o primeiro dia da semana do app. O resultado aparece logo abaixo dos botões.
- Textos mais claros (rotina no modo de edição, recorrentes no ⋯ da grade, "1 banco conectado").

## Ajustes refeitos (30/11, noite)

- Visual único: botões de opção em pílulas, interruptores para ligar e desligar, textos curtos, títulos iguais em todas as seções.
- Seções que abrem e fecham: cada rotina, lista de períodos, propriedade e banco do Notion aparece numa linha com o resumo e abre ao tocar.
- "A semana começa no" foi para Aparência. "Ao abrir o app" vem antes da barra de baixo. A barra ficou com duas linhas por atalho.
- Notion: conta, um cartão por banco (com "Enviar sozinho" e "Trazer sozinho"), "Conectar outro banco" e "Avançado" (endereço do conector).
- Trazer sozinho: sempre ao abrir o app (ou voltar para ele) e a cada 15 minutos, sem opção de intervalo.

## Quando acontece: em relação a outra data

Em recorrentes, rotinas e modelos, "Em relação a outra data…" funciona em três passos:
1. **Em relação a:** nª [dia] do mês, um dia do mês, uma data, ou começo ou fim de um período.
2. **Quando:** depois, antes, na mesma semana ou no próprio dia.
3. **Contar:** por dia da semana (vários dias; 1ª, 2ª, 3ª, 4ª, a última ou a primeira do mês, ou todas no mês; com ou sem o próprio dia) ou por dias corridos (vários números, como 1 e 2 dias antes).
A folha mostra o resumo em português e as próximas datas.

## Apagar dados

Em Ajustes › Exportar, cópia e apagar › "Escolher o que apagar…", um interruptor para cada tipo de dado:
- tarefas (todas ou só as concluídas), listas das rotinas, textos das grades, hábitos, humor, contadores e pomodoros;
- de quando: tudo, antes de hoje ou entre duas datas.
Mostra o que vai ser apagado e pede para escrever APAGAR.

## Listas: "Todas as tarefas dos dias"

- No ⋯ de uma lista › Mostrar: "Os itens desta grade" (padrão) ou "Todas as tarefas dos dias". A segunda junta as tarefas de todas as listas dos dias que a página cobre (dia, semana, mês, ano ou período), inclusive as vindas do Notion.
- Filtros, cores, marcar como feito e abrir a tarefa funcionam normalmente e agem na lista de origem. O que se escreve nela entra na lista de hoje (ou do primeiro dia da página).
- Tarefas trazidas do Notion que, em versões antigas, ficaram escondidas dentro de grades ligadas voltam para a lista da página na primeira abertura.

## Rotinas nas visualizações, agenda do dia e semana

- **O que aparece aqui:** calendários (mês, semana, agenda do dia, período) e listas "Todas as tarefas dos dias" têm, no ⋯:
  - um interruptor "Tarefas das listas";
  - **um interruptor para cada rotina**, todos desligados por padrão; rotinas novas não entram sozinhas.
- As tarefas de rotina continuam morando na rotina (a grade "Rotina" segue existindo). As que têm dia aparecem no dia delas. As sem dia não aparecem em dia nenhum, só nas listas, sem data. Marcar num lugar marca no outro.
- Saiu o botão "Copiar os itens de uma rotina para esta lista", que criava duplicatas.
- **Agenda do dia** virou um tipo de grade próprio (Tempo › Agenda do dia), separado do calendário do mês. Grades antigas "mês mostrando só o dia" viram agenda sozinhas.
- **Calendário da semana:** tocar em qualquer parte da linha de um dia abre o resumo do dia. A bolinha de marcar e o "+" continuam com a função deles.

## Buscar, pendentes e mudar várias de uma vez

- **Buscar**: a lupa no topo da Casa (ou o atalho “Buscar” na barra de baixo, em Ajustes › Abertura e barra) procura em tarefas, notas das tarefas, textos e nomes de folhas, sem ligar para acentos. Tocar numa tarefa abre o dia dela já com a tarefa aberta.
- **Não feitas de dias anteriores**: na página de hoje aparece um aviso quando sobraram tarefas sem fazer nos últimos 30 dias. “Trazer para hoje” move todas; “escolher” deixa marcar quais; “×” esconde o aviso até amanhã. Recorrentes e símbolos que não se marcam (ex.: compromisso) ficam de fora.
- **Mudar todas de uma vez**: na folha de qualquer tarefa, “Mudar todas desta lista…” (ou lápis › ⋯ da grade › “Mudar todas as tarefas desta lista…”). Escolha uma propriedade (ex.: Arquivo), “Feita” ou “Símbolo”, o valor, e aplique a todas as tarefas que a lista mostra agora (respeita o filtro dela; numa lista “todas as tarefas dos dias”, muda cada tarefa no dia dela). As que estão no Notion são atualizadas lá.
- **Pop-up do dia** (toque num dia do calendário): agora tem um campo para criar uma tarefa direto naquele dia.


## Tarefas: uma masterlist só

- Todas as tarefas moram numa lista só, a **masterlist** (Casa › **Tarefas**, ou o atalho “Tarefas” na barra de baixo). Lá dá para ver tudo, procurar, filtrar (a fazer / feitas / todas), agrupar (por dia, símbolo ou origem), adicionar e **exportar a planilha**. As rotinas ficam numa seção própria, uma dobra por rotina.
- Cada tarefa tem **Dia** (em que dia aparece no diário) e **Prazo** (até quando precisa ficar pronta).
- A grade **Tarefas** é só um jeito de olhar para a masterlist. Em lápis › ⋯ › **Quais tarefas**:
  - **Do dia** (ou dos dias da semana, do mês, do período): as tarefas planejadas para os dias da página, venham de onde vierem.
  - **Criadas nesta grade**: funciona como uma lista própria (ex.: “Metas do período”, uma folha da faculdade).
  - **Todas**: a masterlist inteira; recorte com o filtro.
  Por cima disso valem o filtro, a ordem, as cores e “O que aparece aqui” (tarefas comuns e cada rotina).
- **Ligar** uma grade de Tarefas a outra agora liga a *visualização* (quais tarefas, filtro, estilo): mudou numa, muda na outra. As tarefas são sempre as mesmas.
- **Rotinas**: as tarefas de cada ocorrência também estão na masterlist (marcadas com a rotina). A grade de rotina continua mostrando a lista da semana/mês/período, com o dia de cada item.
- **Recorrentes**: entram na masterlist com o dia delas e aparecem em qualquer grade que olhe para esse dia.
- **Lista** (comum) é outra coisa: caixinhas, marcadores ou números, só daquela grade, fora da masterlist. Pode espelhar um banco do Notion que não seja o das tarefas (ex.: livros lidos).
- Na atualização, as tarefas que estavam nas listas das páginas foram para a masterlist sozinhas (com o dia da página onde estavam). Com conta, isso acontece depois da primeira sincronização, para não converter uma cópia velha.

## Arquivo, "a cada…" e Notion em duas páginas

- **Arquivo** é um campo próprio de toda tarefa (folha da tarefa › Arquivo). Arquivadas somem das grades, dos calendários e do aviso de pendentes; ficam na masterlist em **Arquivadas**. No filtro da grade: Arquivadas › Esconder / Mostrar também / Só as arquivadas. “Mudar todas…” já abre em Arquivo, e a masterlist tem **Arquivar as feitas**. Se você tinha uma propriedade chamada “Arquivo”, ela virou este campo (com filtros e a ligação ao Notion). No Notion, uma coluna de caixinha chamada “Arquivo” casa sozinha.
- **Quando acontece › A cada…** (recorrentes, rotinas e modelos): a cada N dias, semanas, meses ou anos, com atalhos (dia sim, dia não; a cada 15 dias; a cada 2 semanas; a cada 3 ou 6 meses; todo dia útil…).
  - Dias: corridos ou só dias úteis.
  - Semanas: um ou vários dias da semana.
  - Meses: o dia do início, dias escolhidos (inclusive o último), nª [dia] da semana (ex.: 2ª terça, última sexta) ou dia útil (1º, 2º, 3º, 5º, penúltimo, último); mês sem o dia (ex.: 31): usa o último ou pula.
  - Anos: a data do início ou nª [dia] de um mês (ex.: 2º domingo de maio).
  - Fim de semana: fica, passa para segunda, volta para sexta, dia útil mais perto ou pula.
  - Começa em; termina nunca, numa data ou depois de X vezes; exceto em datas escolhidas; e “só nestes meses”.
  - Nas recorrentes: **contar da última vez que foi feita** (ex.: regar 3 dias depois da última rega; a próxima só aparece quando a anterior for feita).
- **Ajustes › Notion: masterlist de tarefas** liga a masterlist a um banco (uma vez); **Ajustes › Notion: outros bancos** conecta bancos para listas comuns. Listas ligadas ao mesmo banco mostram sempre a mesma coisa (o Notion é mão dupla).
