(() => {
  const displayEl = document.getElementById('display');
  const historyEl = document.getElementById('history');
  const keysEl = document.getElementById('keys');

  const MAX_DIGITS = 12;

  const state = {
    current: '0',      // value currently being typed / shown
    previous: null,     // stored operand
    operator: null,      // pending operator: + − × ÷
    justEvaluated: false // true right after "=" was pressed
  };

  function formatForDisplay(numStr) {
    if (numStr === 'Error') return numStr;
    if (numStr.length > MAX_DIGITS) {
      const n = Number(numStr);
      if (!isFinite(n)) return 'Error';
      return n.toExponential(6);
    }
    return numStr;
  }

  function render() {
    displayEl.textContent = formatForDisplay(state.current);
    if (state.operator && state.previous !== null) {
      historyEl.textContent = `${state.previous} ${state.operator}`;
    } else {
      historyEl.textContent = '\u00A0';
    }
    updateActiveOperator();
  }

  function updateActiveOperator() {
    document.querySelectorAll('.key--op').forEach(btn => {
      btn.classList.toggle(
        'is-active',
        state.operator === btn.dataset.op && !state.justEvaluated
      );
    });
  }

  function inputDigit(d) {
    if (state.current === 'Error') resetAll();
    if (state.justEvaluated) {
      state.current = d;
      state.previous = null;
      state.operator = null;
      state.justEvaluated = false;
      render();
      return;
    }
    if (state.current === '0') {
      state.current = d;
    } else if (state.current.replace('-', '').replace('.', '').length < MAX_DIGITS) {
      state.current += d;
    }
    render();
  }

  function inputDecimal() {
    if (state.current === 'Error') resetAll();
    if (state.justEvaluated) {
      state.current = '0.';
      state.previous = null;
      state.operator = null;
      state.justEvaluated = false;
      render();
      return;
    }
    if (!state.current.includes('.')) {
      state.current += '.';
      render();
    }
  }

  function chooseOperator(op) {
    if (state.current === 'Error') return;

    if (state.operator && !state.justEvaluated && state.previous !== null) {
      // chain: evaluate pending operation first
      const result = compute(state.previous, state.current, state.operator);
      state.current = result === 'Error' ? 'Error' : String(result);
      state.previous = state.current;
    } else {
      state.previous = state.current;
    }

    if (state.current === 'Error') {
      state.operator = null;
      render();
      return;
    }

    state.operator = op;
    state.justEvaluated = false;
    state.current = state.previous;
    render();
    // after choosing operator, next digit should start fresh number
    state._freshEntry = true;
  }

  // override inputDigit/inputDecimal to respect freshEntry after operator
  const _origInputDigit = inputDigit;
  function inputDigitWrapped(d) {
    if (state._freshEntry) {
      state.current = '0';
      state._freshEntry = false;
    }
    _origInputDigit(d);
  }

  function compute(aStr, bStr, op) {
    const a = parseFloat(aStr);
    const b = parseFloat(bStr);
    let result;
    switch (op) {
      case '+': result = a + b; break;
      case '−': result = a - b; break;
      case '×': result = a * b; break;
      case '÷':
        if (b === 0) return 'Error';
        result = a / b;
        break;
      default: return bStr;
    }
    if (!isFinite(result)) return 'Error';
    // trim floating point noise
    result = Math.round((result + Number.EPSILON) * 1e10) / 1e10;
    return result;
  }

  function equals() {
    if (state.operator === null || state.previous === null || state.current === 'Error') return;
    const result = compute(state.previous, state.current, state.operator);
    state.current = result === 'Error' ? 'Error' : String(result);
    state.previous = null;
    state.operator = null;
    state.justEvaluated = true;
    render();
  }

  function percent() {
    if (state.current === 'Error') return;
    const n = parseFloat(state.current);
    state.current = String(n / 100);
    render();
  }

  function backspace() {
    if (state.current === 'Error' || state.justEvaluated) {
      resetAll();
      return;
    }
    if (state.current.length <= 1 || (state.current.length === 2 && state.current.startsWith('-'))) {
      state.current = '0';
    } else {
      state.current = state.current.slice(0, -1);
    }
    render();
  }

  function resetAll() {
    state.current = '0';
    state.previous = null;
    state.operator = null;
    state.justEvaluated = false;
    state._freshEntry = false;
    render();
  }

  function flashKey(el) {
    if (!el) return;
    el.classList.add('is-pressed');
    setTimeout(() => el.classList.remove('is-pressed'), 90);
  }

  // Click / tap handling
  keysEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.key');
    if (!btn) return;
    flashKey(btn);

    if (btn.dataset.num !== undefined) {
      inputDigitWrapped(btn.dataset.num);
      return;
    }
    if (btn.dataset.op !== undefined) {
      chooseOperator(btn.dataset.op);
      return;
    }
    switch (btn.dataset.action) {
      case 'clear': resetAll(); break;
      case 'backspace': backspace(); break;
      case 'percent': percent(); break;
      case 'decimal': inputDecimal(); break;
      case 'equals': equals(); break;
    }
  });

  // Keyboard support
  const opMap = { '+': '+', '-': '−', '*': '×', 'x': '×', '/': '÷' };

  window.addEventListener('keydown', (e) => {
    const { key } = e;

    if (/^[0-9]$/.test(key)) {
      inputDigitWrapped(key);
      flashKey(document.querySelector(`.key[data-num="${key}"]`));
      return;
    }
    if (key === '.') {
      inputDecimal();
      flashKey(document.querySelector('.key[data-action="decimal"]'));
      return;
    }
    if (opMap[key]) {
      chooseOperator(opMap[key]);
      flashKey(document.querySelector(`.key[data-op="${opMap[key]}"]`));
      return;
    }
    if (key === 'Enter' || key === '=') {
      e.preventDefault();
      equals();
      flashKey(document.querySelector('.key[data-action="equals"]'));
      return;
    }
    if (key === 'Backspace') {
      backspace();
      flashKey(document.querySelector('.key[data-action="backspace"]'));
      return;
    }
    if (key === 'Escape') {
      resetAll();
      flashKey(document.querySelector('.key[data-action="clear"]'));
      return;
    }
    if (key === '%') {
      percent();
      flashKey(document.querySelector('.key[data-action="percent"]'));
      return;
    }
  });

  render();
})();
