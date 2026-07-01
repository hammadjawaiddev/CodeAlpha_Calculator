/**
 * Calculator — script.js
 * Pure Vanilla JS · No dependencies
 */

/* ── State ────────────────────────────────────────────────── */
const state = {
  currentValue: '0',   // what's shown large on display
  expression:   '',    // smaller line above (e.g. "12 + 3 =")
  operator:     null,  // pending operator
  prevValue:    null,  // left-hand operand
  waitingForOperand: false,  // true after an operator is pressed
  justEvaluated: false,      // true right after "=" pressed
};

/* ── DOM refs ─────────────────────────────────────────────── */
const resultEl     = document.getElementById('result');
const expressionEl = document.getElementById('expression');
const allBtns      = document.querySelectorAll('.btn');

/* ── Operator map ─────────────────────────────────────────── */
const OPERATORS = {
  '÷': (a, b) => b === 0 ? null : a / b,
  '×': (a, b) => a * b,
  '−': (a, b) => a - b,
  '+': (a, b) => a + b,
};

/* ── Helpers ──────────────────────────────────────────────── */

/** Convert display symbols to JS symbols for keyboard mapping */
const KEY_TO_OP = { '/': '÷', '*': '×', '-': '−', '+': '+' };

/** Format a number for clean display (removes trailing .000 etc.) */
function formatNumber(num) {
  if (!isFinite(num)) return 'Error';
  // Use toPrecision to cap significant figures, then strip trailing zeros
  const str = parseFloat(num.toPrecision(12)).toString();
  return str;
}

/** Update the big result display and auto-shrink font if needed */
function updateDisplay() {
  resultEl.classList.remove('shrink-1', 'shrink-2', 'shrink-3', 'is-error');

  const val = state.currentValue;

  if (val === 'Error' || val === 'Cannot divide by zero') {
    resultEl.textContent = val === 'Cannot divide by zero' ? '÷ by zero' : val;
    resultEl.classList.add('is-error');
    return;
  }

  resultEl.textContent = val;
  expressionEl.textContent = state.expression;

  // Shrink font for long numbers
  const len = val.replace('.', '').replace('-', '').length;
  if (len >= 14) resultEl.classList.add('shrink-3');
  else if (len >= 11) resultEl.classList.add('shrink-2');
  else if (len >= 9)  resultEl.classList.add('shrink-1');
}

/** Highlight the active operator button */
function setActiveOperatorBtn(op) {
  allBtns.forEach(b => b.classList.remove('is-active'));
  if (!op) return;
  allBtns.forEach(b => {
    if (b.dataset.action === 'operator' && b.dataset.value === op) {
      b.classList.add('is-active');
    }
  });
}

/** Evaluate pending operation and return result string */
function evaluate(prevStr, opSymbol, currentStr) {
  const a = parseFloat(prevStr);
  const b = parseFloat(currentStr);
  const fn = OPERATORS[opSymbol];
  if (!fn) return currentStr;

  const result = fn(a, b);
  if (result === null) return 'Cannot divide by zero';

  return formatNumber(result);
}

/* ── Actions ──────────────────────────────────────────────── */

function handleDigit(digit) {
  // If just evaluated, start fresh with this digit
  if (state.justEvaluated) {
    state.currentValue = digit;
    state.expression   = '';
    state.justEvaluated = false;
    updateDisplay();
    return;
  }

  // Replace "0" unless decimal follows
  if (state.waitingForOperand) {
    state.currentValue     = digit;
    state.waitingForOperand = false;
  } else if (state.currentValue === '0') {
    state.currentValue = digit;
  } else {
    // Cap input length to prevent overflow
    if (state.currentValue.replace('.','').replace('-','').length >= 15) return;
    state.currentValue += digit;
  }

  updateDisplay();
}

function handleDecimal() {
  if (state.justEvaluated) {
    state.currentValue = '0.';
    state.expression   = '';
    state.justEvaluated = false;
    updateDisplay();
    return;
  }

  if (state.waitingForOperand) {
    state.currentValue     = '0.';
    state.waitingForOperand = false;
    updateDisplay();
    return;
  }

  if (!state.currentValue.includes('.')) {
    state.currentValue += '.';
    updateDisplay();
  }
}

function handleOperator(op) {
  // Clear error on new operator
  if (state.currentValue === 'Cannot divide by zero' || state.currentValue === 'Error') {
    handleClear();
    return;
  }

  const current = state.currentValue;

  // If already waiting for right operand, just swap the operator
  if (state.waitingForOperand && state.operator) {
    state.operator = op;
    state.expression = `${state.prevValue} ${op}`;
    setActiveOperatorBtn(op);
    updateDisplay();
    return;
  }

  // Chain: evaluate pending op first
  if (state.operator && !state.waitingForOperand && !state.justEvaluated) {
    const result = evaluate(state.prevValue, state.operator, current);
    if (result === 'Cannot divide by zero') {
      state.currentValue = result;
      state.expression   = '';
      state.operator     = null;
      state.prevValue    = null;
      state.waitingForOperand = false;
      state.justEvaluated     = false;
      setActiveOperatorBtn(null);
      updateDisplay();
      return;
    }
    state.prevValue    = result;
    state.currentValue = result;
    state.expression   = `${result} ${op}`;
  } else {
    state.prevValue  = state.justEvaluated ? state.currentValue : current;
    state.expression = `${state.prevValue} ${op}`;
  }

  state.operator          = op;
  state.waitingForOperand = true;
  state.justEvaluated     = false;
  setActiveOperatorBtn(op);
  updateDisplay();
}

function handleEquals() {
  if (!state.operator || state.currentValue === 'Cannot divide by zero') return;

  const rightOperand = state.waitingForOperand
    ? state.prevValue   // repeated "=" reuses right operand
    : state.currentValue;

  const fullExpr = state.waitingForOperand
    ? `${state.prevValue} ${state.operator} ${state.prevValue} =`
    : `${state.prevValue} ${state.operator} ${state.currentValue} =`;

  const result = evaluate(state.prevValue, state.operator, rightOperand);

  state.expression   = fullExpr;
  state.currentValue = result;
  // Don't reset operator/prevValue so repeated "=" repeats last op
  state.prevValue    = result === 'Cannot divide by zero' ? null : rightOperand;
  state.waitingForOperand = result === 'Cannot divide by zero';
  state.justEvaluated     = result !== 'Cannot divide by zero';

  setActiveOperatorBtn(null);
  updateDisplay();
}

function handlePercent() {
  if (state.currentValue === 'Cannot divide by zero') return;

  const val = parseFloat(state.currentValue);
  if (isNaN(val)) return;

  // If chained: treat as percentage of prevValue (e.g. 200 + 10% → 200 + 20)
  const result = state.prevValue
    ? formatNumber((parseFloat(state.prevValue) * val) / 100)
    : formatNumber(val / 100);

  state.currentValue  = result;
  state.justEvaluated = false;
  updateDisplay();
}

function handleDelete() {
  if (state.justEvaluated || state.currentValue === 'Cannot divide by zero') {
    handleClear();
    return;
  }

  if (state.currentValue.length <= 1 || state.currentValue === '-0') {
    state.currentValue = '0';
  } else {
    state.currentValue = state.currentValue.slice(0, -1);
    // Clean up dangling minus
    if (state.currentValue === '-') state.currentValue = '0';
  }
  updateDisplay();
}

function handleClear() {
  state.currentValue      = '0';
  state.expression        = '';
  state.operator          = null;
  state.prevValue         = null;
  state.waitingForOperand = false;
  state.justEvaluated     = false;
  setActiveOperatorBtn(null);
  updateDisplay();
}

/* ── Route actions ────────────────────────────────────────── */
function dispatch(action, value) {
  switch (action) {
    case 'digit':    handleDigit(value);    break;
    case 'operator': handleOperator(value); break;
    case 'equals':   handleEquals();        break;
    case 'decimal':  handleDecimal();       break;
    case 'percent':  handlePercent();       break;
    case 'delete':   handleDelete();        break;
    case 'clear':    handleClear();         break;
  }
}

/* ── Button click events ──────────────────────────────────── */
document.querySelector('.keypad').addEventListener('click', e => {
  const btn = e.target.closest('.btn');
  if (!btn) return;

  const { action, value } = btn.dataset;
  if (action) dispatch(action, value);
});

/* ── Keyboard support ─────────────────────────────────────── */
const KEY_MAP = {
  '0':         ['digit',    '0'],
  '1':         ['digit',    '1'],
  '2':         ['digit',    '2'],
  '3':         ['digit',    '3'],
  '4':         ['digit',    '4'],
  '5':         ['digit',    '5'],
  '6':         ['digit',    '6'],
  '7':         ['digit',    '7'],
  '8':         ['digit',    '8'],
  '9':         ['digit',    '9'],
  '.':         ['decimal',  null],
  ',':         ['decimal',  null],
  'Enter':     ['equals',   null],
  '=':         ['equals',   null],
  'Backspace': ['delete',   null],
  'Delete':    ['clear',    null],
  'Escape':    ['clear',    null],
  '+':         ['operator', '+'],
  '-':         ['operator', '−'],
  '*':         ['operator', '×'],
  '/':         ['operator', '÷'],
  '%':         ['percent',  null],
};

document.addEventListener('keydown', e => {
  // Ignore if a form element has focus
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  const mapping = KEY_MAP[e.key];
  if (!mapping) return;

  e.preventDefault();
  const [action, value] = mapping;
  dispatch(action, value);

  // Visual flash on matching button
  flashMatchingBtn(action, value, e.key);
});

/** Flash the button that matches a key press */
function flashMatchingBtn(action, value, key) {
  let matched = null;

  for (const btn of allBtns) {
    if (btn.dataset.action !== action) continue;

    if (action === 'operator' && btn.dataset.value === value) { matched = btn; break; }
    if (action === 'digit'    && btn.dataset.value === key)   { matched = btn; break; }
    if (['decimal','equals','delete','clear','percent'].includes(action)) { matched = btn; break; }
  }

  if (!matched) return;
  matched.classList.add('key-active');
  setTimeout(() => matched.classList.remove('key-active'), 120);
}

/* ── Optional: subtle audio feedback ─────────────────────── */
(function initAudio() {
  let ctx = null;

  function getCtx() {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    return ctx;
  }

  function playTick(type = 'digit') {
    try {
      const ac  = getCtx();
      const osc = ac.createOscillator();
      const gain = ac.createGain();

      osc.connect(gain);
      gain.connect(ac.destination);

      // Different tones per button type
      const freqMap = { digit: 880, operator: 660, equals: 520, util: 1100 };
      osc.frequency.value = freqMap[type] || 880;
      osc.type = 'sine';

      gain.gain.setValueAtTime(0.06, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.06);

      osc.start(ac.currentTime);
      osc.stop(ac.currentTime + 0.06);
    } catch (_) {
      // AudioContext not available — fail silently
    }
  }

  document.querySelector('.keypad').addEventListener('click', e => {
    const btn = e.target.closest('.btn');
    if (!btn) return;
    const typeMap = {
      digit: 'digit', decimal: 'digit',
      operator: 'operator', equals: 'equals',
      clear: 'util', delete: 'util', percent: 'util',
    };
    playTick(typeMap[btn.dataset.action] || 'digit');
  });
})();

/* ── Init ─────────────────────────────────────────────────── */
updateDisplay();
