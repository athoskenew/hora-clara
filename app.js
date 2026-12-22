(function () {
  var MAX_SOMAR = 20;
  var MAX_BANCO = 31;

  function parseClock(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (s === '') return { empty: true, ok: true, min: null };
    var m = /^(\d{1,2}):(\d{2})$/.exec(s);
    if (!m) return { empty: false, ok: false, min: null };
    var h = Number(m[1]), mn = Number(m[2]);
    if (h < 0 || h > 23 || mn < 0 || mn > 59) return { empty: false, ok: false, min: null };
    return { empty: false, ok: true, min: h * 60 + mn };
  }

  function parseDuration(raw, maxH, allowSign) {
    var s = String(raw == null ? '' : raw).trim().replace('−', '-');
    if (s === '') return { empty: true, ok: true, min: null };
    var re = allowSign ? /^([+-])?(\d{1,3}):(\d{2})$/ : /^(\d{1,3}):(\d{2})$/;
    var m = re.exec(s);
    if (!m) return { empty: false, ok: false, min: null };
    var sign = 1, h, mn;
    if (allowSign) {
      sign = m[1] === '-' ? -1 : 1;
      h = Number(m[2]); mn = Number(m[3]);
    } else {
      h = Number(m[1]); mn = Number(m[2]);
    }
    if (h > maxH || mn > 59) return { empty: false, ok: false, min: null };
    return { empty: false, ok: true, min: sign * (h * 60 + mn) };
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function fmtHM(totalMin, forceSign) {
    var sign = totalMin < 0 ? '−' : (forceSign ? '+' : '');
    var abs = Math.abs(totalMin);
    var h = Math.floor(abs / 60);
    var m = abs % 60;
    return sign + pad2(h) + ':' + pad2(m);
  }

  function fmtVerbose(totalMin, forceSign) {
    var sign = totalMin < 0 ? '−' : (forceSign ? '+' : '');
    var abs = Math.abs(totalMin);
    var h = Math.floor(abs / 60);
    var m = abs % 60;
    return sign + h + ' h ' + pad2(m) + ' min';
  }

  function fmtDecHours(totalMin) {
    return (totalMin / 60).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' h';
  }

  function calcJornada(st) {
    var errors = [];
    var pe = parseClock(st.entrada);
    var ps = parseClock(st.saida);
    var ppi = parseClock(st.pausaIni);
    var ppf = parseClock(st.pausaFim);

    if (pe.empty && ps.empty) return { status: 'empty' };

    if (!pe.ok || pe.empty) errors.push({ field: 'j-entrada', msg: 'Informe a entrada no formato HH:MM (00:00 a 23:59).' });
    if (!ps.ok || ps.empty) errors.push({ field: 'j-saida', msg: 'Informe a saída no formato HH:MM (00:00 a 23:59).' });

    var hasPausa = !ppi.empty || !ppf.empty;
    if (hasPausa) {
      if (!ppi.ok || ppi.empty) errors.push({ field: 'j-pini', msg: 'Informe o início da pausa (HH:MM) ou deixe ambos vazios.' });
      if (!ppf.ok || ppf.empty) errors.push({ field: 'j-pfim', msg: 'Informe o fim da pausa (HH:MM) ou deixe ambos vazios.' });
    }
    if (errors.length > 0) return { status: 'error', errors: errors };

    var start = pe.min;
    var end = ps.min + (st.noturno ? 1440 : 0);
    var bruto = end - start;
    if (bruto <= 0) {
      return {
        status: 'error',
        errors: [{ field: 'j-saida', msg: 'Saída anterior ou igual à entrada. Se o turno cruza a meia-noite, marque "A saída é no dia seguinte".' }]
      };
    }
    if (bruto > 1440) {
      return {
        status: 'error',
        errors: [{ field: 'j-saida', msg: 'Duração máxima de 24 h para um turno. Verifique os horários ou desmarque "dia seguinte".' }]
      };
    }

    var pausa = 0;
    if (hasPausa) {
      var pi = ppi.min;
      var pf = ppf.min;
      if (st.noturno) {
        if (pi < start) pi += 1440;
        if (pf < start) pf += 1440;
      }
      if (pf <= pi) {
        return {
          status: 'error',
          errors: [{ field: 'j-pfim', msg: 'O fim da pausa deve ser posterior ao início da pausa.' }]
        };
      }
      if (pi < start || pf > end) {
        return {
          status: 'error',
          errors: [{ field: 'j-pini', msg: 'A pausa precisa estar integralmente dentro do intervalo do turno.' }]
        };
      }
      pausa = pf - pi;
    }

    var liquido = bruto - pausa;
    return {
      status: 'ok',
      bruto: bruto,
      pausa: pausa,
      hasPausa: hasPausa,
      liquido: liquido,
      entrada: st.entrada.trim(),
      saida: st.saida.trim(),
      noturno: !!st.noturno
    };
  }

  function calcSomar(st) {
    var errors = [];
    var total = 0;
    var terms = [];
    var hasAny = false;

    for (var i = 0; i < st.linhas.length; i++) {
      var ln = st.linhas[i];
      var pd = parseDuration(ln.val, 99, false);
      if (pd.empty) {
        continue;
      }
      hasAny = true;
      if (!pd.ok) {
        errors.push({ field: 's-val-' + i, msg: 'Use HH:MM (0:00 a 99:59, minutos 00–59).' });
      } else {
        var mult = ln.sign === '-' ? -1 : 1;
        total += mult * pd.min;
        terms.push((ln.sign === '-' ? '−' : '+') + fmtHM(pd.min, false));
      }
    }
    if (!hasAny) return { status: 'empty' };
    if (errors.length > 0) return { status: 'error', errors: errors };
    return { status: 'ok', total: total, terms: terms };
  }

  function calcBanco(st) {
    var errors = [];
    var ps = parseDuration(st.saldoIni, 999, true);
    var saldoIni = 0;
    if (!ps.empty) {
      if (!ps.ok) {
        errors.push({ field: 'b-saldo', msg: 'Saldo inicial deve ser +HH:MM ou −HH:MM (até ±999:59).' });
      } else {
        saldoIni = ps.min;
      }
    }

    var diffs = [];
    var sumDiff = 0;
    var hasRow = false;
    for (var i = 0; i < st.dias.length; i++) {
      var d = st.dias[i];
      var pt = parseDuration(d.trab, 99, false);
      var pp = parseDuration(d.prev, 99, false);
      if (pt.empty && pp.empty) continue;
      hasRow = true;
      if (!pt.ok || pt.empty) errors.push({ field: 'b-trab-' + i, msg: 'Informe horas trabalhadas (HH:MM, até 99:59).' });
      if (!pp.ok || pp.empty) errors.push({ field: 'b-prev-' + i, msg: 'Informe jornada prevista (HH:MM, até 99:59).' });
      if (pt.ok && !pt.empty && pp.ok && !pp.empty) {
        var diff = pt.min - pp.min;
        sumDiff += diff;
        diffs.push({ idx: i + 1, trab: pt.min, prev: pp.min, diff: diff });
      }
    }

    if (!hasRow && ps.empty) return { status: 'empty' };
    if (errors.length > 0) return { status: 'error', errors: errors };

    return {
      status: 'ok',
      saldoIni: saldoIni,
      hasSaldoIni: !ps.empty,
      diffs: diffs,
      sumDiff: sumDiff,
      saldoFinal: saldoIni + sumDiff
    };
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { parseClock: parseClock, parseDuration: parseDuration, calcJornada: calcJornada, calcSomar: calcSomar, calcBanco: calcBanco, fmtHM: fmtHM };
    return;
  }

  var state = {
    mode: 'jornada',
    entrada: '', saida: '', noturno: false, pausaIni: '', pausaFim: '',
    linhas: [{ sign: '+', val: '' }, { sign: '+', val: '' }],
    saldoIni: '',
    dias: [{ trab: '', prev: '' }]
  };

  var modo = document.getElementById('modo');
  var secs = {
    jornada: document.getElementById('sec-jornada'),
    somar: document.getElementById('sec-somar'),
    banco: document.getElementById('sec-banco')
  };
  var resBox = document.getElementById('resultado');
  var somarWrap = document.getElementById('somar-wrap');
  var bancoWrap = document.getElementById('banco-wrap');
  var btnAddSomar = document.getElementById('add-somar');
  var btnAddBanco = document.getElementById('add-banco');

  /* Só mexe no campo que mudou de estado, para o texto de erro não piscar. */
  function showErrors(errors) {
    var bad = {};
    errors.forEach(function (e) { bad[e.field] = e.msg; });
    document.querySelectorAll('.form ct-field').forEach(function (el) { Kit.error(el, bad[el.id] || ''); });
  }

  function renderSomarRows() {
    somarWrap.innerHTML = '';
    state.linhas.forEach(function (ln, idx) {
      var row = document.createElement('div');
      row.className = 'dur-row';
      row.innerHTML =
        '<ct-segmented value="' + ln.sign + '" label="Somar ou subtrair a linha ' + (idx + 1) + '"><option value="+">+</option><option value="-">−</option></ct-segmented>' +
        '<ct-field id="s-val-' + idx + '" aria-label="Duração ' + (idx + 1) + ' em horas e minutos" data-clock inputmode="numeric" placeholder="Ex.: 08:35"></ct-field>' +
        (state.linhas.length > 1 ? '<ct-button icon-only icon="trash" label="Remover linha ' + (idx + 1) + '"></ct-button>' : '');
      somarWrap.appendChild(row); // antes de preencher: o ct-field só passa a existir quando entra na página
      var sel = row.querySelector('ct-segmented');
      var inp = row.querySelector('ct-field');
      inp.value = ln.val;
      sel.addEventListener('change', function () { state.linhas[idx].sign = sel.value; renderResult(); });
      inp.addEventListener('input', function () { state.linhas[idx].val = inp.value; renderResult(); });
      var rm = row.querySelector('ct-button');
      if (rm) rm.addEventListener('click', function () {
        state.linhas.splice(idx, 1);
        renderSomarRows();
        renderResult();
      });
    });
    btnAddSomar.hidden = state.linhas.length >= MAX_SOMAR;
  }

  function renderBancoRows() {
    bancoWrap.innerHTML = '';
    state.dias.forEach(function (d, idx) {
      var box = document.createElement('div');
      box.innerHTML =
        '<div class="line-head"><span class="group-title">Período ' + (idx + 1) + '</span>' +
        (state.dias.length > 1 ? '<ct-button icon-only size="sm" icon="trash" label="Remover período ' + (idx + 1) + '"></ct-button>' : '') + '</div>' +
        '<div class="row2"><ct-field id="b-trab-' + idx + '" label="Trabalhadas" data-clock inputmode="numeric" placeholder="Ex.: 08:30"></ct-field>' +
        '<ct-field id="b-prev-' + idx + '" label="Previstas" data-clock inputmode="numeric" placeholder="Ex.: 08:00"></ct-field></div>';
      bancoWrap.appendChild(box); // antes de preencher: o ct-field só passa a existir quando entra na página
      var fs = box.querySelectorAll('ct-field');
      fs[0].value = d.trab;
      fs[1].value = d.prev;
      fs[0].addEventListener('input', function () { state.dias[idx].trab = fs[0].value; renderResult(); });
      fs[1].addEventListener('input', function () { state.dias[idx].prev = fs[1].value; renderResult(); });
      var rm = box.querySelector('ct-button');
      if (rm) rm.addEventListener('click', function () {
        state.dias.splice(idx, 1);
        renderBancoRows();
        renderResult();
      });
    });
    btnAddBanco.hidden = state.dias.length >= MAX_BANCO;
  }

  function renderResult() {
    if (state.mode === 'jornada') {
      var r = calcJornada(state);
      showErrors(r.errors || []);
      Kit.show({ mode: 'jornada', r: r.status === 'ok' ? r : null, st: state });
      if (r.status === 'empty') {
        resBox.innerHTML = '<h2 class="ans-label">Resultado — Jornada</h2><p class="ans-note">Informe entrada e saída (HH:MM) para calcular o tempo líquido do turno.</p>';
        return;
      }
      if (r.status === 'error') {
        resBox.innerHTML = '<h2 class="ans-label">Confira os horários</h2><p class="ans-note">' + r.errors[0].msg + '</p>';
        return;
      }
      resBox.innerHTML =
        '<h2 class="ans-label">Resultado — Jornada</h2>' +
        '<div class="ans" data-peek-value="Resultado">' + fmtVerbose(r.liquido, false) + '</div>' +
        '<ul class="nums">' +
          '<li><span>Tempo bruto</span><strong>' + fmtVerbose(r.bruto, false) + ' (' + fmtHM(r.bruto, false) + ')</strong></li>' +
          '<li><span>Pausa informada</span><strong>' + (r.hasPausa ? fmtVerbose(r.pausa, false) : 'Nenhuma') + '</strong></li>' +
          '<li><span>Tempo líquido</span><strong>' + fmtVerbose(r.liquido, false) + ' (' + fmtDecHours(r.liquido) + ' decimais)</strong></li>' +
        '</ul>' +
        '<div class="eq">Conta: (' + r.saida + (r.noturno ? ' +24h' : '') + ' − ' + r.entrada + ') = ' + fmtHM(r.bruto, false) + (r.hasPausa ? ' − ' + fmtHM(r.pausa, false) : '') + ' = ' + fmtHM(r.liquido, false) + '</div>' +
        '<p class="hint">Cálculo informativo com os horários digitados. Não aplica tolerância, arredondamento, adicional noturno ou regras de folha. Confira com RH ou profissional responsável.</p>';
    } else if (state.mode === 'somar') {
      var rs = calcSomar(state);
      showErrors(rs.errors || []);
      Kit.show({ mode: 'somar', r: rs.status === 'ok' ? rs : null, st: state });
      if (rs.status === 'empty') {
        resBox.innerHTML = '<h2 class="ans-label">Resultado — Somar/subtrair</h2><p class="ans-note">Informe durações em HH:MM (ex.: 08:35) para somar ou subtrair períodos.</p>';
        return;
      }
      if (rs.status === 'error') {
        resBox.innerHTML = '<h2 class="ans-label">Confira as durações</h2><p class="ans-note">' + rs.errors[0].msg + '</p>';
        return;
      }
      resBox.innerHTML =
        '<h2 class="ans-label">Resultado — Soma de durações</h2>' +
        '<div class="ans" data-peek-value="Resultado">' + fmtVerbose(rs.total, rs.total < 0) + '</div>' +
        '<ul class="nums">' +
          '<li><span>Formato HH:MM</span><strong>' + fmtHM(rs.total, false) + '</strong></li>' +
          '<li><span>Equivalente decimal (minutos ÷ 60)</span><strong>' + fmtDecHours(rs.total) + '</strong></li>' +
        '</ul>' +
        '<div class="eq">Conta: ' + rs.terms.join(' ') + ' = ' + fmtHM(rs.total, false) + '</div>' +
        '<p class="hint">Cálculo aritmético em minutos inteiros. Não confunda HH:MM com horas decimais (ex.: 16:40 ≈ 16,67 h, não 16,40 h).</p>';
    } else {
      var rb = calcBanco(state);
      showErrors(rb.errors || []);
      Kit.show({ mode: 'banco', r: rb.status === 'ok' ? rb : null });
      if (rb.status === 'empty') {
        resBox.innerHTML = '<h2 class="ans-label">Resultado — Banco de horas</h2><p class="ans-note">Informe o saldo anterior (opcional) e as horas trabalhadas/previstas para conferir o saldo aritmético.</p>';
        return;
      }
      if (rb.status === 'error') {
        resBox.innerHTML = '<h2 class="ans-label">Confira os períodos</h2><p class="ans-note">' + rb.errors[0].msg + '</p>';
        return;
      }
      var rows = '<li><span>Saldo anterior' + (rb.hasSaldoIni ? '' : ' (assumido 00:00)') + '</span><strong>' + fmtHM(rb.saldoIni, true) + '</strong></li>';
      rb.diffs.forEach(function (d) {
        rows += '<li><span>Período ' + d.idx + ' (' + fmtHM(d.trab, false) + ' − ' + fmtHM(d.prev, false) + ')</span><strong>' + fmtHM(d.diff, true) + '</strong></li>';
      });
      rows += '<li><span>Saldo final calculado</span><strong>' + fmtHM(rb.saldoFinal, true) + ' (' + fmtVerbose(rb.saldoFinal, true) + ')</strong></li>';
      var expr = fmtHM(rb.saldoIni, true) + (rb.diffs.length ? ' ' + rb.diffs.map(function (d) { return fmtHM(d.diff, true); }).join(' ') : '') + ' = ' + fmtHM(rb.saldoFinal, true);
      resBox.innerHTML =
        '<h2 class="ans-label">Resultado — Banco de horas</h2>' +
        '<div class="ans" data-peek-value="Resultado">' + fmtHM(rb.saldoFinal, true) + '</div>' +
        '<ul class="nums">' + rows + '</ul>' +
        '<div class="eq">Conta: ' + expr + '</div>' +
        '<p class="hint">Estimativa aritmética com os dados informados; confira regras e registros aplicáveis com seu RH ou profissional responsável.</p>';
    }
  }

  function setMode(m) {
    if (!secs[m]) m = 'jornada';
    state.mode = m;
    if (modo.value !== m) modo.value = m;
    ['jornada', 'somar', 'banco'].forEach(function (k) {
      secs[k].hidden = k !== m;
    });
    renderResult();
  }

  modo.addEventListener('change', function () { setMode(modo.value); });

  document.getElementById('j-entrada').addEventListener('input', function (e) { state.entrada = e.target.value; renderResult(); });
  document.getElementById('j-saida').addEventListener('input', function (e) { state.saida = e.target.value; renderResult(); });
  document.getElementById('j-noturno').addEventListener('change', function (e) { state.noturno = e.target.checked; renderResult(); });
  document.getElementById('j-pini').addEventListener('input', function (e) { state.pausaIni = e.target.value; renderResult(); });
  document.getElementById('j-pfim').addEventListener('input', function (e) { state.pausaFim = e.target.value; renderResult(); });
  document.getElementById('b-saldo').addEventListener('input', function (e) { state.saldoIni = e.target.value; renderResult(); });

  btnAddSomar.addEventListener('click', function () {
    if (state.linhas.length < MAX_SOMAR) { state.linhas.push({ sign: '+', val: '' }); renderSomarRows(); }
  });
  btnAddBanco.addEventListener('click', function () {
    if (state.dias.length < MAX_BANCO) { state.dias.push({ trab: '', prev: '' }); renderBancoRows(); }
  });

  document.getElementById('btn-exemplo').addEventListener('click', function () {
    if (state.mode === 'jornada') {
      state.entrada = '08:15'; state.saida = '17:45'; state.noturno = false; state.pausaIni = '12:00'; state.pausaFim = '13:00';
      document.getElementById('j-entrada').value = '08:15';
      document.getElementById('j-saida').value = '17:45';
      document.getElementById('j-noturno').checked = false;
      document.getElementById('j-pini').value = '12:00';
      document.getElementById('j-pfim').value = '13:00';
    } else if (state.mode === 'somar') {
      state.linhas = [
        { sign: '+', val: '08:35' },
        { sign: '+', val: '07:50' },
        { sign: '+', val: '00:45' },
        { sign: '-', val: '00:30' }
      ];
      renderSomarRows();
    } else {
      state.saldoIni = '+01:15';
      state.dias = [{ trab: '08:30', prev: '08:00' }, { trab: '07:45', prev: '08:00' }];
      document.getElementById('b-saldo').value = '+01:15';
      renderBancoRows();
    }
    renderResult();
  });

  document.getElementById('btn-limpar').addEventListener('click', function () {
    if (state.mode === 'jornada') {
      state.entrada = ''; state.saida = ''; state.noturno = false; state.pausaIni = ''; state.pausaFim = '';
      document.getElementById('j-entrada').value = '';
      document.getElementById('j-saida').value = '';
      document.getElementById('j-noturno').checked = false;
      document.getElementById('j-pini').value = '';
      document.getElementById('j-pfim').value = '';
    } else if (state.mode === 'somar') {
      state.linhas = [{ sign: '+', val: '' }, { sign: '+', val: '' }];
      renderSomarRows();
    } else {
      state.saldoIni = '';
      state.dias = [{ trab: '', prev: '' }];
      document.getElementById('b-saldo').value = '';
      renderBancoRows();
    }
    renderResult();
  });

  renderSomarRows();
  renderBancoRows();

  var hash = (window.location.hash || '').replace('#', '');
  if (hash === 'jornada' || hash === 'somar' || hash === 'banco') {
    setMode(hash);
  } else {
    renderResult();
  }
})();
