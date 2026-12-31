import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {createRequire} from 'node:module';
import {PROPERTIES,PROPERTIES_VERSION,getInteractionAnchor,getPropertySource,getStaticPolarizability} from '../../../src/catalog/properties.js';
import {wavelengthFrequency} from '../../../src/physics/polarizability.js';

const require=createRequire(import.meta.url);
const {validateProperties,prepareProperties,exportProperties}=require('../../../scripts/data/generate/properties-data.cjs');
const input=JSON.parse(fs.readFileSync(new URL('../../../data/polarizability/properties.json',import.meta.url),'utf8'));
const clone=()=>structuredClone(input);

test('properties references are independently versioned, immutable and generated deterministically',()=>{
  assert.deepEqual(validateProperties(input),{valid:true,errors:[]});
  assert.equal(PROPERTIES_VERSION,'2026.12.31.3');
  assert.deepEqual(PROPERTIES,input);
  assert.equal(prepareProperties(input),fs.readFileSync(new URL('../../../src/catalog/generated/properties.js',import.meta.url),'utf8'));
  assert.equal(exportProperties({check:true}).changed,false);
  assert.throws(()=>{PROPERTIES.staticPolarizabilities[0].alpha0.value=0;},TypeError);
  assert.equal(getPropertySource('missing'),null);
  assert.equal(getStaticPolarizability('missing'),null);
  assert.equal(getInteractionAnchor('missing'),null);
});

test('static polarizabilities preserve component type, uncertainty and electronic-state boundary',()=>{
  const ground=getStaticPolarizability('yb171-6s2-1s0');
  assert.deepEqual(ground.alpha0,{value:118,uncertainty:45,unit:'a.u.'});
  assert.equal(ground.alpha2.value,null);
  assert.match(ground.alpha2.missingReason,/J = 0/);
  const p1=getStaticPolarizability('yb171-6s6p-3p1');
  assert.deepEqual(p1.alpha0,{value:278,uncertainty:15,unit:'a.u.'});
  assert.deepEqual(p1.alpha2,{value:24.3,uncertainty:1.5,unit:'a.u.'});
  const s=getStaticPolarizability('yb171-6s7s-3s1');
  assert.equal(s.alpha0.value,2030);
  assert.equal(s.alpha0.uncertainty,null);
  assert.match(s.alpha0.uncertaintyNote,/不能解释为零/);
  assert.match(s.boundary,/不得.*外推.*65S/);
  for(const row of PROPERTIES.staticPolarizabilities){
    assert.equal(row.evidenceKind,'theory');
    assert.equal(row.reviewStatus,'reference-only');
    assert.match(row.conditions.join(' '),/静态极化率/);
  }
});

test('magic points retain isotope, hyperfine, polarization and model-polarizability boundaries',()=>{
  const triple=PROPERTIES.magicWavelengths.find(row=>row.id==='triple-magic-759');
  assert.equal(triple.wavelength.value,759.3560633);
  assert.equal(triple.wavelength.uncertainty,.0000031);
  assert.equal(triple.frequency.value,394.7982672);
  assert.equal(triple.polarizationAngle.value,17);
  assert.match(triple.state,/F=3\/2, mF=−1\/2/);
  assert.match(triple.boundary,/188 a\.u\..*¹S₀/);
  const operational=PROPERTIES.magicWavelengths.find(row=>row.id==='operational-magic-1036');
  assert.match(operational.conditions.join(' '),/宽带/);
  assert.equal(operational.polarizationAngle.value,null);
  assert.equal(operational.polarizationAngle.label,'未报告');
  const compiled=PROPERTIES.magicWavelengths.filter(row=>row.id!=='magic-intercombination-486');
  assert.ok(compiled.every(row=>row.evidenceKind==='compilation-of-measurements'&&row.reviewStatus==='reference-compilation'));
});

test('Ma 486 nm reports an estimated wavelength range, propagated as frequency endpoints',()=>{
  const record=PROPERTIES.magicWavelengths.find(row=>row.id==='magic-intercombination-486');
  assert.equal(record.wavelength.value,486.78);
  assert.deepEqual(record.wavelength.range,{min:486.68,max:486.88});
  assert.equal(record.wavelength.uncertainty,null);
  assert.deepEqual(record.frequency.range,{
    min:Number(wavelengthFrequency(record.wavelength.range.max).toFixed(3)),
    max:Number(wavelengthFrequency(record.wavelength.range.min).toFixed(3)),
  });
  assert.equal(record.frequency.uncertainty,null);
  assert.equal(record.evidenceKind,'measurement-based-estimate');
  assert.equal(getPropertySource(record.sourceIds[0]).doi,'10.1103/PhysRevX.12.021028');
  assert.equal(record.alpha1S0.value,370);
  assert.match(record.alpha1S0.uncertaintyNote,/Kroeze/);
  assert.match(record.boundary,/±0\.01 nm 为转录误差/);
});

test('ground Zeeman coefficient and independent nuclear moment preserve their distinct derivations',()=>{
  const ground=PROPERTIES.magneticResponse.find(row=>row.id==='linear-zeeman-1s0');
  const nuclearG=PROPERTIES.magneticResponse.find(row=>row.id==='nuclear-g-effective');
  const moment=PROPERTIES.magneticResponse.find(row=>row.id==='nuclear-moment');
  assert.deepEqual(ground.measurement,{value:-0.7505,uncertainty:0.0006,unit:'kHz/G'});
  assert.equal(ground.evidenceKind,'derived');
  assert.equal(nuclearG.measurement.value,-0.0005362152523374836);
  assert.match(nuclearG.boundary,/现有出处未单独分离抗磁屏蔽/);
  assert.deepEqual(moment.measurement,{value:0.4923,uncertainty:0.0004,unit:'μ_N'});
  assert.equal(getPropertySource(moment.sourceIds[1]).doi,'10.61092/iaea.yjpc-cns6');
});

test('C6 is a single conditional literature anchor and cannot become an n-scaling prediction',()=>{
  const anchor=getInteractionAnchor('peper-34-c6');
  assert.equal(anchor.nu,54.28);
  assert.equal(anchor.n,null);
  assert.equal(anchor.c6OverH.value,34);
  assert.equal(anchor.c6OverH.approximate,true);
  assert.equal(anchor.c6OverH.uncertainty,null);
  assert.equal(anchor.magneticField.value,4.88);
  assert.equal(anchor.theta,'π/2');
  assert.deepEqual(anchor.distanceRange,{min:3.3,max:4.5,unit:'µm'});
  assert.match(anchor.boundary,/不得映射成 n=57/);
  assert.match(anchor.boundary,/不得用于 n¹¹ 外推/);
  assert.ok(PROPERTIES.missingQuantities.some(row=>/阻塞半径/.test(row.quantity)&&row.status==='pending'));
});

test('Rydberg Zeeman model rows and field applicability preserve evidence and missing boundaries',()=>{
  const rz=PROPERTIES.rydbergZeeman;
  assert.equal(rz.fHalf.length,30);
  assert.equal(rz.fHalfModel.length,42);
  const model=Object.fromEntries(rz.fHalfModel.map(row=>[row.n,row]));
  assert.equal(model[29].nu,24.5448869845);
  assert.ok(Math.abs(model[29].gModel-2.654121)<1e-9);
  assert.equal(model[61].nu,56.2504874551);
  assert.ok(Math.abs(model[61].gModel-2.34098)<1e-9);
  assert.equal(rz.fHalfModelEvidence.validation.s26RowsChecked,69);
  assert.ok(rz.fHalfModelEvidence.validation.s26MaxAbsDiff<0.005);
  assert.equal(rz.fHalfModelEvidence.validation.s26MatchedMinNu,30.519412);
  assert.equal(rz.fHalfModelEvidence.validation.s25MatchedMinNu,27.5326737);
  const modelRows=Object.fromEntries(rz.fHalfModel.map(row=>[row.n,row]));
  assert.equal(modelRows[29].s25EnergyCovered,false);
  assert.equal(modelRows[29].belowS26GValidationRange,true);
  assert.equal(modelRows[32].s25EnergyCovered,true);
  assert.equal(modelRows[32].belowS26GValidationRange,true);
  assert.equal(modelRows[34].s25EnergyCovered,true);
  assert.match(modelRows[34].coverageNote,/S25 能量覆盖/);
  assert.match(modelRows[34].coverageNote,/低于 S26 同支最低匹配 ν=30\.519412/);
  assert.equal(modelRows[36].s25EnergyCovered,true);
  assert.equal(modelRows[36].belowS26GValidationRange,false);
  assert.equal(modelRows[57].s25EnergyCovered,false);
  assert.equal(modelRows[57].belowS26GValidationRange,false);
  const measured=Object.fromEntries(rz.fHalf.map(row=>[row.n,row]));
  assert.equal(measured[35].s25EnergyCovered,true);
  assert.equal(measured[35].s26GFieldCovered,true);
  assert.match(measured[35].coverageNote,/最低 ν/);
  assert.equal(rz.fieldApplicability.rydberg.fixedFieldPoints.find(row=>row.value===30).kind,'model');
  assert.match(rz.fieldApplicability.rydberg.fixedFieldPoints.find(row=>row.value===30).context,/模型条件/);
  assert.match(rz.fieldApplicability.rydberg.modelRangeEvidence.note,/n=100 F=1\/2.*0\.237 G.*5 G/);
  assert.equal(rz.fieldApplicability.rydberg.fitFieldRange,null);
  assert.match(rz.fieldApplicability.rydberg.fitFieldRangeNote,/文献未给逐态适用范围/);
  assert.equal(rz.fieldApplicability.rydberg.siteLimitGauss,5);
  assert.deepEqual(rz.fieldApplicability.rydberg.fixedFieldPoints.map(row=>row.value),[4.88,5.03,30,518]);
  assert.equal(rz.fieldApplicability.lowStates.length,7);
  assert.ok(rz.fieldApplicability.lowStates.every(row=>row.fitFieldRange===null&&/文献未给逐态适用范围/.test(row.fitFieldRangeNote)));
  assert.equal(rz.modelFieldRanges.length,144);
  const range65=rz.modelFieldRanges.find(row=>row.n===65&&row.F===0.5);
  const range100=rz.modelFieldRanges.find(row=>row.n===100&&row.F===0.5);
  assert.ok(Math.abs(range65.linearRangeGauss-4.805)<0.01);
  assert.ok(Math.abs(range100.linearRangeGauss-0.237)<0.001);
  assert.match(rz.fieldApplicability.rydberg.modelRangeEvidence.criterion,/0\.01|1%/);
  assert.match(rz.fieldApplicability.rydberg.modelRangeEvidence.evidenceLevel,/未量化/);
  assert.deepEqual(rz.fieldApplicability.historicalMissing.map(row=>row.transitionId),['R1','R3','R4','R5']);
  assert.ok(rz.fieldApplicability.historicalMissing.every(row=>/未核实/.test(row.reason)));
});

test('public validator rejects unsafe provenance, false evidence upgrades and lost applicability conditions',()=>{
  const mutations=[
    data=>{data.originalPDF='/private/fixture/private.pdf';},
    data=>{data.sources[0].url='file:///private/fixture/private.pdf';},
    data=>{data.staticPolarizabilities[0].sourceIds=['missing-source'];},
    data=>{data.staticPolarizabilities[0].stateId='missing-level';},
    data=>{data.staticPolarizabilities[0].evidenceKind='experiment';},
    data=>{data.magicWavelengths[0].reviewStatus='verified';},
    data=>{data.magicWavelengths[0].polarizationAngle={value:0,uncertainty:null,unit:'deg'};},
    data=>{data.magicWavelengths.find(row=>row.id==='magic-intercombination-486').wavelength.uncertainty=0.1;},
    data=>{data.magicWavelengths.find(row=>row.id==='magic-intercombination-486').frequency.range.min=616;},
    data=>{data.dynamicPolarizabilityModels=null;},
    data=>{data.dynamicPolarizabilityModels[0].levels[0].lines[0].partialWidthMHz=null;},
    data=>{data.dynamicPolarizabilityModels[0].evidenceKind='compilation-of-measurements';},
    data=>{data.interactionAnchors[0].n=57;},
    data=>{data.interactionAnchors[0].c6OverH.uncertainty=0;},
    data=>{data.interactionAnchors[0].boundary='';},
    data=>{data.staticPolarizabilities.push(structuredClone(data.staticPolarizabilities[0]));},
    data=>{data.rydbergZeeman.fHalf[0].nu+=0.2;},
    data=>{data.rydbergZeeman.fHalfModel[0].n=35;},
    data=>{data.rydbergZeeman.fieldApplicability.rydberg.fitFieldRange=[0,5];},
    data=>{data.rydbergZeeman.fieldApplicability.historicalMissing[0].levelId='missing-level';},
    data=>{data.rydbergZeeman.modelFieldRanges[0].linearRangeGauss=0;},
    data=>{data.rydbergZeeman.fHalfModel[0].belowS26GValidationRange=false;},
    data=>{data.rydbergZeeman.fieldApplicability.rydberg.fixedFieldPoints.find(row=>row.value===30).kind='experiment';},
    data=>{data.rydbergZeeman.modelFieldRanges.push(structuredClone(data.rydbergZeeman.modelFieldRanges[0]));},
  ];
  for(const mutate of mutations){const data=clone();mutate(data);assert.equal(validateProperties(data).valid,false);assert.throws(()=>prepareProperties(data),/Invalid public properties data/);}
});

test('build-style export refuses stale generated properties and publishes no audit-directory dependency',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'yb171-properties-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  fs.mkdirSync(path.join(root,'data'),{recursive:true});
  fs.mkdirSync(path.join(root,'data/levels/rydberg'),{recursive:true});
  fs.mkdirSync(path.join(root,'data/polarizability'),{recursive:true});
  fs.mkdirSync(path.join(root,'src/catalog'),{recursive:true});
  fs.copyFileSync(new URL('../../../data/levels.json',import.meta.url),path.join(root,'data/levels.json'));
  fs.copyFileSync(new URL('../../../data/levels/rydberg/rydberg-series.json',import.meta.url),path.join(root,'data/levels/rydberg/rydberg-series.json'));
  fs.writeFileSync(path.join(root,'data/polarizability/properties.json'),JSON.stringify(input));
  const partitionRoot = new URL('../../../', import.meta.url);
  exportProperties({root, partitionRoot: fileURLToPath(partitionRoot)});
  assert.equal(exportProperties({root,check:true,partitionRoot:fileURLToPath(partitionRoot)}).changed,false);
  fs.appendFileSync(path.join(root,'src/catalog/generated/properties.js'), '\n');
  assert.throws(()=>exportProperties({root,check:true,partitionRoot:fileURLToPath(partitionRoot)}),/stale/);
  exportProperties({root, partitionRoot: fileURLToPath(partitionRoot)});
  const changed=clone();changed.propertiesVersion='2026.12.20.2';
  fs.writeFileSync(path.join(root,'data/polarizability/properties.json'),JSON.stringify(changed));
  assert.throws(()=>exportProperties({root,check:true,partitionRoot:fileURLToPath(partitionRoot)}),/differs from its domain data/);
  assert.doesNotMatch(fs.readFileSync(path.join(root,'src/catalog/generated/properties.js'),'utf8'),/data\/literature|\/Users\//);
});
