// Testes da lógica do catálogo e dos pedidos. Rodar com: node --test app/tests
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../core.js');

// Trecho no mesmo formato da tabela mensal do fornecedor (valores de exemplo).
const rows = [
  [],
  [null, null, null, null, null, null, null, null, 0.134],
  ['COD', 'ROLDANAS COM 01 ROLAMENTO', 'Quantidade na caixa', 'Preço Unit. Bruto', 'Preço Unit. Bruto', '50%', '15%', 0.1, 0.05, 0.05],
  [1, 'ROLD 1 1/2" V P', 50, 22.7367, 20.05, 11.36835, 9.663097, 8.696788, 8.261948, 7.848851],
  [622, 'ROLD 1 1/2" V B COM PARAFUSO', 50, 23.28, 20.53, 11.64, 9.894, 8.9046, 8.459, 8.036],
  [null, 'ROLDANAS COM 02 ROLAMENTOS'],
  [979, 'ROLD 3" U B5/16 COM PARAFUSO', 20, 46.45, 40.96],
  [2373, 'ROLD 3" V 18MM P 15X30'],
  [874, 'MOLA PARA CAIXA DE MOLA 45', '1kg tem 2,40 mts']
];

test('lê itens, grupos e ignora cabeçalhos', () => {
  const t = C.parseTable(rows);
  assert.deepEqual(t.items.map(i => i.code), [1, 622, 979, 2373, 874]);
  assert.deepEqual(t.groups, ['ROLDANAS COM 01 ROLAMENTO', 'ROLDANAS COM 02 ROLAMENTOS']);
  assert.equal(t.items[0].group, 'ROLDANAS COM 01 ROLAMENTO');
  assert.equal(t.items[2].group, 'ROLDANAS COM 02 ROLAMENTOS');
});

test('usa o preço com descontos da própria tabela', () => {
  const t = C.parseTable(rows);
  assert.equal(C.round2(t.items[0].net), 7.85);
});

test('calcula os descontos em cascata quando a linha não traz o preço final', () => {
  const t = C.parseTable(rows);
  // 46,45 x 0,5 x 0,85 x 0,9 x 0,95 x 0,95 = 16,03...
  assert.equal(C.round2(t.items[2].net), 16.03);
});

test('item sem preço fica sem preço de venda', () => {
  const t = C.parseTable(rows);
  const semPreco = t.items.find(i => i.code === 2373);
  assert.equal(semPreco.net, null);
  assert.equal(C.salePrice(semPreco, 6.5), null);
});

test('item sem caixa numérica guarda a observação', () => {
  const t = C.parseTable(rows);
  const mola = t.items.find(i => i.code === 874);
  assert.equal(mola.box, null);
  assert.equal(mola.note, '1kg tem 2,40 mts');
});

test('preço de venda soma o IPI', () => {
  const t = C.parseTable(rows);
  assert.equal(C.salePrice(t.items[0], 6.5), 8.36);
  assert.equal(C.salePrice(t.items[0], '6,5'), 8.36);
  assert.equal(C.salePrice(t.items[0], 0), 7.85);
});

test('busca por código exato vem primeiro', () => {
  const t = C.parseTable(rows);
  assert.equal(C.search(t.items, '622')[0].code, 622);
});

test('busca por palavras exige todas, sem diferenciar maiúsculas e acentos', () => {
  const t = C.parseTable(rows);
  assert.deepEqual(C.search(t.items, 'v b parafuso').map(i => i.code), [622]);
  assert.deepEqual(C.search(t.items, '3" u').map(i => i.code), [979]);
});

test('busca por medida não confunde 2" com 1 1/2"', () => {
  const t = C.parseTable([
    [1, 'ROLD 1 1/2" U B COM PARAFUSO', 50, 23, 20, 0, 0, 0, 0, 8],
    [672, 'ROLD 2 1/2" U B5/16 COM PARAFUSO', 30, 34, 30, 0, 0, 0, 0, 11],
    [292, 'ROLD 2" U B COM PARAFUSO', 30, 26, 23, 0, 0, 0, 0, 9]
  ]);
  assert.deepEqual(C.search(t.items, '2 1/2 u parafuso').map(i => i.code), [672]);
  assert.deepEqual(C.search(t.items, '2" u').map(i => i.code), [292]);
});

test('busca filtra por grupo', () => {
  const t = C.parseTable(rows);
  const r = C.search(t.items, '', 'ROLDANAS COM 02 ROLAMENTOS');
  assert.deepEqual(r.map(i => i.code), [979, 2373, 874]);
});

test('total do pedido em caixas', () => {
  const order = { lines: [
    { code: 979, desc: 'x', box: 20, boxes: 3, unitPrice: 17.08 },
    { code: 434, desc: 'y', box: 10, boxes: 2, unitPrice: 27.42 }
  ] };
  assert.equal(C.lineUnits(order.lines[0]), 60);
  assert.equal(C.orderTotal(order), 1573.2);
  assert.equal(C.money(1573.2), 'R$ 1.573,20');
});

test('item sem caixa é pedido por unidade', () => {
  const line = { code: 874, desc: 'mola', box: null, boxes: 4, unitPrice: 2.5 };
  assert.equal(C.lineUnits(line), 4);
  assert.equal(C.qtyLabel(line), '4 unidades');
});

test('texto do WhatsApp traz itens e total', () => {
  const order = { number: 3, date: '29/11/2026', client: 'Serralheria X', lines: [
    { code: 979, desc: 'ROLD 3" U', box: 20, boxes: 3, unitPrice: 17.08 }
  ] };
  const txt = C.orderText(order);
  assert.match(txt, /Pedido nº 3/);
  assert.match(txt, /3 caixas \(60 un\) x R\$ 17,08 = R\$ 1\.024,80/);
  assert.match(txt, /Total com IPI: R\$ 1\.024,80/);
});
