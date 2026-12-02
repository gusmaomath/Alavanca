# Alavanca

Gestão de iniciativas de receita para mesas de renda fixa. Cada iniciativa (flexibilizar spread, rodar uma campanha, criar uma meta comercial) é tratada como um **experimento com grupo de controle**, acompanhada em **PDCA** e ligada a um **SWOT** com números da base de fluxo.

A pergunta que a plataforma responde: **a receita mudou por causa da iniciativa, ou mudaria de qualquer jeito?**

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

Abrir o `index.html` direto no navegador também funciona.

## O que tem no MVP

| Tela | O que faz |
|---|---|
| **Painel** | Receita do mês contra a meta, acumulado do ano, receita incremental medida e a série semanal com as janelas de cada iniciativa marcadas |
| **Iniciativas** | Quadro PDCA (Plan, Do, Check, Act) com o status de cada teste |
| **Ficha da iniciativa** | Hipótese, escopo e controle, checklist do Plan, linha do tempo da execução, leitura de impacto e decisão |
| **SWOT** | Forças, fraquezas, oportunidades e ameaças com evidências calculadas na base e as iniciativas que nasceram de cada item |
| **Base de fluxo** | ~45 mil boletas fictícias com filtros, marcando se cada uma caiu no escopo ou no controle de algum teste |
| **Nova iniciativa** | Formulário do Plan com checklist ao vivo, detecção de conflito de recorte e leitura simulada em janelas passadas |

Mudanças feitas na demonstração (novas iniciativas, decisões, registros) ficam salvas no navegador. O botão **Restaurar demonstração** volta ao estado original.

![Leitura de impacto](docs/check.png)

## Como a leitura funciona

1. **Diferenças-em-diferenças.** Compara a receita semanal do escopo antes e depois do início com a do grupo de controle no mesmo período. Se o mercado inteiro subiu, o controle desconta. O intervalo de 95% sai de um bootstrap pareado das semanas, e o veredito só é "efeito positivo" quando o intervalo inteiro fica acima de zero.
2. **Decomposição volume, mix e spread.** Separa a variação da receita do perímetro em volume distribuído, migração entre produtos e mudança de margem. É o que mostra se uma redução de spread se pagou.
3. **Canibalização.** Mostra a variação de cada produto do perímetro para ver se a alta do alvo veio de outro produto da própria mesa.
4. **Conflitos de recorte.** Bloqueia a execução de uma iniciativa cujo escopo ou controle cruza o de outra ativa no mesmo período.

O detalhamento do conceito, o modelo de dados para produção e os cuidados de leitura estão em [`docs/conceito.md`](docs/conceito.md).

## Dados fictícios

`js/dados.js` gera 13 meses de boletas (nov/2025 a nov/2026) com um gerador determinístico: a mesma semente sempre produz os mesmos dados. Há fator de mercado, sazonalidade de fim de mês, festas e julho, e efeitos plantados em algumas iniciativas para o motor de impacto ter o que medir:

| Iniciativa | Efeito plantado | O que a leitura deve mostrar |
|---|---|---|
| INI-01 Spread −10 bps no CDB 2 anos (Alta Renda) | +65% de boletas, −10 bps de spread | Efeito positivo, com perda de margem visível na decomposição |
| INI-02 Campanha de LCA no app (Varejo) | +35% de boletas de LCA, 14% do CDB do app canibalizado | Efeito positivo no alvo, perímetro quase estável |
| INI-03 Meta de debêntures (Private) | +15% de boletas | Leitura parcial, ainda sem efeito claro |
| INI-04 CRA na pauta dos assessores | Nenhum | Sem efeito claro, encerrada |

## Estrutura

```
index.html
css/alavanca.css          identidade visual
fonts/                    Archivo (SIL OFL 1.1), servida localmente
js/util.js                formatação e datas
js/dados.js               base de fluxo fictícia, catálogo de iniciativas e SWOT
js/impacto.js             motor de impacto (DiD, decomposição, checklist, conflitos)
js/estado.js              estado local (localStorage)
js/graficos.js            gráficos em SVG, sem dependências
js/componentes.js         pedaços de interface compartilhados
js/views/*.js             uma tela por arquivo
js/app.js                 registro declarativo de rotas
docs/conceito.md          conceito completo e modelo de dados
```

Para adicionar um método de leitura, registre-o em `ANALISADORES` (`js/impacto.js`). Para uma tela nova, crie a view em `js/views/` e declare a rota em `ROTAS` (`js/app.js`).

## Próximos passos para produção

- **Backend:** FastAPI + PostgreSQL com o modelo de dados de `docs/conceito.md`; leituras gravadas com data de cálculo para auditoria.
- **Ingestão:** base de fluxo vinda da camada tratada do Databricks, com marcação de iniciativa feita no próprio pipeline.
- **Mais métodos:** controle sintético e séries temporais estruturais (estilo CausalImpact) para quando não houver controle limpo; cálculo de poder estatístico no Plan para sugerir a duração mínima da janela.
- **Perfis e permissões:** quem cria, quem aprova a passagem para Do, quem registra a decisão.
- **Compliance:** testes de preço e campanhas passando por validação antes de sair do Plan.

## Identidade visual

Tinta de petróleo e papel azul-acinzentado, com um único destaque: o **amarelo de marca-texto**, usado só onde está o efeito medido (o número de impacto e as janelas das iniciativas nos gráficos), como quem grifa o que importa num term sheet. Tipografia Archivo em larguras diferentes: condensada nos títulos e números, normal no texto, sempre com algarismos tabulares.
