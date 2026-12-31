import { channelKey } from '../../physics/angular.js';
import { CATALOG, CORE_TRANSITIONS, RYDBERG_QC_TRANSITIONS, RYDBERG_SERIES_TRANSITIONS, getDipoleQuantity, getLevelRecord, getRydbergPair, getTransitionRecord } from '../../catalog/catalog.js';
import { getRecordAdoption } from '../references/record-adoption.js';
import { selectionTransitions } from '../../app/state/selection.js';
import { escapeHTML, rabiChannelSelection } from '../references/source-panel.js';
import { renderCompactTooltip } from '../../components/compact-tooltip.js';
import { formatZeroFieldOffset, getTransitionWavelength, wavelengthLabel } from '../atlas/transition-wavelength.js';

const fraction=value=>Number.isFinite(value)?String(value%1===0?value:`${value*2}/2`):'—';
const magnetic=value=>Number.isFinite(value)?`${value<0?'−':value>0?'+':''}${fraction(Math.abs(value))}`:'—';
const polarization={pi:'π',sigmap:'σ⁺',sigmam:'σ⁻'};
const number=value=>Number.isFinite(value)?String(Number(value.toPrecision(6))):'—';
const stateLabel=(channel,upper=false)=>`F${upper?'′':''}=${fraction(channel[upper?'Fp':'F'])}, mF${upper?'′':''}=${magnetic(channel[upper?'mp':'m'])}`;

export function formatChannelLabel(channel, pol) {
  return `${stateLabel(channel)} → ${stateLabel(channel,true)} · ${polarization[pol] || '—'}`;
}

function channelOptions(calculator) {
  return calculator.channels().filter(item => Math.abs(item.matEl) > 0).map(item =>
    new Option(formatChannelLabel(item, item.q === 0 ? 'pi' : item.q === 1 ? 'sigmap' : 'sigmam'), channelKey(item)));
}

function groupedToolChannels(calculator, state, rabi) {
  const { F_lower, F_upper, pol, selectionIssue } = state;
  const inPair = item => item.F === F_lower && item.Fp === F_upper;
  const polFor = q => q === 0 ? 'pi' : q === 1 ? 'sigmap' : 'sigmam';
  const priority = item => (inPair(item) ? 0 : 2) + (polFor(item.q) === pol ? 0 : 1);
  const channels = calculator.channels()
    .filter(item => Math.abs(item.matEl) > 0 &&
      (rabi || selectionIssue?.status !== 'forbidden' || inPair(item)))
    .sort(rabi ? (a,b) => a.Fp-b.Fp : (a,b) => priority(a)-priority(b) || a.Fp-b.Fp || b.q-a.q);
  const groups = Map.groupBy(channels, item => {
    const label = `F′=${fraction(item.Fp)}`;
    return rabi ? label : `${label} · ${polarization[polFor(item.q)]}`;
  });
  return [...groups].map(([label, items]) => {
    const group = document.createElement('optgroup');
    group.label = label;
    group.append(...items.map(item => new Option(formatChannelLabel(item, polFor(item.q)), channelKey(item))));
    return group;
  });
}

function toolTransitionLabel(row, aggregateNS = false) {
  if (row.n !== undefined) return `R${row.n} · ${row.lower} → ${aggregateNS ? `${row.n}S` : row.upper}`;
  const legacyNS = row.upper.match(/^(\d+)[¹³]S/);
  if (legacyNS) return `R${legacyNS[1]} · ${row.lower} → ${legacyNS[1]}S · 历史 ${row.id}`;
  return `${row.id} · ${row.lower} → ${row.upper}`;
}

function transitionGroup(label, rows) {
  const group = document.createElement('optgroup');
  group.label = label;
  group.append(...rows.map(row => new Option(`${row.id} · ${row.lower} → ${row.upper}`, row.id)));
  return group;
}

function initToolLevelPicker(context, calculator) {
  const host = context.querySelector('[data-tool-level-picker]');
  const picker = host.querySelector('select');
  const coreIds = new Set(CATALOG.levels.coreLevelIds);
  let optionKey;
  function sync(state = calculator.getState()) {
    const active = context.closest('#secZeeman') ?? context.parentElement.querySelector(':scope > #secLifetimeTool:not([hidden])');
    host.hidden = !active || toolTransitionUnavailable(state);
    if (host.hidden) return;
    const { lowerLevelId, upperLevelId } = getTransitionRecord(state.transition.id);
    const ids = [...new Set([lowerLevelId, upperLevelId, state.toolLevelId])].filter(id => coreIds.has(id));
    const key = JSON.stringify([active.id, lowerLevelId, upperLevelId, ids]);
    if (key !== optionKey) {
      optionKey = key;
      const label = active.id === 'secZeeman' ? '跃迁两端' : '跃迁上能级';
      picker.replaceChildren(new Option(label, ''), ...ids.map(id => {
        const { config, term } = getLevelRecord(id).attributes;
        const position = id === lowerLevelId ? ' · 下能级' : id === upperLevelId ? ' · 上能级' : ' · 图谱所选';
        return new Option(`${config} ${term}${position}`, id);
      }));
    }
    picker.value = state.toolLevelId ?? '';
  }
  picker.addEventListener('change', () => calculator.patchInputs({toolLevelId:picker.value || null}));
  context.addEventListener('docs-tool-change', () => sync());
  calculator.onChange(sync);
}

function initCalculationTransitionPicker(picker, calculator) {
  const trigger = picker.querySelector('#rabiTransition');
  const text = picker.querySelector('#rabiTransitionText');
  const panel = picker.querySelector('#rabiTransitionOptions');
  const nInput = panel.querySelector('#rabiRydbergN');
  const status = panel.querySelector('#rabiRydbergStatus');
  const results = panel.querySelector('#rabiRydbergMatches');
  const direct = panel.querySelector('#rabiLowTransitions');
  const legacy = panel.querySelector('[data-zeeman-legacy-options]');
  const legacyChoices = legacy.querySelector('[data-zeeman-legacy-transitions]');
  let aggregateNS = false;

  function option(row, groupNS = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.transitionId = row.id;
    if (groupNS) button.dataset.seriesN = row.n;
    button.textContent = toolTransitionLabel(row, groupNS);
    return button;
  }
  direct.append(...CORE_TRANSITIONS.filter(row => row.id.startsWith('T')).map(row => option(row)));

  function isCurrent(button) {
    return button.dataset.seriesN
      ? Number(button.dataset.seriesN) === selectionTransitions.get(trigger.dataset.transitionId)?.n
      : button.dataset.transitionId === trigger.dataset.transitionId;
  }

  function markCurrent() {
    for (const button of panel.querySelectorAll('button[data-transition-id]')) {
      if (isCurrent(button)) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    }
  }

  function setSelection(id) {
    const row = selectionTransitions.get(id);
    trigger.dataset.transitionId = id;
    text.textContent = row ? toolTransitionLabel(row, aggregateNS) : '选择跃迁线';
    markCurrent();
  }

  function searchRydberg() {
    const query = nInput.value.trim();
    const n = /^\d+$/.test(query) ? Number(query) : NaN;
    const valid = Number.isSafeInteger(n) && n > 0;
    const branches = valid ? getRydbergPair(n) : [];
    // Loading a new n starts with the first catalogued branch and a pending
    // channel. The channel selector already switches to its exact branch.
    const matches = aggregateNS ? branches.slice(0, 1) : branches;
    status.textContent = !query ? '输入整数 n 查找 nS 跃迁。'
      : !valid ? '请输入正整数 n。'
      : matches.length ? `找到 ${matches.length} 条 ${n}S 跃迁。`
      : `未收录 ${n}S 跃迁。`;
    if (query && !valid) nInput.setAttribute('aria-invalid', 'true');
    else nInput.removeAttribute('aria-invalid');
    results.replaceChildren(...matches.map(row => option(row, aggregateNS)));
    results.hidden = !matches.length;
    markCurrent();
  }

  function close(restoreFocus = false) {
    if (panel.hidden) return;
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus({preventScroll:true});
  }

  trigger.addEventListener('click', event => {
    if (!panel.hidden) {
      close(true);
      return;
    }
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    if (event.detail === 0) nInput.focus();
    else trigger.focus({preventScroll:true});
  });
  panel.addEventListener('click', event => {
    const choice = event.target.closest('button[data-transition-id]');
    if (!choice) return;
    if (!isCurrent(choice)) calculator.loadTransition(selectionTransitions.get(choice.dataset.transitionId));
    close(true);
  });
  picker.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || panel.hidden || event.isComposing) return;
    event.preventDefault();
    close(true);
  });
  picker.addEventListener('focusout', event => {
    if (event.relatedTarget && !picker.contains(event.relatedTarget)) close();
  });
  document.addEventListener('pointerdown', event => {
    if (!picker.contains(event.target)) close();
  });
  window.addEventListener('docs-page-change', () => close());
  nInput.addEventListener('input', searchRydberg);
  nInput.addEventListener('keydown', event => {
    if (!['Enter', 'ArrowDown'].includes(event.key) || event.isComposing || results.hidden) return;
    event.preventDefault();
    results.firstElementChild.focus();
  });
  searchRydberg();

  return {
    setSelection,
    setVisible(active, zeeman) {
      close();
      aggregateNS = active && !zeeman;
      picker.hidden = !active;
      legacy.hidden = !zeeman;
      legacyChoices.replaceChildren(...(zeeman ? RYDBERG_QC_TRANSITIONS.map(row => option(row)) : []));
      searchRydberg();
      setSelection(trigger.dataset.transitionId ?? '');
    },
  };
}

export function initToolSelection({calculator, host = document.getElementById('toolsSelection')}) {
  const [transition, channel] = host.querySelectorAll('select');
  const transitionField = host.querySelector('.tools-transition-field');
  const transitionLabel = transitionField.querySelector('label');
  const picker = initCalculationTransitionPicker(transitionField.querySelector('.rabi-transition-picker'), calculator);
  const context = host.closest('.tools-context-section');
  initToolLevelPicker(context, calculator);
  const levelChoice = document.getElementById('toolsLevelChoice');
  if (levelChoice) {
    levelChoice.querySelector('button').addEventListener('click', () => calculator.patchInputs({toolLevelId:null}));
    calculator.onChange(state => {
      const level = getLevelRecord(state.toolLevelId);
      levelChoice.hidden = !level || toolTransitionUnavailable(state);
      levelChoice.querySelector('span').textContent = level ? `已选能级 · ${level.attributes.config} ${level.attributes.term}` : '';
    });
  }
  const placeholder = new Option('请选择跃迁', '', true, true);
  placeholder.disabled = true;
  transition.append(placeholder,
    transitionGroup('主跃迁', CORE_TRANSITIONS),
    transitionGroup('里德堡 R 跃迁', RYDBERG_QC_TRANSITIONS),
    transitionGroup('里德堡 nS 系列', RYDBERG_SERIES_TRANSITIONS));
  let rabi;
  let zeeman;
  let transitionId = '';
  let optionContext;

  function syncTool() {
    const inRabi = Boolean(host.closest('#secRabi'));
    const inZeeman = Boolean(host.closest('#secZeeman'));
    if (rabi === inRabi && zeeman === inZeeman) return;
    rabi = inRabi;
    zeeman = inZeeman;
    transition.hidden = rabi || zeeman;
    transitionLabel.htmlFor = transition.hidden ? 'rabiTransition' : transition.id;
    picker.setVisible(transition.hidden, zeeman);
    syncChannels(calculator.getState());
  }

  function syncChannels(state) {
    const key = JSON.stringify(rabi ? [rabi, transitionId]
      : [rabi, transitionId, state.F_lower, state.F_upper, state.pol, state.selectionIssue?.status]);
    if (optionContext !== key) {
      optionContext = key;
      const groups = transitionId ? groupedToolChannels(calculator, state, rabi) : [];
      const placeholder = new Option('请选择通道', '');
      placeholder.disabled = true;
      channel.replaceChildren(placeholder, ...groups);
      channel.disabled = groups.length === 0;
    }
    channel.value = state.selectedChannel ? channelKey(state.selectedChannel) : '';
  }

  context.addEventListener('docs-tool-change', syncTool);
  syncTool();
  transition.addEventListener('change', () => {
    const row = selectionTransitions.get(transition.value);
    if (row) calculator.loadTransition(row);
  });
  channel.addEventListener('change', () => calculator.selectChannel(channel.value));
  calculator.onChange(state => {
    const nextId = toolTransitionUnavailable(state) ? '' : state.transition.id;
    if (transitionId !== nextId) {
      transitionId = nextId;
      transition.value = transitionId;
      picker.setSelection(transitionId);
    }
    syncChannels(state);
  });
}

export function toolTransitionUnavailable({selectionIssue, transition}) {
  return !transition || Boolean(selectionIssue && selectionIssue.requested?.transitionId !== transition.id);
}

export function renderToolSelectionStatus(state, transitionControl = 'toolsTransition') {
  const unavailable = toolTransitionUnavailable(state);
  const selection = rabiChannelSelection(state);
  const status = unavailable && !state.selectionIssue ? 'unselected' : selection.status;
  const target = unavailable ? transitionControl : status === 'needs-channel' || status === 'forbidden' ? 'toolsChannel' : '';
  const action = unavailable ? '选择跃迁' : '选择 mF 通道';
  return `<p class="tool-status" data-tool-selection-status="${status}">${escapeHTML(selection.statusText)}${target
    ? ` <button type="button" data-tool-focus="${target}">${action}</button>` : ''}</p>`;
}

/** A read-only description of the channel actually used by the calculator. */
export function buildSelectionContext(state={}) {
  const transition=state.transition;
  if (!transition) return {transition:null};
  const selection=rabiChannelSelection(state);
  const {channel}=selection;
  const pending=selection.status==='needs-channel';
  const invalid=!!channel&&state.inputStatus==='invalid';
  const status=invalid?'invalid-input':selection.status;
  const statusText=invalid?'输入无效，请检查功率、束腰与目标频率':selection.statusText;
  const mode=channel?'手动选定':pending?'待选通道':'通道不可用';
  const hiddenByFilter=!!channel&&((state.diagF_lower!==undefined&&state.diagF_lower!=='all'&&Number(state.diagF_lower)!==channel.F)||(state.diagF_upper!==undefined&&state.diagF_upper!=='all'&&Number(state.diagF_upper)!==channel.Fp));
  const record=getTransitionRecord(transition.id);
  const refs=key=>record?.quantities[key]?.sourceId?[record.quantities[key].sourceId]:[];
  const dipoleSource=getDipoleQuantity(transition.id,channel?.Fp)?.sourceId;
  const pol=polarization[state.pol]||'—';
  const wavelengthData=getTransitionWavelength(transition.id,channel??(pending?{F:state.F_lower,Fp:state.F_upper}:undefined));
  const wavelength=Number.isFinite(wavelengthData.value)?`${wavelengthData.value} nm`:'未记录';
  const offset=wavelengthData.zeroFieldOffset;
  const adoption=getRecordAdoption(transition.id,state.F_upper);
  const rows=[
    {label:'采用状态',value:[adoption.label,adoption.scope,adoption.batchId].filter(Boolean).join(' · ')},
    {label:wavelengthLabel(wavelengthData),value:wavelength,sourceIds:refs('wavelength_vac_nm')},
    ...(offset?[{label:'零场频移（相对重心）',value:formatZeroFieldOffset(offset),sourceIds:[offset.sourceId]}]:[]),
    ...(wavelengthData.sourceConflict?[{label:'原表波长冲突',value:'采用频率推导值',sourceIds:refs('wavelength_vac_nm')}]:[]),
    {label:'初态',value:channel?`${transition.lower} · ${stateLabel(channel)}`:transition.lower},
    {label:'末态',value:channel?`${transition.upper} · ${stateLabel(channel,true)}`:transition.upper},
    ...(channel?[{label:'偏振',value:`${pol} · ΔmF=${channel.q>0?'+':''}${channel.q}`},{label:'|d_eff|',value:`${number(Math.abs(channel.matEl))} ea₀`,sourceIds:dipoleSource?[dipoleSource]:[]}]:[]),
  ];
  return {transition,channel,mode,adoption,status,hiddenByFilter,wavelength,
    transitionText:`${transition.id} · ${transition.lower} → ${transition.upper}`,
    channelText:channel?formatChannelLabel(channel,state.pol):pending?`F=${fraction(state.F_lower)} → F′=${fraction(state.F_upper)} · ${pol}`:statusText,
    tooltip:{id:transition.id,title:'当前计算状态',rows,footnote:[mode,status==='ready'?'':statusText,hiddenByFilter?'显示筛选未包含当前通道':''].filter(Boolean).join(' · ')}};
}

const activeContexts=new WeakMap();
export function initSelectionContext({calculator,host=globalThis.document?.getElementById('selectionContext'),navigation=globalThis.document?.getElementById('docsTopbar')}={}) {
  if (!host||!calculator?.onChange) return Object.freeze({destroy(){}});
  if (activeContexts.has(host)) return activeContexts.get(host);
  const doc=host.ownerDocument,view=doc.defaultView;
  host.replaceChildren(doc.getElementById('selectionContextTemplate').content.cloneNode(true));
  const section=host.closest('section');
  const heightProperty=section.id==='secLevel'?'--selection-context-height':'--rabi-selection-context-height';
  const heightHost=section.id==='secLevel'?doc.documentElement:section;
  const headers=[navigation,doc.querySelector('.docs-breadcrumbs')].filter(Boolean);
  const trigger=host.querySelector('[data-selection-trigger]');
  const panel=host.querySelector('[data-selection-panel]');
  const summary=host.querySelector('[data-selection-transition]');
  const channel=host.querySelector('[data-selection-channel]');
  const mode=host.querySelector('[data-selection-mode]');
  const details=host.querySelector('[data-selection-details]');
  const announcement=host.querySelector('[data-selection-announcement]');
  const picker=host.querySelector('[data-selection-picker]');
  const select=host.querySelector('[data-selection-channel-input]');
  panel.id=`${host.id}Panel`;
  trigger.setAttribute('aria-controls',panel.id);
  let pinned=false,ignoreFocus=false,lastAnnouncement='',optionsTransition;
  const setOpen=open=>{panel.hidden=!open;trigger.setAttribute('aria-expanded',String(open));};
  const close=()=>{pinned=false;setOpen(false);};
  const focusIn=()=>{if(!ignoreFocus)setOpen(true);};
  const focusOut=event=>{
    if(host.contains(event.relatedTarget))return;
    if(event.relatedTarget||!pinned)close();
  };
  const toggle=()=>{pinned=!pinned;setOpen(pinned);};
  const dismiss=event=>{if(!host.contains(event.target))close();};
  const escape=event=>{
    if(event.key!=='Escape'||panel.hidden)return;
    event.preventDefault();close();
    if(host.contains(doc.activeElement)){ignoreFocus=true;trigger.focus({preventScroll:true});ignoreFocus=false;}
  };
  const follow=event=>{if(event.target.closest?.('a'))close();};
  const choose=()=>{if(select.value)calculator.selectChannel(select.value);};
  const resize=()=>{
    const header=headers.find(element=>element.getClientRects().length&&['sticky','fixed'].includes(view.getComputedStyle(element).position));
    doc.documentElement.style.setProperty('--selection-nav-height',`${header?.getBoundingClientRect().height||0}px`);
    const height=`${host.getBoundingClientRect().height}px`;
    heightHost.style.setProperty(heightProperty,height);
    host.style.setProperty('--selection-context-height',height);
  };
  const pageChange=()=>{if(!host.getClientRects().length)close();resize();};
  host.addEventListener('focusin',focusIn);host.addEventListener('focusout',focusOut);
  trigger.addEventListener('click',toggle);panel.addEventListener('click',follow);
  select.addEventListener('change',choose);
  doc.addEventListener('pointerdown',dismiss);doc.addEventListener('keydown',escape);
  view.addEventListener('resize',resize);
  view.addEventListener('docs-page-change',pageChange);
  const observer=view.ResizeObserver?new view.ResizeObserver(resize):null;
  for(const header of headers)observer?.observe(header);
  observer?.observe(host);
  const unsubscribe=calculator.onChange(state=>{
    const model=buildSelectionContext(state);
    host.hidden=!model.transition;
    if(!model.transition){close();resize();return;}
    host.dataset.selectionTransition=model.transition.id;
    host.dataset.selectionMode=model.channel?'explicit':model.status==='needs-channel'?'pending':'unavailable';
    summary.textContent=model.transitionText;
    channel.textContent=model.channelText;
    mode.textContent=`${model.mode} · ${model.adoption.label}`;
    details.innerHTML=renderCompactTooltip(model.tooltip);
    if(optionsTransition!==model.transition.id){
      optionsTransition=model.transition.id;
      const options=channelOptions(calculator);
      select.replaceChildren(new Option('请选择通道',''),...options);
      select.options[0].disabled=true;
      picker.hidden=!options.length;
    }
    select.value=model.channel?channelKey(model.channel):'';
    const text=`当前计算：${model.transitionText}；${model.adoption.label}；${model.mode}；${model.channelText}`;
    trigger.setAttribute('aria-label',`${text}。展开状态详情`);
    if(text!==lastAnnouncement){announcement.textContent=text;lastAnnouncement=text;}
    resize();
  });
  const api=Object.freeze({destroy(){
    unsubscribe?.();observer?.disconnect();
    host.removeEventListener('focusin',focusIn);host.removeEventListener('focusout',focusOut);
    trigger.removeEventListener('click',toggle);panel.removeEventListener('click',follow);
    select.removeEventListener('change',choose);
    doc.removeEventListener('pointerdown',dismiss);doc.removeEventListener('keydown',escape);
    view.removeEventListener('resize',resize);
    view.removeEventListener('docs-page-change',pageChange);
    heightHost.style.removeProperty(heightProperty);
    host.style.removeProperty('--selection-context-height');
    activeContexts.delete(host);
  }});
  activeContexts.set(host,api);return api;
}
