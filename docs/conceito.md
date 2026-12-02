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
| KPI | O que define sucesso | Receita, volume, ROA, clientes ativos |
| Escopo | Recorte da base de fluxo que recebe a ação | CDB; 2 anos; Alta Renda |
| Controle | Recorte parecido que **não** recebe a ação | CDB; 2 anos; Varejo |
| Janela | Início e fim | 2 de março a 30 de abril |
| Efeito mínimo | Quanto precisa dar para valer a pena | +5% |

Escopo e controle são definidos pelas mesmas dimensões da base de fluxo (produto, prazo, segmento, canal). Por isso a plataforma consegue marcar cada boleta como "escopo da INI-01" ou "controle da INI-01" e medir sozinha.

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

## Modelo de dados (para a versão de produção)

```
operacao          id, data, produto, indexador, prazo, emissor, cliente_id, segmento, assessor_id,
                  canal, volume, taxa_cliente, taxa_casa, spread_bps, receita
swot_ciclo        id, trimestre, status
swot_item         id, ciclo_id, quadrante, texto, metrica_sql, valor_calculado
iniciativa        id, titulo, hipotese, alavanca, kpi, inicio, fim, efeito_minimo, responsavel_id,
                  origem_swot_item_id, etapa
recorte           iniciativa_id, papel (escopo | controle), dimensao, valor
execucao_evento   id, iniciativa_id, data, texto, autor_id
leitura           id, iniciativa_id, metodo, calculada_em, efeito, ic_inf, ic_sup, incremental, payload_json
decisao           id, iniciativa_id, tipo, texto, data, autor_id
```

`leitura` guarda cada medição com a data em que foi calculada, para auditoria: se a base for reprocessada, as leituras antigas continuam rastreáveis.

## Perguntas que a plataforma responde

- Quanto da receita deste ano veio de iniciativas, e quanto do mercado?
- Quais alavancas funcionam para cada segmento?
- Qual é a elasticidade do volume ao spread no CDB de Alta Renda?
- O que já testamos para o Varejo e não funcionou?
- Que fraquezas do SWOT ainda não têm nenhuma iniciativa?

## Cuidados

- **Controle bom é metade do trabalho.** Se o controle também for afetado (o assessor oferece a promoção para todo mundo), o efeito fica subestimado.
- **Janela curta engana.** Duas semanas de dados quase sempre dão "sem efeito claro"; a plataforma mostra a leitura como parcial até o fim da janela.
- **Regressão à média:** iniciativas lançadas depois de um mês ruim parecem funcionar. O controle reduz o problema, mas não elimina.
- **Regulatório:** flexibilização de spread e campanhas passam por suitability, melhor execução e regras de transparência de remuneração. Testes de preço devem ser validados com compliance antes do Plan virar Do.
