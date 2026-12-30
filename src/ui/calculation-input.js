const bindings = new WeakMap();
const convertsToZero = (value, converted) => converted === 0 && value !== 0;

function readNumber(input) {
  const value = input.valueAsNumber;
  return input.validity.badInput || value === 0 && /[1-9]/.test(input.value.split(/[eE]/, 1)[0]) ? NaN : value;
}

export function bindCalculationUnit(input, select) {
  if (!select) return;
  const min = input.min === '' ? -Infinity : Number(input.min);
  const max = input.max === '' ? Infinity : Number(input.max);
  const factors = new Map([...select.options].map(option => [option.value, Number(option.dataset.factor)]));
  let unit = select.value;
  let raw, canonical;

  function read() {
    if (input.value !== raw) {
      raw = input.value;
      const value = readNumber(input);
      canonical = value * factors.get(unit);
      if (convertsToZero(value, canonical)) canonical = NaN;
    }
    return input.validity.badInput ? NaN : canonical;
  }

  function write(value, nextUnit = unit) {
    unit = select.value = nextUnit;
    const factor = factors.get(unit);
    input.min = Number.isFinite(min) ? String(min / factor) : '';
    input.max = Number.isFinite(max) ? String(max / factor) : '';
    input.value = raw = value === null ? '' : String(value / factor);
    canonical = value ?? NaN;
  }

  select.addEventListener('change', () => {
    const value = read();
    const target = select.value;
    const displayed = value / factors.get(target);
    if (input.value !== '' && !Number.isFinite(value) ||
        Number.isFinite(value) && (!Number.isFinite(displayed) || convertsToZero(value, displayed)) ||
        input.validity.badInput) {
      select.value = unit;
      return;
    }
    write(Number.isFinite(value) ? value : null, target);
  });
  bindings.set(input, { read, write, min, max, select, factors });
}

export function calculationInputValue(input) {
  return bindings.get(input)?.read() ?? readNumber(input);
}

export function validCalculationInput(input, value, unit = calculationUnit(input)?.value) {
  const binding = bindings.get(input);
  const min = binding?.min ?? (input.min === '' ? -Infinity : Number(input.min));
  const max = binding?.max ?? (input.max === '' ? Infinity : Number(input.max));
  if (value === null) return !input.required;
  if (!Number.isFinite(value) || value < min || value > max) return false;
  const displayed = value / (binding?.factors.get(unit) ?? 1);
  return Number.isFinite(displayed) && !convertsToZero(value, displayed);
}

export function calculationUnit(input) {
  return bindings.get(input)?.select;
}

export function restoreCalculationInput(input, value) {
  const binding = bindings.get(input);
  if (binding) binding.write(value, binding.select.value);
  else input.value = value ?? '';
}

export function calculationInputKey(inputs) {
  return inputs.map(input => [input.value, input.validity.badInput, calculationUnit(input)?.value]);
}

export function showCalculationFeedback(feedback, fields) {
  const messages = [];
  for (const [input, error] of fields) {
    if (error) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', feedback.id);
      if (!messages.includes(error)) messages.push(error);
    } else {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
  }
  feedback.textContent = messages.join(' ');
  feedback.hidden = !messages.length;
}
