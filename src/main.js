import * as catalog from './data/catalog.js';
import { SOFTWARE_VERSION, APP_COMMIT, WORKTREE_DIRTY } from './version.js';
import { FORMULA_VERSION } from './physics/constants.js';
import { getBeamFactors } from './physics/beam-conventions.js';
import { generateRydbergStates, buildRydbergTransitions } from './physics/estimates.js';
import { exportCalculationConfig } from './state/config.js';
import { initSavedRecordView } from './ui/saved-record-view.js';
import { currentSolvedQuantity, displayQuantity, displayQuantityNumber, naturalRabiQuantity, rabiDerivedReadings } from './ui/solved-quantity.js';
import { dipoleSourceName } from './ui/format.js';
import { getRecordAdoption, isZeroField } from './ui/record-adoption.js';
import { initCalculationRecordExport } from './ui/calculation-record-controls.js';
import { initResultExportControls } from './ui/result-export-controls.js';
import { decorateTransition } from './ui/spectral-color.js';
import { createTooltips } from './ui/tooltips.js';
import { initEnergyDiagram } from './ui/energy-diagram.js';
import { initAtlasDiagramPresentation } from './ui/atlas-diagram-presentation.js';
import { initAtlasViewport } from './ui/atlas-viewport.js';
import { initDecayHoverDetails } from './ui/decay-details.js';
import { initHyperfineCalculator } from './ui/hyperfine-diagram.js';
import { initRabiCharts } from './ui/rabi-chart.js';
import { initDataTables } from './ui/data-table.js';
import { initDataBrowser } from './ui/data-browser.js';
import { initSourcePanel, createDipoleFieldView } from './ui/source-panel.js';
import { initAtlasSelection } from './ui/atlas-selection.js';
import { initAtlasHyperfine } from './ui/atlas-hyperfine.js';
import { initAtlasRydbergConvergence } from './ui/atlas-rydberg-convergence.js';
import { initPageControls } from './ui/page-controls.js';
import { initWorkflowNavigation } from './ui/workflow-navigation.js';
import { initDiagramNavigation } from './ui/transition-navigation.js';
import { initRydbergSelection } from './ui/rydberg-selection.js';
import { initTransitionKnowledge } from './ui/transition-knowledge.js';
import { buildSelectionContext, initSelectionContext, initToolSelection, toolTransitionUnavailable } from './ui/selection-context.js';
import { initSelectionLocation } from './ui/selection-location.js';
import { createChannelNavigation } from './ui/channel-navigation.js';
import { preventNumberInputWheelChanges } from './ui/number-input-wheel.js';
import { initNumericEditing } from './ui/numeric-edit.js';
import {buildEvidenceView} from './ui/evidence-model.js';
import { initRecordLinks } from './ui/record-links.js';
import { initOnboarding } from './ui/onboarding.js';
import { initDocsNavigation } from './ui/docs-navigation.js';
import { initLifetimeArticle } from './wiki/lifetime.js';
import { initGyromagneticArticle } from './wiki/gyromagnetic.js';
import { initWikiDirectory } from './wiki/directory.js';
import { initPhysicsTopics, initWikiRabiWorkpoint } from './wiki/physics-topics.js';
import { initDocsPages } from './ui/docs-pages.js';
import { initGlobalSearch } from './ui/global-search.js';
import { initZeemanTool } from './ui/zeeman-tool.js';
import { initLifetimeTool } from './ui/lifetime-tool.js';
import { initPolarizabilityTool } from './ui/polarizability-tool.js';
import { initRydbergInteractionTool } from './ui/rydberg-interaction-tool.js';

export function start() {
  initNumericEditing(document);
  // Reveal the page that owns the initial fragment before modules measure layout.
  initWikiDirectory();
  initLifetimeArticle(document.getElementById('wikiLifetime'));
  initGyromagneticArticle(document.getElementById('wikiGyromagnetic'));
  initPhysicsTopics();
  const docs=initDocsNavigation();
  const initialHash=location.hash;
  const initialTarget=initialHash.length>1&&document.getElementById(initialHash.slice(1));
  const CORE_TRANSITIONS=catalog.CORE_TRANSITIONS.map(decorateTransition);
  const RYDBERG_QC_TRANSITIONS=catalog.RYDBERG_QC_TRANSITIONS.map(decorateTransition);
  const data={...catalog, CORE_TRANSITIONS, RYDBERG_QC_TRANSITIONS,
    RYDBERG_STATES:generateRydbergStates(catalog.ESTIMATE_CONFIG),
    RYDBERG_TRANSITIONS:buildRydbergTransitions(RYDBERG_QC_TRANSITIONS)};
  const tooltips=createTooltips();
  const drawRydbergSelection=initEnergyDiagram({...data,CORE_TRANSITIONS:catalog.CORE_TRANSITIONS},tooltips);
  const atlasTransitions=[...CORE_TRANSITIONS,...catalog.RYDBERG_SERIES_TRANSITIONS];
  initAtlasDiagramPresentation(atlasTransitions);
  initDecayHoverDetails();
  const result=document.getElementById('rabiResult');
  const enterRabiResult=createChannelNavigation({destination:result});
  let onboarding;
  let chooseRydbergFp;
  const calculator=initHyperfineCalculator(data,tooltips,{onChannelSelected(origin){
    tooltips.hideTooltip();
    if (onboarding?.handleChannelSelection(origin === 'atlas-table' ? 'table' : origin)) return;
    // The atlas panel keeps the selected channel beside the main diagram; the
    // calculation workspace still enters the Rabi result as before.
    if (origin === 'atlas-diagram' || origin === 'atlas-table' || origin === 'selection-context') return;
    enterRabiResult();
  }, chooseFp(Fp){ chooseRydbergFp?.(Fp); }});
  const charts=initRabiCharts(calculator,tooltips);
  initWikiRabiWorkpoint(calculator);
  preventNumberInputWheelChanges(document.querySelector('[data-page="tools"]'));
  document.querySelector('[data-page="tools"]').addEventListener('click', event => {
    const target = event.target.closest('[data-tool-focus]')?.dataset.toolFocus;
    if (target) document.getElementById(target).focus();
  });
  preventNumberInputWheelChanges(document.getElementById('rydbergSelection'));
  const tables=initDataTables(data,tooltips);
  initSourcePanel(calculator,CORE_TRANSITIONS);
  initAtlasSelection({calculator});
  initAtlasHyperfine({ calculator });
  initTransitionKnowledge({transitions:CORE_TRANSITIONS,calculator});
  initWorkflowNavigation();
  initSelectionContext({calculator});
  initToolSelection({calculator});
  const closeLevelDetails=()=>{
    document.getElementById('hfsPanel').classList.remove('active');
    document.querySelectorAll('.core-level-group').forEach(g=>g.classList.remove('selected'));
  };
  const levelDiagram=document.getElementById('levelDiagram');
  initAtlasViewport(levelDiagram, () => {
    closeLevelDetails();
    tooltips.hideTooltip();
  });
  levelDiagram.setAttribute('tabindex','-1');
  const enterChannels=createChannelNavigation({destination:document.getElementById('atlasMfPanel'),hideTooltip:tooltips.hideTooltip});
  let diagramNavigation;
  const selectionId=initRydbergSelection({transitions:catalog.RYDBERG_SERIES_TRANSITIONS,calculator,
    draw:drawRydbergSelection,onDraw:()=>diagramNavigation?.refresh(),
    setFpChooser(chooser){ chooseRydbergFp=chooser; }});
  initAtlasRydbergConvergence({calculator});
  initPageControls(catalog.HYPERFINE_DATA);
  diagramNavigation=initDiagramNavigation({svg:levelDiagram,transitions:atlasTransitions,calculator,selectionId,
    destination:document.getElementById('atlasMfPanel'),navigate:false,
    groupLabel:'¹⁷¹Yb 能级与跃迁图，选择跃迁线，同步查看 mF 分量图、系数、数据与性质。',
    lineAction:'选择并同步查看 mF 分量、系数与数据',
    hideTooltip:tooltips.hideTooltip,closeLevelDetails});
  document.getElementById('hfsClose').addEventListener('click',()=>{
    closeLevelDetails();
    const lines=[...levelDiagram.querySelectorAll('.transition-line[role="button"]')];
    const available=lines.filter(line=>line.getAttribute('aria-disabled')!=='true');
    (available.find(line=>line.getAttribute('aria-pressed')==='true')||available[0]||levelDiagram).focus({preventScroll:true});
  });
  const versions={softwareVersion:SOFTWARE_VERSION,appCommit:APP_COMMIT,
    datasetVersion:catalog.DATASET_VERSION,datasetHash:catalog.DATASET_MANIFEST.contentHash,formulaVersion:FORMULA_VERSION,
    worktreeDirty:WORKTREE_DIRTY};
  document.querySelector('[data-page="properties"]').addEventListener('click',event=>{
    const button=event.target.closest?.('button[data-query-transition]');
    if (!button) return;
    const transition=catalog.RYDBERG_SERIES_TRANSITIONS.find(row=>row.id===button.dataset.queryTransition);
    if (!transition) return;
    calculator.loadTransition(transition);
    const destination=document.getElementById(button.dataset.queryTool || 'atlasMfPanel');
    createChannelNavigation({destination,hideTooltip:tooltips.hideTooltip})();
  });
  initDataBrowser({transitions:CORE_TRANSITIONS,calculator,tables,versions,
    onOpenTransition(transition){
      calculator.loadTransition(transition);
      enterChannels();
    },
    onLoadComparison(state){
      charts.applyConfiguration(state,{solveFor:'rabi',units:state.calculatorUnits});tooltips.hideTooltip();
      createChannelNavigation({destination:document.getElementById('secRabi')})();
    }
  });
  const configStatus=document.getElementById('configStatus');
  initResultExportControls({calculator,charts,versions,status:configStatus});
  initCalculationRecordExport({calculator,charts,versions,status:configStatus});
  document.getElementById('configExport').addEventListener('click',()=>{
    try{
      const state=calculator.getState();
      if(state.inputStatus!=='valid')throw Error('请先修正输入并得到有效结果，再导出计算配置。');
      const config=exportCalculationConfig({...state,chartView:charts.getChartView()},versions);
      const blob=new Blob([JSON.stringify(config,null,2)+'\n'],{type:'application/json'});
      const url=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=url;a.download=`171yb-${state.transition.id}-config.json`;a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      configStatus.textContent='已保存计算配置，包含计算参数、通道、版本及图表视图。';
    }catch(error){configStatus.textContent=error.message;}
  });
  initSavedRecordView({calculator,charts,versions,status:configStatus});
  const title=result.querySelector('.result-title'), number=result.querySelector('.result-number'), unit=result.querySelector('.result-unit');
  const stickyResult=document.querySelector('[data-rabi-sticky]');
  const outputDetails=result.querySelector('[data-rabi-output]');
  const conditions=result.querySelector('.result-conditions'), error=result.querySelector('.result-error');
  const channelAction=document.getElementById('rabiChannelAction');
  const chooseChannel=document.getElementById('rabiChooseChannel');
  const power=result.querySelector('[data-result-power]'), waist=result.querySelector('[data-result-waist]');
  const dipoleValue=result.querySelector('[data-result-dipole]'), target=result.querySelector('[data-result-target]');
  const dipoleFactor=result.querySelector('[data-result-dipole-factor]');
  const dipoleLine=result.querySelector('.result-dipole-line');
  const dipoleSymbol=result.querySelector('[data-result-dipole-symbol]');
  const formulaVariables=Object.fromEntries([...document.querySelectorAll('[data-rabi-variable]')].map(node=>[node.dataset.rabiVariable,node]));
  document.querySelector('[data-rabi-frequency-units]').textContent=[...document.querySelectorAll('.rp-calc-unit[data-field="rabi"] option')].reverse().map(option=>option.value).join(' / ');
  const derived=result.querySelector('.result-derived');
  const piTime=derived.querySelector('[data-result-pi-time]');
  const intensity=derived.querySelector('[data-result-intensity]');
  const evidence=result.querySelector('.result-evidence');
  const announcement=document.getElementById('rabiAnnouncement');
  let announcementTimer, nextAnnouncement;
  let evidenceKey;
  calculator.onChange(state=>{
    document.querySelectorAll('#levelDiagram .transition-line').forEach(g=>g.classList.toggle('selected-trans',g.dataset.id===selectionId(state)));
    const solved=currentSolvedQuantity(state);
    result.setAttribute('aria-label','当前工作点的'+solved.label);
    const pending=state.inputStatus==='needs-channel';
    const issue=state.selectionIssue;
    const issueLabel=issue?.status==='forbidden'?'禁戒':issue?'数据或旧链接对不上':'';
    const transitionId=issue?issue.requested?.transitionId:state.transition?.id;
    result.dataset.status=state.inputStatus;
    title.textContent=pending?'':issueLabel?[issueLabel,transitionId].filter(Boolean).join(' · '):solved.label;
    const valid=state.inputStatus==='valid' && solved.value!==null;
    const reading=naturalRabiQuantity(solved.key, {power:state.beamInput?.power_mW,waist:state.beamInput?.size_um,rabi:state.fR_MHz}[solved.key]);
    number.textContent=valid?displayQuantityNumber(reading):'—';
    unit.textContent=valid?' '+reading.unit:'';
    number.parentElement.hidden=pending;
    outputDetails.hidden=pending||Boolean(issue)||state.inputStatus==='unsupported';
    const selection=pending?buildSelectionContext(state):null;
    error.hidden=valid;
    error.textContent=valid?'':pending?`还差一步：请选择具体的 mF 通道。当前分支为 ${selection.channelText}。`
      : state.inputStatus==='invalid'?'当前参数未得到结果，请查看参数区的提示。':state.inputError||'请选择适用跃迁与输入';
    const missingTransition=issue&&toolTransitionUnavailable(state);
    const canChooseChannel=pending||issue?.status==='forbidden'||issue?.status==='mismatch';
    channelAction.hidden=!canChooseChannel;
    channelAction.querySelector('a').hidden=Boolean(missingTransition);
    chooseChannel.dataset.toolFocus=missingTransition?'rabiTransition':'toolsChannel';
    chooseChannel.textContent=missingTransition?'选择库中跃迁':issue?.status==='forbidden'?'改选允许的 mF 通道'
      : issue?.status==='mismatch'?'重新选择 mF 通道':'选择 mF 通道';
    const beam=state.beamDefinition;
    const converted=beam?.powerPlane==='upstream'||beam?.powerBasis==='linear-total'||beam?.sizeKind==='diameter';
    conditions.hidden=!valid||!converted;
    const hasTarget=valid && solved.key!=='rabi';
    target.parentElement.hidden=!hasTarget;
    target.textContent=hasTarget?displayQuantity(naturalRabiQuantity('rabi',state.fR_MHz)):'';
    power.textContent=valid?displayQuantity(naturalRabiQuantity('power',state.P_mW)):'';
    waist.textContent=valid?displayQuantity(naturalRabiQuantity('waist',state.w_um)):'';
    const adoptedDipole=valid?catalog.getDipoleQuantity(state.transition.id,state.F_upper):null;
    dipoleValue.textContent=valid?displayQuantity({value:state.dEff,unit:'ea₀'}):'';
    dipoleFactor.textContent=adoptedDipole?displayQuantityNumber({value:state.dEff/Math.abs(adoptedDipole.value)}):'';
    dipoleLine.hidden=!adoptedDipole;
    if(adoptedDipole){
      const electronic=adoptedDipole.convention==='J-reduced';
      const subscript=document.createElement('sub');
      subscript.textContent=electronic?'J':'F';
      dipoleSymbol.replaceChildren(electronic?'d':'D',subscript);
    }
    formulaVariables.power.textContent=power.textContent||'—';
    formulaVariables.waist.textContent=waist.textContent||'—';
    formulaVariables.dipole.textContent=dipoleValue.textContent||'—';
    formulaVariables.rabi.textContent=valid?displayQuantity(naturalRabiQuantity('rabi',state.fR_MHz)):'—';
    derived.hidden=!valid||!state.rabiWorkpoint;
    if(!derived.hidden){
      const metrics=rabiDerivedReadings({piTime_s:state.rabiWorkpoint.tPi,frequency_Hz:state.rabiWorkpoint.fR,
        intensity_W_m2:state.rabiWorkpoint.I0});
      piTime.textContent=state.rabiWorkpoint.fR===0&&getBeamFactors(state.beamDefinition,state.pol).componentFraction===0
        ? '∞（当前光束不驱动所选偏振）' : metrics.piTime;
      intensity.textContent=metrics.intensity;
    }else{
      piTime.textContent='';
      intensity.textContent='';
    }
    const announcementText=valid?`${solved.label} ${displayQuantity(reading)}${derived.hidden?'':`，π 时间 ${piTime.textContent}`}`
      : state.inputStatus==='invalid'?state.inputError:error.textContent;
    stickyResult.hidden=!valid;
    if(valid)stickyResult.textContent=`${solved.label} ${displayQuantity(reading)} · tπ ${piTime.textContent}`;
    if(nextAnnouncement!==announcementText){
      nextAnnouncement=announcementText;
      clearTimeout(announcementTimer);
      announcementTimer=setTimeout(()=>{announcement.textContent=nextAnnouncement;},500);
    }
    const review=buildEvidenceView(state);
    const key=JSON.stringify([review.contextKey,issue]);
    if(evidenceKey===key)return;
    evidenceKey=key;
    const previousOpen=evidence.querySelector('details')?.open;
    evidence.replaceChildren();
    if(state.transition&&!pending&&!issue){
      const dipole=createDipoleFieldView(state.transition.id,state.selectedChannel?.Fp ?? state.F_upper);
      const benchmark=review.comparisons.find(item=>item.id==='kroeze-t2-theory'&&item.status==='theory-compatible');
      const validation=document.createElement('p');validation.className='result-validation';
      validation.textContent=benchmark?'该通道的固定文献算例已复现 · 未独立实验验证':review.summary;
      const basis=document.createElement('p');basis.className='result-basis';
      const adoption=getRecordAdoption(state.transition.id,state.F_upper);
      basis.textContent=dipole?`采用 ${dipole.valueText}（${dipole.convention||'约定待核查'}） · ${adoption.label}`:'矩阵元：当前记录缺失';
      evidence.append(validation);
      const detail=document.createElement('details');detail.open=Boolean(previousOpen);
      const summary=document.createElement('summary');summary.textContent='证据与适用条件';detail.append(summary,basis);
      if(isZeroField(adoption.conditions)){
        const limit=document.createElement('p');limit.textContent='B=E=0 · 模型不确定度未建立，独立实验标定待补。';detail.append(limit);
      }
      if(dipole?.missingArtifact){
        const artifact=document.createElement('p'), badge=document.createElement('span');
        badge.className='rabi-pending-badge';badge.textContent='待补';
        artifact.append(badge,' 原始计算的 Notebook、Run 与版本定位');detail.append(artifact);
      }
      if(benchmark){
        const fixed=document.createElement('p');
        fixed.textContent=`Kroeze v2 第 24 页表 10：原子处 σ⁺ 分量功率 ${benchmark.power_mW} mW，1/e² 强度半径 w₀=${benchmark.waist_um} µm。固定算例计算 Ω/2π 为 ${displayQuantity(naturalRabiQuantity('rabi',benchmark.calculatedRabi_MHz))}，文献 Ω/2π 为 ${benchmark.publishedRabi_MHz}(${Math.round(benchmark.publishedRabiUncertainty_MHz*1000)}) MHz。偏振按表列态对 ΔmF=+1 核对。`;
        detail.append(fixed);
      }
      const explanation=document.createElement('p');explanation.textContent='工作点取高斯光束中心。完整 Rabi 不确定度和独立实验标定待补。';detail.append(explanation);
      if(dipole){
        const angular=document.createElement('p');
        angular.textContent=state.convention==='J-reduced'
          ? 'J 级约化量的角向因子含 J→F 的 6j 重耦合权重与所选通道的 Clebsch–Gordan 投影。'
          : 'F 级约化量的角向因子为所选通道的 Clebsch–Gordan 系数除以 √(2F′+1)。';
        const uncertainty=document.createElement('p');
        uncertainty.textContent=`矩阵元不确定度：${dipole.uncertainty} · ${dipole.review}`;
        detail.append(angular,uncertainty);
      }
      evidence.append(detail);
      const sourceLink=document.createElement('a');
      sourceLink.href='#selectedSource';sourceLink.textContent='本跃迁数值与来源';
      if(dipole?.sourceId){
        const name=dipoleSourceName(catalog.getSourceRecord(dipole.sourceId),state.transition.id);
        if(name)sourceLink.textContent+=` · ${name}`;
        sourceLink.dataset.resultDipoleSource='';sourceLink.title=dipole.sourceId;
      }
      const reviewLink=document.createElement('a');reviewLink.href='#evidenceReview';reviewLink.dataset.evidenceOpen=review.calculationSource?'calculation':'';
      reviewLink.textContent=review.calculationSource?'查看计算记录':'核查记录';
      const links=document.createElement('div');links.className='rabi-evidence-links';links.append(sourceLink,reviewLink);
      if(review.comparisons.some(item=>item.id==='pizzocaro-578-workpoint')){
        const comparison=document.createElement('a');comparison.href='#pizzocaroT3Comparison';comparison.textContent='Pizzocaro 2017 条件对照';links.append(comparison);
      }
      evidence.append(links);
    }
  });
  const versionInfo=document.getElementById('versionInfo');
  const versionEntries=[['软件',SOFTWARE_VERSION],['数据',catalog.DATASET_VERSION],['公式',FORMULA_VERSION],['代码基线',APP_COMMIT?APP_COMMIT.slice(0,8):'本地开发版'],['界面修订',document.documentElement.dataset.uiRevision||'未标记']];
  versionInfo.replaceChildren();
  for(const [label,value] of versionEntries){
    const entry=document.createElement('div');entry.className='version-entry';
    const term=document.createElement('dt');term.textContent=label;
    const description=document.createElement('dd');description.textContent=value;
    entry.append(term,description);versionInfo.append(entry);
  }
  const versionState=document.getElementById('versionState');
  versionState.textContent=WORKTREE_DIRTY?'含本地未提交改动':'工作区无未提交改动';
  versionState.dataset.dirty=String(WORKTREE_DIRTY);
  initDocsPages(versions);
  initGlobalSearch({navigation:docs});
  if(initialHash.length>1&&(!initialTarget||initialTarget.closest('#pageLevels, #secRabi'))){
    // The restored anchor needs the rendered content and the measured sticky bars.
    requestAnimationFrame(()=>{if(location.hash===initialHash)docs.route({force:true});});
  }
  const restoreTools = [
    initZeemanTool({calculator,versions}),
    initLifetimeTool({calculator,versions}),
    initPolarizabilityTool({calculator,versions}),
    initRydbergInteractionTool({calculator,versions,selectionId}),
  ];
  const restoreRecord = initRecordLinks({host:document.getElementById('recordLinks'),calculator,charts,versions});
  initSelectionLocation({calculator,restoreRecord,restoreTools});
  onboarding=initOnboarding({calculator});
  document.documentElement.dataset.appReady='true';
}
