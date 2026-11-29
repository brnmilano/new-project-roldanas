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

  // "TABELA STS - ABRIL 2026" vira "Abril 2026" na tela e no catálogo (sem o nome do fornecedor).
  var MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function shortName(name) {
    var n = C.normalize(name || '');
    for (var i = 0; i < MESES.length; i++) {
      var m = n.match(new RegExp('\\b' + MESES[i] + '\\b\\D{0,3}(\\d{4})'));
      if (m) return ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'][i] + ' ' + m[1];
    }
    return name;
  }

  // ---------- navegação ----------
  // No computador (1100px ou mais) o catálogo e o pedido aparecem lado a lado.
  var wideMq = window.matchMedia('(min-width: 1100px)');
  var current = 'catalogo';
  function paired() { return wideMq.matches && (current === 'catalogo' || current === 'pedido'); }
  function go(tab, keepScroll) {
    current = tab;
    var shell = $('app');
    shell.dataset.current = tab;
    shell.dataset.pair = paired() ? 'on' : 'off';
    document.querySelectorAll('.view').forEach(function (v) {
      var show = v.dataset.view === tab || (paired() && (v.dataset.view === 'catalogo' || v.dataset.view === 'pedido'));
      v.hidden = !show;
    });
    document.querySelectorAll('.tabs button').forEach(function (b) {
      if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    if (!keepScroll) window.scrollTo(0, 0);
    render();
  }
  document.querySelectorAll('.tabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      go(b.dataset.tab);
      if (b.dataset.tab === 'pedido' && wideMq.matches) $('cliente').focus();
    });
  });
  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-go]');
    if (g) go(g.dataset.go);
  });
  var onWide = function () { go(current, true); };
  if (wideMq.addEventListener) wideMq.addEventListener('change', onWide); else wideMq.addListener(onWide);

  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }
  function ipiText() { return String(state.ipi).replace('.', ','); }

  function renderHeader() {
    var t = state.table;
    var titles = { catalogo: 'Catálogo', pedido: 'Novo pedido', pedidos: 'Pedidos', tabela: 'Tabela e ajustes' };
    var title = paired() ? 'Catálogo' : titles[current];
    var sub = t
      ? 'Tabela ' + shortName(t.name) + ' · ' + plural(t.items.length, 'item', 'itens') + ' · IPI ' + ipiText() + '%'
      : 'Importe a tabela do mês para começar';
    if (current === 'pedido' && !paired()) sub = 'Pedido nº ' + (state.seq + 1) + ' · preços com IPI de ' + ipiText() + '%';
    if (current === 'pedidos') {
      var abertos = state.orders.filter(function (o) { return !o.paid; }).length;
      sub = plural(state.orders.length, 'pedido', 'pedidos') + (state.orders.length ? ' · ' + plural(abertos, 'a receber', 'a receber') : '');
    }
    if (current === 'tabela') sub = 'Planilha do fornecedor, IPI, catálogo e cópia de segurança';
    $('title').textContent = title;
    $('subtitle').textContent = sub;
    $('table-chip').textContent = t ? plural(t.items.length, 'item', 'itens') + ' · IPI ' + ipiText() + '%' : 'Sem tabela';

    var n = state.draft.lines.length;
    $('badge').hidden = n === 0;
    $('badge').textContent = n;
    var showCart = current === 'catalogo' && n > 0 && !wideMq.matches;
    $('cart-bar').hidden = !showCart;
    $('app').dataset.cart = showCart ? 'on' : 'off';
    $('cart-itens').textContent = plural(n, 'item', 'itens') + ' no pedido';
    $('cart-total').textContent = C.money(C.orderTotal(state.draft));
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

  function lineByKey(key) {
    return state.draft.lines.find(function (l) { return l.key === key; }) || null;
  }
  function shortQty(l) { return l.boxes + (l.box ? ' cx' : ' un'); }
  function stepper(l) {
    var unit = l.box ? 'caixa' : 'unidade';
    return '<div class="qty" role="group" aria-label="Quantidade do ' + l.code + '">' +
      '<button type="button" data-dec="' + esc(l.key) + '" aria-label="Tirar uma ' + unit + ' do ' + l.code + '">−</button>' +
      '<output aria-live="polite">' + shortQty(l) + '</output>' +
      '<button type="button" data-inc="' + esc(l.key) + '" aria-label="Pôr mais uma ' + unit + ' do ' + l.code + '">+</button></div>';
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
      ? (res.length === 60 ? 'Mostrando os 60 primeiros. Refine a busca.' : (res.length ? plural(res.length, 'item encontrado', 'itens encontrados') : 'Nenhum item encontrado. Tente o código ou outra palavra.'))
      : 'Digite o código ou parte do nome. Mostrando o começo da tabela.';
    $('resultados').innerHTML = res.map(function (it) {
      var p = price(it);
      var line = lineByKey(it.key);
      var unit = it.box ? 'Caixa com ' + it.box : (it.note ? esc(it.note) : 'Por unidade');
      var boxPrice = (p !== null && it.box) ? 'un · caixa ' + C.money(C.lineTotal({ boxes: 1, box: it.box, unitPrice: p })) : 'por unidade';
      var action = p === null
        ? '<span class="no-price">Sem preço na tabela</span>'
        : (line ? stepper(line)
          : '<button type="button" class="btn btn--primary btn--add" data-add="' + esc(it.key) + '">Adicionar ' + (it.box ? 'caixa' : 'unidade') + '</button>');
      return '<li class="item' + (line ? ' in-order' : '') + '">' +
        '<div class="item__top"><span class="code">' + it.code + '</span><span class="item__box">' + unit + '</span></div>' +
        '<p class="item__desc">' + esc(it.desc) + '</p>' +
        '<div class="item__foot"><div class="price">' + (p === null ? '' : '<strong>' + C.money(p) + '</strong><span>' + boxPrice + '</span>') + '</div>' + action + '</div></li>';
    }).join('');
  }

  var searchTimer;
  $('busca').addEventListener('input', function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderCatalog, 120);
  });
  $('grupo').addEventListener('change', renderCatalog);

  // Põe ou tira caixas (vale para o catálogo e para o pedido).
  function changeQty(key, delta) {
    var line = lineByKey(key);
    if (!line) {
      if (delta < 0) return null;
      var it = itemsByKey[key];
      if (!it) return null;
      line = { key: it.key, code: it.code, desc: it.desc, box: it.box, boxes: 0, unitPrice: price(it) };
      state.draft.lines.push(line);
    }
    line.boxes += delta;
    if (line.boxes <= 0) state.draft.lines.splice(state.draft.lines.indexOf(line), 1);
    save(KEYS.draft, state.draft);
    return line;
  }
  // Depois de redesenhar, devolve o foco ao mesmo controle (teclado e leitor de tela).
  function refocus(key) {
    var sel = ['[data-inc="' + key + '"]', '[data-add="' + key + '"]', '[data-dec="' + key + '"]'];
    for (var i = 0; i < sel.length; i++) {
      var el = document.querySelector('#resultados ' + sel[i]) || document.querySelector('#linhas ' + sel[i]);
      if (el) { el.focus(); return; }
    }
  }
  function onQtyClick(e) {
    var b = e.target.closest('[data-add],[data-inc],[data-dec]');
    if (!b) return;
    var key = b.dataset.add || b.dataset.inc || b.dataset.dec;
    var isNew = !!b.dataset.add;
    var line = changeQty(key, b.dataset.dec ? -1 : 1);
    var hadFocus = document.activeElement === b;
    renderHeader();
    if (current === 'catalogo' || paired()) renderCatalog();
    if (current === 'pedido' || paired()) renderDraft();
    if (hadFocus) refocus(key);
    if (isNew && line) toast(line.code + ' · ' + C.qtyLabel(line) + ' no pedido');
  }
  $('resultados').addEventListener('click', onQtyClick);

  // ---------- 2. pedido ----------
  function renderDraft() {
    var d = state.draft;
    if (document.activeElement !== $('cliente')) $('cliente').value = d.client || '';
    $('pedido-titulo').textContent = 'Pedido nº ' + (state.seq + 1);
    $('pedido-qtd').textContent = d.lines.length ? plural(d.lines.length, 'item', 'itens') : '';
    $('pedido-vazio').hidden = d.lines.length > 0;
    $('linhas').innerHTML = d.lines.map(function (l) {
      return '<li class="line"><p class="line__desc"><span class="code">' + l.code + '</span><span>' + esc(l.desc) + '</span></p>' +
        '<p class="line__meta">' + C.money(l.unitPrice) + ' por unidade' + (l.box ? ' · caixa com ' + l.box : '') + '</p>' +
        '<div class="line__foot">' + stepper(l) + '<span class="line__total">' + C.money(C.lineTotal(l)) +
        (l.box ? '<small>' + C.lineUnits(l) + ' unidades</small>' : '') + '</span></div></li>';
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
  $('linhas').addEventListener('click', onQtyClick);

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
      var step = Math.max(0, STATUS.indexOf(o.status));
      var opts = STATUS.map(function (s) {
        return '<option' + (s === o.status ? ' selected' : '') + '>' + s + '</option>';
      }).join('');
      var bars = STATUS.map(function (s, i) { return '<i' + (i <= step ? ' class="on"' : '') + '></i>'; }).join('');
      var n = o.lines.length;
      return '<li class="order" data-id="' + o.id + '">' +
        '<div class="order__top"><span class="code">nº ' + o.number + '</span><span class="order__date">' + o.date + '</span></div>' +
        '<div class="order__main"><div><p class="order__client">' + esc(o.client || 'Sem nome') + '</p>' +
        '<p class="order__items">' + plural(n, 'item', 'itens') + '</p></div>' +
        '<p class="order__total">' + C.money(o.total) + '</p></div>' +
        '<div class="stage" aria-hidden="true">' + bars + '</div>' +
        '<div class="order__state"><select class="input" data-status aria-label="Situação do pedido nº ' + o.number + '">' + opts + '</select>' +
        '<label class="paid' + (o.paid ? ' is-paid' : '') + '"><input type="checkbox" data-paid' + (o.paid ? ' checked' : '') + '> Pago</label></div>' +
        '<div class="order__actions">' +
        '<button type="button" class="btn btn--secondary" data-resend>WhatsApp</button>' +
        '<button type="button" class="btn btn--secondary" data-print>PDF</button>' +
        '<button type="button" class="btn btn--quiet btn--danger" data-del>Excluir</button></div></li>';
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
    renderHeader();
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
        e.target.textContent = 'Confirmar';
      }
    }
  });

  // ---------- 4. tabela ----------
  function renderTable() {
    var t = state.table;
    $('tabela-fatos').hidden = !t;
    $('tabela-status').hidden = !!t;
    if (t) {
      $('fato-nome').textContent = shortName(t.name);
      $('fato-itens').textContent = t.items.length;
      $('fato-grupos').textContent = t.groups.length;
      $('fato-data').textContent = t.importedAt;
    }
    $('arquivo-rotulo').textContent = t ? 'Importar a tabela nova' : 'Escolher a planilha';
    $('ipi').value = ipiText();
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
    var html = '<h1>DM Roldanas · Tabela de preços</h1><p>Tabela ' + esc(shortName(state.table.name)) + ' · preços com IPI · ' + today() + '</p>';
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
    if (current === 'catalogo' || paired()) renderCatalog();
    if (current === 'pedido' || paired()) renderDraft();
    if (current === 'pedidos') renderOrders();
    if (current === 'tabela') renderTable();
  }

  fillGroups();
  go(state.table ? 'catalogo' : 'tabela');

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
