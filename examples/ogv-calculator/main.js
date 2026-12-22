(function () {
  'use strict';

  const exprEl = document.getElementById('expr');
  const resultEl = document.getElementById('result');
  const keysEl = document.getElementById('keys');
  const histList = document.getElementById('histList');
  const clearHistBtn = document.getElementById('clearHist');
  const modeEl = document.getElementById('mode');

  const ogv = window.OGV;
  let expr = '';
  let history = [];
  let focusIndex = 0;

  // Safe recursive-descent arithmetic parser (NO eval / NO new Function)
  function safeEvaluate(raw) {
    const cleaned = raw.replace(/\s+/g, '').replace(/×/g, '*').replace(/÷/g, '/');
    if (!cleaned || !/^[0-9+\-*/().]+$/.test(cleaned)) {
      throw new Error('Expressão inválida');
    }
    let pos = 0;
    function peek() { return cleaned[pos]; }
    function consume() { return cleaned[pos++]; }

    function parseNumber() {
      let start = pos;
      let dotSeen = false;
      while (pos < cleaned.length) {
        const ch = peek();
        if (ch >= '0' && ch <= '9') { pos++; }
        else if (ch === '.' && !dotSeen) { dotSeen = true; pos++; }
        else break;
      }
      if (pos === start) throw new Error('Número esperado');
      const num = Number.parseFloat(cleaned.slice(start, pos));
      if (!Number.isFinite(num)) throw new Error('Número inválido');
      return num;
    }

    function parseFactor() {
      const ch = peek();
      if (ch === '+') { consume(); return parseFactor(); }
      if (ch === '-') { consume(); return -parseFactor(); }
      if (ch === '(') {
        consume();
        const v = parseExpr();
        if (consume() !== ')') throw new Error('Parêntese não fechado');
        return v;
      }
      return parseNumber();
    }

    function parseTerm() {
      let left = parseFactor();
      while (peek() === '*' || peek() === '/') {
        const op = consume();
        const right = parseFactor();
        if (op === '*') left *= right;
        else {
          if (right === 0) throw new Error('Divisão por zero');
          left /= right;
        }
      }
      return left;
    }

    function parseExpr() {
      let left = parseTerm();
      while (peek() === '+' || peek() === '-') {
        const op = consume();
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }

    const val = parseExpr();
    if (pos !== cleaned.length || !Number.isFinite(val)) {
      throw new Error('Expressão inválida');
    }
    return Math.round(val * 1e10) / 1e10;
  }

  function renderDisplay() {
    exprEl.textContent = expr || '0';
    if (!expr) {
      resultEl.textContent = '';
      return;
    }
    try {
      const v = safeEvaluate(expr);
      resultEl.textContent = '= ' + v;
    } catch {
      resultEl.textContent = '';
    }
  }

  function renderHistory() {
    while (histList.firstChild) histList.removeChild(histList.firstChild);
    if (history.length === 0) {
      const empty = document.createElement('li');
      empty.textContent = 'Sem cálculos salvos.';
      empty.style.opacity = '0.5';
      histList.appendChild(empty);
      return;
    }
    history.slice(0, 15).forEach((item) => {
      const li = document.createElement('li');
      const eSpan = document.createElement('span');
      eSpan.textContent = item.expr;
      const rStrong = document.createElement('strong');
      rStrong.textContent = '= ' + item.result;
      li.appendChild(eSpan);
      li.appendChild(rStrong);
      li.addEventListener('click', () => {
        expr = String(item.result);
        renderDisplay();
      });
      histList.appendChild(li);
    });
  }

  async function persistHistory() {
    if (ogv && ogv.permissions.has('storage')) {
      await ogv.storage.set('history', JSON.stringify(history.slice(0, 20))).catch(() => {});
    }
  }

  async function pressKey(label) {
    if (label === 'C') {
      expr = '';
      renderDisplay();
      return;
    }
    if (label === '⌫') {
      expr = expr.slice(0, -1);
      renderDisplay();
      return;
    }
    if (label === '=') {
      if (!expr) return;
      try {
        const res = safeEvaluate(expr);
        history.unshift({ expr, result: res });
        history = history.slice(0, 20);
        expr = String(res);
        renderDisplay();
        renderHistory();
        await persistHistory();
      } catch (err) {
        resultEl.textContent = err instanceof Error ? err.message : 'Erro';
      }
      return;
    }
    expr += label;
    renderDisplay();
  }

  const LAYOUT = [
    ['C', 'warn'], ['(', 'op'], [')', 'op'], ['÷', 'op'],
    ['7', ''], ['8', ''], ['9', ''], ['×', 'op'],
    ['4', ''], ['5', ''], ['6', ''], ['-', 'op'],
    ['1', ''], ['2', ''], ['3', ''], ['+', 'op'],
    ['0', ''], ['.', ''], ['⌫', 'warn'], ['=', 'eq'],
  ];

  const keyButtons = [];
  LAYOUT.forEach(([label, cls]) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'key' + (cls ? ' ' + cls : '');
    btn.textContent = label;
    btn.addEventListener('click', () => { void pressKey(label); });
    keysEl.appendChild(btn);
    keyButtons.push(btn);
  });

  clearHistBtn.addEventListener('click', () => {
    history = [];
    renderHistory();
    void persistHistory();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key >= '0' && e.key <= '9') void pressKey(e.key);
    else if (e.key === '+' || e.key === '-' || e.key === '.' || e.key === '(' || e.key === ')') void pressKey(e.key);
    else if (e.key === '*') void pressKey('×');
    else if (e.key === '/') { e.preventDefault(); void pressKey('÷'); }
    else if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); void pressKey('='); }
    else if (e.key === 'Backspace') void pressKey('⌫');
    else if (e.key === 'Escape' || e.key.toLowerCase() === 'c') void pressKey('C');
  });

  function updateFocus(delta) {
    focusIndex = (focusIndex + delta + keyButtons.length) % keyButtons.length;
    keyButtons[focusIndex].focus();
  }

  async function init() {
    renderDisplay();
    if (ogv) {
      try {
        const raw = await ogv.storage.get('history');
        if (raw) history = JSON.parse(raw);
      } catch {}
      modeEl.textContent = ogv.input.getActiveMethod().toUpperCase();
      ogv.input.onMethodChange((m) => { modeEl.textContent = m.toUpperCase(); });
      ogv.input.onGamepadAction((ev) => {
        if (!ev.pressed) return;
        if (ev.action === 'right') updateFocus(1);
        else if (ev.action === 'left') updateFocus(-1);
        else if (ev.action === 'down') updateFocus(4);
        else if (ev.action === 'up') updateFocus(-4);
        else if (ev.action === 'confirm') keyButtons[focusIndex].click();
        else if (ev.action === 'cancel') void pressKey('⌫');
      });
      ogv.lifecycle.ready();
    }
    renderHistory();
  }

  void init();
})();
