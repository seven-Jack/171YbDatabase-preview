import {DATASET_MANIFEST, getSourceRecord, getTransitionRecord} from '../../catalog/catalog.js';
import {getRecordAdoption} from '../references/record-adoption.js';
import {serializeCSV} from '../workspace/result-export.js';

export function catalogExport(ids, scope, versions, {filters, comparison, Fp} = {}) {
  const records = [...new Set(ids)].map(id => {
    const record = getTransitionRecord(id);
    if (!record) throw Error('目录中没有记录 '+id);
    const comparedRow = comparison?.rows.find(row => row.id === id);
    const branch = comparison ? comparedRow?.channel?.Fp : Fp;
    const adoption = getRecordAdoption(id, branch);
    const sourceIds = [...new Set(Object.values(record.quantities).map(q => q.sourceId).filter(Boolean))];
    return {id, lowerLevelId:record.lowerLevelId, upperLevelId:record.upperLevelId, adoption,
      quantities:record.quantities, fReducedDipoles:record.fReducedDipoles,
      sources:sourceIds.map(getSourceRecord).filter(Boolean)};
  });
  return {format:'yb171-catalog-export', scope, versions:{...versions}, policy:DATASET_MANIFEST.reviewStatus,
    filters, records, comparison:comparison ? {context:comparison.context, rows:comparison.rows.map(row => ({
      id:row.id, status:row.status, message:row.message, channel:row.channel, dEff_ea0:row.dEff_ea0,
      rabi_Hz:row.result?.fR ?? null,
    }))} : undefined};
}

export function catalogCSV({scope, versions, policy, filters, records, comparison}) {
  const columns = [
    'scope','dataset_version','dataset_sha256','formula_version','software_version','app_commit','worktree_dirty',
    'policy','filters_json','record_id','lower_level_id','upper_level_id','adoption_status',
    'quantity','value','unit','uncertainty','uncertainty_note','convention','evidence','review_status',
    'source_id','source_locator','source_url','conditions_json','comparison_context_json','comparison_row_json',
  ];
  const comparisons = new Map(comparison?.rows.map(row=>[row.id,row]));
  const rows = records.flatMap(record=>Object.entries(record.quantities).map(([key,quantity])=>({
    scope,dataset_version:versions.datasetVersion,dataset_sha256:versions.datasetHash,
    formula_version:versions.formulaVersion,software_version:versions.softwareVersion,
    app_commit:versions.appCommit,worktree_dirty:versions.worktreeDirty,
    policy,filters_json:JSON.stringify(filters ?? {}),record_id:record.id,
    lower_level_id:record.lowerLevelId,upper_level_id:record.upperLevelId,
    adoption_status:record.adoption.status,quantity:key,value:quantity.value,unit:quantity.unit,
    uncertainty:quantity.uncertainty,uncertainty_note:quantity.uncertaintyNote,convention:quantity.convention,
    evidence:quantity.evidenceKind,review_status:quantity.reviewStatus,source_id:quantity.sourceId,
    source_locator:quantity.sourceLocator,source_url:record.sources.find(source=>source.id===quantity.sourceId)?.url,
    conditions_json:JSON.stringify(quantity.conditions ?? {}),
    comparison_context_json:comparison&&JSON.stringify(comparison.context),
    comparison_row_json:comparison&&JSON.stringify(comparisons.get(record.id)),
  })));
  return serializeCSV(columns,rows);
}
