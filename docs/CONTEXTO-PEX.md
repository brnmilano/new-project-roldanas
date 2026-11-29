# Contexto do projeto: DM Roldanas Digital (Projetos de Extensão)

Resumo para continuar o trabalho no app. Atualizado em 29/11/2026.
Esta é uma versão pública: dados pessoais, da empresa e do fornecedor foram retirados.

## O que é

- Projetos de Extensão (PEX) III, IV e V do curso de Análise e Desenvolvimento de Sistemas, feitos com uma organização real: a **DM Roldanas**, revenda de roldanas e ferragens de portão em Águas Claras, Brasília/DF.
- O app evolui o site que o aluno fez em 2022 (branch `master`) para um catálogo e sistema de pedidos usado pelo proprietário no celular.
- **ODS 9:** Indústria, Inovação e Infraestrutura (metas 9.3 e 9.c).

## Situação (29/11/2026)

| PEX | Tema | Situação |
|---|---|---|
| III | Análise da situação | Enviado em 28/11/2026, em correção |
| IV | Coleta de informações | Enviado em 29/11/2026, em correção |
| V | Construção e execução preliminar (piloto) | Enviado em 29/11/2026, em correção |

O proprietário testou a primeira versão publicada no próprio celular em 29/11/2026 e não relatou ajustes.

## A empresa e o problema

- Revende roldanas e ferragens de portão; também emite pedidos como representante de fábrica.
- Clientes: serralheiros, lojas e consumidor final, no DF e entorno, por WhatsApp, visita e indicação.
- Cerca de 15 pedidos por semana, cerca de 20 minutos para montar cada um, só pelo celular, sem funcionários e sem orçamento para software.
- Problemas: preço errado, item trocado, pedido esquecido e o trabalho de atualizar os preços todo mês.
- Pedido explícito do proprietário: algo **simples e objetivo**.

## Regras de negócio

1. O preço de venda parte da **primeira coluna** de preço bruto da tabela mensal do fornecedor.
2. Os descontos da tabela são iguais para todos os clientes (50%, 15%, 10%, 5% e 5% em cascata; o preço final fica em cerca de 34,5% do bruto).
3. O preço ao cliente **inclui o IPI**.
4. O pedido é feito **em caixas**; a quantidade por caixa vem da tabela.
5. Só o proprietário usa o sistema; os clientes recebem o pedido e o catálogo.

**Em aberto:** a alíquota do IPI de cada item não vem na tabela. No app, o IPI é ajustável (padrão 6,5%).

## Requisitos

- RF01 Importar a tabela mensal do fornecedor no formato em que ela chega
- RF02 Calcular o preço de venda conforme as regras acima
- RF03 Buscar itens por código ou por palavras da descrição
- RF04 Montar o pedido em caixas, informando o cliente, com total automático
- RF05 Enviar o pedido em PDF ou em mensagem pronta para o WhatsApp
- RF06 Listar os pedidos com situação (Orçamento, Confirmado, Enviado à fábrica, Entregue) e pagamento
- RF07 Enviar o catálogo com preços de venda aos clientes

Não funcionais: funcionar no navegador do celular; custo zero; montar o pedido em menos de 20 minutos; cópia de segurança; proteger dados de clientes (LGPD); simples e objetivo.

## A planilha do fornecedor

Arquivo .xls com uma aba, cerca de 878 linhas. **Nunca versionar no repositório** (dados do fornecedor).

- Coluna 0: código · 1: descrição · 2: quantidade na caixa · 3: preço bruto (1ª coluna, usada na venda) · 4: preço bruto (2ª coluna) · 5 a 9: descontos em cascata (a 9 é o preço final com descontos).
- Linhas sem código numérico e com texto na coluna 1 são títulos de grupo.
- Tabela de abril/2026: 719 itens em 40 grupos; 6 sem preço; 26 sem caixa numérica (molas e fitas, com texto como "1kg tem 2,40 mts"); um código aparece duas vezes.

## O app (`app/`)

- **Publicado** no GitHub Pages a partir da branch `piloto-pex-v`: https://brnmilano.github.io/new-project-roldanas/app/
- **Stack:** HTML, CSS e JavaScript puro, sem build. SheetJS (xlsx 0.18.5, Apache 2.0) em `app/vendor/`. PWA com `manifest.webmanifest` e `sw.js` (rede primeiro).
- **Arquivos:** `core.js` (regras: leitura da tabela, preço, busca, totais, texto do WhatsApp; roda no navegador e no Node) · `app.js` (telas) · `index.html` · `style.css` · `tests/core.test.js`.
- **Dados:** só no aparelho, em `localStorage` (`dmr.table`, `dmr.ipi`, `dmr.orders`, `dmr.draft`, `dmr.seq`), com cópia de segurança em JSON.
- **Busca:** cada palavra digitada precisa ser o começo de uma palavra da descrição ("2" acha 2", não o 2 de 1/2"); o código entra com 3 ou mais dígitos ou por igualdade exata.
- **Nome da tabela:** a tela e o catálogo em PDF mostram só o mês e o ano ("Abril 2026"), pela função `shortName` em `app.js`, para não expor o nome do fornecedor.

### Layout (29/11/2026)

Feito com a skill `design-taste-frontend`, adaptada para app.
- Paleta "limewash-ochre": fundo `#f4efe5`, tinta `#29251e`, destaque latão `#8c6418`. Fonte Archivo embutida em `app/vendor/fonts/` (OFL). Ícone oficial do WhatsApp em `app/vendor/icons/`.
- Celular: uma coluna, menu fixo embaixo e barra com o total do pedido no catálogo.
- Tablet (720 px ou mais): menu no topo e resultados em duas colunas.
- Computador (1100 px ou mais): menu lateral; catálogo e pedido lado a lado.
- O item mostra o preço da caixa e vira um controle "− 2 cx +" depois de adicionado; o código aparece como etiqueta de caixa; os pedidos mostram a etapa e o pagamento.

### Testes

- Regras: `node --test app/tests/core.test.js` (13 testes).
- Telas: teste com Playwright (Chromium headless) e a planilha real em 390, 820 e 1440 px: importação, busca, pedido de R$ 1.573,20 (3 caixas do 979 e 2 do 434), WhatsApp, situação e pago mantidos após recarregar, sem rolagem lateral.
- Rodar localmente: na raiz do repositório, `python3 -m http.server 8765 --bind 127.0.0.1` e abrir http://localhost:8765/app/

## Próximos passos

1. Aguardar a correção dos PEX III, IV e V; ajustar e reenviar se pedirem.
2. Acompanhar o uso com as tabelas dos próximos meses: tempo por pedido e erros de preço.
3. Confirmar com o fornecedor a origem da alíquota do IPI de cada item.
4. Combinar com o proprietário uma rotina de cópia de segurança.

## Cuidados

- Nunca inventar dados de coleta, depoimentos ou resultados de teste: tudo nos relatórios precisa ter acontecido.
- Não citar o nome do fornecedor nem o sistema de pedidos dele; ocultar dados de clientes em prints e exemplos.
- Não versionar a planilha do fornecedor nem dados de clientes.
