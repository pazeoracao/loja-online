/* Loja online – gerado pelo PDV. Carrinho guardado no próprio navegador; pedido enviado pelo WhatsApp. */
(function () {
  'use strict';
  var L = window.LOJA || {};
  var BASE = L.base || '';
  var CHAVE = 'carrinho_' + (L.id || 'loja');
  var catalogo = null;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var dinheiro = function (v) { var p = Number(v || 0).toFixed(2).split('.'); return 'R$ ' + p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + p[1]; };
  var norm = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); };

  // ---------- Carrinho ----------
  function ler() { try { return JSON.parse(localStorage.getItem(CHAVE)) || []; } catch (e) { return []; } }
  function gravar(c) { try { localStorage.setItem(CHAVE, JSON.stringify(c)); } catch (e) { /* navegador sem armazenamento */ } atualizarContador(); }
  function contar() { return ler().reduce(function (s, i) { return s + i.qtd; }, 0); }
  function atualizarContador() {
    var n = contar();
    $$('.btn-carrinho .qtd').forEach(function (b) { b.textContent = n; if (n) b.removeAttribute('data-zero'); else b.setAttribute('data-zero', ''); });
  }
  function adicionar(id, qtd) {
    var c = ler();
    var it = c.filter(function (i) { return i.id === id; })[0];
    if (it) it.qtd += qtd; else c.push({ id: id, qtd: qtd });
    gravar(c);
    aviso('Adicionado ao pedido');
  }
  function aviso(txt) {
    var t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = txt; t.classList.add('ver');
    clearTimeout(t._h); t._h = setTimeout(function () { t.classList.remove('ver'); }, 1800);
  }
  function carregarCatalogo() {
    if (catalogo) return Promise.resolve(catalogo);
    return fetch(BASE + 'produtos.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
      catalogo = {}; d.forEach(function (p) { catalogo[p.id] = p; }); return catalogo;
    });
  }

  function abrirCarrinho() {
    $('.fundo').classList.add('aberto'); $('.gaveta').classList.add('aberto');
    desenharCarrinho();
  }
  function fecharCarrinho() { $('.fundo').classList.remove('aberto'); $('.gaveta').classList.remove('aberto'); }

  function desenharCarrinho() {
    carregarCatalogo().then(function (cat) {
      var c = ler().filter(function (i) { return cat[i.id]; });
      gravar(c); // tira produtos que saíram do site
      var box = $('.gaveta .itens');
      var rodape = $('.gaveta footer');
      if (!c.length) {
        box.innerHTML = '<div class="carrinho-vazio">Seu pedido está vazio.<br>Escolha os produtos e toque em <b>Adicionar</b>.</div>';
        rodape.style.display = 'none';
        return;
      }
      rodape.style.display = '';
      var total = 0;
      box.innerHTML = c.map(function (i) {
        var p = cat[i.id]; var sub = p.preco * i.qtd; total += sub;
        return '<div class="item" data-id="' + p.id + '"><a href="' + BASE + 'p/' + p.slug + '.html"><img src="' + BASE + p.mini + '" alt=""></a>' +
          '<div><div class="n">' + esc(p.nome) + '</div><div class="p">' + dinheiro(p.preco) + ' cada</div>' +
          '<div class="ctl"><button data-d="-1" aria-label="Diminuir">−</button><b>' + i.qtd + '</b><button data-d="1" aria-label="Aumentar">+</button><button class="rem" data-rem>Remover</button></div></div>' +
          '<div class="tot">' + dinheiro(sub) + '</div></div>';
      }).join('');
      $('.gaveta .total b').textContent = dinheiro(total);
      atualizarFrete(total);
      $$('.item', box).forEach(function (el) {
        var id = +el.getAttribute('data-id');
        $$('[data-d]', el).forEach(function (b) {
          b.onclick = function () {
            var cc = ler(); var it = cc.filter(function (x) { return x.id === id; })[0];
            if (!it) return; it.qtd = Math.max(1, it.qtd + (+b.getAttribute('data-d'))); gravar(cc); desenharCarrinho();
          };
        });
        $('[data-rem]', el).onclick = function () { gravar(ler().filter(function (x) { return x.id !== id; })); desenharCarrinho(); };
      });
    }).catch(function () { $('.gaveta .itens').innerHTML = '<div class="carrinho-vazio">Não foi possível carregar os produtos. Verifique a internet.</div>'; });
  }

  // Entrega grátis: mostra quanto falta para ganhar
  function atualizarFrete(total) {
    var f = $('#frete');
    if (!f || !L.freteGratis) return;
    var det = L.freteDetalhe ? ' <span style="opacity:.8">' + esc(L.freteDetalhe) + '</span>' : '';
    if (total >= L.freteGratis) { f.className = 'frete ok'; f.innerHTML = '🚚 <b>Entrega grátis</b> para este pedido!' + det; }
    else { f.className = 'frete'; f.innerHTML = '🚚 Faltam <b>' + dinheiro(L.freteGratis - total) + '</b> para ganhar <b>entrega grátis</b>.' + det; }
  }
  function totalAtual() { return carregarCatalogo().then(function (cat) { return ler().reduce(function (s, i) { return s + (cat[i.id] ? cat[i.id].preco * i.qtd : 0); }, 0); }); }

  function enviarPedido() {
    carregarCatalogo().then(function (cat) {
      var c = ler().filter(function (i) { return cat[i.id]; });
      if (!c.length) return;
      var nome = $('#ped-nome').value.trim();
      var entrega = ($('input[name=entrega]:checked') || {}).value || 'Retirar na loja';
      var end = $('#ped-end') ? $('#ped-end').value.trim() : '';
      var obs = $('#ped-obs').value.trim();
      if (entrega === 'Entrega' && !end) { aviso('Informe o endereço para entrega'); $('#ped-end').focus(); return; }
      try { localStorage.setItem(CHAVE + '_cliente', JSON.stringify({ nome: nome, end: end })); } catch (e) { /* ignora */ }
      var total = 0;
      var linhas = c.map(function (i) {
        var p = cat[i.id]; var sub = p.preco * i.qtd; total += sub;
        return '• ' + i.qtd + 'x ' + p.nome + (p.codigo ? ' (cód. ' + p.codigo + ')' : '') + ' — ' + dinheiro(sub);
      });
      var gratis = entrega === 'Entrega' && L.freteGratis && total >= L.freteGratis;
      var msg = 'Olá! Quero fazer um pedido pelo site:\n\n' + linhas.join('\n') + '\n\n*Total: ' + dinheiro(total) + '*' +
        (nome ? '\nNome: ' + nome : '') + '\n' + (entrega === 'Entrega' ? 'Entrega em: ' + end + (gratis ? ' (entrega grátis)' : '') : 'Vou retirar na loja') +
        (L.pix ? '\nPagamento: PIX' : '') +
        (obs ? '\nObservação: ' + obs : '') + '\n\n(Pedido feito pelo site ' + (L.dominio || location.host) + ')';
      window.open('https://wa.me/' + L.whatsapp + '?text=' + encodeURIComponent(msg), '_blank');
    });
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ---------- Página inicial: filtros, busca e ordem ----------
  function iniciarVitrine() {
    var grade = $('.grade[data-vitrine]');
    if (!grade) return;
    var cards = $$('.card', grade);
    var cat = '';
    var busca = $('#busca');
    var ordem = $('#ordem');
    var cont = $('.contagem');
    var vazio = $('.vazio');
    cards.forEach(function (c, i) { c._i = i; c._n = norm(c.getAttribute('data-nome')); });
    function aplicar() {
      var termos = norm(busca.value).split(/\s+/).filter(Boolean);
      var n = 0;
      cards.forEach(function (c) {
        var ok = (!cat || c.getAttribute('data-cat') === cat) && termos.every(function (t) { return c._n.indexOf(t) >= 0; });
        c.style.display = ok ? '' : 'none'; if (ok) n++;
      });
      var o = ordem.value;
      var lista = cards.slice().sort(function (a, b) {
        if (o === 'menor') return (+a.getAttribute('data-preco')) - (+b.getAttribute('data-preco'));
        if (o === 'maior') return (+b.getAttribute('data-preco')) - (+a.getAttribute('data-preco'));
        if (o === 'az') return a._n < b._n ? -1 : a._n > b._n ? 1 : 0;
        return a._i - b._i;
      });
      lista.forEach(function (c) { grade.appendChild(c); });
      cont.textContent = n + (n === 1 ? ' produto' : ' produtos');
      vazio.style.display = n ? 'none' : '';
      var h = (cat ? 'cat=' + cat : '') + (busca.value.trim() ? (cat ? '&' : '') + 'q=' + encodeURIComponent(busca.value.trim()) : '');
      history.replaceState(null, '', h ? '#' + h : location.pathname);
    }
    $$('.chip').forEach(function (ch) {
      ch.onclick = function () {
        cat = ch.getAttribute('data-cat');
        $$('.chip').forEach(function (x) { x.classList.toggle('ativo', x === ch); });
        aplicar();
        var f = $('.filtros'); if (f && window.scrollY > f.offsetTop) window.scrollTo({ top: f.offsetTop - 70, behavior: 'smooth' });
      };
    });
    var t; busca.addEventListener('input', function () { clearTimeout(t); t = setTimeout(aplicar, 120); });
    ordem.onchange = aplicar;
    // filtros vindos do endereço (#cat=...&q=...)
    var h = new URLSearchParams(location.hash.slice(1));
    if (h.get('q')) busca.value = h.get('q');
    if (h.get('cat')) { var ch = $('.chip[data-cat="' + h.get('cat') + '"]'); if (ch) { cat = h.get('cat'); $$('.chip').forEach(function (x) { x.classList.toggle('ativo', x === ch); }); } }
    if (h.get('q') || h.get('cat')) aplicar();
  }

  // ---------- Página do produto ----------
  function iniciarProduto() {
    var pg = $('.produto');
    if (!pg) return;
    var q = $('#qtd');
    $$('.qtd-sel [data-d]').forEach(function (b) { b.onclick = function () { q.value = Math.max(1, (+q.value || 1) + (+b.getAttribute('data-d'))); }; });
    $$('.miniaturas button').forEach(function (b) {
      b.onclick = function () {
        $('.galeria .principal img').src = b.getAttribute('data-src');
        $$('.miniaturas button').forEach(function (x) { x.classList.toggle('ativo', x === b); });
      };
    });
    var comprar = $('[data-comprar]');
    if (comprar) comprar.onclick = function () { adicionar(+comprar.getAttribute('data-comprar'), Math.max(1, +q.value || 1)); abrirCarrinho(); };
    var comp = $('[data-compartilhar]');
    if (comp) comp.onclick = function () {
      var dados = { title: document.title, url: location.href };
      if (navigator.share) navigator.share(dados).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(function () { aviso('Link copiado'); });
    };
  }

  // ---------- Geral ----------
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-add]');
    if (b) {
      e.preventDefault();
      adicionar(+b.getAttribute('data-add'), 1);
      b.classList.add('ok'); b.textContent = '✓ Adicionado';
      setTimeout(function () { b.classList.remove('ok'); b.textContent = 'Adicionar'; }, 1400);
    }
  });
  document.addEventListener('DOMContentLoaded', function () {
    atualizarContador();
    $$('.btn-carrinho').forEach(function (b) { b.onclick = abrirCarrinho; });
    $('.fundo').onclick = fecharCarrinho;
    $('.gaveta .fechar').onclick = fecharCarrinho;
    $('#enviar-pedido').onclick = enviarPedido;
    $$('input[name=entrega]').forEach(function (r) { r.onchange = function () { $('#campo-end').style.display = r.value === 'Entrega' && r.checked ? '' : 'none'; totalAtual().then(atualizarFrete); }; });
    try { var cli = JSON.parse(localStorage.getItem(CHAVE + '_cliente')) || {}; if (cli.nome) $('#ped-nome').value = cli.nome; if (cli.end && $('#ped-end')) $('#ped-end').value = cli.end; } catch (e) { /* ignora */ }
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecharCarrinho(); });
    iniciarVitrine();
    iniciarProduto();
  });
})();
