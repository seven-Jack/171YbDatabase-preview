import {formatMeasurementWithUncertainty,signedScientific} from '../../utils/format.js';
import {getRecordAdoption} from '../references/record-adoption.js';
import {CATALOG,RYDBERG_SERIES_TRANSITIONS,getLevelRecord,getRydbergPair,getQuantity,getSourceRecord} from '../../catalog/catalog.js';
import {rydbergFLabel,rydbergLevelRows} from '../../catalog/rydberg-series.js';
import {createFieldView,createDipoleFieldViews,renderFieldSourceHTML,renderR2ProvenanceHTML,renderBatchRelationHTML,renderSeriesBranchRowsHTML,escapeHTML,formatFrequency} from '../references/source-panel.js';
import {DIAGRAM_SUPPLEMENTAL_SOURCE_COUNT,renderDiagramProvenanceIndexHTML} from '../references/diagram-references.js';
import {renderCompactTooltip} from '../../components/compact-tooltip.js';
import {getTransitionWavelength,wavelengthLabel} from '../atlas/transition-wavelength.js';
import {reducedFFromJJ} from '../../physics/angular.js';
import {toolNumber} from '../calculators/calculation-scan.js';
import {buildExplorerRecords,filterExplorerRecords} from './explorer-model.js';

export const CORE_SUMMARY_COLUMNS=Object.freeze(['id','label','wavelength_vac_nm','d_num','source']);
const NUMERIC_COLUMNS=new Set(['wavelength_vac_nm','frequency_THz','energy_eV','lifetime_ns','Gamma_per_s_num','oscillator_strength_f_num','d_num','n','Fp','nu','nstar','energy_cm','binding_cm','radius_um','lifetime_us','C6_ghz_um6','blockade_um','delta0','delta2']);
const archivedOnly=(quantity,column)=>['lifetime_ns','Gamma_per_s_num'].includes(column)
  && quantity?.modelId==='legacy-rydberg-scaling-v1';
function numericValue(row,column) {
  const quantity=getQuantity(row.id,column==='Gamma_per_s_num'?'linewidth_frequency_coefficient_Hz':column);
  if (archivedOnly(quantity,column)) return null;
  const value=quantity?quantity.value:row[column];
  if (value===null||value===undefined||typeof value==='boolean'||String(value).trim()==='') return null;
  const parsed=typeof value==='number'?value:Number(value);
  return Number.isFinite(parsed)?parsed:null;
}
export function sortTableRows(rows,{col=null,dir=null}={}) {
  if (!col||!dir) return [...rows];
  const sign=dir==='desc'?-1:1;
  return rows.map((row,index)=>({row,index})).sort((a,b)=>{
    if (NUMERIC_COLUMNS.has(col)) {
      const left=numericValue(a.row,col),right=numericValue(b.row,col);
      if (left===null&&right===null) return a.index-b.index;
      if (left===null) return 1;
      if (right===null) return -1;
      return (left-right)*sign||a.index-b.index;
    }
    return String(a.row[col]??'').localeCompare(String(b.row[col]??''),'zh-CN',{numeric:true})*sign||a.index-b.index;
  }).map(({row})=>row);
}

export function formatLinewidthDisplay(row) {
  const coefficient=getQuantity(row.id,'linewidth_frequency_coefficient_Hz');
  return {
    frequencyText:coefficient?.value!==null&&Number.isFinite(coefficient?.value)?formatFrequency(coefficient.value):'频率系数待核查',
    originalText:coefficient?.legacyText||row.linewidth_FWHM||'原记录缺失',
    decayText:Number.isFinite(row.Gamma_per_s_num)?`${row.Gamma_per_s_num} s⁻¹`:'缺失',
    reviewText:coefficient?.conditions?.sourceConflict?'按原文式(47)展示 Δν=Γ/2π；表内多写的 2π 作为来源冲突保留':'按当前页面线宽频率约定展示保存系数；该记录定义待核查'
  };
}

function coreMeasurement(quantity, {scale=1, unit=quantity?.unit, digits=8}={}) {
  if (!Number.isFinite(quantity?.value)) return '未收录';
  const displayUnit={dimensionless:'','e*a0':'ea₀','s^-1':'s⁻¹'}[unit]??unit;
  const value=quantity.value/scale;
  const printed=quantity.legacyText;
  if (scale===1&&Number(quantity.conditions?.sourceDecimal)===value&&/^-?\d+(?:\.\d+)?\(\d+\)$/.test(printed??'')) {
    return `${printed}${displayUnit?' '+displayUnit:''}`;
  }
  if (Number.isFinite(quantity.uncertainty)) {
    const uncertainty=Number(toolNumber(quantity.uncertainty/scale, 4).replace('−','-'));
    return formatMeasurementWithUncertainty({value,uncertainty,unit:displayUnit});
  }
  return `${toolNumber(value,digits)}${displayUnit?' '+displayUnit:''}`;
}

// A per-field summary keeps provenance attached to the quantity that owns it.
// Full source conditions remain in the table's existing source disclosures.
export function buildTableTooltipModel(row,column,tableId='core',title=null) {
  const field=createFieldView(row.id,column),quantity=getQuantity(row.id,column);
  if (!field) return {id:row.id||'',title:title||column,rows:[{label:'数值',value:String(row[column]??'未提供')}],footnote:'来源待补充'};
  if (column==='d_num'&&field.branch) {
    const rows=createDipoleFieldViews(row.id).map(dipole=>({label:dipole.branch,value:dipole.valueText,sourceIds:[dipole.sourceId]}));
    return {id:row.id,title:title||'F 级约化矩阵元',rows,footnote:`${field.convention} · ${field.kind}`};
  }
  let value=field.valueText;
  if (tableId==='core'&&Number.isFinite(quantity?.uncertainty)&&!['lifetime_ns','linewidth_frequency_coefficient_Hz'].includes(column)) value=coreMeasurement(quantity);
  if (row.approximate&&['wavelength_vac_nm','frequency_THz','energy_eV','energy_cm'].includes(column)&&quantity?.value!==null) value='≈'+value;
  const rows=[{label:'数值',value,sourceIds:quantity?.sourceId?[quantity.sourceId]:[]}];
  if (field.convention&&column!=='linewidth_frequency_coefficient_Hz') rows.push({label:'约定',value:field.convention});
  rows.push({label:'依据',value:field.kind});
  let footnote=field.review;
  if (field.sourceConflict) footnote='频率推导 · 原表波长冲突';
  else if (column==='linewidth_frequency_coefficient_Hz'&&quantity?.conditions?.sourceConflict) footnote='Δν=Γ/2π · 原表 2π 标注冲突';
  else if (column==='lifetime_ns') footnote=quantity?.conditions?.sourceEvidenceType?'总辐射寿命 · 条件见来源':'定义待核查 · 寿命条件未注明';
  return {id:row.id||'',title:title||field.label,rows,footnote};
}

function sourceSummaryHTML(row,tableId) {
  const wave=createFieldView(row.id,'wavelength_vac_nm'),dipoles=createDipoleFieldViews(row.id);
  if (!wave&&!dipoles.length) return `<div class="src-text">${escapeHTML(row.source||'来源待补充')}</div>`;
  const adoption=getRecordAdoption(row.id,row.Fp);
  const extraKeys=tableId==='core'&&row.n===undefined
    ? ['wavelength_air_nm','frequency_THz','energy_eV','lifetime_ns','Gamma_per_s_num','linewidth_frequency_coefficient_Hz','oscillator_strength_f_num']
    : ['frequency_THz'];
  const extras=extraKeys.map(key=>createFieldView(row.id,key)).filter(Boolean);
  return `${adoption.batchId?`<span class="record-batch">${escapeHTML(adoption.batchId)}</span>`:''}<details class="table-source-details"><summary>${escapeHTML([wave?`λ：${wave.kind}`:'',dipoles.length?`d：${dipoles[0].kind}`:''].filter(Boolean).join('；'))}</summary><div class="source-grid">${[...dipoles,wave,...extras].filter(Boolean).map(renderFieldSourceHTML).join('')}</div>${adoption.relatedIds.length?renderBatchRelationHTML():''}</details>`;
}

const initialized=new WeakMap();
export function initDataTables({CORE_TRANSITIONS,RYDBERG_TRANSITIONS,RYDBERG_STATES,QUANTUM_DEFECTS,REFERENCES}, {showInfoTooltip,hideInfoTooltip,scheduleInfoTooltipHide}={}) {
  const tabs=document.getElementById('tableTabs');
  if (tabs&&initialized.has(tabs)) return initialized.get(tabs);
  const cleanups=[];
  const coreRenderListeners=new Set();
  const coreSortListeners=new Set();
  const searchable=new Map([...CORE_TRANSITIONS,...RYDBERG_SERIES_TRANSITIONS].map(row=>[row.id,row]));
  const c=CATALOG['rydberg-series'].spectroscopy.c_m_s;
  const rydbergRows=RYDBERG_SERIES_TRANSITIONS.map(row=>({
    ...row,energy_cm:row.frequency_Hz/(100*c),excitation:'单光子',
    rab_freq:'需指定通道、功率与束腰',forbidden_reason:'奇偶性改变；具体通道由 F、mF 和偏振确定'
  }));
  let showHistoricalRydberg=false;
  let coreLimit=Infinity;
  let coreFilterIds=null;
  let seriesSearch,historySearch;
  const seriesFilters=new Map();
  const renderedTabs=new Set(['core']);
  const bind=(target,event,listener)=>{target.addEventListener(event,listener);cleanups.push(()=>target.removeEventListener(event,listener));};
  const sortStates={core:{col:null,dir:null},rydberg:{col:'n',dir:'asc'},states:{col:'n',dir:'asc'},'states-legacy':{col:null,dir:null},defects:{col:null,dir:null}};
  let fullCore=false;
  const coreCols=['id','label','wavelength_vac_nm','frequency_THz','energy_eV','lifetime_ns','Gamma_per_s_num','oscillator_strength_f_num','d_num','classification','multipole','forbidden_reason','use','source'];
  const rydCols=['id','label','n','wavelength_vac_nm','frequency_THz','energy_cm','excitation','rab_freq','classification','multipole','forbidden_reason','source'];
  const stateCols=['n','Fp','nu','energy_cm','binding_cm','source'];
  const legacyStateCols=['series','n','nstar','energy_cm','binding_cm','radius_um','lifetime_us','C6_ghz_um6','blockade_um','source'];
  const defectCols=['series','term','delta0','delta2','range','note','source'];
  const defectRows=QUANTUM_DEFECTS.map((row,index)=>{
    const id=`defect-${index}`;
    return row.reviewStatus==='definition-needs-review'
      ? {...row,id,delta0:null,historicalDelta0:row.delta0,range:null,historicalRange:row.range}
      : {...row,id};
  });
  const definitions=[['core',CORE_TRANSITIONS,coreCols,false],['rydberg',rydbergRows,rydCols,true],['states',rydbergLevelRows,stateCols,true],['states-legacy',RYDBERG_STATES,legacyStateCols,true],['defects',defectRows,defectCols,true]];

  function infoTip(model,content) {
    return `<button type="button" class="info-tip" aria-label="${escapeHTML(model.title)}，查看来源说明" data-tooltip="${escapeHTML(JSON.stringify(model))}">${content}</button>`;
  }
  function attachTableInfoTooltips(table) {
    table.querySelectorAll('tbody .info-tip').forEach(element=>{
      const html=renderCompactTooltip(JSON.parse(element.dataset.tooltip));
      element.addEventListener('mouseenter',()=>showInfoTooltip?.(element,html));
      element.addEventListener('mouseleave',()=>scheduleInfoTooltipHide?scheduleInfoTooltipHide():hideInfoTooltip?.());
      element.addEventListener('focus',()=>showInfoTooltip?.(element,html));
      element.addEventListener('blur',()=>scheduleInfoTooltipHide?scheduleInfoTooltipHide():hideInfoTooltip?.());
      element.addEventListener('click',()=>showInfoTooltip?.(element,html));
    });
  }
  function formatCell(row,column,tableId) {
    const source=row.source||'详见来源与条件';
    const field=createFieldView(row.id,column);
    const cellTip=(title,content,quantityColumn=column)=>infoTip(buildTableTooltipModel(row,quantityColumn,tableId,title),content);
    if (column==='classification' && (row.id==='R2'||(tableId==='rydberg' && (row.Fp!==undefined || row.classification==='强') && row.multipole==='E1'))) {
      return '<span class="badge badge-ungraded">E1 允许 · 耦合未分级</span>';
    }
    if (tableId==='core') {
      const quantity=getQuantity(row.id,column);
      if ((row.n!==undefined&&NUMERIC_COLUMNS.has(column)&&!field)||archivedOnly(quantity,column)) return '未收录';
      switch(column) {
        case 'id': {
          const adoption=getRecordAdoption(row.id,row.Fp);
          return `<span class="mono">${escapeHTML(row.id)}</span><span class="record-status" data-adoption="${adoption.status}">${adoption.label}</span>`;
        }
        case 'label':return `<div class="trans-label">${escapeHTML(row.label)}</div><div class="trans-pair">${escapeHTML(row.lower)} → ${escapeHTML(row.upper)}</div>`;
        case 'wavelength_vac_nm': {
          const wavelength=getTransitionWavelength(row.id);
          const label=wavelengthLabel(wavelength);
          const value=Number.isFinite(wavelength.value)
            ? row.approximate?'≈'+wavelength.value.toFixed(2):wavelength.sourceConflict?wavelength.value.toFixed(8):coreMeasurement(quantity,{unit:''})
            : '未收录';
          const air=getQuantity(row.id,'wavelength_air_nm');
          return `<div class="wl-cell" data-value="${wavelength.value??''}"><span class="wl-dot" style="background:${escapeHTML(row.color)}"></span>${cellTip(label,escapeHTML(value))}</div>
            <div class="wl-sub" data-wavelength-reference="${escapeHTML(wavelength.reference)}">${escapeHTML(label)}${wavelength.sourceConflict?' · 频率推导，原表有冲突':''}</div>
            <div class="wl-sub">空气：${air?.reviewStatus==='conflict-unresolved'?'原表有冲突，见来源':escapeHTML(coreMeasurement(air))}</div>`;
        }
        case 'frequency_THz':
        case 'energy_eV':
          return cellTip(field?.label,`<span class="mono" data-value="${quantity?.value??''}">${escapeHTML(coreMeasurement(quantity))}</span>`);
        case 'lifetime_ns': {
          const [scale,unit]=quantity?.value>=1e9?[1e9,'s']:quantity?.value>=1e6?[1e6,'ms']:quantity?.value>=1e3?[1e3,'µs']:[1,'ns'];
          return cellTip('寿命 τ',`<span class="mono" data-value="${quantity?.value??''}">${escapeHTML(coreMeasurement(quantity,{scale,unit}))}</span>`);
        }
        case 'Gamma_per_s_num': {
          const linewidth=formatLinewidthDisplay(row);
          return `<div class="mono">${cellTip('线宽频率系数',escapeHTML(linewidth.frequencyText),'linewidth_frequency_coefficient_Hz')}</div><details class="linewidth-original"><summary>Γ 与原记录</summary><p>衰减率 Γ = ${escapeHTML(linewidth.decayText)}</p><p>原记录：${escapeHTML(linewidth.originalText)}</p><p>${escapeHTML(linewidth.reviewText)}</p></details>`;
        }
        case 'oscillator_strength_f_num':return cellTip('振子强度 f',`<span class="mono">${escapeHTML(coreMeasurement(quantity))}</span>`);
        case 'd_num': {
          const value=field?.branch
            ? createDipoleFieldViews(row.id).map(dipole=>escapeHTML(`${dipole.branch} · ${dipole.valueText}`)).join('<br>')
            : quantity?.value===null?'未收录适用的 E1 矩阵元':escapeHTML(coreMeasurement(quantity));
          return `<div>${cellTip('约化矩阵元 d',`<span class="mono">${value}</span>`)}</div><div class="wl-sub">${escapeHTML(field?.convention||'约定待核查')}</div>`;
        }
        case 'classification':return `<span class="badge badge-${row.classification==='强'?'strong':row.classification==='弱'?'weak':row.classification?.startsWith('禁戒')?'forbidden':'ungraded'}">${escapeHTML(row.classification)}</span>`;
        case 'multipole':return `<span class="badge badge-${row.multipole.includes('M2')?'m2':'e1'}">${escapeHTML(row.multipole)}</span>`;
        case 'forbidden_reason':return `<div class="reason-text">${escapeHTML(row.forbidden_reason)}</div><div class="wl-sub">${escapeHTML(row.selection_check)}</div>`;
        case 'use':return `<div class="use-text">${escapeHTML(row.use)}</div>`;
        case 'source':return sourceSummaryHTML(row,tableId);
      }
    }
    if (column==='id') return `<span class="mono">${escapeHTML(row.id)}</span>`;
    if (tableId==='defects') {
      if (column==='note'&&row.historicalDelta0!==undefined) {
        return `<details class="table-source-details"><summary>历史对照 · 缺原始依据</summary><p>旧 δ₀ = ${escapeHTML(row.historicalDelta0)}，旧范围 ${escapeHTML(row.historicalRange)}。${escapeHTML(row.note)}</p></details>`;
      }
      if (column==='source'&&row.isotope===174) {
        return `<span class="record-status" data-adoption="historical">¹⁷⁴Yb 文献对照</span><div class="src-text"><a href="https://arxiv.org/abs/2211.04748v2">Halter 等原文</a></div>`;
      }
      if (['delta0','delta2','range'].includes(column)&&[null,'—'].includes(row[column])) return '未收录';
    }
    if (tableId==='rydberg') {
      const isBranch=row.Fp!==undefined;
      if (column==='source') return isBranch
        ? `<span class="record-status" data-adoption="current">R017 零场计算</span>${sourceSummaryHTML(row,tableId)}
          <div class="query-controls"><button type="button" data-query-transition="${escapeHTML(row.id)}" aria-label="在原子图谱中定位 ${escapeHTML(row.id)}">原子图谱</button></div>`
        : `<div class="src-text"><span class="record-status" data-adoption="historical">历史对照</span><br>${escapeHTML(source)}</div>`;
      if (isBranch && column==='wavelength_vac_nm') return cellTip('真空波长',`<span class="mono">${row.wavelength_vac_nm.toFixed(6)} nm</span>`);
      if (column==='frequency_THz') return `<span class="mono" data-value="${row.frequency_THz??''}">${Number.isFinite(row.frequency_THz)?row.frequency_THz.toFixed(6):'未收录'}</span>`;
      if (isBranch && column==='energy_cm') return `<span class="mono">${row.energy_cm.toFixed(6)} cm⁻¹</span>`;
      if (isBranch && column==='rab_freq') return `${cellTip('F 级约化矩阵元',`<span class="mono">${signedScientific(row.d_num,5)} ea₀</span>`,'d_num')}<div class="wl-sub">${row.rab_freq}</div>`;
    }
    if (tableId==='states') {
      if (column==='source') {
        const energy=getLevelRecord(row.id).quantities.energy_eV;
        return `<details class="table-source-details"><summary>${escapeHTML(source)}</summary>
          <p><a href="#diagram-source-${escapeHTML(energy.sourceId)}">R017 来源与模型</a> · <a href="./data/rydberg-series.json">发布的分支数据</a></p>
          <p><code>${escapeHTML(energy.sourceLocator)}</code></p>
          <p>B = 0、E = 0；物理不确定度未评估。</p></details>`;
      }
      if (column==='Fp') return rydbergFLabel(row.Fp);
      if (column==='nu') return `<span class="mono" data-value="${row.nu}">${row.nu.toFixed(8)}</span>`;
      if (column==='energy_cm'||column==='binding_cm') return `<span class="mono" data-value="${row[column]}">${row[column].toFixed(6)}</span>`;
    }
    if (column==='source') return `<div class="src-text">${escapeHTML(source)}</div>`;
    if (tableId==='states-legacy'&&['lifetime_us','C6_ghz_um6','blockade_um'].includes(column)) return '<span class="mono" title="历史标度锚点缺乏适用态证据">未收录</span>';
    if (column==='label') return `<div class="trans-label">${escapeHTML(row.label)}</div><div class="trans-pair">${escapeHTML(row.lower)} → ${escapeHTML(row.upper_full||row.upper)}</div>`;
    if (column==='wavelength_vac_nm') return `<div class="wl-cell"><span class="wl-dot" style="background:${escapeHTML(row.color)}"></span>${escapeHTML(row.wavelength_vac_nm)} nm</div>`;
    if (column==='forbidden_reason'||column==='note') return `<div class="reason-text">${escapeHTML(row[column]||'未提供')}</div>`;
    const units={energy_cm:'cm⁻¹',radius_um:'µm',lifetime_us:'µs',blockade_um:'µm'};
    return `<span class="${NUMERIC_COLUMNS.has(column)?'mono':''}">${escapeHTML(row[column]??'未提供')}${units[column]?' '+units[column]:''}</span>`;
  }

  function applyColumnVisibility(table,columns,tableId) {
    const summary=tableId==='core'&&!fullCore;
    table.dataset.columnMode=summary?'summary':'full';
    table.querySelectorAll(':scope > thead > tr,:scope > tbody > tr').forEach(row=>Array.from(row.children).forEach((cell,index)=>{cell.hidden=summary&&!CORE_SUMMARY_COLUMNS.includes(columns[index]);}));
  }
  function renderTable(tableId,data,columns,isRyd) {
    const table=document.querySelector(`table[data-table="${tableId}"]`);
    if (!table) return;
    const tbody=table.querySelector('tbody');
    const visible=tableId==='core'&&coreFilterIds!==null?[...coreFilterIds].map(id=>searchable.get(id)).filter(Boolean):data;
    const filter=seriesFilters.get(tableId);
    const query=filter?.input.value.trim();
    const fp=filter?.branch.value;
    const activeFilter=Boolean(filter&&(query||fp));
    let matches=visible;
    if (activeFilter) {
      seriesSearch??=buildExplorerRecords(RYDBERG_SERIES_TRANSITIONS);
      const ids=new Set(filterExplorerRecords(seriesSearch,{query})
        .filter(record=>!fp||String(record.transition.Fp)===fp)
        .map(record=>tableId==='states'?`yb171-6s${record.transition.n}s-f${record.transition.Fp*2}2`:record.id));
      matches=visible.filter(row=>ids.has(row.id));
    }
    const sorted=sortTableRows(matches,sortStates[tableId]);
    const publishedCount=sorted.length;
    if (tableId==='rydberg'&&showHistoricalRydberg&&!fp) {
      historySearch??=buildExplorerRecords(RYDBERG_TRANSITIONS);
      const historicalIds=new Set(filterExplorerRecords(historySearch,{query}).map(record=>record.id));
      sorted.push(...sortTableRows(RYDBERG_TRANSITIONS.filter(row=>historicalIds.has(row.id)),sortStates[tableId]));
    }
    if (filter) {
      filter.status.textContent=sorted.length
        ? `${publishedCount} / ${data.length} 条${publishedCount===sorted.length?'':` · 历史对照 ${sorted.length-publishedCount} 条`}`
        : '没有匹配记录。请调整关键词或末态 F′。';
      filter.reset.hidden=!activeFilter;
    }
    tbody.innerHTML=sorted.slice(0,tableId==='core'?coreLimit:Infinity).map(row=>
      `<tr${isRyd?' class="ryd-row"':''} data-row-id="${escapeHTML(row.id??'')}">${columns.map(column=>
        `<td data-column="${column}"${NUMERIC_COLUMNS.has(column)?' class="query-number"':''}>${formatCell(row,column,tableId)}</td>`).join('')}</tr>`).join('');
    table.querySelectorAll('th[data-sort]').forEach(header=>{
      const active=sortStates[tableId].col===header.dataset.sort;
      header.classList.toggle('sort-asc',active&&sortStates[tableId].dir==='asc');header.classList.toggle('sort-desc',active&&sortStates[tableId].dir==='desc');
      header.setAttribute('aria-sort',active?(sortStates[tableId].dir==='asc'?'ascending':'descending'):'none');
      const button=header.querySelector('button');
      if (button) button.setAttribute('aria-label',`按${button.textContent}排序${active?'，当前'+(sortStates[tableId].dir==='asc'?'升序':'降序'):''}`);
    });
    applyColumnVisibility(table,columns,tableId);attachTableInfoTooltips(table);
    if(tableId==='core')for(const listener of coreRenderListeners)listener(table);
    return sorted.map(row=>row.id);
  }

  function attachSeriesFilter(tableId,table,render) {
    const controls=document.createElement('div');
    controls.className='query-controls query-series-controls';
    controls.innerHTML=`<label>搜索${tableId==='rydberg'?'跃迁':'里德堡态'}<input type="search" maxlength="120" placeholder="65S、记录 ID 或波长"></label>
      <label>末态 F′<select><option value="">全部分支</option><option value="0.5">1/2</option><option value="1.5">3/2</option></select></label>
      <button type="button" hidden>清除筛选</button><output role="status"></output>`;
    table.closest('.table-wrap').prepend(controls);
    const input=controls.querySelector('input'),branch=controls.querySelector('select');
    const reset=controls.querySelector('button'),status=controls.querySelector('output');
    table.id||=`${tableId}-data-table`;
    for(const control of [input,branch]) control.setAttribute('aria-controls',table.id);
    const prefix=`data-${tableId}`;
    function restore() {
      const params=new URL(location.href).searchParams;
      const query=(params.get(`${prefix}-q`)??'').slice(0,input.maxLength);
      const fp=params.get(`${prefix}-f`);
      const validFp=['0.5','1.5'].includes(fp)?fp:'';
      if (query===input.value&&validFp===branch.value) return;
      input.value=query;
      branch.value=validFp;
      if(renderedTabs.has(tableId)) render();
    }
    function refresh() {
      if(['http:','https:'].includes(location.protocol)) {
        const url=new URL(location.href);
        for(const [key,value] of [['q',input.value.trim()],['f',branch.value]]) {
          if(value) url.searchParams.set(`${prefix}-${key}`,value);
          else url.searchParams.delete(`${prefix}-${key}`);
        }
        if(url.href!==location.href) history.replaceState(history.state,'',url);
      }
      table.closest('.table-scroll').scrollTop=0;
      render();
    }
    seriesFilters.set(tableId,{input,branch,reset,status});
    restore();
    bind(window,'popstate',restore);
    bind(input,'input',refresh);
    bind(branch,'change',refresh);
    bind(reset,'click',()=>{input.value='';branch.value='';refresh();input.focus();});
    cleanups.push(()=>controls.remove());
  }

  definitions.forEach(([tableId,data,columns,isRyd])=>{
    const table=document.querySelector(`table[data-table="${tableId}"]`);if (!table) return;
    const scrollRegion=table.closest('.table-scroll');
    const labels={core:'核心跃迁结果',rydberg:'R017 零场里德堡跃迁表',states:'R017 零场 S 态能级表','states-legacy':'历史单通道估算表',defects:'量子缺陷记录表'};
    scrollRegion.setAttribute('role','region');
    scrollRegion.setAttribute('aria-label',labels[tableId]);
    scrollRegion.tabIndex=0;
    const headers=Array.from(table.querySelectorAll('thead th'));
    if (tableId==='rydberg') {
      headers[7].textContent='F 级约化矩阵元 / Rabi 条件';
      delete headers[7].dataset.sort;
      headers[8].textContent='允许性 / 耦合';
      table.id ||= 'rydberg-data-table';
      const controls=document.createElement('div');controls.className='table-controls';
      const button=document.createElement('button');button.type='button';button.className='table-columns-toggle';
      button.textContent=`显示历史对照（${RYDBERG_TRANSITIONS.length} 条）`;
      button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls',table.id);
      const scroll=table.closest('.table-scroll');
      let currentScrollTop=0;
      bind(button,'click',()=>{
        showHistoricalRydberg=!showHistoricalRydberg;
        if (showHistoricalRydberg) currentScrollTop=scroll.scrollTop;
        button.setAttribute('aria-expanded',String(showHistoricalRydberg));
        button.textContent=showHistoricalRydberg?'收起历史对照':`显示历史对照（${RYDBERG_TRANSITIONS.length} 条）`;
        renderTable(tableId,data,columns,isRyd);
        const firstHistoricalRow=showHistoricalRydberg?table.querySelector('tbody tr:has([data-adoption="historical"])'):null;
        if (firstHistoricalRow) scroll.scrollTop+=firstHistoricalRow.getBoundingClientRect().top-scroll.getBoundingClientRect().top;
        else if (!showHistoricalRydberg) scroll.scrollTop=currentScrollTop;
      });
      controls.append(button);table.closest('.table-wrap').prepend(controls);
      cleanups.push(()=>controls.remove());
    }
    if (tableId==='core') {
      headers[9].textContent='原记录分级';
      headers[2].textContent='真空波长 λ / nm';headers[6].textContent='线宽频率系数';headers[8].textContent='矩阵元 / 约定';headers[13].textContent='来源与条件';
      table.id ||= 'core-data-table';
      const tools=document.createElement('div');tools.className='table-controls';
      const button=document.createElement('button');button.type='button';button.className='table-columns-toggle';button.textContent='显示全部字段';button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls',table.id);
      bind(button,'click',()=>{fullCore=!fullCore;button.textContent=fullCore?'仅显示主要字段':'显示全部字段';button.setAttribute('aria-expanded',String(fullCore));applyColumnVisibility(table,columns,'core');});
      tools.append(button);table.closest('.table-wrap').prepend(tools);
      cleanups.push(()=>tools.remove());
    }
    headers.forEach((header,index)=>{
      header.scope='col';header.dataset.column=columns[index];
      header.classList.toggle('query-number',NUMERIC_COLUMNS.has(columns[index]));
      if (!header.dataset.sort) return;
      const button=document.createElement('button');button.type='button';button.className='table-sort-button';button.textContent=header.textContent;header.replaceChildren(button);
      bind(button,'click',()=>{
        const previous=sortStates[tableId];
        sortStates[tableId]={col:header.dataset.sort,dir:previous.col===header.dataset.sort&&previous.dir==='asc'?'desc':'asc'};
        const sortedIds=renderTable(tableId,data,columns,isRyd);
        if(tableId==='core') for(const listener of coreSortListeners) listener(sortedIds);
      });
    });
    if (tableId==='rydberg'||tableId==='states') attachSeriesFilter(tableId,table,()=>renderTable(tableId,data,columns,isRyd));
    if (tableId==='core') renderTable(tableId,data,columns,isRyd);
  });

  const tabButtons=Array.from(document.querySelectorAll('#tableTabs .tab-btn'));
  if (tabs) {tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','数据类别');}
  function selectTab(button,recordLocation=false) {
    tabButtons.forEach(tab=>{const active=tab===button;tab.classList.toggle('active',active);tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;const panel=document.getElementById('tab-'+tab.dataset.tab);if(panel){panel.classList.toggle('active',active);panel.hidden=!active;}});
    const tabId=button.dataset.tab;
    if (!renderedTabs.has(tabId)) {
      for (const definition of definitions) {
        if (definition[0]===tabId||tabId==='states'&&definition[0]==='states-legacy') renderTable(...definition);
      }
      renderedTabs.add(tabId);
    }
    const hash=button.dataset.tab==='core'?'#secData':`#tab-${button.dataset.tab}`;
    if (recordLocation&&location.hash!==hash) history.pushState(history.state,'',hash);
  }
  tabButtons.forEach((button,index)=>{
    button.id ||= `data-tab-${button.dataset.tab}`;button.type='button';button.setAttribute('role','tab');button.setAttribute('aria-controls','tab-'+button.dataset.tab);button.setAttribute('aria-selected',String(button.classList.contains('active')));
    button.tabIndex=button.classList.contains('active')?0:-1;
    const panel=document.getElementById('tab-'+button.dataset.tab);if(panel){panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);panel.hidden=!button.classList.contains('active');}
    bind(button,'click',()=>selectTab(button,true));
    bind(button,'keydown',event=>{let target;if(event.key==='ArrowRight')target=(index+1)%tabButtons.length;else if(event.key==='ArrowLeft')target=(index+tabButtons.length-1)%tabButtons.length;else if(event.key==='Home')target=0;else if(event.key==='End')target=tabButtons.length-1;else return;event.preventDefault();tabButtons[target].focus();selectTab(tabButtons[target],true);});
  });
  // Page-level shortcuts and the global search announce the table they need.
  bind(document,'docs-database-tab',event=>{
    const button=tabButtons.find(tab=>tab.dataset.tab===event.detail?.tab);
    if(button&&button.getAttribute('aria-selected')!=='true')selectTab(button);
  });
  const zeroFieldPair=getRydbergPair(65);
  const zeroFieldRows=document.getElementById('ryd65BranchRows');
  const stretchedBranch=zeroFieldPair.find(branch=>branch.Fp===1.5);
  if (zeroFieldRows && stretchedBranch) {
    zeroFieldRows.innerHTML=renderSeriesBranchRowsHTML(zeroFieldPair);
    const dJ=stretchedBranch.d_num/reducedFFromJJ(1,0,1.5,0.5,1);
    const note=document.getElementById('ryd65ElectronicDipole');
    note.textContent=`电子态 J 约化矩阵元由零场 F′ = 3/2 的分量折算。D_J = (√3/2) D_F = ${signedScientific(dJ)} ea₀，|D_J| = ${signedScientific(Math.abs(dJ)).slice(1)} ea₀。符号沿用 RydCalc 态相位，物理误差尚未评估。`;
    note.hidden=false;
  }
  const initialTab=document.getElementById(location.hash.slice(1))?.closest('[data-route-database-tab]')?.dataset.routeDatabaseTab;
  const initialButton=tabButtons.find(tab=>tab.dataset.tab===initialTab);
  if (initialButton) selectTab(initialButton);
  const counts={core:CORE_TRANSITIONS.length,rydberg:rydbergRows.length,states:rydbergLevelRows.length,defects:QUANTUM_DEFECTS.length};
  tabButtons.forEach(button=>{const count=button.querySelector('.count');if(count)count.textContent=counts[button.dataset.tab];});
  const list=document.getElementById('refList');
  if (list) list.innerHTML=REFERENCES.map(reference=>{
    const sourceId=reference.id||'ref-'+String(reference.num).padStart(2,'0');
    const source=getSourceRecord(sourceId);
    const url=source?.url&&/^https:\/\//.test(source.url)?source.url:null;
    return `<div class="ref-item" id="diagram-source-${escapeHTML(sourceId)}" role="listitem"><div class="ref-num">[${reference.num}]</div><div class="ref-text"><strong class="ref-author">${escapeHTML(reference.title)}</strong>${sourceId==='ref-17'?`<span class="record-status" data-adoption="historical">${getRecordAdoption(sourceId).label} · 旧 J 约化矩阵元</span>`:''}<p class="ref-title">${escapeHTML(reference.detail)}</p>${sourceId==='ref-17'?renderR2ProvenanceHTML(true):''}<div class="ref-meta"><span class="ref-doi">${escapeHTML(reference.doi)}</span>${url?`<a class="ref-original" href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer" aria-label="参考文献 ${reference.num}：${escapeHTML(reference.title)}，打开原文">原文链接 <span aria-hidden="true">↗</span></a>`:''}</div></div></div>`;
  }).join('');
  if (list) {
    list.parentElement.querySelector(':scope > .diagram-provenance-index')?.remove();
    list.insertAdjacentHTML('afterend',renderDiagramProvenanceIndexHTML());
    // Source fragments can live inside both the bibliography and its data index.
    const revealSource=hash=>{
      if (!hash?.startsWith('#diagram-source-') && hash !== '#reference-r2-audit') return;
      const target=document.getElementById(hash.slice(1));
      if (!target) return;
      for (let panel=target.closest('details'); panel; panel=panel.parentElement?.closest('details')) panel.open=true;
      if (hash==='#diagram-source-ref-17') target.querySelector('#reference-r2-audit').open=true;
      target.tabIndex=-1;
      return target;
    };
    bind(document,'click',event=>{
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      revealSource(event.target.closest?.('a[href^="#"]')?.getAttribute('href'));
    });
    function locateSource() {
      const target=revealSource(window.location.hash);
      if (!target) return;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'start',behavior:'instant'});
    }
    bind(window,'hashchange',locateSource);
    // The initial fragment may have been resolved before these entries existed.
    if (revealSource(window.location.hash)) requestAnimationFrame(locateSource);
  }
  const referenceCount=document.getElementById('referenceCount');
  if(referenceCount) referenceCount.textContent=`${REFERENCES.length} 项文献 · ${DIAGRAM_SUPPLEMENTAL_SOURCE_COUNT} 项数据记录`;
  const api=Object.freeze({
    setCoreFilter(ids=null,limit=Infinity){coreLimit=limit;coreFilterIds=ids===null?null:new Set(ids);return renderTable('core',CORE_TRANSITIONS,coreCols,false);},
    getCoreSort(){return {...sortStates.core};},
    restoreCoreSort(col,dir){
      const allowed=coreCols.includes(col)&&document.querySelector(`table[data-table="core"] th[data-sort="${col}"]`);
      sortStates.core=allowed&&['asc','desc'].includes(dir)?{col,dir}:{col:null,dir:null};
    },
    onCoreSort(listener){coreSortListeners.add(listener);return()=>coreSortListeners.delete(listener);},
    onCoreRender(listener){
      coreRenderListeners.add(listener);
      const table=document.querySelector('table[data-table="core"]');
      if(table)listener(table);
      return()=>coreRenderListeners.delete(listener);
    },
    destroy(){coreRenderListeners.clear();coreSortListeners.clear();cleanups.forEach(cleanup=>cleanup());if(tabs)initialized.delete(tabs);}
  });
  if(tabs)initialized.set(tabs,api);
  return api;
}
