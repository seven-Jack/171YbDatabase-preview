import { rydbergFLabel } from '../../catalog/rydberg-series.js';

const display = transition => [
  String(transition.nu), transition.frequency_THz.toFixed(6),
  transition.wavelength_vac_nm.toFixed(6), transition.d_num.toExponential(6)
];

export function initRydbergSelection({ transitions, calculator, draw, onDraw, setFpChooser }) {
  const form = document.getElementById('rydbergSelection');
  const nInput = document.getElementById('rydbergN');
  const nuInput = document.getElementById('rydbergNu');
  const nuChoices = document.getElementById('rydbergNuChoices');
  const inputMessage = document.getElementById('rydbergInputMessage');
  const allRows = document.getElementById('rydbergAllRows');
  const search = document.getElementById('rydbergSearch');
  const count = document.getElementById('rydbergSearchCount');
  const fullTable = document.getElementById('rydbergSeriesTable');
  const legacyContext = document.getElementById('rydbergLegacyContext');
  const byId = new Map(transitions.map(transition => [transition.id, transition]));
  const byN = Map.groupBy(transitions, transition => transition.n);
  const byF = Map.groupBy(transitions, transition => transition.Fp);
  const lookup = (n, Fp) => byN.get(n)?.find(row => row.Fp === Fp);
  let active;

  function row(transition) {
    const f = rydbergFLabel(transition.Fp);
    const label = `${transition.n}S · F′=${f}`;
    const pressed = String(active?.id === transition.id);
    return `<tr><th scope="row"><button type="button" data-rydberg-id="${transition.id}" aria-pressed="${pressed}">${label}</button></th>
      ${display(transition).map(value => `<td>${value}</td>`).join('')}</tr>`;
  }

  function renderTable() {
    const query = search.value.trim().toLowerCase();
    const n = /^\d{2,3}s?$/.test(query) ? Number.parseInt(query, 10) : NaN;
    const filtered = byN.get(n) ?? transitions.filter(transition => {
      const [, frequency, wavelength] = display(transition);
      return frequency.includes(query) || wavelength.includes(query);
    });
    allRows.innerHTML = filtered.map(row).join('');
    count.textContent = `${filtered.length} 条分支`;
  }

  function syncControls(transition) {
    if (nuChoices.dataset.fp !== String(transition.Fp)) {
      const options = byF.get(transition.Fp).map(branch => new Option(`n = ${branch.n}`, String(branch.nu)));
      nuChoices.replaceChildren(...options);
      nuChoices.dataset.fp = String(transition.Fp);
    }
    nInput.value = transition.n;
    nuInput.value = transition.nu;
    inputMessage.textContent = '';
    nuInput.removeAttribute('aria-invalid');
    nInput.removeAttribute('aria-invalid');
  }

  function show(transition) {
    if (!transition || active === transition) return;
    syncControls(transition);
    active = transition;
    for (const button of allRows.querySelectorAll('button[data-rydberg-id]')) {
      button.setAttribute('aria-pressed', String(button.dataset.rydbergId === transition.id));
    }
    // Draw the common nS level at the 2:4 weighted center of the two branches.
    const pair = byN.get(transition.n);
    const centroid = pair.reduce((sum, branch) => sum + (2 * branch.Fp + 1) * branch.upperEnergy_eV, 0) / 6;
    draw({ ...transition, upper: `6s${transition.n}s ³S₁`, upperEnergy_eV: centroid });
    onDraw?.();
  }

  function choose(transition) {
    if (!transition) return;
    if (calculator.getState().transition?.id !== transition.id) calculator.loadTransition(transition);
    else syncControls(transition);
  }

  function readControl(input, committed) {
    const fp = active.Fp;
    const branch = input === nuInput
      ? byF.get(fp).find(row => row.nu === nuInput.valueAsNumber)
      : lookup(nInput.valueAsNumber, fp);
    if (branch) {
      choose(branch);
      return branch;
    }
    const message = input === nuInput
      ? `请选择 F′=${rydbergFLabel(fp)} 下已收录的 ν。当前图谱仍为 ${active.n}S。`
      : `请输入 29 到 100 的整数。当前图谱仍为 ${active.n}S。`;
    inputMessage.textContent = committed ? message : '';
    if (committed) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
  function commitInput(input) {
    // Enter and form submit validate in place; the reader stays on the Rydberg branch.
    readControl(input, true);
  }
  for (const input of [nInput, nuInput]) {
    let edited = false;
    input.addEventListener('focus', () => {
      edited = false;
      input.removeAttribute('aria-invalid');
      inputMessage.textContent = '';
    });
    input.addEventListener('input', event => {
      if (event.isComposing) return;
      edited = true;
      readControl(input, false);
    });
    input.addEventListener('blur', () => {
      // Empty or unrecorded drafts fall back to the active branch without moving.
      if (edited && !readControl(input, false)) syncControls(active);
    });
    input.addEventListener('keydown', event => {
      if (event.isComposing) return;
      if (event.key === 'Escape') {
        syncControls(active);
        edited = false;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        if (edited) commitInput(input);
      }
    });
  }
  form.addEventListener('submit', event => {
    event.preventDefault();
    commitInput(document.activeElement === nuInput ? nuInput : nInput);
  });
  allRows.addEventListener('click', event => {
    const button = event.target.closest('button[data-rydberg-id]');
    if (button) choose(byId.get(button.dataset.rydbergId));
  });
  search.addEventListener('input', renderTable);
  fullTable.addEventListener('toggle', () => {
    if (fullTable.open && !allRows.hasChildNodes()) renderTable();
  });

  show(lookup(nInput.valueAsNumber, 1.5));
  if (fullTable.open && !allRows.hasChildNodes()) renderTable();
  setFpChooser?.(Fp => {
    if (active) choose(lookup(active.n, Fp));
  });
  const selectionId = state => state.transition?.id === 'R2'
    ? lookup(65, state.F_upper)?.id : state.transition?.id;
  let calculationTransition = calculator.getState().transition;
  calculator.onChange(state => {
    const calculationChanged = state.transition !== calculationTransition;
    calculationTransition = state.transition;
    legacyContext.hidden = calculationTransition?.id !== 'R2';
    const selected = byId.get(selectionId(state));
    if (!legacyContext.hidden && selected) {
      legacyContext.textContent = `当前 Rabi 使用旧 R2 参数，历史标度估算 λ = ${state.transition.wavelength_vac_nm} nm。本表为 R017 零场 F′=${rydbergFLabel(selected.Fp)}，λ = ${selected.wavelength_vac_nm.toFixed(6)} nm。选择表中分支可切换计算。`;
    }
    // A load or restore replaces the transition snapshot even for the same branch.
    if (calculationChanged && selected && selected === active) syncControls(selected);
    else show(selected);
  });
  return selectionId;
}
