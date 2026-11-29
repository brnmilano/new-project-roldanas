# DM Roldanas: piloto do catálogo e pedidos

Aplicativo web para celular desenvolvido no Projeto de Extensão V (ADS, Descomplica).
Evolui o site de 2022 deste repositório para atender à DM Roldanas.

## O que faz

- Importa a tabela mensal do fornecedor (.xls ou .xlsx) e calcula o preço de venda de cada item:
  preço com os descontos da tabela + IPI (percentual ajustável).
- Catálogo com busca por código ou por palavras e filtro por grupo.
- Pedido em caixas, com total automático, envio pelo WhatsApp ou em PDF.
- Lista de pedidos com situação e pagamento.
- Catálogo de preços em PDF para os clientes e cópia de segurança dos dados.

Os dados ficam só no aparelho (localStorage). Nenhuma tabela de preços fica no repositório.

## Como rodar

Abrir `app/index.html` por um servidor local, por exemplo `python3 -m http.server` na raiz e acessar `/app/`.

## Testes

```
node --test app/tests/core.test.js
```

A leitura de planilhas usa a biblioteca SheetJS (xlsx 0.18.5, licença Apache 2.0) em `app/vendor/`.
