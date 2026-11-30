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
- **Caber na grade**: no ⋯ da grade, escolha separadamente para a largura (conteúdo se ajusta, encolhe para caber ou rola para o lado) e para a altura (grade cresce, conteúdo encolhe, rola ou toca para ampliar).
- **Filtro por propriedade**: no ⋯ de uma lista, Filtro e ordem › Propriedades. O que você adiciona numa lista filtrada já entra com o símbolo, a data e as propriedades do filtro. "Propriedades ao lado da tarefa" mostra os valores na lista.
- **Relação do Notion**: crie uma propriedade do tipo "Relação do Notion" (ou case uma propriedade com uma coluna de relação) e, na tarefa, toque em "escolher" para ver e buscar as páginas.
- **Rotinas**: Ajustes › Rotinas. Tarefas fixas que entram sozinhas na lista do dia nos dias da semana escolhidos, de hoje em diante. No ⋯ de qualquer lista: "Pôr uma rotina agora" e em qual lista do dia as rotinas entram.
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
