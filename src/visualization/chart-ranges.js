import { isNumericEditPending } from '../components/numeric-edit.js';

/** Parse an optional display-axis maximum; this does not alter calculator inputs. */
export function parseAxisMaximum(raw, { minimum = 0, maximum = 1e12 } = {}) {
  const text = String(raw).trim();
  if (text === '') return null;
  const value = Number(text);
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum) || maximum <= minimum
      || !Number.isFinite(value) || value < 1e-12 || value <= minimum || value > maximum) {
    throw new RangeError(`图轴上限必须大于 ${minimum}，并在 1e-12 至 ${maximum} 的显示范围内。`);
  }
  return value;
}

/** Canvas scales require a finite, increasing interval and a finite span. */
export function hasFiniteRange(minimum, maximum) {
  return Number.isFinite(minimum) && Number.isFinite(maximum)
    && maximum > minimum && Number.isFinite(maximum - minimum);
}

/** Submit endpoint edits once, including browsers that emit change during blur. */
export function bindAxisMaximumInput(input,{commit,sync}={}) {
  let submitting=false;
  const change=()=>{if(!submitting)commit?.();};
  const blur=()=>{if(!submitting)sync?.();};
  const keydown=event=>{
    if(event.key!=='Enter')return;
    event.preventDefault();submitting=true;
    try{if(!isNumericEditPending(input))commit?.();input.blur();}
    finally{submitting=false;sync?.();}
  };
  input.addEventListener('change',change);
  input.addEventListener('blur',blur);
  input.addEventListener('keydown',keydown);
  return Object.freeze({destroy(){
    input.removeEventListener('change',change);
    input.removeEventListener('blur',blur);
    input.removeEventListener('keydown',keydown);
  }});
}

/** Round up to a 1, 2 or 5 multiple of a power of ten. */
export function niceAxisMaximum(value) {
  if (!Number.isFinite(value) || value <= 0) return value;
  const order = 10 ** Math.floor(Math.log10(value));
  if (!order) return value;
  const mantissa = value / order;
  const rounded = (mantissa <= 1 ? 1 : mantissa <= 2 ? 2 : mantissa <= 5 ? 5 : 10) * order;
  return Number.isFinite(rounded) ? rounded : value;
}

export function linearChartTicks(minimum, maximum, length, spacing) {
  if (!hasFiniteRange(minimum, maximum)) return [];
  const count = Math.max(2, Math.min(6, Math.floor(length / spacing)));
  const step = niceAxisMaximum((maximum - minimum) / count);
  if (!(step > 0)) return minimum === 0 ? [0] : [];
  const first = Math.ceil(minimum / step - 1e-12) * step;
  const ticks = [];
  for (let index = 0; index <= count + 1; index++) {
    const tick = Number((first + index * step).toPrecision(14));
    if (tick >= maximum) break;
    if (tick >= minimum && tick !== ticks.at(-1)) ticks.push(tick);
  }
  return ticks;
}

export function formatChartTick(value) {
  if (!Number.isFinite(value)) return '—';
  const scale = Math.abs(value) >= 1e6 ? 1e6 : Math.abs(value) >= 1e3 ? 1e3 : 1;
  return String(Number((value / scale).toPrecision(4))) + (scale === 1e6 ? 'M' : scale === 1e3 ? 'k' : '');
}
