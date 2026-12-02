# Alavanca: conceito do produto

## O problema

A mesa de renda fixa tenta coisas o tempo todo para aumentar a receita: mexe em spread, lança campanha no app, cria meta para os assessores, monta pacote de produtos. Quase nunca dá para responder com segurança a pergunta que importa: **a receita subiu por causa da iniciativa ou subiria de qualquer jeito?**

A receita de renda fixa se mexe sozinha. Selic e curva de juros, calendário de emissões, fim de mês, 13º, janela de IR e o humor do mercado mudam o fluxo sem que ninguém faça nada. Uma meta de "receita +10% em março" que compara março com fevereiro mede o mercado junto com a iniciativa, e a mesa acaba repetindo o que deu sorte e abandonando o que funcionou num mês ruim.

## A ideia central

**Toda iniciativa é um experimento.** Para entrar na plataforma, ela precisa declarar:

| Campo | O que é | Exemplo |
|---|---|---|
| Hipótese | Se fizermos X, Y muda Z% | Spread −10 bps no CDB de 2 anos para Alta Renda aumenta a receita do produto em 5% |
| Alavanca | O tipo de ação | Flexibilização de spread, campanha, meta comercial, oferta, precificação |
| Métrica principal | O que define sucesso | Receita, volume, ROA, captação líquida, custódia, clientes ativos |
| Métricas de proteção | O que não pode piorar, com limite de queda | ROA não cai mais de 30%; captação não piora |
| Escopo | Recorte da base de fluxo que recebe a ação | CDB; 2 anos; Alta Renda |
| Controle | Recorte parecido que **não** recebe a ação | CDB; 2 anos; Varejo |
| Janela | Início e fim | 2 de março a 30 de abril |
| Efeito mínimo | Quanto precisa dar para valer a pena | +5% |

Escopo e controle são definidos pelas mesmas dimensões das bases (produto, prazo, segmento, canal). Por isso a plataforma consegue marcar cada boleta como "escopo da INI-01" ou "controle da INI-01" e medir sozinha.

## As bases e as métricas

A mesa olha quatro bases, e toda métrica sai delas:

| Base | Conteúdo | Métricas |
|---|---|---|
| Fluxo | Boletas de aplicação | Receita, volume aplicado, ROA |
| Resgates | Resgates antecipados e vencimentos | Captação líquida = aplicações − resgates |
| Custódia | Posição de cada cliente, com rendimento | Custódia em renda fixa |
| Clientes | Saldo por cliente no fim do período | Clientes ativos (saldo em RF > 0) |

A variação da custódia tem duas partes: **captação líquida** (dinheiro novo, que depende da mesa) e **rendimento** (que depende do mercado). Separar as duas é o primeiro passo para não confundir mercado com resultado comercial, a mesma lógica da leitura de impacto.

Captação líquida pode ser negativa, então não dá para medir em variação percentual. Ela é medida em **% da custódia do recorte** antes do início, somada na janela: "+8% da custódia" quer dizer que entrou, a mais do que o controle indicava, o equivalente a 8% do que o recorte tinha em carteira.

## Onde entram PDCA e SWOT

**SWOT é o diagnóstico; PDCA é o ciclo de vida de cada iniciativa.**

```
SWOT (trimestral, com números da base)
  └─ item do SWOT origina ─▶ Iniciativa
                               ├─ Plan   hipótese, escopo, controle, janela, efeito mínimo
                               ├─ Do     execução registrada com data (o que de fato foi aplicado)
                               ├─ Check  leitura automática contra o controle
                               └─ Act    escalar, ajustar ou encerrar + aprendizado
                                            └─ realimenta o próximo SWOT
```

### SWOT quantificado
Cada item do SWOT carrega uma evidência calculada na base de fluxo (ex.: "Private gera 48% da receita da mesa"). Itens sem métrica, como ameaças de mercado, ficam marcados como tal. Cada item mostra as iniciativas que nasceram dele, o que dá rastreabilidade: dá para ver quais forças a mesa explorou e quais fraquezas ainda não têm nenhuma iniciativa.

### PDCA com portões
- **Plan → Do** só libera quando o checklist está completo: hipótese, alavanca, KPI, escopo, controle diferente do escopo, janela válida, efeito mínimo e nenhum conflito de recorte com outra iniciativa.
- **Do** é um registro datado do que aconteceu. Plano e execução quase nunca batem (a campanha atrasou uma semana, a taxa foi publicada só no app), e o Check precisa da execução real.
- **Check** é gerado automaticamente a partir da base de fluxo.
- **Act** exige decisão e justificativa. A leitura sugere uma decisão, mas quem decide é a pessoa.

## Motor de impacto

### 1. Diferenças-em-diferenças
Compara a receita média semanal do escopo antes e depois do início com a do controle no mesmo período:

```
efeito = (escopo depois / escopo antes) / (controle depois / controle antes) − 1
```

Se o mercado inteiro subiu 10%, o controle captura isso e o efeito desconta. O intervalo de confiança de 95% sai de um bootstrap pareado das semanas. O veredito é:
- **efeito positivo** se o intervalo inteiro está acima de zero;
- **efeito negativo** se está inteiro abaixo;
- **sem efeito claro** se cruza o zero.

A receita incremental é a receita do escopo na janela menos o que ela teria sido sem o efeito.

### 2. Decomposição volume, mix e spread
No perímetro ampliado (mesmos segmentos e canais, todos os produtos), a variação da receita é separada em:
- **Volume:** mais ou menos dinheiro distribuído, com o mix e as margens de antes;
- **Mix:** o volume migrou para produtos de margem maior ou menor;
- **Spread:** a margem de cada produto mudou.

É o que responde "a flexibilização de spread se pagou?": a perda de margem aparece em Spread e o ganho em Volume.

### 3. Canibalização
A tabela por produto do perímetro mostra se outros produtos caíram enquanto o alvo subia. Na campanha de LCA, por exemplo, parte do volume veio de quem compraria CDB.

### 4. Conflitos de recorte
Duas iniciativas no mesmo recorte e no mesmo período contaminam a medição uma da outra. A plataforma bloqueia a execução quando o escopo ou o controle de uma iniciativa cruza o de outra ativa.

### 5. Scorecard e métricas de proteção
O Check mostra todas as métricas do recorte, não só a principal, cada uma com efeito, intervalo de 95% desenhado em torno do zero e situação. As métricas de proteção têm um limite de queda: dentro do limite, atenção (passou do limite sem certeza estatística) ou limite rompido. Uma proteção rompida faz o Act sugerir "ajustar" mesmo com a métrica principal positiva.

### 6. Poder estatístico e sugestão de controle
No Plan, o histórico de até 26 semanas do escopo e do controle dá o **menor efeito detectável (MDE)** na janela planejada, para 80% de chance de detectar com 95% de confiança. Se o MDE for maior que o efeito mínimo, a plataforma diz quantas semanas seriam necessárias. É um item recomendado do checklist: não bloqueia, mas deixa claro quando o teste não vai conseguir responder à pergunta.

A sugestão de controle testa recortes com o mesmo produto em outro segmento, canal ou prazo e ordena pelo MDE que dariam. Trocar o produto fica de fora: no mesmo público, outro produto costuma ser substituto e sofre canibalização.

### 7. Saúde da leitura e leitura parcial
Antes de confiar no número, quatro verificações:
- **Teste placebo:** aplica o mesmo cálculo dentro do período anterior ao início. Se já houvesse "efeito" ali, o controle não acompanhava o escopo.
- **Poder:** a janela tinha tamanho para detectar o efeito mínimo?
- **Volume:** boletas por semana suficientes no escopo e no controle.
- **Conflitos:** nenhuma outra iniciativa no mesmo recorte.

Enquanto a janela não fecha, a leitura aparece como **parcial**: a estimativa é mostrada, mas nenhum resultado é declarado. Olhar o resultado várias vezes e parar quando ele parece bom aumenta muito a chance de um falso positivo.

### 8. Programa e aprendizados
Acima das iniciativas, o painel acompanha o programa: impacto medido somado (só efeitos positivos comprovados), taxa de acerto das leituras finais e efeito de cada iniciativa. A tela de aprendizados é uma base pesquisável do que já foi testado, com resultado, decisão e taxa de sucesso por alavanca, para não repetir testes que já falharam.

### 9. Metas mensais
Cada uma das métricas de negócio (receita, captação líquida, custódia, clientes ativos) tem meta mensal editável. A tela de metas mostra realizado, diferença e quanto do resultado veio de iniciativas com efeito comprovado: o efeito medido de cada iniciativa positiva, dividido pelas semanas da janela.

### 10. ROA como alavanca
ROA é métrica e alavanca ao mesmo tempo. Uma iniciativa de ROA declara piso por boleta e ROA alvo; a plataforma põe o volume como proteção, mede a aderência ao piso e compara o ROA do escopo com o alvo. Na tela de metas, a variação mensal do ROA da mesa é separada em efeito mix (migração entre produtos) e efeito margem (spread dentro de cada produto), o que distingue "vendemos mais Tesouro" de "cedemos taxa".

Toda alavanca tem parâmetros próprios registrados na iniciativa:

| Alavanca | Parâmetros | Leitura extra no Check |
|---|---|---|
| Flexibilização de spread | Variação de spread (bps) | Elasticidade do volume à margem |
| ROA (margem e mix) | Piso por boleta, ROA alvo (bps) | ROA contra alvo, aderência ao piso |
| Campanha | Custo (R$) | Receita incremental por real investido |
| Meta comercial | Meta por assessor (R$) | — |
| Retenção e renovação | Vencimentos contatados (%) | — |

## OKRs

O PDCA cuida de cada iniciativa; os OKRs dizem para onde a mesa quer ir no trimestre e se as iniciativas estão levando até lá.

- **Objetivo:** frase qualitativa, com dono e ligação aos itens do SWOT que o motivam.
- **Resultado-chave:** métrica do registro, recorte e alvo. Os de fluxo e captação **acumulam** no trimestre; os de ROA, custódia e clientes **elevam** um nível a partir do fim do trimestre anterior.
- **Ritmo:** progresso dividido pela fração do trimestre decorrida. A partir de 95% está no ritmo, de 75% a 95% em atenção, abaixo disso fora do ritmo.
- **Iniciativas ligadas:** cada iniciativa declara a que KRs responde. O efeito medido dela (só os positivos comprovados, na parte da janela dentro do trimestre) aparece no KR.
- **KR sem iniciativa:** destacado como lacuna de alinhamento.
- **Check-in:** o dono registra confiança (alta, média, baixa) e o que mudou.

A cadeia completa fica: **SWOT → objetivo → resultado-chave → iniciativa (PDCA) → leitura contra controle → aprendizado**, que realimenta o próximo SWOT.

Um KR pode não ser atingido mesmo com iniciativas positivas, como no exemplo do piso de ROA: a iniciativa subiu o ROA do canal assessor, mas o KR olha a Alta Renda inteira. É o tipo de descompasso que a plataforma precisa mostrar.

## Modelo de dados (para a versão de produção)

```
cliente           id, segmento, canal_principal, assessor_id, data_entrada
operacao          id, data, produto, indexador, prazo, emissor, cliente_id, segmento, assessor_id,
                  canal, volume, taxa_cliente, taxa_casa, spread_bps, receita
resgate           id, data, cliente_id, produto, segmento, canal, valor, tipo (vencimento | antecipado)
posicao           data_ref, cliente_id, produto, saldo, rendimento_mes
meta              metrica, mes, valor, autor_id, atualizada_em
swot_ciclo        id, trimestre, status
swot_item         id, ciclo_id, quadrante, texto, metrica_sql, valor_calculado
iniciativa        id, titulo, hipotese, alavanca, metrica_principal, inicio, fim, efeito_minimo,
                  responsavel_id, origem_swot_item_id, etapa
protecao          iniciativa_id, metrica, queda_maxima
parametro         iniciativa_id, chave, valor, unidade
objetivo          id, trimestre, titulo, dono_id
objetivo_swot     objetivo_id, swot_item_id
resultado_chave   id, objetivo_id, texto, metrica, modo (acumular | elevar), recorte_json, alvo
iniciativa_kr     iniciativa_id, resultado_chave_id
checkin           id, resultado_chave_id, data, confianca, texto, autor_id
recorte           iniciativa_id, papel (escopo | controle), dimensao, valor
execucao_evento   id, iniciativa_id, data, texto, autor_id
leitura           id, iniciativa_id, metodo, calculada_em, efeito, ic_inf, ic_sup, incremental, payload_json
decisao           id, iniciativa_id, tipo, texto, data, autor_id
```

`leitura` guarda cada medição com a data em que foi calculada, para auditoria: se a base for reprocessada, as leituras antigas continuam rastreáveis.

`posicao` é a foto da custódia por cliente e produto. Clientes ativos e custódia saem dela; captação líquida sai de `operacao` e `resgate`.

## Perguntas que a plataforma responde

- Quanto da receita e da captação deste ano veio de iniciativas, e quanto do mercado?
- Quanto a custódia cresceu por captação e quanto por rendimento?
- Quais alavancas funcionam para cada segmento?
- Qual é a elasticidade do volume ao spread no CDB de Alta Renda?
- O que já testamos para o Varejo e não funcionou?
- Que fraquezas do SWOT ainda não têm nenhuma iniciativa?

## Cuidados

- **Controle bom é metade do trabalho.** Se o controle também for afetado (o assessor oferece a promoção para todo mundo), o efeito fica subestimado.
- **Janela curta engana.** Duas semanas de dados quase sempre dão "sem efeito claro"; a plataforma mostra a leitura como parcial até o fim da janela.
- **Regressão à média:** iniciativas lançadas depois de um mês ruim parecem funcionar. O controle reduz o problema, mas não elimina.
- **Métricas de estoque têm memória.** Custódia e clientes ativos de uma semana dependem da anterior, o que deixa o intervalo do bootstrap mais estreito do que deveria. Leia esses efeitos com mais cautela que os de fluxo.
- **Muitas métricas, mais falsos positivos.** Com seis métricas no scorecard, é provável que alguma "dê positivo" por acaso. A decisão deve se apoiar na métrica principal declarada no Plan.
- **Regulatório:** flexibilização de spread e campanhas passam por suitability, melhor execução e regras de transparência de remuneração. Testes de preço devem ser validados com compliance antes do Plan virar Do.

## O que o mercado já faz, e o que trouxemos

Não há uma ferramenta pronta que junte PDCA, SWOT e medição causal para uma mesa de renda fixa, mas três famílias de software resolvem partes do problema:

**Plataformas de experimentação** (Eppo, que hoje faz parte da Datadog; Statsig; GrowthBook; Confidence, do Spotify). São feitas para testes A/B em produto digital, mas a disciplina é a mesma. Trouxemos delas:
- métrica principal declarada antes, com métricas secundárias e de proteção no mesmo scorecard;
- cálculo de poder e de efeito mínimo detectável antes de começar;
- verificações automáticas de saúde da leitura;
- painel do programa com impacto somado e taxa de acerto, e uma base pesquisável de aprendizados.

Ficaram para depois: redução de variância com dados do período anterior (CUPED) e testes sequenciais, que permitem olhar o resultado durante o teste sem inflar falsos positivos.

**Software de melhoria contínua** (KaiNexus e similares). Organizam o ciclo PDCA, captam ideias e registram o impacto financeiro de cada melhoria. Trouxemos o quadro PDCA com portões entre etapas, o registro do que foi executado e a ligação entre melhoria e resultado. A diferença: aqui o impacto é medido contra um controle, não declarado por quem fez a melhoria.

**Execução de estratégia e OKR** (Cascade, Quantive, WorkBoard). Ligam objetivos, metas e as iniciativas que os entregam, com métricas vindas de fontes de dados. Trouxemos os OKRs com KRs calculados direto nas bases, a ligação entre KR e iniciativa, os check-ins de confiança, as metas mensais e a visão de quanto do resultado veio de iniciativas. A diferença: aqui a contribuição de cada iniciativa ao KR é medida contra um controle, não estimada pelo dono.

**Painéis de gestão de patrimônio** (Salesforce Financial Services Cloud, Tableau, FactSet). Acompanham custódia, captação líquida e clientes ativos por segmento e assessor, e separam crescimento por captação de crescimento por mercado. Trouxemos a ponte da custódia e as métricas de captação e clientes como alvos de iniciativa.

### Referências

- Eppo e Datadog Experiments: https://www.datadoghq.com/blog/how-we-built-datadog-experiments
- Statsig, métricas principais e secundárias: https://docs.statsig.com/en/experiment-options
- Statsig, análise de poder: https://docs.statsig.com/en/experiments/power-analysis
- Statsig, métricas de proteção: https://statsig.com/blog/what-are-guardrail-metrics-in-ab-tests
- GrowthBook, painel do programa e aprendizados: https://docs.growthbook.io/insights
- Confidence (Spotify) comparado ao Eppo: https://confidence.spotify.com/comparisons/confidence-vs-eppo
- KaiNexus, software de PDSA/PDCA: https://www.kainexus.com/improvement-disciplines/lean/pdsa/pdsa-software
- KaiNexus, medição de impacto: https://www.kainexus.com/why-kainexus/benefits/impact
- Cascade, OKRs ligados a iniciativas e métricas: https://www.cascade.app/solutions/okr-management-software
- NetSuite, KPIs de gestão de patrimônio: https://www.netsuite.com/portal/resource/articles/financial-management/wealth-management-kpis.shtml
