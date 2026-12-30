export function formatLifetime(ns) {
  const val = parseFloat(ns);
  if (isNaN(val)) return String(ns);
  if (val >= 1e12) return (val / 1e12).toFixed(1) + ' s';
  if (val >= 1e9) return (val / 1e9).toFixed(1) + ' s';
  if (val >= 1e6) return (val / 1e6).toFixed(2) + ' ms';
  if (val >= 1e3) return (val / 1e3).toFixed(2) + ' µs';
  return val.toFixed(2) + ' ns';
}

export function signedScientific(value, places = 9) {
  const [mantissa, exponent] = Math.abs(value).toExponential(places).split('e');
  const superscript = exponent.replace(/[-+0-9]/g, char => ({'-':'⁻','+':'⁺'}[char] || '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(char)]));
  return `${value < 0 ? '−' : '+'}${mantissa} × 10${superscript}`;
}

export function formatMeasurementWithUncertainty({value, uncertainty, unit}) {
  if (!Number.isFinite(value)) return '未收录';
  const displayUnit = unit === 'μ_N' ? 'μN' : unit;
  const suffix = displayUnit === '%' ? '%' : displayUnit ? ` ${displayUnit}` : '';
  if (!(uncertainty > 0)) return `${value}${suffix}`;
  const [mantissa, exponent] = uncertainty.toExponential().split('e');
  const uncertaintyDecimals = mantissa.split('.')[1]?.length ?? 0;
  const places = Math.max(0, uncertaintyDecimals - Number(exponent));
  const center = value.toLocaleString('en-US',{useGrouping:false,minimumFractionDigits:places,maximumFractionDigits:places});
  return `${center}(${Math.round(uncertainty * 10 ** places)})${suffix}`;
}

export function formatEstimatedRange({value, unit, range}) {
  return `${value} ${unit}（估计范围 ${range.min}–${range.max} ${unit}）`;
}


export function dipoleSourceName(source, transitionId) {
  if (!source) return '';
  if (source.id === 'ref-01') return transitionId === 'T2' ? 'Kroeze 等 · 表 10' : 'Kroeze 等 · ¹⁷¹Yb 数据汇编';
  if (source.id === 'internal-t3-20260908') return 'T3 内部补充记录';
  return source.title || source.id;
}
