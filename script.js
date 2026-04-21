/* =====================================================
   Calculadora de Propinas — GameCode
   Vanilla JS (ES2022+). Organizado por modulos:
     1. Config        (monedas, constantes)
     2. State         (estado en memoria)
     3. Storage       (localStorage con fallbacks)
     4. Format        (parseo y formato LATAM)
     5. DOM refs      (elementos cacheados)
     6. Validation    (reglas y mensajes)
     7. Calculation   (motor de calculo)
     8. Render        (pintar UI)
     9. History       (ultimas 5 cuentas)
    10. Theme         (dark/light)
    11. Events        (bindings)
    12. Init          (bootstrap)
   ===================================================== */

(() => {
  'use strict';

  /* ============ 1. CONFIG ============ */
  const CURRENCIES = {
    ARS: { symbol: '$',    name: 'Peso argentino',  decimals: 2 },
    COP: { symbol: '$',    name: 'Peso colombiano', decimals: 0 },
    MXN: { symbol: '$',    name: 'Peso mexicano',   decimals: 2 },
    USD: { symbol: 'US$',  name: 'Dolar',           decimals: 2 },
    CLP: { symbol: '$',    name: 'Peso chileno',    decimals: 0 },
    PEN: { symbol: 'S/',   name: 'Sol peruano',     decimals: 2 },
  };

  const PRESETS = [5, 10, 15, 20, 25];
  const HISTORY_KEY = 'gc_tip_history_v1';
  const PREFS_KEY = 'gc_tip_prefs_v1';
  const HISTORY_MAX = 5;

  /* ============ 2. STATE ============ */
  const state = {
    amount: 0,           // numero (moneda base)
    tipPercent: 15,      // 0-100
    people: 1,           // entero >= 1
    currency: 'ARS',
    isCustomTip: false,
    errors: { amount: '', people: '', tip: '' },
  };

  /* ============ 3. STORAGE ============ */
  const storage = {
    get(key, fallback = null) {
      try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        /* quota / modo privado: no-op */
      }
    },
    remove(key) {
      try { localStorage.removeItem(key); } catch { /* no-op */ }
    },
  };

  /* ============ 4. FORMAT ============ */
  /**
   * Parsea un string estilo LATAM "1.234,56" a Number.
   * Tolera entradas con solo coma, con espacios, o con punto decimal.
   */
  function parseAmount(raw) {
    if (typeof raw !== 'string') return 0;
    const cleaned = raw.trim();
    if (!cleaned) return 0;
    // Si tiene coma, asumimos formato LATAM: puntos = miles, coma = decimal
    if (cleaned.includes(',')) {
      const normalized = cleaned.replace(/\./g, '').replace(',', '.');
      const n = Number(normalized);
      return Number.isFinite(n) ? n : 0;
    }
    // Si solo tiene puntos y hay mas de uno o el ultimo grupo no es 1-2 digitos: miles
    const dots = (cleaned.match(/\./g) || []).length;
    if (dots > 1) {
      const n = Number(cleaned.replace(/\./g, ''));
      return Number.isFinite(n) ? n : 0;
    }
    if (dots === 1) {
      const [, decimals] = cleaned.split('.');
      if (decimals.length === 3) {
        // probablemente miles sin decimales: "1.234"
        const n = Number(cleaned.replace(/\./g, ''));
        return Number.isFinite(n) ? n : 0;
      }
    }
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }

  /** Formatea un Number como moneda LATAM con separadores y decimales apropiados. */
  function formatCurrency(value, currencyCode) {
    const cfg = CURRENCIES[currencyCode] || CURRENCIES.ARS;
    const safe = Number.isFinite(value) ? value : 0;
    // Uso Intl.NumberFormat para decimales y miles; prefijeo el simbolo local
    const formatter = new Intl.NumberFormat('es-AR', {
      minimumFractionDigits: cfg.decimals,
      maximumFractionDigits: cfg.decimals,
    });
    return `${cfg.symbol}${formatter.format(safe)}`;
  }

  /** Formatea una fecha en "hoy 14:32" o "18/4 14:32". */
  function formatTimestamp(ts) {
    const d = new Date(ts);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    if (sameDay) return `Hoy ${hh}:${mm}`;
    const day = d.getDate();
    const month = d.getMonth() + 1;
    return `${day}/${month} ${hh}:${mm}`;
  }

  /* ============ 5. DOM REFS ============ */
  const $ = (sel) => document.querySelector(sel);
  const els = {
    amount: $('#amount'),
    currency: $('#currency'),
    currencySymbol: $('#currencySymbol'),
    customTip: $('#customTip'),
    people: $('#people'),
    peopleMinus: $('#peopleMinus'),
    peoplePlus: $('#peoplePlus'),
    chips: document.querySelectorAll('.chip[data-tip]'),
    tipTotal: $('#tipTotal'),
    grandTotal: $('#grandTotal'),
    tipPerPerson: $('#tipPerPerson'),
    totalPerPerson: $('#totalPerPerson'),
    saveBtn: $('#saveBtn'),
    resetBtn: $('#resetBtn'),
    historyList: $('#historyList'),
    historyEmpty: $('#historyEmpty'),
    clearHistoryBtn: $('#clearHistoryBtn'),
    themeToggle: $('#themeToggle'),
    toast: $('#toast'),
    errAmount: $('#amountError'),
    errPeople: $('#peopleError'),
    errTip: $('#tipError'),
    form: $('#calcForm'),
  };

  /* ============ 6. VALIDATION ============ */
  function validate() {
    const errors = { amount: '', people: '', tip: '' };

    if (state.amount <= 0) {
      errors.amount = state.amount < 0
        ? 'El monto no puede ser negativo.'
        : ''; // vacio: no lo mostramos como error mientras el user no intente calcular
    }

    if (!Number.isFinite(state.people) || state.people < 1) {
      errors.people = 'Debe haber al menos 1 persona.';
    }
    if (state.people > 999) {
      errors.people = 'Maximo 999 personas.';
    }

    if (state.tipPercent < 0 || state.tipPercent > 100 || !Number.isFinite(state.tipPercent)) {
      errors.tip = 'La propina debe estar entre 0 y 100%.';
    }

    state.errors = errors;
    return !errors.amount && !errors.people && !errors.tip;
  }

  function renderErrors() {
    const map = [
      [els.errAmount, state.errors.amount, els.amount?.closest('.field')],
      [els.errPeople, state.errors.people, els.people?.closest('.field')],
      [els.errTip,    state.errors.tip,    els.customTip?.closest('.field')],
    ];
    map.forEach(([node, msg, fieldWrap]) => {
      if (!node) return;
      node.textContent = msg;
      node.classList.toggle('is-visible', Boolean(msg));
      if (fieldWrap) fieldWrap.classList.toggle('has-error', Boolean(msg));
    });
  }

  /* ============ 7. CALCULATION ============ */
  function calculate() {
    const amount = Math.max(0, state.amount);
    const tipPct = Math.max(0, Math.min(100, state.tipPercent));
    const people = Math.max(1, Math.floor(state.people || 1));

    const tipTotal = amount * (tipPct / 100);
    const grandTotal = amount + tipTotal;
    const tipPerPerson = tipTotal / people;
    const totalPerPerson = grandTotal / people;

    return { tipTotal, grandTotal, tipPerPerson, totalPerPerson };
  }

  /* ============ 8. RENDER ============ */
  function animateValue(el, newText) {
    if (!el) return;
    if (el.textContent === newText) return;
    el.classList.add('is-updating');
    el.textContent = newText;
    // Quitar la clase luego de la transicion
    setTimeout(() => el.classList.remove('is-updating'), 260);
  }

  function render() {
    const valid = validate();
    renderErrors();

    const { tipTotal, grandTotal, tipPerPerson, totalPerPerson } = calculate();
    const cur = state.currency;

    animateValue(els.tipTotal,       formatCurrency(tipTotal, cur));
    animateValue(els.grandTotal,     formatCurrency(grandTotal, cur));
    animateValue(els.tipPerPerson,   formatCurrency(tipPerPerson, cur));
    animateValue(els.totalPerPerson, formatCurrency(totalPerPerson, cur));

    // Simbolo de moneda
    const cfg = CURRENCIES[cur] || CURRENCIES.ARS;
    if (els.currencySymbol) els.currencySymbol.textContent = cfg.symbol;

    // Estado visual chips
    els.chips.forEach((chip) => {
      const pct = Number(chip.dataset.tip);
      const selected = !state.isCustomTip && pct === state.tipPercent;
      chip.classList.toggle('is-selected', selected);
      chip.setAttribute('aria-checked', selected ? 'true' : 'false');
    });

    // Save habilitado solo si es valido y tiene monto
    if (els.saveBtn) els.saveBtn.disabled = !valid || state.amount <= 0;

    return valid;
  }

  /* ============ 9. HISTORY ============ */
  function loadHistory() {
    const items = storage.get(HISTORY_KEY, []);
    return Array.isArray(items) ? items.slice(0, HISTORY_MAX) : [];
  }
  function saveHistory(items) {
    storage.set(HISTORY_KEY, items.slice(0, HISTORY_MAX));
  }
  function addToHistory() {
    if (state.amount <= 0) return;
    const { grandTotal, totalPerPerson } = calculate();
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ts: Date.now(),
      amount: state.amount,
      tipPercent: state.tipPercent,
      people: state.people,
      currency: state.currency,
      grandTotal,
      totalPerPerson,
    };
    const current = loadHistory();
    // Evitar duplicado inmediato (mismos valores que el ultimo)
    const last = current[0];
    if (
      last &&
      last.amount === entry.amount &&
      last.tipPercent === entry.tipPercent &&
      last.people === entry.people &&
      last.currency === entry.currency
    ) {
      return;
    }
    const next = [entry, ...current].slice(0, HISTORY_MAX);
    saveHistory(next);
    renderHistory();
  }
  function removeFromHistory(id) {
    const next = loadHistory().filter((x) => x.id !== id);
    saveHistory(next);
    renderHistory();
  }
  function restoreFromHistory(id) {
    const item = loadHistory().find((x) => x.id === id);
    if (!item) return;
    state.amount = item.amount;
    state.tipPercent = item.tipPercent;
    state.people = item.people;
    state.currency = item.currency;
    state.isCustomTip = !PRESETS.includes(item.tipPercent);

    // Reflejar en inputs
    els.amount.value = formatAmountForInput(item.amount, item.currency);
    els.currency.value = item.currency;
    els.people.value = String(item.people);
    els.customTip.value = state.isCustomTip ? String(item.tipPercent) : '';

    render();
    showToast('Cuenta restaurada');
  }

  function formatAmountForInput(value, currencyCode) {
    const cfg = CURRENCIES[currencyCode] || CURRENCIES.ARS;
    const formatter = new Intl.NumberFormat('es-AR', {
      minimumFractionDigits: cfg.decimals,
      maximumFractionDigits: cfg.decimals,
    });
    return formatter.format(value);
  }

  function renderHistory() {
    const items = loadHistory();
    els.historyList.innerHTML = '';

    if (items.length === 0) {
      els.historyEmpty.hidden = false;
      els.clearHistoryBtn.hidden = true;
      return;
    }
    els.historyEmpty.hidden = true;
    els.clearHistoryBtn.hidden = false;

    const frag = document.createDocumentFragment();
    items.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'history-item';
      li.dataset.id = item.id;

      li.innerHTML = `
        <div class="history-item-main">
          <span class="history-item-total">${formatCurrency(item.grandTotal, item.currency)}</span>
          <span class="history-item-meta">${formatTimestamp(item.ts)} · ${item.people} ${item.people === 1 ? 'persona' : 'personas'} · ${item.tipPercent}%</span>
        </div>
        <button type="button" class="history-item-action" data-action="restore">Restaurar</button>
        <button type="button" class="history-item-remove" data-action="remove" aria-label="Eliminar esta cuenta">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      `;
      frag.appendChild(li);
    });
    els.historyList.appendChild(frag);
  }

  /* ============ 10. THEME ============ */
  function applyTheme(mode) {
    const safe = mode === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', safe);
    els.themeToggle?.setAttribute('aria-pressed', safe === 'dark' ? 'true' : 'false');
    const prefs = storage.get(PREFS_KEY, {});
    storage.set(PREFS_KEY, { ...prefs, theme: safe });
  }
  function initTheme() {
    const prefs = storage.get(PREFS_KEY, {});
    if (prefs.theme) {
      applyTheme(prefs.theme);
      return;
    }
    const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    applyTheme(prefersDark ? 'dark' : 'light');
  }

  /* ============ TOAST ============ */
  let toastTimer = null;
  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.hidden = false;
    requestAnimationFrame(() => els.toast.classList.add('is-visible'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('is-visible');
      setTimeout(() => { els.toast.hidden = true; }, 200);
    }, 1800);
  }

  /* ============ 11. EVENTS ============ */
  function bindEvents() {
    // Monto: parseo en vivo
    els.amount.addEventListener('input', (e) => {
      // Permitimos que el user escriba; parseamos sin alterar el input
      state.amount = parseAmount(e.target.value);
      render();
    });
    els.amount.addEventListener('blur', (e) => {
      // Al perder foco, reformateamos a moneda local si hay valor
      if (state.amount > 0) {
        e.target.value = formatAmountForInput(state.amount, state.currency);
      }
    });

    // Moneda
    els.currency.addEventListener('change', (e) => {
      state.currency = e.target.value;
      if (state.amount > 0) {
        els.amount.value = formatAmountForInput(state.amount, state.currency);
      }
      const prefs = storage.get(PREFS_KEY, {});
      storage.set(PREFS_KEY, { ...prefs, currency: state.currency });
      render();
    });

    // Chips preset
    els.chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        state.tipPercent = Number(chip.dataset.tip);
        state.isCustomTip = false;
        els.customTip.value = '';
        render();
      });
    });

    // Custom tip
    els.customTip.addEventListener('input', (e) => {
      const raw = e.target.value;
      if (raw === '') {
        state.isCustomTip = false;
        state.tipPercent = 15;
        render();
        return;
      }
      const n = Number(raw);
      state.isCustomTip = true;
      state.tipPercent = Number.isFinite(n) ? n : NaN;
      render();
    });

    // People input
    els.people.addEventListener('input', (e) => {
      const n = parseInt(e.target.value, 10);
      state.people = Number.isFinite(n) ? n : 1;
      render();
    });
    els.people.addEventListener('blur', (e) => {
      if (!Number.isFinite(state.people) || state.people < 1) {
        state.people = 1;
        e.target.value = '1';
        render();
      }
    });

    // Stepper buttons
    const bumpPeople = (delta) => {
      const next = Math.max(1, Math.min(999, (state.people || 1) + delta));
      state.people = next;
      els.people.value = String(next);
      render();
    };
    els.peopleMinus.addEventListener('click', () => bumpPeople(-1));
    els.peoplePlus.addEventListener('click', () => bumpPeople(1));

    // Keyboard shortcuts en el input de personas
    els.people.addEventListener('keydown', (e) => {
      if (e.key === '+') { e.preventDefault(); bumpPeople(1); }
      else if (e.key === '-') { e.preventDefault(); bumpPeople(-1); }
    });

    // Reset
    els.resetBtn.addEventListener('click', () => resetAll());

    // Save
    els.saveBtn.addEventListener('click', () => {
      if (!validate() || state.amount <= 0) {
        showToast('Revisa los campos antes de guardar');
        return;
      }
      addToHistory();
      showToast('Guardada en historial');
    });

    // History delegation
    els.historyList.addEventListener('click', (e) => {
      const target = e.target.closest('[data-action]');
      if (!target) return;
      const li = target.closest('.history-item');
      if (!li) return;
      const id = li.dataset.id;
      if (target.dataset.action === 'restore') restoreFromHistory(id);
      else if (target.dataset.action === 'remove') removeFromHistory(id);
    });

    els.clearHistoryBtn.addEventListener('click', () => {
      storage.remove(HISTORY_KEY);
      renderHistory();
      showToast('Historial vacio');
    });

    // Theme
    els.themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') || 'light';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });

    // Global shortcuts
    document.addEventListener('keydown', (e) => {
      // Esc: limpiar todo (solo si no estoy editando un select)
      if (e.key === 'Escape') {
        resetAll();
        return;
      }
      // Enter en chip enfocado ya funciona nativamente por ser button
      // Navegacion rapida entre chips con flechas
      const focused = document.activeElement;
      if (focused?.classList?.contains('chip') && focused.dataset.tip) {
        const chips = Array.from(els.chips);
        const idx = chips.indexOf(focused);
        if (e.key === 'ArrowRight' && idx < chips.length - 1) {
          e.preventDefault();
          chips[idx + 1].focus();
        } else if (e.key === 'ArrowLeft' && idx > 0) {
          e.preventDefault();
          chips[idx - 1].focus();
        }
      }
    });

    // Evitar submit nativo (no tenemos action)
    els.form.addEventListener('submit', (e) => e.preventDefault());
  }

  /* ============ RESET ============ */
  function resetAll() {
    state.amount = 0;
    state.tipPercent = 15;
    state.people = 1;
    state.isCustomTip = false;

    els.amount.value = '';
    els.customTip.value = '';
    els.people.value = '1';

    // No resetear moneda ni tema ni historial
    render();
    showToast('Campos limpiados');
    els.amount.focus();
  }

  /* ============ 12. INIT ============ */
  function init() {
    initTheme();

    // Restaurar moneda guardada
    const prefs = storage.get(PREFS_KEY, {});
    if (prefs.currency && CURRENCIES[prefs.currency]) {
      state.currency = prefs.currency;
      els.currency.value = prefs.currency;
    }

    bindEvents();
    renderHistory();
    render();
  }

  // DOMContentLoaded no hace falta si usamos defer, pero por las dudas:
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
