import { CATALOG, CORE_TRANSITIONS, RYDBERG_QC_TRANSITIONS, RYDBERG_SERIES_TRANSITIONS, getLevelRecord, getTransitionRecord } from '../data/catalog.js';
import { channelKey, computeCGChannels, getFs } from '../physics/angular.js';

const transitions = new Map([...CORE_TRANSITIONS, ...RYDBERG_QC_TRANSITIONS, ...RYDBERG_SERIES_TRANSITIONS]
  .map(transition => [transition.id, transition]));
const payloadKey = 'calculation';
const maxConfigLength = 50000;

function resolveSelection(saved) {
  const transition = transitions.get(saved?.transitionId);
  if (!transition) throw Error('当前版本未收录该跃迁。');
  const { lowerLevelId, upperLevelId } = getTransitionRecord(transition.id);
  const J_lower = getLevelRecord(lowerLevelId).attributes.J;
  const J_upper = transition.upperJ ?? getLevelRecord(upperLevelId).attributes.J;
  const { F_lower, F_upper, pol, key, levelId = null } = saved;
  if (!getFs(J_lower).includes(F_lower) || !getFs(J_upper).includes(F_upper) ||
      (transition.Fp !== undefined && transition.Fp !== F_upper) || !['pi', 'sigmap', 'sigmam'].includes(pol)) {
    throw Error('超精细分支或偏振与当前数据不匹配。');
  }
  if (levelId !== null && !CATALOG.levels.coreLevelIds.includes(levelId)) throw Error('当前版本未收录该能级。');
  const q = {pi:0, sigmap:1, sigmam:-1}[pol];
  const selectedChannel = key === null ? null : computeCGChannels({transition, J_lower, J_upper, dReduced:transition.d_num || 0})
    .find(channel => channelKey(channel) === key && channel.F === F_lower && channel.Fp === F_upper && channel.q === q && Math.abs(channel.matEl) > 0);
  if (key !== null && !selectedChannel) throw Error('当前版本未收录该 mF 通道。');
  return { transition, F_lower, F_upper, pol, selectedChannel, toolLevelId:levelId };
}

export function initCalculationToolRecords({host, calculator, tool, versions, inputs, render, getResult}) {
  const fieldById = Object.fromEntries(inputs.map(input => [input.dataset.parameter, input]));
  const toolbar = host.querySelector('[data-tool-records]');
  toolbar.innerHTML = `<div class="calculation-toolbar">
      <button type="button" data-record-action="link">复制工作点链接</button>
      <button type="button" data-record-action="cite">复制数据引用</button>
      <button type="button" data-record-action="export">导出计算配置</button>
      <button type="button" data-record-action="import">打开保存的记录</button>
      <input type="file" accept="application/json,.json" hidden>
    </div>
    <p role="status" data-tool-status></p>
    <textarea rows="3" readonly hidden aria-label="待手动复制的链接或数据引用"></textarea>
    <details data-tool-snapshot hidden>
      <summary>保存时的只读快照</summary>
      <dl></dl>
      <button type="button" data-record-action="recompute">用当前版本重算</button>
    </details>`;
  const status = toolbar.querySelector('[data-tool-status]');
  const clipboard = toolbar.querySelector('textarea');
  const file = toolbar.querySelector('input[type="file"]');
  const snapshot = toolbar.querySelector('details');
  let saved;

  function validate(text) {
    if (typeof text !== 'string' || text.length > maxConfigLength) throw Error('计算配置太长。');
    const record = JSON.parse(text);
    if (record?.schemaVersion !== 1 || record.tool !== tool || !record.parameters || !record.versions) {
      throw Error('文件或链接需要对应本工具的计算配置。');
    }
    for (const [id, input] of Object.entries(fieldById)) {
      const number = record.parameters[id];
      if (!Number.isFinite(number) || (input.min !== '' && number < Number(input.min)) || (input.max !== '' && number > Number(input.max))) {
        throw Error('配置中的计算参数超出有效范围。');
      }
    }
    return { record, selection:resolveSelection(record.selection) };
  }

  function currentRecord() {
    const { transition, selectedChannel, F_lower, F_upper, pol, toolLevelId } = calculator.getState();
    if (!transition || inputs.some(input => !input.checkValidity() || !Number.isFinite(input.valueAsNumber))) {
      throw Error('请选择跃迁并填写有效的参数。');
    }
    const result = getResult();
    return {
      schemaVersion:1, tool, versions,
      selection:{ transitionId:transition.id, F_lower, F_upper, pol, key:selectedChannel ? channelKey(selectedChannel) : null, levelId:toolLevelId ?? null },
      parameters:Object.fromEntries(Object.entries(fieldById).map(([id, input]) => [id, input.valueAsNumber])),
      snapshot:result.snapshot, citations:result.citations,
    };
  }

  function display(record) {
    const values = snapshot.querySelector('dl');
    const lines = Array.isArray(record.snapshot) ? record.snapshot.filter(row =>
      typeof row?.label === 'string' && typeof row?.value === 'string') : [];
    values.replaceChildren();
    for (const {label, value} of [{label:'跃迁', value:record.selection.transitionId}, ...lines]) {
      const name = document.createElement('dt'), detail = document.createElement('dd');
      name.textContent = label;
      detail.textContent = value;
      values.append(name, detail);
    }
    snapshot.hidden = false;
    snapshot.open = true;
  }

  function recompute({record, selection}) {
    for (const [id, input] of Object.entries(fieldById)) input.value = record.parameters[id];
    calculator.restore(selection);
    calculator.patchInputs({toolLevelId:selection.toolLevelId});
    render();
    const changed = Object.keys(versions).some(key => versions[key] !== record.versions[key]);
    status.textContent = changed ? '版本有变动，已按当前数据与公式重算。' : '已使用当前版本重算。';
  }

  async function copy(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = `已复制${label}。`;
    } catch {
      clipboard.value = text;
      clipboard.hidden = false;
      clipboard.focus();
      clipboard.select();
      status.textContent = `请手动复制已选中的${label}。`;
    }
  }

  toolbar.addEventListener('click', async event => {
    const action = event.target.closest('button')?.dataset.recordAction;
    if (!action) return;
    try {
      clipboard.hidden = true;
      if (action === 'import') { file.click(); return; }
      if (action === 'recompute') { recompute(saved); return; }
      const record = currentRecord();
      if (action === 'cite') {
        await copy([`¹⁷¹Yb 原子物理数据库，${host.querySelector('h2').textContent}，${record.selection.transitionId}`,
          `数据版本 ${versions.datasetVersion} · 公式版本 ${versions.formulaVersion}`, ...record.citations].join('\n'), '数据引用');
      } else if (action === 'link') {
        const url = new URL(location.href);
        const {snapshot: _snapshot, citations: _citations, ...config} = record;
        url.searchParams.set(payloadKey, JSON.stringify(config));
        url.hash = host.id;
        await copy(url.href, '工作点链接');
      } else if (action === 'export') {
        const text = JSON.stringify(record, null, 2) + '\n';
        saved = validate(text);
        display(saved.record);
        const url = URL.createObjectURL(new Blob([text], {type:'application/json'}));
        const download = document.createElement('a');
        download.href = url;
        download.download = `171yb-${record.selection.transitionId}-${tool}.json`;
        download.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        status.textContent = '已导出计算配置和当前快照。';
      }
    } catch (error) {
      status.textContent = error.message;
    }
  });

  file.addEventListener('change', async () => {
    try {
      const selected = file.files[0];
      if (!selected) return;
      if (selected.size > maxConfigLength) throw Error('计算配置太长。');
      saved = validate(await selected.text());
      display(saved.record);
      status.textContent = '已打开保存时的快照。';
    } catch (error) {
      status.textContent = `无法打开记录。${error.message}`;
    } finally {
      file.value = '';
    }
  });

  const query = new URL(location.href).searchParams.get(payloadKey);
  if (query && location.hash === `#${host.id}`) {
    try { recompute(validate(query)); }
    catch (error) { status.textContent = `无法恢复工作点。${error.message}`; }
  }
}
