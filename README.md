# Alavanca

Gestão de iniciativas de receita, captação e custódia para mesas de renda fixa. Cada iniciativa (flexibilizar spread, rodar uma campanha, criar uma meta comercial, reter vencimentos) é tratada como um **experimento com grupo de controle**, acompanhada em **PDCA** e ligada a um **SWOT** com números das bases da mesa.

A pergunta que a plataforma responde: **a métrica mudou por causa da iniciativa, ou mudaria de qualquer jeito?**

![Painel](docs/painel.png)

> MVP estático com **dados fictícios** gerados no navegador. Nenhum dado real de cliente ou de instituição.

## Como rodar

Não precisa de build nem de dependências.

```bash
git clone https://github.com/gusmaomath/alavanca.git
cd alavanca
python -m http.server 8000
# abra http://localhost:8000
```

Abrir o `index.html` direto no navegador também funciona. A base fictícia leva cerca de um segundo para ser gerada.

## As quatro bases

| Base | O que é | Métricas que saem dela |
|---|---|---|
| **Fluxo** | Boletas de aplicação: cliente, produto, prazo, segmento, canal, volume, spread, receita | Receita, volume aplicado, ROA |
| **Resgates** | Resgates antecipados e vencimentos que saem da posição do cliente | Captação líquida = aplicações − resgates |
| **Custódia** | Posição de cada cliente em renda fixa, com rendimento mensal | Custódia; variação = captação líquida + rendimento |
| **Clientes** | Cliente ativo = saldo em renda fixa maior que zero | Clientes ativos |

As seis métricas ficam num **registro declarativo** (`js/metricas.js`). Qualquer uma pode ser a métrica principal de uma iniciativa, uma métrica de proteção ou a métrica de uma meta mensal.

## O que tem no MVP

| Tela | O que faz |
|---|---|
| **Painel** | Receita, captação líquida, custódia e clientes ativos do mês contra a meta, com tendência; série semanal com as janelas das iniciativas; resultado do programa (impacto medido, taxa de acerto) |
| **Iniciativas** | Quadro PDCA ou linha do tempo com o resultado de cada teste |
| **Ficha da iniciativa** | Plan com checklist, poder estatístico e controles sugeridos; Do com linha do tempo da execução; Check com scorecard de todas as métricas, intervalos de confiança, saúde da leitura e decomposição da receita; Act com decisão sugerida |
| **Metas** | Metas mensais editáveis das quatro métricas, realizado, diferença e quanto veio de iniciativas com efeito comprovado |
| **Custódia e captação** | Ponte da custódia (captação líquida contra rendimento), clientes ativos por semana, custódia por produto e por segmento |
| **SWOT** | Quadrantes com evidências calculadas nas bases e as iniciativas que nasceram de cada item |
| **Aprendizados** | Base pesquisável do que já foi testado, com resultado, decisão e taxa de sucesso por alavanca |
| **Base de fluxo** | Aplicações e resgates com filtros, marcando se cada registro caiu no escopo ou no controle de algum teste |

Mudanças feitas na demonstração (novas iniciativas, decisões, metas editadas) ficam salvas no navegador. O botão **Restaurar demonstração** volta ao estado original.

![Leitura de impacto](docs/scorecard.png)

## Como a leitura funciona

1. **Diferenças-em-diferenças.** Compara a métrica do escopo antes e depois do início com a do grupo de controle no mesmo período. Se o mercado inteiro subiu, o controle desconta. Captação líquida pode ser negativa, então é medida em % da custódia do recorte, somada na janela.
2. **Intervalo de 95% por bootstrap** das semanas. O resultado só é "efeito positivo" quando o intervalo inteiro fica acima de zero.
3. **Janela aberta não declara resultado.** Enquanto a iniciativa não terminou, a estimativa aparece como leitura parcial, para ninguém decidir com base numa espiada no meio do teste.
4. **Scorecard com métricas de proteção.** A métrica principal vem acompanhada das demais. Métricas de proteção têm limite de queda e são marcadas quando o rompem, o que muda a decisão sugerida no Act.
5. **Poder estatístico no Plan.** Com o histórico do escopo e do controle, a plataforma calcula o menor efeito detectável (MDE) na janela planejada e quantas semanas seriam necessárias para detectar o efeito mínimo.
6. **Sugestão de controle.** Recortes com o mesmo produto em outro segmento, canal ou prazo, ordenados pelo MDE que dariam.
7. **Saúde da leitura.** Teste placebo no período anterior (escopo e controle andavam juntos?), poder, volume de boletas e conflito com outras iniciativas.
8. **Decomposição e canibalização.** A variação da receita do perímetro é separada em volume, mix e spread, com a variação de cada produto.

O detalhamento do conceito, o modelo de dados para produção e as referências de mercado estão em [`docs/conceito.md`](docs/conceito.md).

![Custódia e captação](docs/custodia.png)

## Dados fictícios

`js/dados.js` gera 13 meses (nov/2025 a nov/2026) com um gerador determinístico: cerca de 9 mil clientes, 85 mil aplicações, 27 mil resgates e vencimentos, rendimento mensal das posições e fotos semanais e mensais da custódia. Há fator de mercado, sazonalidade (fim de mês, festas, julho, resgates altos em janeiro e fevereiro) e efeitos plantados em algumas iniciativas:

| Iniciativa | Efeito plantado | O que a leitura mostra |
|---|---|---|
| INI-01 Spread −10 bps no CDB 2 anos (Alta Renda) | +70% de boletas, −10 bps de spread | Receita sobe; ROA cai, mas dentro do limite de proteção |
| INI-02 Campanha de LCA no app (Varejo) | +45% de boletas de LCA, 14% do CDB do app canibalizado | Receita do alvo sobe; CDB do app cai na decomposição |
| INI-03 Meta de crédito privado (Private) | +15% de boletas | Leitura parcial: janela ainda aberta |
| INI-04 CRA na pauta dos assessores | Nenhum | Sem efeito claro, encerrada |
| INI-07 Renovação ativa de vencimentos (Alta Renda) | Chance de resgate 45% menor | Captação líquida sobe acima do efeito mínimo |

## Estrutura

```
index.html
css/alavanca.css          identidade visual
fonts/                    Archivo (SIL OFL 1.1), servida localmente
js/util.js                formatação e datas
js/impacto.js             motor de impacto (DiD, scorecard, proteções, poder, placebo, sugestão de controle)
js/metricas.js            registro declarativo das métricas
js/dados.js               bases fictícias, catálogo de iniciativas, SWOT e metas padrão
js/estado.js              estado local (localStorage)
js/graficos.js            gráficos em SVG, sem dependências
js/componentes.js         pedaços de interface compartilhados
js/views/*.js             uma tela por arquivo
js/app.js                 registro declarativo de rotas
docs/conceito.md          conceito completo, modelo de dados e referências
```

Para adicionar uma métrica, registre-a em `METRICAS` (`js/metricas.js`). Para um método de leitura, em `ANALISADORES` (`js/impacto.js`). Para uma tela, crie a view em `js/views/` e declare a rota em `ROTAS` (`js/app.js`).

## Próximos passos para produção

- **Backend:** FastAPI + PostgreSQL com o modelo de dados de `docs/conceito.md`; leituras gravadas com data de cálculo para auditoria.
- **Ingestão:** fluxo, resgates, custódia e clientes vindos da camada tratada do Databricks, com a marcação de escopo e controle feita no pipeline.
- **Métodos:** redução de variância com dados do período anterior (CUPED), controle sintético para quando não há controle limpo, correção para várias métricas no scorecard e ajuste do intervalo para métricas de estoque, que têm autocorrelação.
- **Iniciativas por cliente:** sorteio de clientes para tratamento e controle quando a ação permitir (campanhas, ligações), em vez de comparar segmentos ou canais.
- **Perfis e permissões:** quem cria, quem aprova a passagem para Do, quem registra a decisão.
- **Compliance:** testes de preço e campanhas validados antes de sair do Plan.

## Identidade visual

Tinta de petróleo e papel azul-acinzentado, com um único destaque: o **amarelo de marca-texto**, usado só onde está o efeito medido (o número de impacto e as janelas das iniciativas nos gráficos), como quem grifa o que importa num term sheet. Tipografia Archivo em larguras diferentes: condensada nos títulos e números, normal no texto, sempre com algarismos tabulares.
