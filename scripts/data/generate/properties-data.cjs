const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');

const rootDirectory = path.resolve(__dirname, '../../..');
const propertyInputs = Object.freeze([
  'data/polarizability/properties-metadata.json',
  'data/polarizability/measurements.json',
  'data/interactions/anchors.json',
  'data/provenance/property-gaps.json',
  'data/levels/rydberg/zeeman.json',
  'data/constants/magnetic-response.json',
  'data/atoms/isotope-references.json',
]);
const ID = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/;
const VERSION = /^\d+\.\d+\.\d+(?:\.\d+)?$/;
const EVIDENCE = ['theory','compilation-of-measurements','measurement-based-estimate','model-benchmarked-by-measurement','derived','pending'];
const STATUSES = ['reference-only','reference-compilation','specific-state-reference','pending'];

/** Validate the public properties reference dataset without evaluating a physics model. */
function validateProperties(data, {levels, rydbergSeries} = {}) {
  const errors=[];
  const error=(at,message)=>errors.push(`${at}: ${message}`);
  const plain=(value,at)=>{
    if (!value || typeof value!=='object' || Array.isArray(value) || Object.getPrototypeOf(value)!==Object.prototype) {
      error(at,'expected plain object');return false;
    }
    return true;
  };
  const exact=(value,keys,at)=>{
    if (!plain(value,at)) return false;
    for (const key of keys) if (!Object.hasOwn(value,key)) error(`${at}.${key}`,'required field');
    for (const key of Object.keys(value)) if (!keys.includes(key)) error(`${at}.${key}`,'unknown public field');
    return true;
  };
  const text=(value,at,pattern)=>{
    if (typeof value!=='string'||!value.trim()||value.length>1800) {error(at,'expected nonempty bounded text');return;}
    if (/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)||/(?:file:\/\/|\/Users\/|\/private\/|references\/papers|data\/literature)/i.test(value)) error(at,'unsafe public metadata');
    if (pattern&&!pattern.test(value)) error(at,'invalid format');
  };
  const number=(value,at,{min=-Infinity,max=Infinity,nullable=false}={})=>{
    if (nullable&&value===null) return;
    if (typeof value!=='number'||!Number.isFinite(value)||value<min||value>max) error(at,'invalid finite number');
  };
  const list=(value,at,visit,min=0,max=100)=>{
    if (!Array.isArray(value)||value.length<min||value.length>max) {error(at,'invalid bounded array');return;}
    value.forEach((item,index)=>visit(item,`${at}[${index}]`));
  };
  const texts=(value,at,min=1)=>list(value,at,(item,key)=>text(item,key),min);
  const enumeration=(value,allowed,at)=>{if(!allowed.includes(value))error(at,'invalid classification');};
  const unique=(rows,at)=>{
    if (Array.isArray(rows)&&new Set(rows.map(row=>row?.id)).size!==rows.length) error(at,'duplicate identity');
  };
  const sourceIds=new Set();
  const levelIds=new Set();
  try {
    levels ||= JSON.parse(fs.readFileSync(path.join(rootDirectory,'data/levels.json'),'utf8'));
    for (const row of levels.records) levelIds.add(row.id);
  } catch { error('levels','canonical level registry unavailable'); }

  const modelKey = 'dynamicPolarizabilityModels';
  const propertiesKeys = ['schemaVersion','propertiesVersion','reviewedAt','definition','sources','staticPolarizabilities','magicWavelengths','interactionAnchors','missingQuantities','magneticResponse'];
  if (Object.hasOwn(data ?? {}, modelKey)) propertiesKeys.push(modelKey);
  if (Object.hasOwn(data ?? {}, 'isotopeReferences')) propertiesKeys.push('isotopeReferences');
  if (Object.hasOwn(data ?? {}, 'rydbergZeeman')) propertiesKeys.push('rydbergZeeman');
  if (!exact(data,propertiesKeys,'properties')) return {valid:false,errors};
  if (data.schemaVersion!==1) error('schemaVersion','unsupported properties schema');
  text(data.propertiesVersion,'propertiesVersion',VERSION);
  text(data.reviewedAt,'reviewedAt',/^\d{4}-\d{2}-\d{2}$/);
  if (typeof data.reviewedAt==='string'&&(!Number.isFinite(Date.parse(`${data.reviewedAt}T00:00:00Z`))||new Date(`${data.reviewedAt}T00:00:00Z`).toISOString().slice(0,10)!==data.reviewedAt)) error('reviewedAt','invalid calendar date');
  text(data.definition,'definition');
  list(data.sources,'sources',(source,at)=>{
    if (!exact(source,['id','title','doi','url','locations'],at)) return;
    text(source.id,`${at}.id`,ID);if(sourceIds.has(source.id))error(`${at}.id`,'duplicate source');sourceIds.add(source.id);
    text(source.title,`${at}.title`);text(source.doi,`${at}.doi`,/^10\.\d{4,9}\/[\S]+$/);text(source.url,`${at}.url`);texts(source.locations,`${at}.locations`);
    try {const url=new URL(source.url);if(url.protocol!=='https:'||url.username||url.password||!url.hostname.includes('.'))throw Error();}catch{error(`${at}.url`,'expected public HTTPS URL without credentials');}
  },1);
  const refs=(value,at)=>{list(value,at,(id,key)=>{text(id,key,ID);if(!sourceIds.has(id))error(key,'unknown source');},1);};
  const measurement=(value,at,{allowNull=false,approximate=false,allowRange=false}={})=>{
    const keys=['value','uncertainty','unit'];
    if(allowNull&&value?.value===null)keys.push('missingReason');
    else if(value&&Object.hasOwn(value,'missingReason'))keys.push('missingReason');
    if(approximate)keys.push('approximate');
    if(allowRange&&value&&Object.hasOwn(value,'range'))keys.push('range');
    // Optional explanatory fields are explicit and bounded.
    if (value&&Object.hasOwn(value,'uncertaintyNote'))keys.push('uncertaintyNote');
    if (!exact(value,keys,at)) return;
    number(value.value,`${at}.value`,{nullable:allowNull});number(value.uncertainty,`${at}.uncertainty`,{min:0,nullable:true});text(value.unit,`${at}.unit`);
    if(value.value===null){text(value.missingReason,`${at}.missingReason`);if(value.uncertainty!==null)error(`${at}.uncertainty`,'missing value cannot have uncertainty');}
    if(value.uncertainty===null&&value.value!==null&&!value.uncertaintyNote&&!approximate)error(`${at}.uncertaintyNote`,'unknown uncertainty needs a note');
    if(Object.hasOwn(value,'uncertaintyNote'))text(value.uncertaintyNote,`${at}.uncertaintyNote`);
    if(approximate&&typeof value.approximate!=='boolean')error(`${at}.approximate`,'expected boolean');
    if(allowRange&&Object.hasOwn(value,'range')&&exact(value.range,['min','max'],`${at}.range`)) {
      number(value.range.min,`${at}.range.min`,{min:Number.MIN_VALUE,max:value.value});
      number(value.range.max,`${at}.range.max`,{min:value.value});
      if(value.uncertainty!==null)error(`${at}.uncertainty`,'estimated range is not a statistical uncertainty');
    }
  };
  const provenance=(row,at)=>{
    enumeration(row.evidenceKind,EVIDENCE,`${at}.evidenceKind`);enumeration(row.reviewStatus,STATUSES,`${at}.reviewStatus`);refs(row.sourceIds,`${at}.sourceIds`);
    text(row.sourceLocator,`${at}.sourceLocator`);texts(row.conditions,`${at}.conditions`);text(row.boundary,`${at}.boundary`);
  };
  list(data.staticPolarizabilities,'staticPolarizabilities',(row,at)=>{
    if(!exact(row,['id','stateId','stateLabel','alpha0','alpha2','evidenceKind','reviewStatus','sourceIds','sourceLocator','conditions','boundary'],at))return;
    text(row.id,`${at}.id`,ID);text(row.stateId,`${at}.stateId`,ID);if(!levelIds.has(row.stateId))error(`${at}.stateId`,'unknown canonical level');text(row.stateLabel,`${at}.stateLabel`);
    measurement(row.alpha0,`${at}.alpha0`);measurement(row.alpha2,`${at}.alpha2`,{allowNull:true});provenance(row,at);
    if(row.evidenceKind!=='theory'||row.reviewStatus!=='reference-only')error(at,'static reference must remain theory-only');
  });
  unique(data.staticPolarizabilities,'staticPolarizabilities');
  list(Object.hasOwn(data,modelKey)?data[modelKey]:[],modelKey,(model,at)=>{
    if(!exact(model,['id','transitionId','isotope','wavelengthMinNm','levels','evidenceKind','reviewStatus','sourceIds','sourceLocator','conditions','boundary'],at))return;
    text(model.id,`${at}.id`,ID);text(model.transitionId,`${at}.transitionId`,ID);
    enumeration(model.isotope,[171,174],`${at}.isotope`);
    number(model.wavelengthMinNm,`${at}.wavelengthMinNm`,{min:Number.MIN_VALUE});
    provenance(model,at);
    if(model.evidenceKind!=='theory'||model.reviewStatus!=='reference-only')error(at,'dynamic model must remain a theory reference');
    list(model.levels,`${at}.levels`,(level,loc)=>{
      if(!exact(level,['stateId','offsetHzPerWcm2','offsetSourceLocator','remainder','lines'],loc))return;
      if(!levelIds.has(level.stateId))error(`${loc}.stateId`,'unknown canonical level');
      number(level.offsetHzPerWcm2,`${loc}.offsetHzPerWcm2`,{nullable:true});
      if(level.offsetHzPerWcm2!==null)text(level.offsetSourceLocator,`${loc}.offsetSourceLocator`);
      else if(level.offsetSourceLocator!==null)error(`${loc}.offsetSourceLocator`,'unexpected offset source without offset');
      text(level.remainder,`${loc}.remainder`);
      list(level.lines,`${loc}.lines`,(line,where)=>{
        if(!exact(line,['state','frequencyTHz','partialWidthMHz','dipoleEa0','kind','sourceLocator'],where))return;
        text(line.state,`${where}.state`);text(line.sourceLocator,`${where}.sourceLocator`);
        for(const key of ['frequencyTHz','partialWidthMHz','dipoleEa0'])number(line[key],`${where}.${key}`,{min:Number.MIN_VALUE});
        enumeration(line.kind,['literature-line','ls-branching','effective-fit'],`${where}.kind`);
      },1);
    },2,2);
    if(Array.isArray(model.levels)&&new Set(model.levels.map(level=>level?.stateId)).size!==model.levels.length)error(`${at}.levels`,'duplicate level');
  });
  unique(data[modelKey],modelKey);
  list(data.magicWavelengths,'magicWavelengths',(row,at)=>{
    if(!exact(row,['id','transitionLabel','state','specialType','wavelength','frequency','alpha1S0','polarizationAngle','evidenceKind','reviewStatus','sourceIds','sourceLocator','conditions','boundary'],at))return;
    text(row.id,`${at}.id`,ID);for(const key of ['transitionLabel','state','specialType'])text(row[key],`${at}.${key}`);
    const estimated = row.evidenceKind==='measurement-based-estimate';
    measurement(row.wavelength,`${at}.wavelength`,{approximate:true,allowRange:estimated});
    measurement(row.frequency,`${at}.frequency`,{approximate:true,allowRange:estimated});
    measurement(row.alpha1S0,`${at}.alpha1S0`);
    if(!exact(row.polarizationAngle,['value','uncertainty','unit','label'],`${at}.polarizationAngle`))return;
    number(row.polarizationAngle.value,`${at}.polarizationAngle.value`,{nullable:true});number(row.polarizationAngle.uncertainty,`${at}.polarizationAngle.uncertainty`,{min:0,nullable:true});text(row.polarizationAngle.unit,`${at}.polarizationAngle.unit`);text(row.polarizationAngle.label,`${at}.polarizationAngle.label`);
    provenance(row,at);
    if(estimated) {
      if(row.reviewStatus!=='specific-state-reference'||!row.wavelength?.range||!row.frequency?.range)error(at,'estimated magic point requires a sourced wavelength and frequency range');
    } else if(row.evidenceKind!=='compilation-of-measurements'||row.reviewStatus!=='reference-compilation') {
      error(at,'invalid magic point evidence or review status');
    }
  });
  unique(data.magicWavelengths,'magicWavelengths');
  list(data.interactionAnchors,'interactionAnchors',(row,at)=>{
    if(!exact(row,['id','isotope','pairState','nu','n','magneticField','theta','c6OverH','distanceRange','evidenceKind','reviewStatus','sourceIds','sourceLocator','conditions','boundary'],at))return;
    text(row.id,`${at}.id`,ID);if(row.isotope!==171)error(`${at}.isotope`,'only 171Yb may be published here');text(row.pairState,`${at}.pairState`);number(row.nu,`${at}.nu`,{min:0});if(row.n!==null)error(`${at}.n`,'integer n mapping is intentionally unknown');text(row.theta,`${at}.theta`);
    measurement(row.magneticField,`${at}.magneticField`);measurement(row.c6OverH,`${at}.c6OverH`,{approximate:true});
    if(row.c6OverH.uncertainty!==null)error(`${at}.c6OverH.uncertainty`,'source does not report a numeric C6 uncertainty; retain null');
    if(!exact(row.distanceRange,['min','max','unit'],`${at}.distanceRange`))return;number(row.distanceRange.min,`${at}.distanceRange.min`,{min:0});number(row.distanceRange.max,`${at}.distanceRange.max`,{min:row.distanceRange.min});text(row.distanceRange.unit,`${at}.distanceRange.unit`);
    provenance(row,at);if(row.evidenceKind!=='model-benchmarked-by-measurement'||row.reviewStatus!=='specific-state-reference')error(at,'interaction anchor classification changed');
  });
  unique(data.interactionAnchors,'interactionAnchors');
  const isotopeUnits = {'isotope-mass': 'u', 'natural-abundance': '%'};
  list(data.isotopeReferences ?? [],'isotopeReferences',(row,at)=>{
    if(!exact(row,['id','measurement','evidenceKind','reviewStatus','sourceIds','sourceLocator','conditions','boundary'],at))return;
    enumeration(row.id,Object.keys(isotopeUnits),`${at}.id`);
    measurement(row.measurement,`${at}.measurement`);
    if(row.measurement?.unit!==isotopeUnits[row.id])error(`${at}.measurement.unit`,'unexpected isotope quantity unit');
    provenance(row,at);
  });
  unique(data.isotopeReferences,'isotopeReferences');
  const magneticUnits = {'electron-g':'无量纲','linear-zeeman':'kHz/G','nuclear-g-effective':'无量纲','nuclear-moment':'μ_N'};
  list(data.magneticResponse,'magneticResponse',(row,at)=>{
    if(!exact(row,['id','stateId','quantity','measurement','evidenceKind','reviewStatus','sourceIds','sourceLocator','conditions','boundary'],at))return;
    text(row.id,`${at}.id`,ID);
    enumeration(row.quantity,Object.keys(magneticUnits),`${at}.quantity`);
    if (row.quantity === 'electron-g' || row.quantity === 'linear-zeeman') {
      if (!levelIds.has(row.stateId)) error(`${at}.stateId`,'unknown canonical level');
    } else if (row.stateId !== null) error(`${at}.stateId`,'isotope-wide record must have a null state');
    measurement(row.measurement,`${at}.measurement`,{allowNull:row.quantity==='nuclear-moment'});
    if (row.measurement?.unit !== magneticUnits[row.quantity]) error(`${at}.measurement.unit`,'unexpected magnetic quantity unit');
    provenance(row,at);
  });
  unique(data.magneticResponse,'magneticResponse');
  if (Object.hasOwn(data, 'rydbergZeeman')) {
    const keys = ['sourceIds', 'supplementUrl', 'linearLimitGauss', 'fHalf'];
    for (const key of ['fHalfModel', 'fHalfModelEvidence', 'modelFieldRanges', 'fieldApplicability'])
      if (Object.hasOwn(data.rydbergZeeman, key)) keys.push(key);
    if (exact(data.rydbergZeeman, keys, 'rydbergZeeman')) {
      const {sourceIds, supplementUrl, linearLimitGauss, fHalf} = data.rydbergZeeman;
      refs(sourceIds, 'rydbergZeeman.sourceIds');
      text(supplementUrl, 'rydbergZeeman.supplementUrl', /^https:\/\/journals\.aps\.org\/prx\/supplemental\/\S+$/);
      number(linearLimitGauss, 'rydbergZeeman.linearLimitGauss', {min:Number.MIN_VALUE});
      rydbergSeries ||= JSON.parse(fs.readFileSync(path.join(rootDirectory,'data/levels/rydberg/rydberg-series.json'),'utf8'));
      const registered = new Map(rydbergSeries.states.filter(row => row.Fp === 0.5).map(row => [row.n, row.nu]));
      const ns = new Set(), nus = new Set();
      const coverageKeys = ['s25EnergyCovered', 's26GFieldCovered', 'belowS26GValidationRange', 'coverageNote'];
      list(fHalf, 'rydbergZeeman.fHalf', (row, at) => {
        if (!exact(row, ['n', 'nu', 'pdfPage', 'gMeasured', 'standardError', 'gMqdt', ...coverageKeys], at)) return;
        if (!registered.has(row.n) || Math.abs(registered.get(row.n) - row.nu) >= 1e-4)
          error(at, 'expected matching R017 F=1/2 root at the same ionic threshold');
        if (ns.has(row.n) || nus.has(row.nu)) error(at, 'duplicate S26 state');
        ns.add(row.n);
        nus.add(row.nu);
        enumeration(row.pdfPage, [27, 28], `${at}.pdfPage`);
        number(row.nu, `${at}.nu`, {min:Number.MIN_VALUE});
        number(row.gMeasured, `${at}.gMeasured`);
        number(row.standardError, `${at}.standardError`, {min:Number.MIN_VALUE});
        number(row.gMqdt, `${at}.gMqdt`);
        for (const key of ['s25EnergyCovered', 's26GFieldCovered', 'belowS26GValidationRange'])
          if (typeof row[key] !== 'boolean') error(`${at}.${key}`, 'expected boolean');
        if (row.s26GFieldCovered !== true || row.belowS26GValidationRange !== false) error(at, 'measured S26 row coverage flags are inconsistent');
        text(row.coverageNote, `${at}.coverageNote`);
      }, 1);
      const measuredMinNu = Math.min(...fHalf.map(row => row.nu));
      if (Object.hasOwn(data.rydbergZeeman, 'fHalfModel')) {
        const modelNs = new Set(), modelNus = new Set();
        list(data.rydbergZeeman.fHalfModel, 'rydbergZeeman.fHalfModel', (row, at) => {
          if (!exact(row, ['n', 'nu', 'gModel', ...coverageKeys], at)) return;
          if (!registered.has(row.n) || Math.abs(registered.get(row.n) - row.nu) >= 1e-4)
            error(at, 'expected matching R017 F=1/2 root at the same ionic threshold');
          if (ns.has(row.n) || nus.has(row.nu)) error(at, 'model row duplicates a measured S26 state');
          if (modelNs.has(row.n) || modelNus.has(row.nu)) error(at, 'duplicate model state');
          modelNs.add(row.n);
          modelNus.add(row.nu);
          number(row.nu, `${at}.nu`, {min:Number.MIN_VALUE});
          number(row.gModel, `${at}.gModel`);
          for (const key of ['s25EnergyCovered', 's26GFieldCovered', 'belowS26GValidationRange'])
            if (typeof row[key] !== 'boolean') error(`${at}.${key}`, 'expected boolean');
          if (row.s26GFieldCovered !== false) error(`${at}.s26GFieldCovered`, 'model row cannot claim S26 measured coverage');
          if (row.belowS26GValidationRange !== (row.nu < measuredMinNu - 1e-9))
            error(`${at}.belowS26GValidationRange`, 'expected coverage flag from lowest matched S26 nu');
          text(row.coverageNote, `${at}.coverageNote`);
        }, 1);
      }
      if (Object.hasOwn(data.rydbergZeeman, 'fHalfModelEvidence')) {
        const ev = data.rydbergZeeman.fHalfModelEvidence;
        if (exact(ev, ['sourceIds', 'sourceLocator', 'method', 'modelVersion', 'validation', 'conditions', 'boundary'], 'rydbergZeeman.fHalfModelEvidence')) {
          refs(ev.sourceIds, 'rydbergZeeman.fHalfModelEvidence.sourceIds');
          for (const key of ['sourceLocator', 'method', 'modelVersion', 'boundary'])
            text(ev[key], `rydbergZeeman.fHalfModelEvidence.${key}`);
          texts(ev.conditions, 'rydbergZeeman.fHalfModelEvidence.conditions');
          if (exact(ev.validation, ['s26RowsChecked', 's26MaxAbsDiff', 's26MatchedRows', 's26MatchedMinNu', 's25EnergyMatchedRows', 's25MatchedMinNu', 'r017MeasuredRowsChecked', 'r017MeasuredMaxAbsDiff', 'r017NuMaxAbsDiff', 'note'], 'rydbergZeeman.fHalfModelEvidence.validation')) {
            for (const key of ['s26RowsChecked', 's26MatchedRows', 's25EnergyMatchedRows', 'r017MeasuredRowsChecked'])
              number(ev.validation[key], `rydbergZeeman.fHalfModelEvidence.validation.${key}`, {min:1});
            for (const key of ['s26MaxAbsDiff', 'r017MeasuredMaxAbsDiff', 'r017NuMaxAbsDiff'])
              number(ev.validation[key], `rydbergZeeman.fHalfModelEvidence.validation.${key}`, {min:0});
            for (const key of ['s26MatchedMinNu', 's25MatchedMinNu'])
              number(ev.validation[key], `rydbergZeeman.fHalfModelEvidence.validation.${key}`, {min:Number.MIN_VALUE});
            text(ev.validation.note, 'rydbergZeeman.fHalfModelEvidence.validation.note');
          }
        }
      }
      if (Object.hasOwn(data.rydbergZeeman, 'modelFieldRanges')) {
        const rangeKeys = new Set();
        list(data.rydbergZeeman.modelFieldRanges, 'rydbergZeeman.modelFieldRanges', (row, at) => {
          if (!exact(row, ['n', 'F', 'diamagneticHzPerG2', 'linearRangeGauss'], at)) return;
          if (!registered.has(row.n)) error(`${at}.n`, 'expected an R017 n');
          enumeration(row.F, [0.5, 1.5], `${at}.F`);
          const key = `${row.n}:${row.F}`;
          if (rangeKeys.has(key)) error(at, 'duplicate model range');
          rangeKeys.add(key);
          number(row.diamagneticHzPerG2, `${at}.diamagneticHzPerG2`, {min:Number.MIN_VALUE});
          number(row.linearRangeGauss, `${at}.linearRangeGauss`, {min:Number.MIN_VALUE});
        }, 1, 200);
      }
      if (Object.hasOwn(data.rydbergZeeman, 'fieldApplicability')) {
        const fa = data.rydbergZeeman.fieldApplicability;
        if (exact(fa, ['rydberg', 'lowStates', 'historicalMissing'], 'rydbergZeeman.fieldApplicability')) {
          if (exact(fa.rydberg, ['measurementConditions', 'fitFieldRange', 'fitFieldRangeNote', 'firstOrderModelRange', 'firstOrderModelRangeNote', 'siteLimitGauss', 'fixedFieldPoints', 'sourceLocator', 'modelRangeEvidence'], 'rydbergZeeman.fieldApplicability.rydberg')) {
            for (const key of ['measurementConditions', 'fitFieldRangeNote', 'firstOrderModelRangeNote', 'sourceLocator'])
              text(fa.rydberg[key], `rydbergZeeman.fieldApplicability.rydberg.${key}`);
            if (fa.rydberg.fitFieldRange !== null) error('rydbergZeeman.fieldApplicability.rydberg.fitFieldRange', 'literature fit range is not disclosed; retain null');
            if (fa.rydberg.firstOrderModelRange !== null) error('rydbergZeeman.fieldApplicability.rydberg.firstOrderModelRange', 'no original per-state model range; retain null');
            number(fa.rydberg.siteLimitGauss, 'rydbergZeeman.fieldApplicability.rydberg.siteLimitGauss', {min:Number.MIN_VALUE});
            const pointKinds = new Set();
            list(fa.rydberg.fixedFieldPoints, 'rydbergZeeman.fieldApplicability.rydberg.fixedFieldPoints', (row, at) => {
              if (!exact(row, ['value', 'uncertainty', 'unit', 'context', 'kind'], at)) return;
              number(row.value, `${at}.value`, {min:0});
              number(row.uncertainty, `${at}.uncertainty`, {min:0, nullable:true});
              text(row.unit, `${at}.unit`);
              text(row.context, `${at}.context`);
              enumeration(row.kind, ['experiment', 'model'], `${at}.kind`);
              if (['experiment', 'model'].includes(row.kind)) pointKinds.add(row.kind);
            }, 1);
            if (!pointKinds.has('experiment') || !pointKinds.has('model'))
              error('rydbergZeeman.fieldApplicability.rydberg.fixedFieldPoints', 'expected both experiment and model field points');
            if (exact(fa.rydberg.modelRangeEvidence, ['criterion', 'units', 'modelValidation', 'evidenceLevel', 'note'], 'rydbergZeeman.fieldApplicability.rydberg.modelRangeEvidence')) {
              for (const key of ['criterion', 'units', 'modelValidation', 'evidenceLevel', 'note'])
                text(fa.rydberg.modelRangeEvidence[key], `rydbergZeeman.fieldApplicability.rydberg.modelRangeEvidence.${key}`);
            }
          }
          const lowIds = new Set();
          list(fa.lowStates, 'rydbergZeeman.fieldApplicability.lowStates', (row, at) => {
            if (!exact(row, ['stateId', 'term', 'measurementConditions', 'fitFieldRange', 'fitFieldRangeNote', 'modelBoundary', 'siteLimitNote'], at)) return;
            if (!levelIds.has(row.stateId)) error(`${at}.stateId`, 'unknown canonical level');
            if (lowIds.has(row.stateId)) error(`${at}.stateId`, 'duplicate low-state field record');
            lowIds.add(row.stateId);
            for (const key of ['term', 'measurementConditions', 'fitFieldRangeNote', 'modelBoundary', 'siteLimitNote'])
              text(row[key], `${at}.${key}`);
            if (row.fitFieldRange !== null) error(`${at}.fitFieldRange`, 'literature fit range is not disclosed; retain null');
          }, 1);
          const missingIds = new Set();
          list(fa.historicalMissing, 'rydbergZeeman.fieldApplicability.historicalMissing', (row, at) => {
            if (!exact(row, ['transitionId', 'levelId', 'reason'], at)) return;
            text(row.transitionId, `${at}.transitionId`);
            if (!levelIds.has(row.levelId)) error(`${at}.levelId`, 'unknown canonical level');
            if (missingIds.has(row.levelId)) error(`${at}.levelId`, 'duplicate missing record');
            missingIds.add(row.levelId);
            text(row.reason, `${at}.reason`);
          }, 1);
        }
      }
    }
  }
  list(data.missingQuantities,'missingQuantities',(row,at)=>{
    if(!exact(row,['quantity','status','reason'],at))return;text(row.quantity,`${at}.quantity`);enumeration(row.status,['pending'],`${at}.status`);text(row.reason,`${at}.reason`);
  },1);
  return {valid:errors.length===0,errors};
}

function prepareProperties(data,options={}) {
  const validation=validateProperties(data,options);
  if(!validation.valid)throw new Error(`Invalid public properties data:\n${validation.errors.join('\n')}`);
  return '// GENERATED from data/polarizability/properties.json by scripts/data/generate/properties-data.cjs. Do not edit.\n// Reference records retain evidence and applicability boundaries.\nexport const propertiesData = '+JSON.stringify(data,null,2)+';\n';
}

function projectProperties(root) {
  const entries = propertyInputs.flatMap(name =>
    Object.entries(JSON.parse(fs.readFileSync(path.join(root, name), 'utf8'))));
  if (new Set(entries.map(([key]) => key)).size !== entries.length) throw new Error('Duplicate property partition fields.');
  return Object.fromEntries(entries);
}

function exportProperties({root=rootDirectory,check=false,partitionRoot=root}={}) {
  const input=JSON.parse(fs.readFileSync(path.join(root,'data/polarizability/properties.json'),'utf8'));
  if (partitionRoot && !isDeepStrictEqual(projectProperties(partitionRoot), input)) {
    throw new Error('The public properties projection differs from its domain data.');
  }
  const levels=JSON.parse(fs.readFileSync(path.join(root,'data/levels.json'),'utf8'));
  const rydbergSeries=JSON.parse(fs.readFileSync(path.join(root,'data/levels/rydberg/rydberg-series.json'),'utf8'));
  const output=prepareProperties(input,{levels,rydbergSeries});
  const target=path.join(root,'src/catalog/generated/properties.js');
  const changed=!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==output;
  if(changed&&check)throw new Error('src/catalog/generated/properties.js is stale; run npm run properties:export');
  if(changed){fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,output);}
  return {changed,version:input.propertiesVersion,staticRecords:input.staticPolarizabilities.length,magicRecords:input.magicWavelengths.length,interactionRecords:input.interactionAnchors.length};
}

module.exports={validateProperties,prepareProperties,exportProperties,propertyInputs};
if (require.main === module) {
  try {
    const [mode, output, ...rest] = process.argv.slice(2);
    if (mode === '--candidate' && output && rest.length === 0) {
      const candidate = projectProperties(rootDirectory);
      prepareProperties(candidate);
      fs.writeFileSync(output, JSON.stringify(candidate, null, 2) + '\n', { flag: 'wx' });
    } else if ((mode === '--check' && !output) || mode === undefined) {
      const check = mode === '--check';
      console.log(check ? 'Public properties data and generated module are current:' : 'Generated public properties module:',
        JSON.stringify(exportProperties({ check })));
    } else {
      throw new Error('Usage: node scripts/data/generate/properties-data.cjs [--check | --candidate FILE]');
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
