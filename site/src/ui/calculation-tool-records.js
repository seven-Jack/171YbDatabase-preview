import { resolveSelection, saveSelection } from '../state/selection.js';

const maxConfigLength = 50000;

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

  function readRecord(text) {
    if (typeof text !== 'string' || text.length > maxConfigLength) throw Error('计算配置太长。');
    return JSON.parse(text);
  }

  function validate(record) {
    if (record?.schemaVersion !== 1 || record.tool !== tool || !record.parameters || !record.versions) {
      throw Error('文件或链接需要对应本工具的计算配置。');
    }
    for (const [id, input] of Object.entries(fieldById)) {
      const value = record.parameters[id];
      if (input.options) {
        if (value === undefined || [...input.options].some(option => option.value === value)) continue;
        throw Error('配置中的计算选项超出有效范围。');
      }
      if (value === null && !input.required) continue;
      if (!Number.isFinite(value) || (input.min !== '' && value < Number(input.min)) || (input.max !== '' && value > Number(input.max))) {
        throw Error('配置中的计算参数超出有效范围。');
      }
    }
    return { record, selection:resolveSelection(record.selection) };
  }

  function currentRecord() {
    const state = calculator.getState();
    if (!state.transition || inputs.some(input => !input.checkValidity())) {
      throw Error('请选择跃迁并填写有效的参数。');
    }
    const result = getResult();
    const parameters = {};
    for (const [id, input] of Object.entries(fieldById)) {
      if (input.options) {
        if (input.value !== input.options[0].value) parameters[id] = input.value;
      } else {
        parameters[id] = input.value === '' ? null : input.valueAsNumber;
      }
    }
    return {
      schemaVersion:1, tool, versions,
      selection:saveSelection(state),
      parameters,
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
    for (const [id, input] of Object.entries(fieldById)) {
      input.value = record.parameters[id] ?? input.options?.[0]?.value ?? '';
    }
    calculator.restore(selection);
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
        url.searchParams.set('calculation', JSON.stringify(config));
        url.hash = host.id;
        await copy(url.href, '工作点链接');
      } else if (action === 'export') {
        const text = JSON.stringify(record, null, 2) + '\n';
        saved = validate(record);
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
      saved = validate(readRecord(await selected.text()));
      display(saved.record);
      status.textContent = '已打开保存时的快照。';
    } catch (error) {
      status.textContent = `无法打开记录。${error.message}`;
    } finally {
      file.value = '';
    }
  });

  return Object.freeze({ tool, host, restore: record => {
    try { recompute(validate(record)); return true; }
    catch (error) { status.textContent = `无法恢复工作点。${error.message}`; return false; }
  } });
}
