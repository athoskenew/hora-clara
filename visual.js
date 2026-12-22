/* Figura viva: redesenha a cada cálculo com os números que app.js já calculou. */
(function () {
  'use strict';
  var fig = function (id, inner, box) { var el = document.getElementById(id || 'fig'); if (el) el.innerHTML = '<svg viewBox="0 0 ' + (box || '480 180') + '">' + inner + '</svg>'; };
  var R = function (x, y, w, h, c, r, more) { return '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(0, w).toFixed(1) + '" height="' + Math.max(0, h).toFixed(1) + '" rx="' + (r == null ? 6 : Math.min(r, w / 2, h / 2)).toFixed(1) + '" class="' + c + '"' + (more || '') + '/>'; };
  var X = function (x, y, s, c, a) { return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '"' + (c ? ' class="' + c + '"' : '') + (a ? ' text-anchor="' + a + '"' : '') + '>' + s + '</text>'; };
  var nf = function (n, d) { return n.toLocaleString('pt-BR', { maximumFractionDigits: d == null ? 2 : d }); };
  var brl = function (n) { return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  var hm = function (m) { var a = Math.abs(m); return (m < 0 ? '−' : '') + Math.floor(a / 60) + 'h' + (a % 60 ? String(a % 60).padStart(2, '0') : ''); };
  var toMin = function (s) { var p = s.trim().split(':'); return p[0] * 60 + +p[1]; };
  function day(d) {
    // Régua do dia: faixa do turno, com a pausa recortada.
    var r = d.r, s = '', from = 0, to = 1440;
    if (r) { var a = toMin(r.entrada), b = a + r.bruto; from = Math.max(0, Math.floor(a / 60 - 1) * 60); to = Math.ceil(b / 60 + 1) * 60; }
    var k = 480 / (to - from), px = function (m) { return (m - from) * k; }, step = (to - from) > 900 ? 180 : 120;
    s += R(0, 40, 480, 64, 'fs', 14);
    for (var m = Math.ceil(from / step) * step; m <= to; m += step) { var x = px(m); s += '<line x1="' + x + '" x2="' + x + '" y1="108" y2="116" class="sg" stroke-width="2"/>' + X(Math.min(466, Math.max(14, x)), 134, (m / 60 % 24) + 'h', '', 'middle'); }
    if (!r) return fig('fig', s + R(150, 46, 190, 52, 'fg', 10), '480 140');
    s += R(px(a), 46, r.bruto * k, 52, 'f1', 10);
    if (r.hasPausa) { var pi = toMin(d.st.pausaIni); if (r.noturno && pi < a) pi += 1440; s += R(px(pi), 46, Math.max(3, r.pausa * k), 52, 'f2', 4) + X(px(pi) + r.pausa * k / 2, 32, 'pausa', '', 'middle'); }
    s += X(px(a), 32, r.entrada, 'd') + X(px(b), 32, r.saida + (r.noturno ? ' (+1)' : ''), 'd', 'end');
    fig('fig', s, '480 140');
  }
  function sum(d) {
    var rows = d.r ? d.st.linhas.filter(function (l) { return l.val.trim(); }).map(function (l) { return (l.sign === '-' ? -1 : 1) * toMin(l.val); }) : [300, 200, -90];
    var c = 0, lo = 0, hi = 0; rows.forEach(function (v) { c += v; lo = Math.min(lo, c); hi = Math.max(hi, c); });
    var k = 400 / ((hi - lo) || 1), n = rows.length, h = Math.min(26, 150 / n), s = ''; c = 0;
    rows.forEach(function (v, i) { var a = Math.min(c, c + v), y = i * (h + 6); s += R((a - lo) * k, y, Math.max(3, Math.abs(v) * k), h, !d.r ? 'fg' : v < 0 ? 'f2' : 'f1', 7); if (d.r && h > 13) s += X((Math.max(c, c + v) - lo) * k + 8, y + h / 2 + 5, (v < 0 ? '' : '+') + hm(v)); c += v; });
    fig('fig', '<g>' + s + '</g>', '480 ' + Math.max(110, n * (h + 6)));
  }
  function bank(d) {
    var rows = d.r ? [{ n: 'antes', v: d.r.saldoIni }].concat(d.r.diffs.map(function (x) { return { n: String(x.idx), v: x.diff }; })) : [{ v: 75 }, { v: 30 }, { v: -15 }, { v: 40 }];
    var m = Math.max.apply(null, rows.map(function (r) { return Math.abs(r.v); })) || 60, W = 480 / rows.length, w = Math.min(64, W * .66), s = '<line x1="0" x2="480" y1="80" y2="80" class="sg" stroke-width="3" stroke-linecap="round"/>';
    rows.forEach(function (r, i) { var h = 58 * Math.abs(r.v) / m, x = i * W + (W - w) / 2, up = r.v >= 0; s += R(x, up ? 80 - h : 80, w, Math.max(h, 2), !d.r ? 'fg' : up ? 'f1' : 'f2', 7); if (d.r && W > 40) s += X(x + w / 2, up ? 80 - h - 7 : 80 + h + 18, (r.v > 0 ? '+' : '') + hm(r.v), '', 'middle'); if (r.n && W > 26) s += X(x + w / 2, 176, r.n, '', 'middle'); });
    fig('fig', s, '480 180');
  }
  Kit.onCalc(function (d) { if (d.mode === 'jornada') day(d); else if (d.mode === 'somar') sum(d); else bank(d); });
})();
