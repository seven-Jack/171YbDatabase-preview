import { powerFromRabiHz, rabiHz } from '../physics/rabi.js';
import { PhysicsInputError } from '../physics/constants.js';
import { evaluateRabiWorkpoint, solveRabiPower, solveRabiWaist } from '../physics/rabi-workpoint.js';
import { checkedMagnitude, convert, fromSI, toSI } from '../physics/units.js';
import { displayQuantity, naturalRabiQuantity } from './solved-quantity.js';
import { parseAxisMaximum, hasFiniteRange, bindAxisMaximumInput, niceAxisMaximum, linearChartTicks, formatChartTick } from './chart-ranges.js';
import { getDipoleQuantity } from '../data/catalog.js';
import { createDipoleFieldView, rabiChannelSelection } from './source-panel.js';
import { DEFAULT_BEAM_DEFINITION, validateBeamDefinition, getBeamFactors, getSizeFactor, normalizeBeamInput, denormalizeSolvedInput } from '../physics/beam-conventions.js';
import {buildFocusRanges} from './chart-readout.js';
import {initChartProbes} from './chart-probes.js';
import {createChartPresentation, PAPER_THEME, SERIES_DASHES} from './chart-presentation.js';

// A supplied waist identifies a model point on a curve; legacy coordinate-only
// consumers remain explicitly labelled. Citations always belong to the input d.
export function buildRabiProbeTooltip({state,kind,powerText,waistText,rabiText,workpoint}) {
  const transition=state?.transition;
  const Fp=state?.selectedChannel?.Fp??state?.F_upper;
  const quantity=transition&&getDipoleQuantity(transition.id,Fp);
  const field=transition&&createDipoleFieldView(transition.id,Fp);
  const rows=[{label:'P（图轴）',value:powerText}];
  const modelPoint=kind==='heat'||!!waistText;
  if(modelPoint) rows.push({label:'束腰 w₀',value:waistText});
  rows.push({label:modelPoint?'Ω/2π':'Ω/2π（坐标）',value:rabiText});
  if(field&&quantity?.value!==null) rows.push({
    label:kind==='heat'?'模型输入 d':'曲线依据 d',
    value:field.valueText,
    sourceIds:[quantity.sourceId],
    note:[field.branch,field.convention,field.kind].filter(Boolean).join(' · ')
  });
  return {id:transition?.id||'RABI',title:workpoint?'当前工作点':kind==='heat'?'参数图读数':modelPoint?'曲线吸附读数':'曲线坐标',rows,
    footnote:modelPoint?'模型换算 · 未独立验证':'图轴坐标 · 非曲线上取值'};
}

export function initRabiCharts(calculator,{showCompactTooltip,scheduleTooltipHide,hideTooltip}={}) {
  const style=typeof getComputedStyle==='function'?getComputedStyle(document.documentElement):null;
  const token=(name,fallback)=>style?.getPropertyValue(name).trim()||fallback;
  const fontFamily = token('--font-ui', 'system-ui, sans-serif');
  const screenTheme = {
    text:token('--calc-muted','#505050'),background:token('--calc-paper','#fcfcfc'),
    font:`${token('--calc-note-size','12px')} ${fontFamily}`,
    grid:token('--calc-chart-grid','#e1e4e5'),axis:token('--calc-chart-axis','#626262'),
    calloutBackground:token('--calc-card','#ffffff'),
    calloutText:token('--calc-accent','#2472a4'),calloutBorder:token('--calc-accent','#2472a4'),
    pin:token('--calc-chart-pin','#743b00'),
  };
  const paperTheme = {...screenTheme,...PAPER_THEME,font:`13px ${fontFamily}`};
  const presentation=createChartPresentation();
  const chartGrid=document.querySelector('.rabi-viz-grid');
  let chartTheme=screenTheme;
  const seriesDash=i=>SERIES_DASHES[i%SERIES_DASHES.length];
  let fixedColor=null;
  let colorInputUnit;
  let lockedAxes=null;
  // ---- Display helpers: read from HFCalc state ----
  function getPFactor() {
    var s = calculator ? calculator.getState() : null;
    return document.getElementById('powerAxisConvention').value==='sigma-double' && s && (s.pol==='sigmap'||s.pol==='sigmam') ? 2 : 1;
  }
  function getPwrUnit() {
    var s = calculator ? calculator.getState() : null;
    return s ? s.powerUnit : 'mW';
  }
  function getRabiUnitLabel() {
    var s = calculator ? calculator.getState() : null;
    return s ? s.rabiUnit : 'MHz';
  }
  // mW → display power factor (e.g. µW: ×1000)
  function pwrDispFactor() { return convert(1,'power','mW',getPwrUnit()); }
  // MHz → display Rabi factor (e.g. Hz: ×1e6)
  function rabiDispFactor() { return convert(1,'frequency','MHz',getRabiUnitLabel()); }
  // Combined: single-component mW → display power

  // Turbo-like colormap (approximation) for heatmap
  function turboColor(t) {
    // t: 0..1
    t = Math.max(0, Math.min(1, t));
    // Approximation of matplotlib turbo colormap via 5 control points
    var stops = [
      [0.0,  [48, 18, 59]],
      [0.25, [64, 70, 180]],
      [0.5,  [34, 165, 138]],
      [0.75, [190, 216, 65]],
      [1.0,  [252, 230, 40]]
    ];
    for (var i = 0; i < stops.length - 1; i++) {
      if (t >= stops[i][0] && t <= stops[i+1][0]) {
        var f = (t - stops[i][0]) / (stops[i+1][0] - stops[i][0]);
        var c0 = stops[i][1], c1 = stops[i+1][1];
        return [
          Math.round(c0[0] + f * (c1[0] - c0[0])),
          Math.round(c0[1] + f * (c1[1] - c0[1])),
          Math.round(c0[2] + f * (c1[2] - c0[2]))
        ];
      }
    }
    return [255, 255, 255];
  }

  var curveScale = 'lin'; // 'lin' or 'log'
  var waistDefaults = [25, 50, 75, 100, 150, 200]; // µm — 默认束腰，非法输入回退到此
  var waistSeries = waistDefaults.slice(); // µm — 当前生效束腰（可由图例输入控件编辑）
  const curveColors = ['#2472a4', '#2e7d5b', '#c2601d', '#7a4fa0', '#6b6b6b']
    .map((fallback,index)=>token(`--calc-series-${index+1}`,fallback));
  // 每条束腰曲线默认可见。
  var curveVisible = waistSeries.map(function() { return true; });
  // 标记每条束腰线是否为默认预设（true=默认 25/50/75/100/150/200µm，false=用户修改或新增）
  var waistIsDefault = waistSeries.map(function() { return true; });

  // 上次绘制的曲线图几何（供悬停读数反算 x/y 用）
  var curveGeom = null;
  var heatGeom = null;
  // Read-only export snapshots come from the same draw pass, not a second model.
  var curveExport = null, heatExport = null, heatRaster = null;
  var lastDrawnKey = null;
  var chartProbes = null;
  var focusedView = null;
  var focusedPointKey = null;
  var focusBaseScale = null;
  let scanRange='workpoint';
  function leaveFocusedView(){
    if(focusBaseScale)curveScale=focusBaseScale;
    focusedView=null;focusedPointKey=null;focusBaseScale=null;
    document.getElementById('rpScaleLin').classList.toggle('active',curveScale==='lin');
    document.getElementById('rpScaleLog').classList.toggle('active',curveScale==='log');
  }
  function workingPointKey(state){return JSON.stringify([state.transition?.id,state.F_lower,state.F_upper,state.pol,
    state.dEff,state.selectedChannel,state.beamDefinition,state.P_mW,state.w_um,state.fR_MHz,state.inputStatus]);}
  function getWorkpoint(){
    const state=calculator.getState();
    return state.inputStatus==='valid'&&state.rabiWorkpoint
      ?{power_mW:state.P_mW,waist_um:state.w_um,rabi_Hz:state.rabiWorkpoint.fR}:null;
  }
  function focusRangeFor(state,scale=curveScale){
    const range=state.inputStatus==='valid'&&buildFocusRanges({power:state.P_mW,rabi:state.fR_MHz,waist:state.w_um,scale});
    if(!range)return null;
    const pf=getPFactor()*pwrFactor(curveAxis.x.unit),rf=rabiFactor(curveAxis.y.unit),wf=waistFactor(heatAxis.yUnit);
    if(!hasFiniteRange(range.powerMin*pf,range.powerMax*pf)||scale==='log'&&!(range.powerMin*pf>0)
      ||!hasFiniteRange(0,range.rabiMax*rf)||!(range.waistMin*wf>0)||!hasFiniteRange(range.waistMin*wf,range.waistMax*wf))return null;
    try {
      rabiHz(state.dEff,range.powerMax,range.waistMin);
    } catch(error) {
      if(!(error instanceof PhysicsInputError))throw error;
      return null;
    }
    return range;
  }
  function refreshFocusedView(state) {
    const range=focusRangeFor(state);
    focusedView=range?{...range,heatPowerMax:range.powerMax}:null;
    focusedPointKey=workingPointKey(state);
    if(!range)return;
    focusBaseScale??=curveScale;
    if(autoAxis.x&&autoUnitFlag.x)scaleAxisUnit('x',autoPwrUnit(range.powerMax*getPFactor()));
    if(autoAxis.y&&autoUnitFlag.y)scaleAxisUnit('y',autoRabiUnit(range.rabiMax));
  }

  // Axis display state: unit + optional user-set max (null => auto)
  var curveAxis = {
    x: { unit: getPwrUnit(), max: 200 },
    y: { unit: getRabiUnitLabel(), max: 1000 }
  };
  // Heatmap axis ranges follow the curve chart by default; user can override
  // the upper limits via the heatmap's own axis inputs (null => follow/auto).
  // Power maxima use the shared displayed power unit; waist maxima stay in µm.
  var heatAxis = { xMax: null, yMax: null, yUnit: 'µm' };
  var drawnLimits = { curveX: null, curveY: null, heatX: null, heatY: null };
  var lastValidRanges = Object.create(null);
  function safeAxisRange(key, minimum, maximum, factor) {
    const input = axisInputs[key];
    if (hasFiniteRange(minimum, maximum)) {
      lastValidRanges[key] = { minimum: minimum / factor, maximum: maximum / factor };
      if (input?.dataset.rangeErrorSource === 'range') setAxisFeedback(input, '', false);
      return { minimum, maximum };
    }
    setAxisFeedback(input, '上限必须大于当前下限；仍显示上一有效范围。', true, 'range');
    const previous = lastValidRanges[key];
    // A valid initial draw precedes user interaction; this fallback also guards
    // against an unusable automatic range on the first render.
    const fallback = previous || { minimum: key === 'heatY' ? 1 : 0.1, maximum: 200 };
    return { minimum: fallback.minimum * factor, maximum: fallback.maximum * factor };
  }
  function getCurvePowerRange() {
    const pf = getPFactor() * pwrFactor(curveAxis.x.unit);
    if(lockedAxes)return {minimum:lockedAxes.curveMin*pf,maximum:lockedAxes.curveMax*pf};
    if(focusedView)return {minimum:focusedView.powerMin*pf,maximum:focusedView.powerMax*pf};
    const minimum = (curveScale === 'log' ? 0.1 : 0) * pf;
    const requested = curveAxis.x.max ?? (curveScale === 'log' ? 5000 : 1000) * pf;
    const maximum = autoAxis.x ? niceAxisMaximum(requested) : requested;
    return safeAxisRange('curveX', minimum, maximum, pf);
  }
  function getHeatRange() {
    var pUnit = curveAxis.x.unit;
    var pf = getPFactor() * pwrFactor(pUnit);
    var isSigma = getPFactor() === 2;
    if(lockedAxes){
      const wf=waistFactor(heatAxis.yUnit);
      return {pUnit,wUnit:heatAxis.yUnit,pf,wf,isSigma,Pmin:lockedAxes.heatMin*pf,
        Pmax:lockedAxes.heatMax*pf,Wmin:lockedAxes.waistMin*wf,Wmax:lockedAxes.waistMax*wf};
    }
    if(focusedView){
      const wf=waistFactor(heatAxis.yUnit);
      return {pUnit,wUnit:heatAxis.yUnit,pf,wf,isSigma,
        Pmin:focusedView.powerMin*pf,Pmax:focusedView.heatPowerMax*pf,
        Wmin:focusedView.waistMin*wf,Wmax:focusedView.waistMax*wf};
    }
    var defaultPmax_mW = curveScale === 'lin' ? 1000 : 5000;
    var Pmin_mW = 0;
    var Pmax, Pmin;
    // Heatmap X: heatAxis override first, then curve chart, then default
    if (heatAxis.xMax !== null && isFinite(heatAxis.xMax) && heatAxis.xMax > 0) {
      Pmax = heatAxis.xMax;
      Pmin = Pmin_mW * pf;
    } else if (curveAxis.x.max !== null && isFinite(curveAxis.x.max) && curveAxis.x.max > 0) {
      Pmax = getCurvePowerRange().maximum;
      Pmin = Pmin_mW * pf;
    } else {
      Pmax = defaultPmax_mW * pf;
      Pmin = Pmin_mW * pf;
    }

    var wUnit = heatAxis.yUnit;
    var wf = waistFactor(wUnit);
    var visWaists = [];
    waistSeries.forEach(function(w, idx) {
      if (curveVisible[idx]) visWaists.push(w);
    });
    var Wmin, Wmax;
    // Heatmap Y: heatAxis override first, then auto-compute from visible waists
    if (heatAxis.yMax !== null && isFinite(heatAxis.yMax) && heatAxis.yMax > 0) {
      Wmax = heatAxis.yMax * wf;
      if (visWaists.length > 0) {
        var wMin_h = Math.min.apply(null, visWaists);
        Wmin = Math.max(1, wMin_h * 0.5) * wf;
      } else {
        Wmin = 10 * wf;
      }
    } else if (visWaists.length > 0) {
      var wMin = Math.min.apply(null, visWaists);
      var wMax = Math.max.apply(null, visWaists);
      Wmin = Math.max(1, wMin * 0.5) * wf;
      Wmax = niceAxisMaximum(wMax * 1.5 * wf);
    } else {
      Wmin = 10 * wf;
      Wmax = 200 * wf;
    }

    const powerRange = safeAxisRange('heatX', Pmin, Pmax, pf);
    const waistRange = safeAxisRange('heatY', Wmin, Wmax, wf);
    return {
      pUnit: pUnit, wUnit: wUnit, pf: pf, wf: wf, isSigma: isSigma,
      Pmax: powerRange.maximum, Pmin: powerRange.minimum,
      Wmax: waistRange.maximum, Wmin: waistRange.minimum
    };
  }

  // Chart dimensions (in pixels, computed on resize)
  // Reserve the same colour-bar gutter in both charts, so their axes and
  // plotted data rectangles match as well as their outer canvases.
  var pad = { left: 68, right: 116, top: 27, bottom: 50 };
  // Heatmap labels include saturation signs and units; reserve their full width.
  let compactCharts=false;

  function pwrFactor(unit) { return convert(1,'power','mW',unit); }
  function rabiFactor(unit) { return convert(1,'frequency','MHz',unit); }
  function waistFactor(unit) { return convert(1,'length','µm',unit); }
  // Ceil to 2 significant figures — tight rounding so the value stays within
  // ~9% of the input. Used for axis max when we want the top curve endpoint
  // close to the plot corner (diagonal effect). The 1–2–5 scheme can jump up to 2×
  // (e.g. 55→100), pushing the curve far below the diagonal.
  function ceil2sf(x) {
    if (x <= 0 || !isFinite(x)) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(x)) - 1);
    return Math.ceil(x / p) * p;
  }

  // ===== Multi-curve chart =====
  var curveCanvas = document.getElementById('rpCurveCanvas');
  var curveCtx = curveCanvas.getContext('2d');
  var curveTip = document.getElementById('rpCurveTip');
  var curveWrap = document.getElementById('rpCurveWrap');

  function resizeCanvas(canvas) {
    var dpr = window.devicePixelRatio || 1;
    var rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    for (const [side,value] of Object.entries(pad)) canvas.parentElement.style.setProperty('--axis-'+side,value+'px');
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: rect.width, h: rect.height };
  }

  function publishGeometry(canvas,g,kind){
    Object.assign(canvas.dataset,{plotLeft:g.left,plotTop:g.top,plotWidth:g.plotW,plotHeight:g.plotH,
      xMin:g.Pmin,xMax:g.Pmax,xFactor:g.pf,scale:g.scale,
      yMin:kind==='curve'?0:g.Wmin,yMax:kind==='curve'?g.yMax:g.Wmax,yFactor:kind==='curve'?g.rf:g.wf});
  }

  function drawCurveChart(d_ea0, workpoint) {
    var dim = resizeCanvas(curveCanvas);
    var W = dim.w, H = dim.h;
    var ctx = curveCtx;
    ctx.clearRect(0, 0, W, H);
    var exportXTicks=[],exportYTicks=[],exportWorkPoint=null;

    var plotW = W - pad.left - pad.right;
    var plotH = H - pad.top - pad.bottom;

    // Display units selected by user; sigma experimental factor included
    var pUnit = curveAxis.x.unit;
    var rUnit = curveAxis.y.unit;
    var pf = getPFactor() * pwrFactor(pUnit);
    var rf = rabiFactor(rUnit);
    var isSigma = getPFactor() === 2;

    // Data range (display units)
    const powerRange = getCurvePowerRange();
    var Pmax = powerRange.maximum, Pmin = powerRange.minimum;

    // Auto y max unless user set
    var maxRabi = 0;
    var Pmax_mW = Pmax / pf;
    waistSeries.forEach(function(w) {
      var fR = rabiHz(d_ea0, Pmax_mW, w) / 1e6 * rf;
      if (fR > maxRabi) maxRabi = fR;
    });
    if (maxRabi <= 0) maxRabi = 1;
    var yMax = safeAxisRange('curveY', 0,
      lockedAxes?lockedAxes.rabiMax*rf:focusedView?focusedView.rabiMax*rf
        :autoAxis.y ? niceAxisMaximum(Math.max(curveAxis.y.max ?? 0, maxRabi)) : curveAxis.y.max, rf).maximum;
    drawnLimits.curveX = Pmax;
    drawnLimits.curveY = yMax;
    updatePowerAxisLabels(isSigma);

    function xScale(P) {
      if (curveScale === 'log') {
        return pad.left + (Math.log10(P) - Math.log10(Pmin)) / (Math.log10(Pmax) - Math.log10(Pmin)) * plotW;
      }
      return pad.left + (P - Pmin) / (Pmax - Pmin) * plotW;
    }
    function yScale(fR_disp) {
      return pad.top + plotH - (fR_disp / yMax) * plotH;
    }

    // Background
    ctx.fillStyle = chartTheme.background;
    ctx.fillRect(pad.left, pad.top, plotW, plotH);

    // Grid lines + y axis labels
    ctx.strokeStyle = chartTheme.grid;
    ctx.fillStyle = chartTheme.text;
    ctx.font = chartTheme.font;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 1;
    for (const yVal of linearChartTicks(0, yMax, plotH, 42)) {
      var y = yScale(yVal);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + plotW, y);
      ctx.stroke();
      if (y - pad.top >= 18) {
        const label = formatChartTick(yVal);
        ctx.fillText(label, pad.left - 8, y);
        exportYTicks.push({value:yVal,position:y,label});
      }
    }

    // X axis grid + labels (in display power)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    var xTicks;
    if (curveScale === 'log') {
      xTicks=[];
      const firstExponent=Math.floor(Math.log10(Pmin)),lastExponent=Math.ceil(Math.log10(Pmax));
      for(let exponent=firstExponent;Number.isFinite(exponent)&&exponent<=lastExponent;exponent++){
        for(const mantissa of [1,2,5]){const tick=mantissa*10**exponent;if(tick>=Pmin&&tick<=Pmax)xTicks.push(tick);}
      }
    } else {
      xTicks = linearChartTicks(Pmin, Pmax, plotW, 56);
    }
    var lastXLabel=-Infinity;
    xTicks.forEach(function(p) {
      if (p < Pmin || p > Pmax) return;
      var x = xScale(p);
      ctx.beginPath();
      ctx.moveTo(x, pad.top);
      ctx.lineTo(x, pad.top + plotH);
      ctx.strokeStyle = chartTheme.grid;
      ctx.stroke();
      if(x-lastXLabel>=48&&pad.left+plotW-x>=48){ctx.fillText(formatChartTick(p),x,pad.top+plotH+8);lastXLabel=x;exportXTicks.push({value:p,position:x,label:formatChartTick(p)});}
    });

    // Axis titles and endpoint maxima are accessible HTML controls on the axes.

    if (d_ea0 <= 0) {
      ctx.fillStyle = chartTheme.text;
      ctx.font = chartTheme.font;
      ctx.textAlign = 'center';
      ctx.fillText('数据待补，无法生成 Rabi-P 图', pad.left + plotW / 2, pad.top + plotH / 2);
      return;
    }

    // Draw curves
    var nPts = 200;
    const probeCurves=waistSeries.map((waist_um,id)=>({id,waist_um,visible:curveVisible[id],color:curveColors[id%curveColors.length],dash:seriesDash(id),points:[],samples:[]}));
    let workpointCurve=workpoint&&probeCurves.find(curve=>curve.visible&&Math.abs(curve.waist_um/workpoint.waist_um-1)<=1e-12);
    if(workpoint&&!workpointCurve){
      const id=probeCurves.length;
      workpointCurve={id,waist_um:workpoint.waist_um,visible:true,color:curveColors[id%curveColors.length],dash:seriesDash(id),points:[],samples:[]};
      probeCurves.push(workpointCurve);
    }
    const legendWorkpoint=document.getElementById('rpWorkpointCurve');
    const currentWaist=workpoint?displayQuantity(naturalRabiQuantity('waist',workpoint.waist_um)):'';
    legendWorkpoint.hidden=!workpointCurve;
    if(workpointCurve){
      legendWorkpoint.style.setProperty('--rabi-workpoint-stroke',workpointCurve.color);
      legendWorkpoint.textContent=`工作点曲线 · w₀=${currentWaist}`;
    }
    const temporaryWaistCalibration=workpointCurve?.id===waistSeries.length?rabiHz(d_ea0,1,1):null;
    ctx.save();ctx.beginPath();ctx.rect(pad.left,pad.top,plotW,plotH);ctx.clip();
    const plotCurve=({id,waist_um:w,visible,color,points,samples})=>{
      if (!visible) return;
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.setLineDash(seriesDash(id));
      ctx.lineWidth = id===workpointCurve?.id?3:1.8;
      ctx.lineJoin = 'round';
      for (var i = 0; i <= nPts; i++) {
        var P;
        if (curveScale === 'log') {
          P = Math.pow(10, Math.log10(Pmin) + i / nPts * (Math.log10(Pmax) - Math.log10(Pmin)));
        } else {
          P = Pmin + (i / nPts)**2 * (Pmax - Pmin);
        }
        var P_mW = P / pf;
        // The temporary curve may extend beyond the working point's representable
        // intensity. Scale the frequency at 1 mW and 1 µm directly for that curve.
        const fR_Hz = id===waistSeries.length
          ? temporaryWaistCalibration * Math.sqrt(P_mW) / w : rabiHz(d_ea0, P_mW, w);
        var fR = fR_Hz / 1e6 * rf;
        var x = xScale(P);
        var y = yScale(fR);
        if(![fR_Hz,x,y].every(Number.isFinite))break;
        points.push({x,y});
        samples.push({power_mW:P_mW,waist_um:w,rabi_Hz:fR_Hz,power_display:P,rabi_display:fR});
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    for(const curve of probeCurves)if(curve!==workpointCurve)plotCurve(curve);
    if(workpointCurve)plotCurve(workpointCurve);

    ctx.setLineDash([]);
    // Working point marker
    const workpointPower=workpoint?.power_mW*pf;
    const workpointFrequency=workpoint?.rabi_Hz/1e6*rf;
    if (workpointPower>=Pmin&&workpointPower<=Pmax&&workpointFrequency<=yMax) {
      var px = xScale(workpointPower);
      var py = yScale(workpointFrequency);
      exportWorkPoint={...workpoint,x:px,y:py};

      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fillStyle = chartTheme.calloutBackground;
      ctx.fill();
      ctx.strokeStyle = chartTheme.calloutBorder;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = chartTheme.calloutText;
      ctx.fill();
    }

    ctx.restore();
    // Axis border
    ctx.strokeStyle = chartTheme.axis;
    ctx.lineWidth = 1;
    ctx.strokeRect(pad.left, pad.top, plotW, plotH);

    // 记录几何供悬停读数反算
    curveGeom = {
      Pmin: Pmin, Pmax: Pmax, yMax: yMax,
      pf: pf, rf: rf, scale: curveScale,
      plotW: plotW, plotH: plotH,
      pUnit: pUnit, rUnit: rUnit, workpointCurveId:workpointCurve?.id,
      d_ea0: d_ea0,left:pad.left,top:pad.top,curves:probeCurves,unitPowerFactor:pwrFactor(pUnit)
    };
    publishGeometry(curveCanvas,curveGeom,'curve');
    curveExport={kind:'curve',width:W,height:H,geometry:curveGeom,theme:{...chartTheme},
      ticks:{x:exportXTicks,y:exportYTicks},workPoint:exportWorkPoint,
      powerConvention:isSigma?'2Pq':'Pq',xTitle:`功率 ${isSigma?'2Pq':'Pq'} (${pUnit})`,yTitle:`Ω/2π (${rUnit})`};
  }
  // Build legend（束腰数值可编辑 + 点击 µm 切换曲线显隐）
  function buildLegend() {
    var legend = document.getElementById('rpLegend');
    legend.innerHTML = '';
    const strip = document.createElement('div');
    strip.className = 'chart-legend-strip';
    const editor = document.createElement('details');
    editor.className = 'chart-legend-editor';
    editor.innerHTML = '<summary>编辑对照束腰</summary><div class="chart-legend-fields"></div>';
    const fields = editor.lastElementChild;
    const workpointLabel = document.createElement('span');
    workpointLabel.id = 'rpWorkpointCurve';
    workpointLabel.className = 'rabi-workpoint-curve';
    workpointLabel.hidden = true;
    strip.append(workpointLabel);
    waistSeries.forEach(function(w, i) {
      const item = document.createElement('label');
      item.className = 'lg-item' + (curveVisible[i] ? '' : ' lg-hidden');
      item.innerHTML = `<input class="lg-visibility" type="checkbox" data-idx="${i}" ${curveVisible[i] ? 'checked' : ''} aria-label="显示束腰 ${w} 微米曲线">
        <svg width="25" height="8" viewBox="0 0 25 8" class="lg-line" aria-hidden="true"><line x1="0" y1="4" x2="25" y2="4" stroke-width="2" stroke-dasharray="${seriesDash(i).join(' ') || 'none'}" stroke="${curveColors[i % curveColors.length]}"/></svg>
        <span class="lg-label">${formatChartTick(w)} µm</span>`;
      const field = document.createElement('label');
      field.className = 'lg-field';
      field.innerHTML = `w<sub>${i+1}</sub> <input class="lg-winput" type="number" min="0" step="any" value="${w}" data-idx="${i}" aria-label="束腰 w${i+1}，单位微米"> µm`;
      strip.append(item);
      fields.append(field);
    });
    legend.append(strip, editor);
    legend.querySelectorAll('.lg-visibility').forEach(function(u) {
      u.addEventListener('change', function() {
        var idx = parseInt(u.getAttribute('data-idx'), 10);
        curveVisible[idx] = u.checked;
        updateLegendVisibility();
        autoAdjustAxes();
        redrawAll();
        hideTooltip?.();
      });
    });
    // 绑定输入：聚焦自动清零等待输入；实时重算重绘，非法值回退默认
    var inputs = legend.querySelectorAll('.lg-winput');
    inputs.forEach(function(inp) {
      inp.addEventListener('focus', function() {
        // 聚焦时记录当前值并清空，等待新输入
        inp.dataset.prev = inp.value;
        inp.value = '';
      });
      inp.addEventListener('input', function() {
        var idx = parseInt(inp.getAttribute('data-idx'), 10);
        var v = parseFloat(inp.value);
        if (!isFinite(v) || v <= 0) {
          // 非法（非数 / 负 / 零 / 空串）：不立即抢回输入框，仅在失焦时回退，避免打字中途被覆盖
          return;
        }
        waistSeries[idx] = v;
        waistIsDefault[idx] = false; // 用户修改 → 不再是默认曲线
        // 需求1调整：只隐藏默认束腰线，保留用户修改过的曲线
        curveVisible[idx] = true;
        for (var ci = 0; ci < curveVisible.length; ci++) {
          if (ci !== idx && waistIsDefault[ci]) curveVisible[ci] = false;
        }
        updateLegendVisibility();
        autoAdjustAxes();
        redrawAll();
      });
      inp.addEventListener('blur', function() {
        var idx = parseInt(inp.getAttribute('data-idx'), 10);
        var raw = inp.value;
        var v = parseFloat(raw);
        if (raw.trim() === '') {
          // 清空后未输入任何内容：回退到聚焦前的原值，不触发重绘
          var prev = inp.dataset.prev;
          inp.value = (prev !== undefined && prev !== '') ? prev : waistSeries[idx];
          var pv = parseFloat(inp.value);
          if (isFinite(pv) && pv > 0) waistSeries[idx] = pv;
          return;
        }
        if (!isFinite(v) || v <= 0) {
          // 非法非空输入：回退默认值
          waistSeries[idx] = waistDefaults[idx] ?? Number(inp.dataset.prev);
          waistIsDefault[idx] = idx<waistDefaults.length;
          inp.value = waistSeries[idx];
          updateLegendVisibility();
          redrawAll();
        }
      });
      // 回车提交：失焦触发重算
      inp.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
      });
    });
  }
  buildLegend();
  // 别名：供后续动态添加束腰后重建图例
  var rebuildLegend = buildLegend;

  // 需求1辅助：根据 curveVisible 更新图例 DOM 的显隐类
  function updateLegendVisibility() {
    var legend = document.getElementById('rpLegend');
    if (!legend) return;
    var items = legend.querySelectorAll('.lg-item');
    items.forEach(function(item, i) {
      item.classList.toggle('lg-hidden', !curveVisible[i]);
      item.querySelector('.lg-label').textContent = `${formatChartTick(waistSeries[i])} µm`;
      const toggle=item.querySelector('.lg-visibility');
      toggle.checked=curveVisible[i];
      toggle.setAttribute('aria-label','显示束腰 '+waistSeries[i]+' 微米曲线');
    });
  }

  // 需求4：坐标轴自动调整模式
  // autoAxis=true 时根据可见曲线自动计算上限；用户手动输入后切为 false
  var autoAxis = { x: true, y: true };
  // Tracks whether the display unit should be auto-selected (user manual override → false)
  var autoUnitFlag = { x: true, y: true };

  // Pick best power display unit so value falls in [1, 1000)
  function autoPwrUnit(baseVal_mW) {
    if (baseVal_mW >= 1e3) return 'W';
    if (baseVal_mW >= 1) return 'mW';
    return 'µW';
  }
  // Pick best Rabi display unit so value falls in [1, 1000)
  function autoRabiUnit(baseVal_MHz) {
    if (baseVal_MHz >= 1e3) return 'GHz';
    if (baseVal_MHz >= 1) return 'MHz';
    if (baseVal_MHz >= 1e-3) return 'kHz';
    return 'Hz';
  }

  function autoAdjustAxes() {
    if(focusedView||lockedAxes)return;
    var visWaists = [];
    waistSeries.forEach(function(w, idx) {
      if (curveVisible[idx]) visWaists.push(w);
    });
    if (visWaists.length === 0) return;
    var d = getDEffForViz();
    if (d <= 0) return;

    var wMin = Math.min.apply(null, visWaists);
    var rf = rabiFactor(curveAxis.y.unit);
    var pf = pwrFactor(curveAxis.x.unit);

    // 自动 Y 上限：最上面曲线(wMin)在参考功率处的 Ω，ceil2sf 紧凑取整使右端点接近 Y 上限(对角线)
    // 当 X 也是自动模式时，用固定 200mW 参考避免反馈循环（否则每次调用用上次 Xmax 会导致值持续 creep）
    // 当 X 手动模式时，用用户设定的 X 上限
    if (autoAxis.y) {
      var testPmax_mW = autoAxis.x ? 200
        : ((curveAxis.x.max && curveAxis.x.max > 0) ? curveAxis.x.max / pf : 1000);
      var maxRabi = 0;
      visWaists.forEach(function(w) {
        var fR = rabiHz(d, testPmax_mW, w) / 1e6 * rf;
        if (fR > maxRabi) maxRabi = fR;
      });
      if (maxRabi > 0) {
        curveAxis.y.max = ceil2sf(maxRabi);
      }
    }

    // 自动 X 上限：使最小束腰曲线在 Pmax 处 Ω ≈ yMax（右端点落在右上角附近）
    if (autoAxis.x) {
      var yMaxVal = (curveAxis.y.max || 1000);
      var targetRabi = yMaxVal / rf; // display → MHz (base)
      var targetHz = targetRabi * 1e6;
      var autoPmax_mW = powerFromRabiHz(d, targetHz, wMin);
      if (autoPmax_mW > 0 && isFinite(autoPmax_mW)) {
        autoPmax_mW = ceil2sf(autoPmax_mW);
        curveAxis.x.max = autoPmax_mW * pf;
        // 设了 X 后重算 Y：最上面曲线在新 X 处的 Ω，ceil2sf 使右端点接近 Y 上限(对角线)
        if (autoAxis.y) {
          var maxRabi2 = 0;
          visWaists.forEach(function(w) {
            var fR = rabiHz(d, autoPmax_mW, w) / 1e6 * rf;
            if (fR > maxRabi2) maxRabi2 = fR;
          });
          if (maxRabi2 > 0) {
            curveAxis.y.max = ceil2sf(maxRabi2);
          }
        }
      }
    }

    // Auto-select display unit so max value falls in [1, 1000)
    // Only when autoAxis is true (full auto mode) AND autoUnitFlag is true (user hasn't manually overridden unit)
    if (autoAxis.x && autoUnitFlag.x && curveAxis.x.max && curveAxis.x.max > 0) {
      var xBase_mW = curveAxis.x.max / pf; // display → mW (base)
      var newXUnit = autoPwrUnit(xBase_mW);
      if (heatAxis.xMax !== null) heatAxis.xMax *= pwrFactor(newXUnit) / pwrFactor(curveAxis.x.unit);
      curveAxis.x.unit = newXUnit;
      curveAxis.x.max = xBase_mW * pwrFactor(newXUnit); // mW → new display
    }
    if (autoAxis.y && autoUnitFlag.y && curveAxis.y.max && curveAxis.y.max > 0) {
      var yBase_MHz = curveAxis.y.max / rf; // display → MHz (base)
      var newYUnit = autoRabiUnit(yBase_MHz);
      curveAxis.y.unit = newYUnit;
      curveAxis.y.max = yBase_MHz * rabiFactor(newYUnit); // MHz → new display
    }

    updateAxisUI();
  }

  // Pointer and touch reading are handled together by the read-only probe controller.
  document.getElementById('rpScaleLin').addEventListener('click', function() {
    curveScale = 'lin';
    if(scanRange==='workpoint')refreshFocusedView(calculator.getState());
    document.getElementById('rpScaleLin').classList.add('active');
    document.getElementById('rpScaleLog').classList.remove('active');
    redrawAll();
  });
  document.getElementById('rpScaleLog').addEventListener('click', function() {
    const range=scanRange==='workpoint'&&focusRangeFor(calculator.getState(),'log');
    const minimum = 0.1 * getPFactor() * pwrFactor(curveAxis.x.unit);
    if (!range && curveAxis.x.max !== null && !hasFiniteRange(minimum, curveAxis.x.max)) {
      setAxisFeedback(rpCurveXMax, '对数功率轴上限必须大于 ' + minimum + ' ' + curveAxis.x.unit + '；已保留原范围。', true, 'range');
      return;
    }
    curveScale = 'log';
    if(scanRange==='workpoint')refreshFocusedView(calculator.getState());
    document.getElementById('rpScaleLog').classList.add('active');
    document.getElementById('rpScaleLin').classList.remove('active');
    redrawAll();
  });

  // Axis max / unit controls
  var rpCurveXMax = document.getElementById('rpCurveXMax');
  var rpCurveXUnit = document.getElementById('rpCurveXUnit');
  var rpCurveYMax = document.getElementById('rpCurveYMax');
  var rpCurveYUnit = document.getElementById('rpCurveYUnit');
  var rpHeatXUnit = document.getElementById('rpHeatXUnit');
  var rpHeatYUnit = document.getElementById('rpHeatYUnit');
  var hfTransTitle = document.getElementById('hfTransTitle');

  function updatePowerAxisLabels(isSigma) {
    document.querySelectorAll('[data-power-axis-label]').forEach(label=>{
      label.textContent=isSigma?'2Pq':'Pq';
    });
  }

  function setNum(el, v) {
    if (!el) return;
    if (v === null || !isFinite(v)) { el.value = ''; return; }
    const value=Number(v.toPrecision(12));
    el.value=Math.abs(value)>=1e5||(value!==0&&Math.abs(value)<1e-3)
      ?value.toExponential().replace('e+','e'):String(value);
  }
  var axisInputs = {
    curveX: rpCurveXMax, curveY: rpCurveYMax,
    heatX: document.getElementById('rpHeatXMax'), heatY: document.getElementById('rpHeatYMax')
  };
  const axisNames = { curveX: '曲线功率上限', curveY: '曲线 Rabi 频率上限', heatX: '热图功率上限', heatY: '热图束腰上限' };
  const axisFeedback = new Map();
  for (const [key, input] of Object.entries(axisInputs)) {
    const message = document.createElement('p');
    message.id = input.id + 'RangeStatus';
    message.setAttribute('role', 'status');
    input.closest('.chart-frame').querySelector('.chart-axis-feedback').append(message);
    const describedBy = new Set((input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
    describedBy.add(message.id);
    input.setAttribute('aria-describedby', [...describedBy].join(' '));
    input.placeholder = '自动';
    axisFeedback.set(input, { element: message, name: axisNames[key] });
    setAxisFeedback(input, '自动范围；清空输入即恢复自动。', false);
  }
  function setAxisFeedback(input, text, invalid, source = '') {
    const feedback = axisFeedback.get(input);
    if (!feedback) return;
    feedback.element.textContent = text ? feedback.name + '：' + text : '';
    feedback.element.className = invalid ? 'error-message' : 'status-message';
    // Automatic mode is visible in the input placeholder; keep its help
    // available through aria-describedby without repeating four paragraphs.
    feedback.element.hidden = !text || !invalid;
    input.dataset.rangeErrorSource = invalid ? source : '';
    if (invalid) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
  function updateAxisNumber(input, value, automatic) {
    if (input.getAttribute('aria-invalid') === 'true') return;
    if (document.activeElement !== input) setNum(input, value);
    input.dataset.axisMode = automatic ? 'auto' : 'manual';
    if (automatic) setAxisFeedback(input, '自动范围；清空输入即恢复自动。', false);
    else setAxisFeedback(input, '', false);
  }
  function updateAxisUI() {
    if (rpCurveXUnit) rpCurveXUnit.value = curveAxis.x.unit;
    if (rpCurveYUnit) rpCurveYUnit.value = curveAxis.y.unit;
    if (rpHeatXUnit) rpHeatXUnit.value = curveAxis.x.unit;
    updateAxisNumber(rpCurveXMax, drawnLimits.curveX ?? curveAxis.x.max, !lockedAxes&&(!!focusedView||autoAxis.x));
    updateAxisNumber(rpCurveYMax, drawnLimits.curveY ?? curveAxis.y.max, !lockedAxes&&(!!focusedView||autoAxis.y));
  }
  function rangeMinimum(key) {
    if (key === 'curveX') return ((focusBaseScale??curveScale) === 'log' ? 0.1 : 0) * getPFactor() * pwrFactor(curveAxis.x.unit);
    if (key === 'heatX') return 0;
    if (key === 'curveY') return 0;
    const visible = waistSeries.filter((_, index) => curveVisible[index]);
    return (visible.length ? Math.max(1, Math.min(...visible) * 0.5) : 10)*waistFactor(heatAxis.yUnit);
  }
  function acceptMaximum(input, key, apply) {
    if(lockedAxes)return;
    try {
      const value = parseAxisMaximum(input.value, { minimum: rangeMinimum(key) });
      scanRange='global';
      leaveFocusedView();
      apply(value);
      setAxisFeedback(input, value === null ? '自动范围；清空输入即恢复自动。' : '', false);
      redrawAll();
    } catch (error) {
      setAxisFeedback(input, error.message + '；仍显示上一有效范围。', true, 'input');
    }
  }
  function bindMaximum(input,key,apply) {
    bindAxisMaximumInput(input,{
      commit:()=>acceptMaximum(input,key,apply),
      sync:()=>{updateAxisUI();updateHeatAxisUI();}
    });
  }
  function scaleAxisUnit(axisKey,unit) {
    const axisObj=curveAxis[axisKey];
    const factorFn=axisKey==='x'?pwrFactor:rabiFactor;
    const ratio=factorFn(unit)/factorFn(axisObj.unit);
    if(axisObj.max!==null)axisObj.max*=ratio;
    if(axisKey==='x'&&heatAxis.xMax!==null)heatAxis.xMax*=ratio;
    axisObj.unit=unit;
  }
  function changeAxisUnit(axisKey,unit) {
    scaleAxisUnit(axisKey,unit);
    autoUnitFlag[axisKey]=false;
    setAxisFeedback(axisKey==='x'?rpCurveXMax:rpCurveYMax,'',false);
    if(axisKey==='x')setAxisFeedback(axisInputs.heatX,'',false);
    redrawAll();
  }
  function bindAxisControl(elMax, elUnit, axisObj, axisKey) {
    bindMaximum(elMax,axisKey==='x'?'curveX':'curveY',value=>{
      autoAxis[axisKey] = value === null;
      if (value === null) autoUnitFlag[axisKey] = true;
      else axisObj.max = value;
    });
    if(elUnit)elUnit.addEventListener('change',()=>changeAxisUnit(axisKey,elUnit.value));
  }
  bindAxisControl(rpCurveXMax, rpCurveXUnit, curveAxis.x, 'x');
  bindAxisControl(rpCurveYMax, rpCurveYUnit, curveAxis.y, 'y');
  function updateHeatAxisUI() {
    const range=getHeatRange();
    rpHeatXUnit.value=curveAxis.x.unit;
    rpHeatYUnit.value=heatAxis.yUnit;
    updateAxisNumber(axisInputs.heatX, range.Pmax, !lockedAxes&&(!!focusedView||heatAxis.xMax === null));
    updateAxisNumber(axisInputs.heatY, range.Wmax, !lockedAxes&&(!!focusedView||heatAxis.yMax === null));
  }
  for (const [inputKey, stateKey] of [['heatX', 'xMax'], ['heatY', 'yMax']]) {
    const input = axisInputs[inputKey];
    bindMaximum(input,inputKey,value=>{
      heatAxis[stateKey]=value===null?null:inputKey==='heatY'?value/waistFactor(heatAxis.yUnit):value;
    });
  }
  rpHeatXUnit.addEventListener('change',()=>changeAxisUnit('x',rpHeatXUnit.value));
  rpHeatYUnit.addEventListener('change',()=>{
    heatAxis.yUnit=rpHeatYUnit.value;
    setAxisFeedback(axisInputs.heatY,'',false);
    redrawAll();
  });
  updateAxisUI();
  updateHeatAxisUI();

  function fLegendStr(F) {
    return F === 0.5 ? '1/2' : F === 1.5 ? '3/2' : F === 2.5 ? '5/2' : String(F);
  }
  function mLegendStr(m) {
    if (m === 0.5) return '+½';
    if (m === -0.5) return '−½';
    if (m === 1.5) return '+³⁄₂';
    if (m === -1.5) return '−³⁄₂';
    if (m === 2.5) return '+⁵⁄₂';
    if (m === -2.5) return '−⁵⁄₂';
    return (m > 0 ? '+' : '') + m;
  }
  function updateTopLegends() {
    var s = calculator ? calculator.getState() : null;
    if (!s || !s.transition) {
      if (hfTransTitle) hfTransTitle.style.display = 'none';
      return;
    }
    var lower = s.transition.lower || '';
    var upper = s.transition.upper || '';
    var lambda = s.transition.wavelength_vac_nm ? ' · ' + s.transition.wavelength_vac_nm.toFixed(1) + ' nm' : '';
    var hf = '';
    if (s.F_lower !== undefined && s.F_upper !== undefined && s.transition.lower && s.transition.upper) {
      hf = ' · F=' + fLegendStr(s.F_lower) + ' → F′=' + fLegendStr(s.F_upper);
    }
    if (s.selectedChannel) {
      var ch = s.selectedChannel;
      hf += ' · m<sub>F</sub>=' + mLegendStr(ch.m) + ' → m<sub>F</sub>′=' + mLegendStr(ch.mp);
    }
    if (hfTransTitle) { hfTransTitle.style.display = ''; hfTransTitle.innerHTML = '<span class="lg-level">' + lower + '</span><span class="lg-arrow">→</span><span class="lg-level">' + upper + '</span>' + hf + lambda; }
  }
  updateTopLegends();

  // ===== Heatmap =====
  var heatCanvas = document.getElementById('rpHeatCanvas');
  var heatCtx = heatCanvas.getContext('2d');
  var heatTip = document.getElementById('rpHeatTip');

  function drawHeatmap(d_ea0, workpoint) {
    var dim = resizeCanvas(heatCanvas);
    var W = dim.w, H = dim.h;
    var ctx = heatCtx;
    ctx.clearRect(0, 0, W, H);

    var plotW = W - pad.left - pad.right;
    var plotH = H - pad.top - pad.bottom;

    var hr = getHeatRange();
    var pUnit = hr.pUnit;
    var wUnit = hr.wUnit;
    var pf = hr.pf;
    var wf = hr.wf;
    var rUnit = curveAxis.y.unit;
    var rf = rabiFactor(rUnit); // The curve, colorbar and readouts share a display unit.
    var isSigma = hr.isSigma;

    document.getElementById('heatColorQuantity').textContent = '颜色 = Ω/2π (' + rUnit + ')';

    var Pmax = hr.Pmax;
    var Pmin = hr.Pmin;
    var Wmax = hr.Wmax;
    var Wmin = hr.Wmin;
    drawnLimits.heatX=Pmax;
    drawnLimits.heatY=Wmax;
    heatGeom={Pmin,Pmax,Wmin,Wmax,pf,wf,rf,pUnit,wUnit,rUnit,d_ea0,left:pad.left,top:pad.top,plotW,plotH,scale:'lin',unitPowerFactor:pwrFactor(pUnit)};
    publishGeometry(heatCanvas,heatGeom,'heat');

    function xScale(P) { return pad.left + (P - Pmin) / (Pmax - Pmin) * plotW; }
    function yScale(w) { return pad.top + plotH - (w - Wmin) / (Wmax - Wmin) * plotH; }

    ctx.fillStyle = chartTheme.background;
    ctx.fillRect(pad.left, pad.top, plotW, plotH);

    if (d_ea0 <= 0) {
      ctx.fillStyle = chartTheme.text;
      ctx.font = chartTheme.font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('数据待补，无法生成 Rabi-P 热力图', pad.left + plotW / 2, pad.top + plotH / 2);
      drawHeatAxes(ctx, plotW, plotH, pad, xScale, yScale, Pmin, Pmax, Wmin, Wmax);
      return;
    }

    var nx = 150, ny = 100;
    var grid = [];
    var maxR = 0;
    for (var iy = 0; iy < ny; iy++) {
      grid[iy] = [];
      var w_disp = Wmin + iy / (ny - 1) * (Wmax - Wmin);
      var w = w_disp / wf; // internal µm
      for (var ix = 0; ix < nx; ix++) {
        var P_disp = Pmin + ix / (nx - 1) * (Pmax - Pmin);
        var P_mW = P_disp / pf;
        var fR = P_mW > 0 ? rabiHz(d_ea0, P_mW, w) / 1e6 : 0;
        grid[iy][ix] = fR;
        if (fR > maxR) maxR = fR;
      }
    }
    var colorMax = Math.max(60, Math.ceil(maxR / 10) * 10);

    // Percentile-based robust color range: span the 2nd–98th percentile of the
    // current grid so the colorbar reflects the visible data bulk instead of
    // being stretched by outlier corners (e.g. the P=Pmax, w=Wmin spike that
    // pushed the old 0→colorMax scale to 0→5050 while the visible data sat in
    // ~200–1600 MHz). Colors and colorbar share the same [colorLo,colorHi]
    // linear mapping, so tick values stay self-consistent with what is drawn.
    const allVals = fixedColor ? null : grid.flat().sort((a,b)=>a-b);
    function pctOf(arr, q) {
      var idx = q * (arr.length - 1);
      var lo = Math.floor(idx), hi = Math.ceil(idx);
      if (lo === hi) return arr[lo];
      return arr[lo] + (arr[hi] - arr[lo]) * (idx - lo);
    }
    var colorLo = fixedColor?.low ?? pctOf(allVals, 0.02);
    var colorHi = fixedColor?.high ?? pctOf(allVals, 0.98);
    if (!isFinite(colorHi) || colorHi <= 0) colorHi = colorMax;
    if (!isFinite(colorLo) || colorLo >= colorHi) colorLo = 0;
    var colorRange = colorHi - colorLo;
    document.getElementById('heatScaleNote').textContent = fixedColor
      ? `固定色标 ${formatChartTick(colorLo*rf)}–${formatChartTick(colorHi*rf)} ${rUnit} · ≤/≥ 为饱和区间，采样值保留。`
      : '当前网格 2%–98% 分位 · ≤/≥ 为饱和区间，采样值保留。';

    var imgW = nx, imgH = ny;
    var imgData = ctx.createImageData(imgW, imgH);
    for (var iy2 = 0; iy2 < ny; iy2++) {
      for (var ix2 = 0; ix2 < nx; ix2++) {
        var t = colorRange > 0 ? Math.max(0, Math.min(1, (grid[iy2][ix2] - colorLo) / colorRange)) : (grid[iy2][ix2] > 0 ? 1 : 0);
        var rgb = turboColor(t);
        var idx = ((ny - 1 - iy2) * nx + ix2) * 4;
        imgData.data[idx] = rgb[0];
        imgData.data[idx + 1] = rgb[1];
        imgData.data[idx + 2] = rgb[2];
        imgData.data[idx + 3] = 255;
      }
    }
    var offCanvas = document.createElement('canvas');
    offCanvas.width = nx;
    offCanvas.height = ny;
    offCanvas.getContext('2d').putImageData(imgData, 0, 0);
    ctx.drawImage(offCanvas, pad.left, pad.top, plotW, plotH);

    var curW_disp = workpoint?.waist_um * wf;
    const workpointPower=workpoint?.power_mW*pf;
    let exportWorkPoint=null;
    if (workpointPower>=Pmin&&workpointPower<=Pmax&&curW_disp>=Wmin&&curW_disp<=Wmax) {
      var px = xScale(workpointPower);
      var py = yScale(curW_disp);
      exportWorkPoint={...workpoint,x:px,y:py};
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(10, 14, 22, 0.9)';
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }

    const ticks = drawHeatAxes(ctx, plotW, plotH, pad, xScale, yScale, Pmin, Pmax, Wmin, Wmax);

    var cbX = pad.left + plotW + 16;
    var cbW = 8;
    var cbTop = pad.top;
    var cbH = plotH;
    var cbCanvas = document.createElement('canvas');
    cbCanvas.width = 1;
    cbCanvas.height = 100;
    var cbCtx = cbCanvas.getContext('2d');
    var cbImg = cbCtx.createImageData(1, 100);
    for (var ci = 0; ci < 100; ci++) {
      var t2 = 1 - ci / 99;
      var rgb2 = turboColor(t2);
      var ci2 = ci * 4;
      cbImg.data[ci2] = rgb2[0];
      cbImg.data[ci2 + 1] = rgb2[1];
      cbImg.data[ci2 + 2] = rgb2[2];
      cbImg.data[ci2 + 3] = 255;
    }
    cbCtx.putImageData(cbImg, 0, 0);
    if(!compactCharts)ctx.drawImage(cbCanvas, cbX, cbTop, cbW, cbH);
    document.getElementById('heatColorBar').hidden=!compactCharts;
    document.getElementById('heatColorBarLow').textContent=`≤ ${formatChartTick(colorLo*rf)} ${rUnit}`;
    document.getElementById('heatColorBarHigh').textContent=`≥ ${formatChartTick(colorHi*rf)} ${rUnit}`;

    ctx.fillStyle = chartTheme.text;
    ctx.strokeStyle = chartTheme.text;
    ctx.font = chartTheme.font;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 1;
    var cbTicks = [0, 0.25, 0.5, 0.75, 1.0];
    if(!compactCharts)cbTicks.forEach(function(fraction) {
      var y = cbTop + cbH * (1 - fraction);
      var v = (colorLo + fraction * colorRange) * rf;
      ctx.beginPath();
      ctx.moveTo(cbX + cbW, y);
      ctx.lineTo(cbX + cbW + 4, y);
      ctx.stroke();
      var label;
      if (v >= 1000) label = Math.round(v).toLocaleString();
      else if (v >= 1) label = v.toPrecision(3);
      else if (v >= 0.001) label = v.toPrecision(2);
      else label = v.toExponential(1);
      var saturation = fraction === 0 ? '≤ ' : fraction === 1 ? '≥ ' : '';
      ctx.fillText(saturation + label + ' ' + rUnit, cbX + cbW + 6, y);
    });

    // Ω/2π label above colorbar
    ctx.fillStyle = chartTheme.text;
    ctx.font = chartTheme.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    if(!compactCharts)ctx.fillText('Ω/2π', cbX + cbW / 2, cbTop - 3);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = chartTheme.text;
    heatRaster={grid:offCanvas,colorbar:cbCanvas};
    heatExport={kind:'heat',width:W,height:H,geometry:heatGeom,theme:{...chartTheme},
      ticks, grid:{nx,ny,values_MHz:grid,colorLo_MHz:colorLo,colorHi_MHz:colorHi,colorMode:fixedColor?'fixed':'quantile'},
      powerConvention:isSigma?'2Pq':'Pq',xTitle:`功率 ${isSigma?'2Pq':'Pq'} (${pUnit})`,yTitle:`束腰 w₀ (${wUnit})`,
      workPoint:exportWorkPoint};
  }

  function drawHeatAxes(ctx, plotW, plotH, pad, xScale, yScale, Pmin, Pmax, Wmin, Wmax) {
    ctx.strokeStyle = chartTheme.axis;
    ctx.lineWidth = 1;
    ctx.strokeRect(pad.left, pad.top, plotW, plotH);
    ctx.fillStyle = chartTheme.text;
    ctx.strokeStyle = chartTheme.grid;
    ctx.font = chartTheme.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const ticks = {x:[],y:[]};
    for (const value of linearChartTicks(Pmin, Pmax, plotW, 56)) {
      const position = xScale(value);
      ctx.beginPath();
      ctx.moveTo(position, pad.top);
      ctx.lineTo(position, pad.top + plotH);
      ctx.stroke();
      if (pad.left + plotW - position < 48) continue;
      const label = formatChartTick(value);
      ctx.fillText(label, position, pad.top + plotH + 8);
      ticks.x.push({value,position,label});
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (const value of linearChartTicks(Wmin, Wmax, plotH, 42)) {
      const position = yScale(value);
      ctx.beginPath();
      ctx.moveTo(pad.left, position);
      ctx.lineTo(pad.left + plotW, position);
      ctx.stroke();
      if (position - pad.top < 18) continue;
      const label = formatChartTick(value);
      ctx.fillText(label, pad.left - 8, position);
      ticks.y.push({value,position,label});
    }
    return ticks;
  }

  function redrawAll() {
    var state = calculator ? calculator.getState() : null;
    if (!state) return;
    if(!lockedAxes&&scanRange==='workpoint'&&focusedPointKey!==workingPointKey(state))refreshFocusedView(state);
    updatePowerConvention();
    const d = state.dEff;
    const scan=document.getElementById('rabiScanCharts');
    const status=document.getElementById('rabiScanStatus');
    scan.hidden=!(d>0);
    status.hidden=!scan.hidden;
    if (!(d > 0)) {
      curveExport=null;heatExport=null;heatRaster=null;lastDrawnKey=null;
      document.querySelectorAll('[data-chart-axis-controls]').forEach(controls=>{controls.hidden=true;});
      curveGeom=null;heatGeom=null;curveTip.classList.remove('show');heatTip.classList.remove('show');
      status.textContent=state.inputStatus==='needs-channel'?'扫描需要所选 mF 通道的矩阵元。'
        :state.inputStatus==='forbidden'?'所请求的通道禁戒，无法生成扫描。'
        :state.inputStatus==='mismatch'?'链接与当前数据不匹配，无法生成扫描。'
        :rabiChannelSelection(state).statusText;
      updateTopLegends();chartProbes?.sync();return;
    }
    const compact=chartGrid.clientWidth<460;
    if(compact!==compactCharts){
      compactCharts=compact;
      chartGrid.dataset.compact=String(compact);
      pad.right=compact?32:116;

    }
    document.querySelectorAll('[data-chart-axis-controls]').forEach(controls=>{controls.hidden=false;});
    autoAdjustAxes();
    const workpoint=getWorkpoint();
    drawCurveChart(d, workpoint);
    drawHeatmap(d, workpoint);
    updateTopLegends();
    updateAxisUI();
    updateHeatAxisUI();
    syncColorInputs();
    chartProbes?.sync();
    lastDrawnKey=workingPointKey(state);
  }

  const chartSwitcher = document.querySelector('.rabi-chart-switch');
  chartSwitcher.addEventListener('click', event => {
    const choice = event.target.closest('[data-show-chart]');
    if (!choice) return;
    chartGrid.dataset.activeChart = choice.dataset.showChart;
    for (const button of chartSwitcher.querySelectorAll('[data-show-chart]')) {
      button.setAttribute('aria-pressed', String(button === choice));
    }
    redrawAll();
  });
  window.addEventListener('resize', () => requestAnimationFrame(redrawAll));
  let chartWidth;
  new ResizeObserver(([entry])=>{
    const width=entry.contentRect.width;
    if(width>0&&width!==chartWidth){chartWidth=width;redrawAll();}
  }).observe(chartGrid);
  // A selected solve direction makes the two independent inputs explicit.
  const calcP=document.getElementById('rpCalcP');
  const calcR=document.getElementById('rpCalcR');
  const calcW=document.getElementById('rpCalcW');
  const calcFields={power:calcP,rabi:calcR,waist:calcW};
  const parameters = document.querySelector('.rp-calc-mini');
  const outputField = document.querySelector('.rabi-output-field');
  const fieldContainers = Object.fromEntries(Object.entries(calcFields).map(([key,input]) => [key,input.parentElement]));
  const unitNotices=Object.fromEntries(Object.entries(calcFields).map(([key,input])=>
    [key,input.parentElement.querySelector('.rabi-unit-notice')]));
  const calcUnitSels={
    power:document.querySelector('.rp-calc-unit[data-field="power"]'),
    rabi:document.querySelector('.rp-calc-unit[data-field="rabi"]'),
    waist:document.querySelector('.rp-calc-unit[data-field="waist"]')
  };
  const kinds={power:'power',rabi:'frequency',waist:'length'};
  const bases={power:'mW',rabi:'MHz',waist:'µm'};
  const calcUnits={power:'mW',rabi:'MHz',waist:'µm'};
  const manualUnits=new Set();
  // Entered quantities in mW, MHz and µm, before beam normalization.
  // Editable fields use the number entered with their current unit; results retain full precision.
  const fieldValues={power:1,rabi:null,waist:50};
  const direction=document.getElementById('calcSolveFor');
  const getDirection=()=>direction.querySelector(':checked').value;
  const powerTile=direction.querySelector('[data-solve-quantity="power"]');
  const waistTile=direction.querySelector('[data-solve-quantity="waist"]');
  const errorElement=document.getElementById('inputError');
  const definitionSettings=document.getElementById('beamDefinitionSettings');
  const definitionControls={
    powerPlane:document.getElementById('beamPowerPlane'),
    powerBasis:document.getElementById('beamPowerBasis'),
    transmission:document.getElementById('beamTransmission'),
    linearOrientation:document.getElementById('beamLinearOrientation'),
    manualFraction:document.getElementById('beamManualFraction'),
    sizeKind:document.getElementById('beamSizeKind')
  };
  const normalizedSummary=document.getElementById('beamNormalizedSummary');
  const definitionNotice=document.getElementById('beamDefinitionNotice');
  let displayedSizeKind='radius';
  let displayedPowerDefinition=DEFAULT_BEAM_DEFINITION;
  let pendingComponentPower=null;
  const valueErrors=new Map();
  let describedControl;
  let lastEditedField;
  let lastPolarization=calculator.getState().pol;
  let refreshing=false;
  function getDEffForViz(){return calculator.getState().dEff || 0;}
  function numberString(value){return value===0?'0':String(Number(value.toPrecision(6)));}
  function inputString(value){return value===0?'0':String(Number(value.toPrecision(12)));}
  function reuseRecord(previous,next){
    return previous&&Object.keys(previous).length===Object.keys(next).length&&Object.keys(next).every(key=>Object.is(previous[key],next[key]))?previous:next;
  }
  function asBase(key,value){return convert(value,kinds[key],calcUnits[key],bases[key]);}
  function asDisplay(key,value){return convert(value,kinds[key],bases[key],calcUnits[key]);}
  function showField(key,format=inputString){
    const value=fieldValues[key];
    calcFields[key].value=Number.isFinite(value)?format(asDisplay(key,value)):'';
  }
  function percentage(input,field){
    if(input.value.trim()==='')return null;
    const mantissa=input.value.split(/[eE]/)[0];
    return checkedMagnitude(Number(input.value)/100,field,/[1-9]/.test(mantissa));
  }
  function readDefinition(){
    const powerPlane=definitionControls.powerPlane.value,powerBasis=definitionControls.powerBasis.value;
    const linearOrientation=powerBasis==='linear-total'?(definitionControls.linearOrientation.value||null):null;
    return validateBeamDefinition({powerPlane,powerBasis,
      transmission:powerPlane==='upstream'?percentage(definitionControls.transmission,'transmission'):null,
      linearOrientation,
      manualFraction:linearOrientation==='manual'?percentage(definitionControls.manualFraction,'manualFraction'):null,
      sizeKind:definitionControls.sizeKind.value});
  }
  function updateDefinitionUI(){
    const upstream=definitionControls.powerPlane.value==='upstream';
    const total=definitionControls.powerBasis.value==='linear-total';
    document.getElementById('beamTransmissionField').hidden=!upstream;
    document.getElementById('beamOrientationField').hidden=!total;
    document.getElementById('beamFractionField').hidden=!(total&&definitionControls.linearOrientation.value==='manual');
    const sigma=calculator.getState().pol!=='pi';
    definitionControls.manualFraction.max=sigma?'50':'100';
    document.querySelector('#beamFractionField > span').textContent=`当前分量占总功率（0–${sigma?'50':'100'}%）`;
    const powerName=(upstream?'上游':'原子处')+(total?'总功率':'分量功率');
    document.getElementById('rpPowerTitle').textContent=powerName;
    powerTile.querySelector('.rabi-solve-name').textContent=powerName;
    powerTile.querySelector('sub').hidden=total;
    const diameter=definitionControls.sizeKind.value==='diameter';
    const sizeName=diameter?'光束直径':'束腰半径';
    const sizeSymbol=diameter?'D':'w₀';
    document.getElementById('rpWaistTitle').textContent=sizeName;
    document.getElementById('rpWaistSymbol').textContent=sizeSymbol;
    waistTile.querySelector('.rabi-solve-name').textContent=sizeName;
    waistTile.querySelector('var').textContent=sizeSymbol;
  }
  function setDefinitionControls(definition){
    const def=validateBeamDefinition(definition);
    for(const key of ['powerPlane','powerBasis','sizeKind'])definitionControls[key].value=def[key];
    definitionControls.linearOrientation.value=def.linearOrientation||'';
    for(const key of ['transmission','manualFraction'])definitionControls[key].value=def[key]===null?'':inputString(def[key]*100);
    displayedSizeKind=def.sizeKind;
    displayedPowerDefinition=def;
    pendingComponentPower=null;
    valueErrors.clear();
    lastEditedField=null;
    clearUnitNotices();
    updateDefinitionUI();
    return def;
  }
  function updatePowerConvention(){
    const state=calculator.getState();
    const twice=getPFactor()===2;
    const axis=twice?'原子处等强 σ± 参考总功率 2Pq':'原子处分量功率 Pq';
    const relation=state.beamInput
      ?`录入 ${numberString(state.beamInput.power_mW)} mW → Pq = ${numberString(state.P_mW)} mW${twice?` → 2Pq = ${numberString(2*state.P_mW)} mW`:''}。`
      :twice?'图轴显示录入功率换算为 Pq 后的两倍。':'图轴显示录入功率按输入定义换算后的 Pq。';
    document.getElementById('powerConvention').textContent=`图表横轴为${axis}。${relation}`;
  }
  function showDefinitionNotice(text){definitionNotice.textContent=text;definitionNotice.hidden=!text;}
  function clearUnitNotices(key){
    for(const notice of key?[unitNotices[key]]:Object.values(unitNotices)){
      notice.hidden=true;
      notice.querySelector('span').textContent='';
      notice.querySelector('button').onclick=null;
    }
  }
  function showNormalizedSummary(raw,normalized,definition,factors,pol){
    const label=({pi:'π',sigmap:'σ⁺',sigmam:'σ⁻'})[pol];
    normalizedSummary.dataset.status='valid';
    normalizedSummary.dataset.converted=String(definition.powerPlane==='upstream'||definition.powerBasis==='linear-total'||definition.sizeKind==='diameter');
    normalizedSummary.hidden=false;
    normalizedSummary.dataset.powerMw=String(normalized.P_mW);
    normalizedSummary.dataset.waistUm=String(normalized.w_um);
    normalizedSummary.dataset.powerFactor=String(factors.powerFactor);
    const main=document.createElement('span');
    main.textContent=`进入计算：Pq = ${displayQuantity(naturalRabiQuantity('power',normalized.P_mW))} · w₀ = ${displayQuantity(naturalRabiQuantity('waist',normalized.w_um))}`;
    const detail=document.createElement('span');detail.className='beam-summary-detail';
    const power=definition.powerPlane==='upstream'
      ?`上游 ${numberString(raw.power)} mW × η ${numberString(factors.transmission*100)}%`
      :`原子处 ${numberString(raw.power)} mW`;
    const fraction=definition.powerBasis==='linear-total'?` × ${label} 分量 ${numberString(factors.componentFraction*100)}%`:` · 已为 ${label} 分量`;
    const size=definition.sizeKind==='diameter'?`；直径 ${numberString(raw.waist)} µm ÷ 2`:'；输入为 1/e² 强度半径';
    detail.textContent=power+fraction+size+(factors.componentFraction===0?'；当前所选分量无驱动':'');
    normalizedSummary.replaceChildren(main,detail);
  }
  function reflectDirection(target){
    const output = fieldContainers[target];
    if (output.parentElement !== outputField) {
      for (const field of Object.values(fieldContainers)) {
        if (field !== output) parameters.append(field);
      }
      outputField.append(output);
    }
    for(const [key,input] of Object.entries(calcFields)){
      input.readOnly=key===target;
      const label={power:document.getElementById('rpPowerTitle').textContent+' P',rabi:'Rabi 普通频率 Ω/2π',waist:definitionControls.sizeKind.value==='diameter'?'1/e² 强度直径 D':'1/e² 强度半径 w₀'}[key];
      input.setAttribute('aria-label',label+(input.readOnly?'（计算结果）':'（输入）'));
      input.parentElement.classList.toggle('auto',input.readOnly);
    }
  }
  function showInputError(error, target) {
    const key=error?.field==='beamIntensity' && target==='rabi' ? lastEditedField ?? 'power'
      : {length:'waist',frequency:'rabi',P_mW:'power',power_mW:'power',w_um:'waist',size_um:'waist'}[error?.field] ?? error?.field;
    const beamControl=definitionControls[key];
    const field=key!==target?calcFields[key]:null;
    const control=error?(field ?? beamControl ?? direction):null;
    if(describedControl!==control){
      if(describedControl){
        const remaining=(describedControl.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==errorElement.id);
        if(remaining.length)describedControl.setAttribute('aria-describedby',remaining.join(' '));
        else describedControl.removeAttribute('aria-describedby');
        describedControl.removeAttribute('aria-invalid');
      }
      if(control){
        const previous=control.getAttribute('aria-describedby');
        control.setAttribute('aria-describedby',[previous,errorElement.id].filter(Boolean).join(' '));
        if(control!==direction)control.setAttribute('aria-invalid','true');
      }
      describedControl=control;
    }
    const parent=field?.parentElement;
    const after=beamControl
      ? definitionSettings.open?beamControl.closest('.beam-definition-field'):definitionSettings
      : direction;
    if(error){
      if(parent){
        if(errorElement.parentElement!==parent)parent.append(errorElement);
      }else if(after.nextElementSibling!==errorElement)after.after(errorElement);
    }
    const text=error?.message ?? '';
    if(errorElement.textContent!==text)errorElement.textContent=text;
    errorElement.hidden=!error;
  }
  function calculate(editedField){
    if(refreshing)return;
    refreshing=true;
    const target=getDirection();
    let definition;
    const selection=rabiChannelSelection(calculator.getState());
    try{
      if(editedField){
        lastEditedField=editedField;
        showDefinitionNotice('');
        const entered=calcFields[editedField].valueAsNumber;
        fieldValues[editedField]=null;
        if(editedField==='power')pendingComponentPower=null;
        valueErrors.delete(editedField);
        try{
          if(Number.isFinite(entered)){
            const significantDigits=calcFields[editedField].value.split(/[eE]/)[0];
            checkedMagnitude(entered,kinds[editedField],/[1-9]/.test(significantDigits));
            fieldValues[editedField]=asBase(editedField,entered);
          }else if(calcFields[editedField].validity.badInput){
            checkedMagnitude(entered,kinds[editedField],true);
          }
        }catch(error){valueErrors.set(editedField,error);}
      }
      updateDefinitionUI();
      reflectDirection(target);
      definition=readDefinition();
      const pol=calculator.getState().pol;
      const factors=getBeamFactors(definition,pol);
      if(pendingComponentPower!==null&&target!=='power'){
        if(factors.powerFactor!==0){
          fieldValues.power=denormalizeSolvedInput({P_mW:pendingComponentPower},definition,pol).power_mW;
        }else if(pendingComponentPower!==0){
          throw Error('当前分量占比为 0，无法保持原子处分量功率。请调整分量分配或重新录入功率。');
        }
        showField('power');
        pendingComponentPower=null;
        showDefinitionNotice('录入值已换算，原子处分量功率 Pq 保持不变。');
      }
      displayedPowerDefinition=definition;
      const s=calculator.getState(),d=getDEffForViz();
      if(!(d>0)){
        throw Error(selection.statusText);
      }
      for(const key of Object.keys(calcFields)){
        if(key===target)continue;
        if(valueErrors.has(key))throw valueErrors.get(key);
        const n=fieldValues[key];
        if(!Number.isFinite(n)||n<0||(key==='waist'&&n===0)){
          throw new PhysicsInputError(key,({power:'录入功率 P 必须为不小于零的有限数值。',rabi:'Ω/2π 必须为不小于零的有限数值。',waist:'光束尺寸必须为大于零的有限数值。'})[key]);
        }
      }
      const normalized=normalizeBeamInput({
        ...(target!=='power'?{power_mW:fieldValues.power}:{}),
        ...(target!=='waist'?{size_um:fieldValues.waist}:{})
      },definition,s.pol);
      let result, workpoint;
      if(target==='rabi'){
        workpoint=evaluateRabiWorkpoint(d,normalized.P_mW,normalized.w_um);
        result=fromSI(workpoint.fR,'frequency','MHz');
      }else if(target==='power'){
        if(factors.componentFraction===0){
          throw Error(fieldValues.rabi===0
            ? '当前光束不驱动所选偏振。目标为 0 Hz，任意允许的录入功率均可。'
            : '当前光束不驱动所选偏振。正目标频率无解，请调整偏振分配。');
        }
        normalized.P_mW=solveRabiPower(d,toSI(fieldValues.rabi,'frequency','MHz'),normalized.w_um);
        result=denormalizeSolvedInput({P_mW:normalized.P_mW},definition,s.pol).power_mW;
      }else if(target==='waist'){
        normalized.w_um=solveRabiWaist(d,toSI(fieldValues.rabi,'frequency','MHz'),normalized.P_mW);
        result=denormalizeSolvedInput({w_um:normalized.w_um},definition,s.pol).size_um;
      }
      workpoint??=evaluateRabiWorkpoint(d,normalized.P_mW,normalized.w_um);
      if(!Number.isFinite(result)||result<0)throw Error('这组输入无法得到有限的结果，请检查计算方向和参数。');
      fieldValues[target]=result;
      valueErrors.delete(target);
      if(target==='power')pendingComponentPower=null;
      if(!manualUnits.has(target)){
        calcUnits[target]=naturalRabiQuantity(target,result).unit;
        calcUnitSels[target].value=calcUnits[target];
      }
      showField(target,numberString);
      showInputError(null,target);
      const units=reuseRecord(s.calculatorUnits,calcUnits);
      showNormalizedSummary(fieldValues,normalized,definition,factors,s.pol);
      calculator.patchInputs({P_mW:normalized.P_mW,w_um:normalized.w_um,fR_MHz:fieldValues.rabi,
        rabiWorkpoint:reuseRecord(s.rabiWorkpoint,workpoint),
        beamDefinition:reuseRecord(s.beamDefinition,definition),beamInput:reuseRecord(s.beamInput,{power_mW:fieldValues.power,size_um:fieldValues.waist}),
        inputStatus:'valid',inputError:null,solveFor:target,calcMode:target==='power'?'rabi':'power',calculatorUnits:units});
    }catch(error){
      fieldValues[target]=null;
      calcFields[target].value='';
      const current=calculator.getState();
      const inputStatus=current.dEff>0?'invalid':selection.status;
      const message=current.dEff>0?error.message:selection.statusText;
      showInputError(current.dEff>0?error:null,target);
      normalizedSummary.hidden=true;
      normalizedSummary.dataset.status=inputStatus;
      for(const key of ['powerMw','waistUm','powerFactor'])delete normalizedSummary.dataset[key];
      normalizedSummary.textContent='';
      calculator.patchInputs({P_mW:null,w_um:null,fR_MHz:null,rabiWorkpoint:null,
        ...(definition?{beamDefinition:reuseRecord(current.beamDefinition,definition)}:{}),beamInput:null,
        inputStatus,inputError:message,solveFor:target,
        calculatorUnits:reuseRecord(current.calculatorUnits,calcUnits)});
      // Keep the physical curves available, but remove the invalid work point.
    }finally{refreshing=false;}
    redrawAll();
  }
  for(const [key,input] of Object.entries(calcFields)){
    input.addEventListener('input',()=>{
      if(key===getDirection())return;
      clearUnitNotices(key);
      calculate(key);
    });
    calcUnitSels[key].addEventListener('change',()=>{
      const previous=calcUnits[key];
      const entered=input.value;
      clearUnitNotices(key);
      manualUnits.add(key);
      calcUnits[key]=calcUnitSels[key].value;
      try{
        if(!valueErrors.has(key))showField(key,input.readOnly?numberString:inputString);
      }catch(error){
        calcUnits[key]=previous;
        calcUnitSels[key].value=previous;
        showDefinitionNotice(error.message);
        return;
      }
      calculate();
      if(!input.readOnly&&entered!==''&&input.value!==''&&previous!==calcUnits[key]&&!valueErrors.has(key)){
        const notice=unitNotices[key],button=notice.querySelector('button');
        notice.hidden=false;
        notice.querySelector('span').textContent=`已换算：${entered} ${previous} = ${input.value} ${calcUnits[key]}`;
        button.textContent=`改为 ${entered} ${calcUnits[key]}`;
        button.onclick=()=>{
          input.value=entered;
          clearUnitNotices(key);
          calculate(key);
          input.focus();
        };
      }
    });
  }
  for(const [key,control] of Object.entries(definitionControls)){
    control.addEventListener(control.tagName==='INPUT'?'input':'change',()=>{
      clearUnitNotices(key==='sizeKind'?'waist':'power');
      showDefinitionNotice('');
      if(key==='sizeKind'){
        if(Number.isFinite(fieldValues.waist)){
          const oldFactor=getSizeFactor({sizeKind:displayedSizeKind});
          const nextFactor=getSizeFactor({sizeKind:control.value});
          const previous=fieldValues.waist;
          try{
            fieldValues.waist=checkedMagnitude(previous*(oldFactor/nextFactor),'waist',previous!==0);
            showField('waist');
          }catch(error){
            fieldValues.waist=previous;
            control.value=displayedSizeKind;
            showDefinitionNotice(error.message);
            return;
          }
          showDefinitionNotice('尺寸显示已换算，1/e² 强度半径保持不变。');
        }
        displayedSizeKind=control.value;
      }else if(['powerPlane','powerBasis'].includes(key)&&getDirection()!=='power'&&pendingComponentPower===null&&fieldValues.power>=0&&Number.isFinite(fieldValues.power)){
        const pol=calculator.getState().pol;
        try{
          pendingComponentPower=normalizeBeamInput({power_mW:fieldValues.power},displayedPowerDefinition,pol).P_mW;
          showDefinitionNotice('补齐功率定义后，将换算录入值以保持原子处分量功率 Pq。');
        }catch(error){showDefinitionNotice(error.message);}
      }
      calculate();
    });
  }
  direction.addEventListener('change',()=>{
    clearUnitNotices();
    showDefinitionNotice('');
    pendingComponentPower=null;
    lastEditedField=null;
    calculate();
  });
  document.getElementById('powerAxisConvention').addEventListener('change',redrawAll);
  chartProbes=initChartProbes({calculator,getGeometry:kind=>kind==='curve'?curveGeom:heatGeom,
    buildTooltip:buildRabiProbeTooltip,showCompactTooltip,scheduleTooltipHide,hideTooltip,getWorkpoint,
    canFocusWorkpoint:()=>!lockedAxes&&!!focusRangeFor(calculator.getState()),
    isFocused:()=>scanRange==='workpoint',
    focusWorkpoint(){
      if(scanRange==='workpoint')return;
      scanRange='workpoint';
      refreshFocusedView(calculator.getState());
      for(const input of Object.values(axisInputs))setAxisFeedback(input,'',false);
      redrawAll();
    },
    restoreView(){scanRange='global';leaveFocusedView();redrawAll();}
  });
  function applyChartTheme(){
    chartGrid.dataset.chartTheme=presentation.theme.value;
    chartTheme=presentation.theme.value==='paper' ? paperTheme : screenTheme;
  }
  presentation.theme.addEventListener('change',()=>{applyChartTheme();redrawAll();});

  function reflectRangeMode(){
    presentation.range.value=lockedAxes?'fixed':'auto';
    for(const input of Object.values(axisInputs))input.readOnly=!!lockedAxes;
    for(const id of ['rpScaleLin','rpScaleLog'])document.getElementById(id).disabled=!!lockedAxes;
  }
  presentation.range.addEventListener('change',()=>{
    if(presentation.range.value==='fixed'&&curveGeom&&heatGeom){
      const c=curveGeom,h=heatGeom;
      lockedAxes={curveMin:c.Pmin/c.pf,curveMax:c.Pmax/c.pf,rabiMax:c.yMax/c.rf,
        heatMin:h.Pmin/h.pf,heatMax:h.Pmax/h.pf,waistMin:h.Wmin/h.wf,waistMax:h.Wmax/h.wf};
    }else{
      lockedAxes=null;
    }
    reflectRangeMode();
    redrawAll();
  });
  function syncColorInputs(force = false) {
    const unit = curveAxis.y.unit;
    if (!force && colorInputUnit === unit) return;
    colorInputUnit = unit;
    for (const label of presentation.colorUnits) label.textContent = unit;
    const factor = rabiFactor(unit);
    presentation.low.value = fixedColor ? String(Number((fixedColor.low * factor).toPrecision(15))) : '';
    presentation.high.value = fixedColor ? String(Number((fixedColor.high * factor).toPrecision(15))) : '';
    presentation.status.textContent = '';
  }
  presentation.colorMode.addEventListener('change',()=>{
    const grid=heatExport?.grid;
    fixedColor=presentation.colorMode.value==='fixed'&&grid
      ? {low:grid.colorLo_MHz,high:grid.colorHi_MHz} : null;
    presentation.colorMode.value=fixedColor?'fixed':'auto';
    presentation.colorLimits.hidden=!fixedColor;
    syncColorInputs(true);
    redrawAll();
  });
  presentation.apply.addEventListener('click',()=>{
    const factor=rabiFactor(curveAxis.y.unit);
    const low=presentation.low.valueAsNumber/factor,high=presentation.high.valueAsNumber/factor;
    if(!Number.isFinite(low)||!Number.isFinite(high)||low<0||high<=low){
      presentation.status.textContent=`请输入以 ${curveAxis.y.unit} 为单位的有限数，满足 0 ≤ 下限 < 上限；图中沿用上次色限。`;
      return;
    }
    fixedColor={low,high};
    redrawAll();
    presentation.status.textContent=`已应用 ${presentation.low.value}–${presentation.high.value} ${curveAxis.y.unit}。`;
  });
  setDefinitionControls(DEFAULT_BEAM_DEFINITION);
  showField('power');showField('waist');
  direction.querySelector('[value="rabi"]').checked=true;
  calculator.onChange(state=>{
    if(refreshing)return;
    if(state.pol!==lastPolarization){
      clearUnitNotices('power');
      showDefinitionNotice('');
      pendingComponentPower=null;
      if(definitionControls.powerBasis.value==='linear-total'&&definitionControls.linearOrientation.value==='manual'){
        definitionControls.manualFraction.value='';
        showDefinitionNotice('偏振分量已改变，请重新填写当前分量的功率占比。');
      }
    }
    lastPolarization=state.pol;
    calculate();
  });

  function getChartView(){
    let focus=null;
    if(focusedView){
      const {scale,...ranges}=focusedView;
      focus={...ranges,baseScale:focusBaseScale};
    }
    return {
      scale:curveScale,rangeMode:scanRange,powerAxis:document.getElementById('powerAxisConvention').value,theme:presentation.theme.value,
      units:{power:curveAxis.x.unit,rabi:curveAxis.y.unit,waist:heatAxis.yUnit},
      maxima:{curveX:curveAxis.x.max,curveY:curveAxis.y.max,heatX:heatAxis.xMax,heatY:heatAxis.yMax},
      autoAxes:{...autoAxis},autoUnits:{...autoUnitFlag},
      series:waistSeries.map((waist_um,i)=>({waist_um,visible:curveVisible[i],preset:waistIsDefault[i]})),
      fixedAxes:lockedAxes?{...lockedAxes}:null,focus,color:fixedColor?{...fixedColor}:null,pins:chartProbes.getPins(waistSeries.length),
    };
  }
  function applyChartView(view){
    leaveFocusedView();
    scanRange=view.rangeMode??(view.focus?'workpoint':'global');
    curveScale=view.scale;
    document.getElementById('rpScaleLin').classList.toggle('active',curveScale==='lin');
    document.getElementById('rpScaleLog').classList.toggle('active',curveScale==='log');
    document.getElementById('powerAxisConvention').value=view.powerAxis;
    curveAxis.x={unit:view.units.power,max:view.maxima.curveX};
    curveAxis.y={unit:view.units.rabi,max:view.maxima.curveY};
    heatAxis={xMax:view.maxima.heatX,yMax:view.maxima.heatY,yUnit:view.units.waist};
    autoAxis={...view.autoAxes};
    autoUnitFlag={...view.autoUnits};
    waistSeries=view.series.map(series=>series.waist_um);
    curveVisible=view.series.map(series=>series.visible);
    waistIsDefault=view.series.map(series=>series.preset);
    lockedAxes=view.fixedAxes?{...view.fixedAxes}:null;
    if(view.focus){
      const {baseScale,...ranges}=view.focus;
      focusedView={...ranges,scale:curveScale};
      focusBaseScale=baseScale;
      focusedPointKey=workingPointKey(calculator.getState());
    }
    fixedColor=view.color?{...view.color}:null;
    presentation.colorMode.value=fixedColor?'fixed':'auto';
    presentation.colorLimits.hidden=!fixedColor;
    syncColorInputs(true);
    presentation.status.textContent='';
    presentation.theme.value=view.theme==='dark'?'screen':view.theme;
    rebuildLegend();
    applyChartTheme();
    reflectRangeMode();
    lastValidRanges=Object.create(null);
    for(const input of Object.values(axisInputs))setAxisFeedback(input,'',false);
    redrawAll();
    chartProbes.restorePins(view.pins);
  }
  return Object.freeze({
    redraw:redrawAll,
    getChartView,
    getExportSnapshot(kind,{image=true}={}){
      const state=calculator.getState();
      if(!['curve','heat'].includes(kind))throw Error('未知图表。');
      if(state.inputStatus!=='valid'||!(state.dEff>0)||lastDrawnKey!==workingPointKey(state))throw Error('图表尚未对应当前有效工作点，请修正输入后再导出。');
      const source=kind==='curve'?curveExport:heatExport;
      if(!source)throw Error('当前没有可导出的图表。');
      const snapshot=structuredClone(source);
      snapshot.viewTheme=presentation.theme.value;
      snapshot.axesLocked=!!lockedAxes;
      if(image){
        snapshot.figure=presentation.exportOptions();
        const background=snapshot.figure.background==='view'?snapshot.viewTheme:snapshot.figure.background;
        snapshot.theme={...(background==='paper'?paperTheme:screenTheme)};
      }
      snapshot.context={transitionId:state.transition.id,P_mW:state.P_mW,w_um:state.w_um,dEff_ea0:state.dEff,pol:state.pol,F:state.F_lower,Fp:state.F_upper,
        selectedChannel:state.selectedChannel?Object.fromEntries(['F','m','Fp','mp','q'].map(key=>[key,state.selectedChannel[key]])):null};
      if(image&&kind==='heat')snapshot.raster={grid:heatRaster.grid.toDataURL('image/png'),colorbar:heatRaster.colorbar.toDataURL('image/png')};
      const output=document.getElementById(kind==='curve'?'rpCurveReadout':'rpHeatReadout');
      if(output?.dataset.mode==='pinned')snapshot.pinned={power_mW:Number(output.dataset.powerMw),waist_um:Number(output.dataset.waistUm),rabi_Hz:Number(output.dataset.rabiHz),text:output.textContent};
      return snapshot;
    },
    getConfiguration:()=>({solveFor:getDirection(),units:{...calcUnits}}),
    applyConfiguration(snapshot,ui={}){
      const definition=validateBeamDefinition(snapshot.beamDefinition||DEFAULT_BEAM_DEFINITION);
      const raw=snapshot.beamInput||denormalizeSolvedInput({P_mW:snapshot.P_mW,w_um:snapshot.w_um},definition,snapshot.pol);
      Object.assign(fieldValues,{power:raw.power_mW,rabi:snapshot.fR_MHz,waist:raw.size_um});
      refreshing=true;
      try{
        setDefinitionControls(definition);
        lastPolarization=snapshot.pol;
        const target=['power','rabi','waist'].includes(ui.solveFor)?ui.solveFor:'rabi';
        direction.querySelector(`[value="${target}"]`).checked=true;
        manualUnits.clear();
        for(const key of Object.keys(calcFields)){
          const unit=ui.units?.[key];
          if(unit&&Array.from(calcUnitSels[key].options).some(o=>o.value===unit)){
            calcUnits[key]=unit;
            manualUnits.add(key);
          }else calcUnits[key]=bases[key];
          calcUnitSels[key].value=calcUnits[key];
          showField(key);
        }
        calculator.restore(snapshot);
        showDefinitionNotice('已恢复输入定义，并使用当前原子数据重新计算。');
      }finally{refreshing=false;}
      calculate();
      if(snapshot.chartView)applyChartView(snapshot.chartView);
    }
  });

}
