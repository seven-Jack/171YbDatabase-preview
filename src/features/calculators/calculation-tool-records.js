import { encodeSelection, resolveSelection, saveSelection } from '../../app/state/selection.js';
import { bindCalculationUnit, calculationInputValue, calculationUnit, restoreCalculationInput, validCalculationInput } from './calculation-input.js';

const maxConfigLength = 50000;

export function announceCalculationResult(host) {
  const announcement = host.querySelector('[data-tool-announcement]');
  const result = host.querySelector('[data-tool-result]');
  const key = result.querySelector('.tool-key-result');
  const status = result.querySelector('[data-tool-selection-status]');
  const reading = [...(key?.children ?? []), status].filter(Boolean)
    .map(node => node.textContent.trim().replace(/\s+/g, ' ')).join('。');
  if (announcement.textContent !== reading) announcement.textContent = reading;
}

export function initCalculationToolRecords({host, calculator, tool, versions, inputs, render, getResult, validateParameters}) {
  const units = [...host.querySelectorAll('[data-unit-for]')];
  for (const unit of units) bindCalculationUnit(inputs.find(input => input.id === unit.dataset.unitFor), unit);
  const fieldById = Object.fromEntries(inputs.map(input => [input.dataset.parameter, input]));
  const toolbar = host.querySelector('[data-tool-records]');
  toolbar.innerHTML = `<div class="calculation-toolbar">
      <button type="button" data-record-action="selection">仅分享通道</button>
      <button type="button" data-record-action="link">分享计算工作点</button>
      <details class="calculation-record-export">
        <summary>保存记录</summary>
        <div class="calculation-record-export-panel">
          <button type="button" data-record-action="export">导出计算配置</button>
          <button type="button" data-record-action="cite">复制数据引用</button>
        </div>
      </details>
      <button type="button" data-record-action="import">打开记录</button>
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
  const snapshot = toolbar.querySelector('[data-tool-snapshot]');
  const saveMenu = toolbar.querySelector('.calculation-record-export');
  let saved;
  for (const unit of units) unit.addEventListener('change', () => updateResult());
  function updateResult(...args) {
    render(...args);
    announceCalculationResult(host);
  }
  calculator.onChange(updateResult);
  host.addEventListener('input', event => {
    if (inputs.includes(event.target)) updateResult();
  });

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
      const unit = input.options ? input : calculationUnit(input);
      const unitValue = input.options ? value : unit && record.parameters[unit.dataset.parameter];
      if (unit && unitValue !== undefined && ![...unit.options].some(option => option.value === unitValue)) {
        throw Error('配置中的计算选项超出有效范围。');
      }
      if (!input.options && !validCalculationInput(input, value, unitValue ?? unit?.options[0].value)) {
        throw Error('配置中的计算参数超出有效范围。');
      }
    }
    const selection = resolveSelection(record.selection);
    validateParameters?.(record.parameters, selection);
    return { record, selection };
  }

  function currentRecord(state) {
    const parameters = {};
    for (const [id, input] of Object.entries(fieldById)) {
      if (input.options) {
        if (!input.disabled && input.value !== input.options[0].value) parameters[id] = input.value;
      } else {
        const unit = calculationUnit(input);
        if (unit && unit.value !== unit.options[0].value) parameters[unit.dataset.parameter] = unit.value;
        if (input.disabled) parameters[id] = Number(input.defaultValue);
        else parameters[id] = input.value === '' && !input.validity.badInput ? null : calculationInputValue(input);
      }
    }
    const config = {schemaVersion:1, tool, versions, selection:saveSelection(state), parameters};
    validate(config);
    return {...config, ...getResult()};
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
      if (input.options) {
        input.value = record.parameters[id] ?? input.options[0].value;
      } else {
        const unit = calculationUnit(input);
        if (unit) unit.value = record.parameters[unit.dataset.parameter] ?? unit.options[0].value;
        restoreCalculationInput(input, record.parameters[id]);
      }
    }
    calculator.restore(selection);
    updateResult();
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
      const state = calculator.getState();
      if (!state.transition || state.selectionIssue) throw Error('请先选择当前版本中可用的跃迁与通道。');
      const url = new URL(location.href);
      url.hash = host.id;
      url.searchParams.set('selection', encodeSelection(state));
      if (action === 'selection') {
        if (!state.selectedChannel) throw Error('请先选择 mF 通道。');
        url.searchParams.delete('calculation');
        await copy(url.href, '通道链接');
        return;
      }
      const record = currentRecord(state);
      if (action === 'cite') {
        await copy([`¹⁷¹Yb 原子物理数据库，${host.querySelector('h2').textContent}，${record.selection.transitionId}`,
          `数据版本 ${versions.datasetVersion} · 公式版本 ${versions.formulaVersion}`, ...record.citations].join('\n'), '数据引用');
      } else if (action === 'link') {
        const {snapshot: _snapshot, citations: _citations, ...config} = record;
        url.searchParams.set('calculation', JSON.stringify(config));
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
      if (clipboard.hidden && saveMenu.open) {
        saveMenu.open = false;
        saveMenu.querySelector('summary').focus({preventScroll:true});
      }
    } catch (error) { status.textContent = error.message; }
  });
  document.addEventListener('click', event => {
    if (!saveMenu.contains(event.target)) saveMenu.open = false;
  });
  saveMenu.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !saveMenu.open) return;
    event.preventDefault();
    saveMenu.open = false;
    saveMenu.querySelector('summary').focus({preventScroll:true});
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
