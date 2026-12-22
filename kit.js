/* Kit Claro 2.0 — comportamento comum às ferramentas (sem dependências além do Cetrel). */
(function () {
  'use strict';
  var Kit = window.Kit = {};
  var waiting = new WeakMap();

  /* Erro no próprio ct-field. Enquanto a pessoa ainda digita, espera ela sair do campo. */
  Kit.error = function (el, msg) {
    if (!el) return;
    if (!msg) { waiting.delete(el); el.removeAttribute('error'); return; }
    if (document.activeElement === el && !el.hasAttribute('error')) { waiting.set(el, msg); return; }
    if (el.getAttribute('error') !== msg) el.setAttribute('error', msg);
  };
  document.addEventListener('focusout', function (e) {
    var msg = waiting.get(e.target);
    if (msg) { waiting.delete(e.target); e.target.setAttribute('error', msg); }
  });

  /* Avisa a figura (visual.js) com os números já calculados; null = sem resultado. */
  Kit.show = function (data) { document.dispatchEvent(new CustomEvent('kit:calc', { detail: data })); };
  Kit.onCalc = function (fn) { document.addEventListener('kit:calc', function (e) { fn(e.detail); }); };

  Kit.toast = function (text, tone) { if (window.cetrelToast) window.cetrelToast({ text: text, icon: tone === 'danger' ? 'alert' : 'check', tone: tone || 'success', duration: 2600 }); };

  /* Horas: os teclados numéricos de celular não têm ":"; 0815 vira 08:15. */
  function clock(v, done) {
    var m = /^([+\-−]?)(\d{3,5})$/.exec(v.trim());
    if (!m || (!done && m[2].length !== 4)) return v;
    return m[1] + m[2].slice(0, -2) + ':' + m[2].slice(-2);
  }
  document.addEventListener('input', function (e) {
    var host = e.target;
    if (!host.hasAttribute || !host.hasAttribute('data-clock') || e.inputType === 'deleteContentBackward') return;
    var inner = e.composedPath()[0];
    if (inner && inner !== host) { var n = clock(inner.value, false); if (n !== inner.value) inner.value = n; }
  }, true);
  document.addEventListener('focusout', function (e) {
    var host = e.target;
    if (!host.hasAttribute || !host.hasAttribute('data-clock')) return;
    var n = clock(host.value, true);
    if (n !== host.value) { host.value = n; host.dispatchEvent(new Event('input', { bubbles: true })); }
  });

  function ready() {
    /* Resposta presa embaixo no celular */
    var targets = Array.prototype.slice.call(document.querySelectorAll('[data-peek]'));
    if (targets.length) {
      var shown = function (x) { return x.getClientRects().length > 0; };
      var bar = document.createElement('button');
      bar.type = 'button'; bar.className = 'peek no-print';
      bar.innerHTML = '<span></span><b></b>';
      document.body.appendChild(bar);
      var touched = false, queued = false;
      var paint = function () {
        queued = false;
        var box = targets.filter(shown)[0];
        var el = Array.prototype.filter.call(document.querySelectorAll('[data-peek-value]'), shown)[0];
        var txt = el ? el.textContent.trim() : '';
        bar.firstChild.textContent = (el && el.getAttribute('data-peek-value')) || 'Resultado';
        bar.lastChild.textContent = txt;
        var far = !!el && el.getBoundingClientRect().bottom > window.innerHeight - 70;
        bar.classList.toggle('on', touched && !!box && far && !!txt && txt !== '—');
      };
      var ask = function () { if (!queued) { queued = true; requestAnimationFrame(paint); } };
      window.addEventListener('scroll', ask, { passive: true });
      ['input', 'change', 'click'].forEach(function (t) { document.addEventListener(t, function () { touched = true; ask(); }); });
      bar.addEventListener('click', function () { var b = targets.filter(shown)[0]; if (b) b.scrollIntoView({ block: 'start' }); });
    }
    /* Sumário dos guias: marca a seção em leitura */
    var links = document.querySelectorAll('.toc ol a');
    if (links.length && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (l) {
        l.forEach(function (x) {
          if (!x.isIntersecting) return;
          links.forEach(function (a) { a.classList.toggle('on', a.hash === '#' + x.target.id); });
        });
      }, { rootMargin: '-80px 0px -70% 0px' });
      document.querySelectorAll('.art h2[id]').forEach(function (h) { io.observe(h); });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
