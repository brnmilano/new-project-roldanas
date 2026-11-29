/* DM Roldanas Digital: telas do piloto (catálogo, pedido, pedidos e tabela). */
(function () {
  'use strict';
  var C = window.DMCore;
  var KEYS = { table: 'dmr.table', ipi: 'dmr.ipi', orders: 'dmr.orders', draft: 'dmr.draft', seq: 'dmr.seq' };
  var STATUS = ['Orçamento', 'Confirmado', 'Enviado à fábrica', 'Entregue'];

  // ---------- armazenamento (só neste aparelho) ----------
  function load(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v === null ? fallback : JSON.parse(v);
    } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { toast('Não foi possível salvar neste aparelho.'); return false; }
  }

  var state = {
    table: load(KEYS.table, null),
    ipi: load(KEYS.ipi, 6.5),
    orders: load(KEYS.orders, []),
    draft: load(KEYS.draft, { client: '', lines: [] }),
    seq: load(KEYS.seq, 0)
  };
  var itemsByKey = {};
  function indexItems() {
    itemsByKey = {};
    if (state.table) state.table.items.forEach(function (it) { itemsByKey[it.key] = it; });
  }
  indexItems();

  // ---------- utilidades de tela ----------
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var toastTimer;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2200);
  }
  function today() {
    var d = new Date();
    return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
  }
  function price(it) { return C.salePrice(it, state.ipi); }
  // "TABELA_STS_-_ABRIL_2026..xls" vira "TABELA STS - ABRIL 2026".
  function tableName(fileName) {
    return fileName.replace(/\.xlsx?$/i, '').replace(/^[0-9a-f]{8}-/i, '').replace(/_/g, ' ')
      .replace(/[.\s]+$/, '').replace(/\s+/g, ' ').trim() || 'do mês';
  }

  // ---------- navegação ----------
  var current = 'catalogo';
  function go(tab) {
    current = tab;
    document.querySelectorAll('.view').forEach(function (v) { v.hidden = v.dataset.view !== tab; });
    document.querySelectorAll('.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
    window.scrollTo(0, 0);
    render();
  }
  document.querySelectorAll('.tabs button').forEach(function (b) {
    b.addEventListener('click', function () { go(b.dataset.tab); });
  });
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]');
    if (g) go(g.dataset.go);
  });

  function renderHeader() {
    var titles = { catalogo: 'DM Roldanas', pedido: 'Novo pedido', pedidos: 'Pedidos', tabela: 'Tabela e ajustes' };
    $('title').textContent = titles[current];
    var sub = state.table
      ? 'Tabela ' + state.table.name + ' · ' + state.table.items.length + ' itens · IPI ' + String(state.ipi).replace('.', ',') + '%'
      : 'Importe a tabela do mês para começar';
    if (current === 'pedido') sub = 'Pedido nº ' + (state.seq + 1);
    if (current === 'pedidos') sub = state.orders.length + (state.orders.length === 1 ? ' pedido' : ' pedidos');
    $('subtitle').textContent = sub;
    var n = state.draft.lines.length;
    $('badge').hidden = n === 0;
    $('badge').textContent = n;
  }

  // ---------- 1. catálogo ----------
  function fillGroups() {
    var sel = $('grupo');
    var keep = sel.value;
    sel.innerHTML = '<option value="">Todos os grupos</option>';
    if (!state.table) return;
    state.table.groups.forEach(function (g) {
      var o = document.createElement('option');
      o.value = g; o.textContent = g.charAt(0) + g.slice(1).toLowerCase();
      sel.appendChild(o);
    });
    sel.value = keep;
  }

  function renderCatalog() {
    var has = !!state.table;
    $('catalogo-vazio').hidden = has;
    $('catalogo-busca').hidden = !has;
    if (!has) return;
    var q = $('busca').value;
    var group = $('grupo').value;
    var res = C.search(state.table.items, q, group, 60);
    $('busca-info').textContent = (q || group)
      ? (res.length === 60 ? 'Mostrando os 60 primeiros. Refine a busca.' : res.length + (res.length === 1 ? ' item encontrado' : ' itens encontrados'))
      : 'Digite o código ou parte do nome.';
    $('resultados').innerHTML = res.map(function (it) {
      var p = price(it);
      var unit = it.box ? 'caixa com ' + it.box : (it.note ? esc(it.note) : 'vendido por unidade');
      var action = p === null
        ? '<span class="no-price">Sem preço na tabela</span>'
        : '<button class="btn primary small" data-add="' + esc(it.key) + '">+ ' + (it.box ? 'caixa' : 'unidade') + '</button>';
      return '<li class="item"><div class="meta">Cód. ' + it.code + ' · ' + unit + '</div>' +
        '<div class="desc">' + esc(it.desc) + '</div>' +
        '<div class="foot"><span class="price">' + (p === null ? '' : C.money(p)) + '</span>' + action + '</div></li>';
    }).join('');
  }

  var searchTimer;
  $('busca').addEventListener('input', function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderCatalog, 120);
  });
  $('grupo').addEventListener('change', renderCatalog);
  $('resultados').addEventListener('click', function (e) {
    var b = e.target.closest('[data-add]');
    if (!b) return;
    var it = itemsByKey[b.dataset.add];
    if (!it) return;
    var line = state.draft.lines.find(function (l) { return l.key === it.key; });
    if (line) line.boxes += 1;
    else {
      line = { key: it.key, code: it.code, desc: it.desc, box: it.box, boxes: 1, unitPrice: price(it) };
      state.draft.lines.push(line);
    }
    save(KEYS.draft, state.draft);
    renderHeader();
    toast(it.code + ' · ' + C.qtyLabel(line) + ' no pedido');
  });

  // ---------- 2. pedido ----------
  function renderDraft() {
    var d = state.draft;
    $('cliente').value = d.client || '';
    $('pedido-vazio').hidden = d.lines.length > 0;
    $('linhas').innerHTML = d.lines.map(function (l, i) {
      return '<li class="item line"><div class="desc">' + l.code + ' · ' + esc(l.desc) + '</div>' +
        '<div class="meta">' + C.money(l.unitPrice) + ' por unidade' + (l.box ? ' · caixa com ' + l.box : '') + '</div>' +
        '<div class="foot"><div class="qty"><button data-dec="' + i + '" aria-label="Menos">−</button>' +
        '<span>' + C.qtyLabel(l) + '</span><button data-inc="' + i + '" aria-label="Mais">+</button></div>' +
        '<b>' + C.money(C.lineTotal(l)) + '</b></div></li>';
    }).join('');
    $('pedido-total').textContent = C.money(C.orderTotal(d));
    var empty = d.lines.length === 0;
    $('btn-whatsapp').disabled = empty;
    $('btn-pdf').disabled = empty;
    $('btn-limpar').disabled = empty && !d.client;
  }

  $('cliente').addEventListener('input', function () {
    state.draft.client = this.value;
    save(KEYS.draft, state.draft);
  });
  $('linhas').addEventListener('click', function (e) {
    var inc = e.target.closest('[data-inc]');
    var dec = e.target.closest('[data-dec]');
    if (!inc && !dec) return;
    var i = Number((inc || dec).dataset[inc ? 'inc' : 'dec']);
    var l = state.draft.lines[i];
    if (!l) return;
    l.boxes += inc ? 1 : -1;
    if (l.boxes <= 0) state.draft.lines.splice(i, 1);
    save(KEYS.draft, state.draft);
    renderHeader();
    renderDraft();
  });

  var clearArmed = false;
  $('btn-limpar').addEventListener('click', function () {
    if (!clearArmed) {
      clearArmed = true;
      this.textContent = 'Toque de novo para limpar';
      var btn = this;
      setTimeout(function () { clearArmed = false; btn.textContent = 'Limpar pedido'; }, 3000);
      return;
    }
    clearArmed = false;
    this.textContent = 'Limpar pedido';
    state.draft = { client: '', lines: [] };
    save(KEYS.draft, state.draft);
    render();
  });

  // Grava o rascunho como pedido e limpa o rascunho.
  function finishDraft() {
    state.seq += 1;
    var order = {
      id: Date.now(),
      number: state.seq,
      date: today(),
      client: (state.draft.client || '').trim(),
      lines: state.draft.lines.map(function (l) { return Object.assign({}, l); }),
      status: STATUS[0],
      paid: false,
      table: state.table ? state.table.name : ''
    };
    order.total = C.orderTotal(order);
    state.orders.unshift(order);
    save(KEYS.orders, state.orders);
    save(KEYS.seq, state.seq);
    state.draft = { client: '', lines: [] };
    save(KEYS.draft, state.draft);
    return order;
  }

  function sendWhatsApp(order) {
    var url = 'https://wa.me/?text=' + encodeURIComponent(C.orderText(order));
    window.open(url, '_blank');
  }

  function printOrder(order) {
    var rows = order.lines.map(function (l) {
      return '<tr><td>' + l.code + '</td><td>' + esc(l.desc) + '</td><td class="n">' + C.qtyLabel(l) +
        '</td><td class="n">' + C.money(l.unitPrice) + '</td><td class="n">' + C.money(C.lineTotal(l)) + '</td></tr>';
    }).join('');
    $('print').innerHTML = '<h1>DM Roldanas</h1><p>Pedido nº ' + order.number + ' · ' + order.date +
      (order.client ? ' · Cliente: ' + esc(order.client) : '') + '</p>' +
      '<table><thead><tr><th>Cód.</th><th>Descrição</th><th class="n">Quantidade</th><th class="n">Preço un.</th><th class="n">Subtotal</th></tr></thead><tbody>' +
      rows + '</tbody></table><p class="tot">Total com IPI: ' + C.money(C.orderTotal(order)) + '</p>';
    setTimeout(function () { window.print(); }, 50);
  }

  $('btn-whatsapp').addEventListener('click', function () {
    var o = finishDraft();
    sendWhatsApp(o);
    toast('Pedido nº ' + o.number + ' registrado');
    go('pedidos');
  });
  $('btn-pdf').addEventListener('click', function () {
    var o = finishDraft();
    toast('Pedido nº ' + o.number + ' registrado');
    go('pedidos');
    printOrder(o);
  });

  // ---------- 3. pedidos ----------
  function renderOrders() {
    $('pedidos-vazio').hidden = state.orders.length > 0;
    $('lista-pedidos').innerHTML = state.orders.map(function (o) {
      var opts = STATUS.map(function (s) {
        return '<option' + (s === o.status ? ' selected' : '') + '>' + s + '</option>';
      }).join('');
      var n = o.lines.length;
      return '<li class="order" data-id="' + o.id + '">' +
        '<div class="head"><b>nº ' + o.number + ' · ' + esc(o.client || 'Sem nome') + '</b><b>' + C.money(o.total) + '</b></div>' +
        '<div class="sub">' + o.date + ' · ' + n + (n === 1 ? ' item' : ' itens') + (o.paid ? ' · <span class="chip ok">Pago</span>' : '') + '</div>' +
        '<div class="ctrls"><select data-status aria-label="Situação">' + opts + '</select>' +
        '<label class="paid"><input type="checkbox" data-paid' + (o.paid ? ' checked' : '') + '> Pago</label></div>' +
        '<div class="ctrls" style="margin-top:8px">' +
        '<button class="btn outline small" data-resend>WhatsApp</button>' +
        '<button class="btn outline small" data-print>PDF</button>' +
        '<button class="btn link small danger" data-del>Excluir</button></div></li>';
    }).join('');
  }

  function findOrder(el) {
    var li = el.closest('[data-id]');
    if (!li) return null;
    var id = Number(li.dataset.id);
    return state.orders.find(function (o) { return o.id === id; }) || null;
  }
  $('lista-pedidos').addEventListener('change', function (e) {
    var o = findOrder(e.target);
    if (!o) return;
    if (e.target.matches('[data-status]')) o.status = e.target.value;
    if (e.target.matches('[data-paid]')) o.paid = e.target.checked;
    save(KEYS.orders, state.orders);
    renderOrders();
  });
  $('lista-pedidos').addEventListener('click', function (e) {
    var o = findOrder(e.target);
    if (!o) return;
    if (e.target.matches('[data-resend]')) sendWhatsApp(o);
    if (e.target.matches('[data-print]')) printOrder(o);
    if (e.target.matches('[data-del]')) {
      if (e.target.dataset.armed) {
        state.orders = state.orders.filter(function (x) { return x !== o; });
        save(KEYS.orders, state.orders);
        renderHeader();
        renderOrders();
        toast('Pedido excluído');
      } else {
        e.target.dataset.armed = '1';
        e.target.textContent = 'Confirmar exclusão';
      }
    }
  });

  // ---------- 4. tabela ----------
  function renderTable() {
    var t = state.table;
    $('tabela-status').textContent = t
      ? 'Tabela atual: ' + t.name + ' · ' + t.items.length + ' itens em ' + t.groups.length + ' grupos · importada em ' + t.importedAt + '.'
      : 'Nenhuma tabela importada.';
    $('ipi').value = String(state.ipi).replace('.', ',');
    $('btn-catalogo-pdf').disabled = !t;
  }

  $('arquivo').addEventListener('change', function () {
    var file = this.files && this.files[0];
    if (!file) return;
    var msg = $('tabela-msg');
    msg.textContent = 'Lendo a planilha…';
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var wb = XLSX.read(new Uint8Array(reader.result), { type: 'array' });
        var ws = wb.Sheets[wb.SheetNames[0]];
        var rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
        var parsed = C.parseTable(rows);
        if (parsed.items.length === 0) {
          msg.textContent = 'Não encontrei produtos nesta planilha. Confira se é a tabela do fornecedor.';
          return;
        }
        var semPreco = parsed.items.filter(function (i) { return i.net === null; }).length;
        state.table = {
          name: tableName(file.name),
          importedAt: today(),
          items: parsed.items,
          groups: parsed.groups
        };
        if (!save(KEYS.table, state.table)) return;
        indexItems();
        fillGroups();
        msg.textContent = parsed.items.length + ' itens importados' + (semPreco ? ' (' + semPreco + ' sem preço na tabela)' : '') + '.';
        renderHeader();
        renderTable();
        toast('Tabela importada');
      } catch (err) {
        msg.textContent = 'Não consegui ler este arquivo. Envie a planilha em .xls ou .xlsx.';
      }
    };
    reader.onerror = function () { msg.textContent = 'Não consegui abrir o arquivo.'; };
    reader.readAsArrayBuffer(file);
    this.value = '';
  });

  $('ipi').addEventListener('change', function () {
    var v = C.toNumber(this.value);
    if (v === null || v < 0 || v > 100) {
      toast('Digite um percentual entre 0 e 100');
      this.value = String(state.ipi).replace('.', ',');
      return;
    }
    state.ipi = v;
    save(KEYS.ipi, v);
    renderHeader();
    toast('IPI de ' + String(v).replace('.', ',') + '% aplicado aos novos itens');
  });

  $('btn-catalogo-pdf').addEventListener('click', function () {
    if (!state.table) return;
    var html = '<h1>DM Roldanas · Tabela de preços</h1><p>' + esc(state.table.name) + ' · preços com IPI · ' + today() + '</p>';
    state.table.groups.forEach(function (g) {
      var its = state.table.items.filter(function (i) { return i.group === g && i.net !== null; });
      if (!its.length) return;
      html += '<h2>' + esc(g) + '</h2><table><thead><tr><th>Cód.</th><th>Descrição</th><th class="n">Caixa</th><th class="n">Preço un.</th></tr></thead><tbody>' +
        its.map(function (i) {
          return '<tr><td>' + i.code + '</td><td>' + esc(i.desc) + '</td><td class="n">' + (i.box || '') + '</td><td class="n">' + C.money(price(i)) + '</td></tr>';
        }).join('') + '</tbody></table>';
    });
    $('print').innerHTML = html;
    setTimeout(function () { window.print(); }, 50);
  });

  $('btn-backup').addEventListener('click', function () {
    var data = { app: 'dm-roldanas', version: 1, savedAt: new Date().toISOString(), table: state.table, ipi: state.ipi, orders: state.orders, seq: state.seq };
    var blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'dm-roldanas-copia-' + today().split('/').reverse().join('-') + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  });

  $('arquivo-backup').addEventListener('change', function () {
    var file = this.files && this.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var d = JSON.parse(reader.result);
        if (d.app !== 'dm-roldanas') throw new Error('arquivo');
        state.table = d.table || null;
        state.ipi = typeof d.ipi === 'number' ? d.ipi : 6.5;
        state.orders = Array.isArray(d.orders) ? d.orders : [];
        state.seq = d.seq || state.orders.length;
        save(KEYS.table, state.table); save(KEYS.ipi, state.ipi); save(KEYS.orders, state.orders); save(KEYS.seq, state.seq);
        indexItems(); fillGroups(); render();
        toast('Cópia restaurada');
      } catch (err) { toast('Este arquivo não é uma cópia do app.'); }
    };
    reader.readAsText(file);
    this.value = '';
  });

  // ---------- desenho geral ----------
  function render() {
    renderHeader();
    if (current === 'catalogo') renderCatalog();
    if (current === 'pedido') renderDraft();
    if (current === 'pedidos') renderOrders();
    if (current === 'tabela') renderTable();
  }

  fillGroups();
  go(state.table ? 'catalogo' : 'tabela');

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
