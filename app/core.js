/*
 * DM Roldanas Digital: regras do catálogo e dos pedidos.
 * Funciona no navegador (window.DMCore) e no Node (require), para os testes.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DMCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Colunas da tabela mensal do fornecedor.
  var COL = { code: 0, desc: 1, box: 2, gross: 3, net: 9 };
  // Descontos em cascata usados quando a linha não traz o preço final pronto.
  var DEFAULT_DISCOUNTS = [0.5, 0.15, 0.1, 0.05, 0.05];

  function toNumber(v) {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (typeof v !== 'string') return null;
    var s = v.trim().replace(/\s/g, '');
    if (!s) return null;
    if (/^-?\d{1,3}(\.\d{3})*(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(',', '.');
    var n = Number(s);
    return isFinite(n) ? n : null;
  }

  function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function normalize(s) {
    return String(s == null ? '' : s)
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[“”″''`]/g, '"')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function cleanText(v) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  }

  function applyDiscounts(gross, discounts) {
    return discounts.reduce(function (p, d) { return p * (1 - d); }, gross);
  }

  /**
   * Lê as linhas da planilha (matriz, como o SheetJS entrega com header:1)
   * e devolve os itens do catálogo e os grupos.
   */
  function parseTable(rows) {
    var items = [];
    var groups = [];
    var group = 'Sem grupo';
    var seen = {};
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i] || [];
      var code = toNumber(r[COL.code]);
      var desc = cleanText(r[COL.desc]);
      if (code === null || !Number.isInteger(code)) {
        // Linha de título de grupo: sem código numérico e com texto na descrição.
        if (desc && toNumber(r[COL.desc]) === null) {
          group = desc;
          if (groups.indexOf(group) === -1) groups.push(group);
        }
        continue;
      }
      if (!desc) continue;
      var box = toNumber(r[COL.box]);
      if (box !== null && (box <= 0 || !Number.isInteger(box))) box = null;
      var gross = toNumber(r[COL.gross]);
      var net = toNumber(r[COL.net]);
      if (net === null && gross !== null) net = applyDiscounts(gross, DEFAULT_DISCOUNTS);
      var note = box === null ? cleanText(r[COL.box]) : '';
      var key = String(code);
      if (seen[key]) key = key + '-' + i; // código repetido na tabela: mantém os dois
      seen[key] = true;
      if (groups.indexOf(group) === -1) groups.push(group);
      items.push({
        key: key,
        code: code,
        desc: desc,
        group: group,
        box: box,
        note: note,
        gross: gross === null ? null : round2(gross),
        net: net === null ? null : net,
        search: normalize(desc)
      });
    }
    return { items: items, groups: groups };
  }

  /** Preço de venda por unidade: preço com os descontos da tabela + IPI. */
  function salePrice(item, ipiPercent) {
    if (!item || item.net === null || item.net === undefined) return null;
    var ipi = toNumber(ipiPercent);
    if (ipi === null || ipi < 0) ipi = 0;
    return round2(item.net * (1 + ipi / 100));
  }

  /** Busca por código ou por palavras: todas as palavras precisam aparecer. */
  function search(items, query, group, limit) {
    var q = normalize(query);
    var max = limit || 60;
    var pool = group ? items.filter(function (it) { return it.group === group; }) : items;
    if (!q) return pool.slice(0, max);
    var tokens = q.split(' ');
    var exact = [];
    var rest = [];
    for (var i = 0; i < pool.length; i++) {
      var it = pool[i];
      if (String(it.code) === q) { exact.push(it); continue; }
      // Cada palavra digitada precisa ser o começo de uma palavra do item:
      // "2" encontra 2", mas não o 2 de 1/2".
      var words = it.search.split(' ');
      var codeText = String(it.code);
      var ok = true;
      for (var t = 0; t < tokens.length && ok; t++) {
        ok = false;
        // O código só entra a partir de 3 dígitos, para "2" não achar o código 297.
        if (/^\d{3,}$/.test(tokens[t]) && codeText.indexOf(tokens[t]) === 0) { ok = true; continue; }
        for (var w = 0; w < words.length; w++) {
          if (words[w].indexOf(tokens[t]) === 0) { ok = true; break; }
        }
      }
      if (ok) rest.push(it);
    }
    return exact.concat(rest).slice(0, max);
  }

  /** Unidades de uma linha do pedido: caixas x quantidade por caixa (ou unidades avulsas). */
  function lineUnits(line) {
    return line.box ? line.boxes * line.box : line.boxes;
  }

  function lineTotal(line) {
    return round2(lineUnits(line) * line.unitPrice);
  }

  function orderTotal(order) {
    return round2((order.lines || []).reduce(function (s, l) { return s + lineTotal(l); }, 0));
  }

  function money(n) {
    if (n === null || n === undefined) return '—';
    return 'R$ ' + n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function qtyLabel(line) {
    if (!line.box) return line.boxes + (line.boxes === 1 ? ' unidade' : ' unidades');
    return line.boxes + (line.boxes === 1 ? ' caixa' : ' caixas') + ' (' + lineUnits(line) + ' un)';
  }

  /** Texto do pedido para enviar pelo WhatsApp. */
  function orderText(order, company) {
    var out = [];
    out.push('*' + (company || 'DM Roldanas') + '*');
    out.push('Pedido nº ' + order.number + ' · ' + order.date);
    if (order.client) out.push('Cliente: ' + order.client);
    out.push('');
    (order.lines || []).forEach(function (l) {
      out.push(l.code + ' · ' + l.desc);
      out.push('   ' + qtyLabel(l) + ' x ' + money(l.unitPrice) + ' = ' + money(lineTotal(l)));
    });
    out.push('');
    out.push('*Total com IPI: ' + money(orderTotal(order)) + '*');
    return out.join('\n');
  }

  return {
    parseTable: parseTable,
    salePrice: salePrice,
    search: search,
    lineUnits: lineUnits,
    lineTotal: lineTotal,
    orderTotal: orderTotal,
    orderText: orderText,
    qtyLabel: qtyLabel,
    money: money,
    normalize: normalize,
    toNumber: toNumber,
    round2: round2
  };
});
