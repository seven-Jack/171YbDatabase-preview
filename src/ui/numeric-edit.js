const selector = 'input[type="number"], input[data-numeric-entry]';
const pending = new WeakSet();
const marker = 'data-numeric-replace';

export function isNumericEditPending(input) {
  return pending.has(input);
}

function editable(input) {
  return input?.matches?.(selector) && !input.matches(':disabled, [readonly]');
}

// Hide and select the original text. The browser replaces it on genuine input,
// while any readers of value, validity or form data still see the original.
export function initNumericEditing(doc) {
  let active;
  let original;
  let tabbing = false;

  function reveal(input) {
    pending.delete(input);
    input.removeAttribute(marker);
  }

  function begin(input) {
    if (active) reveal(active);
    active = input;
    original = input.value;
    pending.add(input);
    if (original !== '' || input.validity.badInput) {
      input.setAttribute(marker, '');
      input.select();
    }
  }

  doc.addEventListener('focusin', event => {
    if (active && active !== event.target) {
      reveal(active);
      active = null;
    }
    if (tabbing && editable(event.target)) begin(event.target);
  }, true);

  doc.addEventListener('click', event => {
    const input = event.target;
    if (!event.isTrusted || !editable(input) || doc.activeElement !== input) return;
    if (active !== input) begin(input);
    else if (pending.has(input) && input.hasAttribute(marker)) input.select();
  }, true);

  doc.addEventListener('beforeinput', event => {
    const input = event.target;
    if (input !== active || !pending.has(input)) return;
    if (input.value !== original) reveal(input);
    else if (/^(insert|delete)/.test(event.inputType)) input.select();
  }, true);

  doc.addEventListener('input', event => {
    const input = event.target;
    if (!editable(input)) return;
    if (doc.activeElement === input) active = input;
    reveal(input);
  }, true);

  // A direct value assignment can move the selection without firing input.
  doc.addEventListener('selectionchange', event => {
    if (active && event.target === active && pending.has(active) && active.value !== original) reveal(active);
  }, true);

  doc.addEventListener('focusout', event => {
    if (event.target !== active) return;
    reveal(active);
    active = null;
  }, true);

  doc.addEventListener('keydown', event => {
    if (event.key === 'Tab' && event.isTrusted) {
      tabbing = true;
      doc.defaultView.setTimeout(() => { tabbing = false; }, 0);
    }
    if (!active || event.target !== active || !pending.has(active)) return;
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Escape'].includes(event.key)) reveal(active);
    else if (event.key === 'Backspace' || event.key === 'Delete') active.select();
  }, true);
}
