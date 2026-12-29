import { decodeSelection, encodeSelection } from '../state/selection.js';

const selectionParam = 'selection';
const calculationParam = 'calculation';

/** Restore legacy workpoints before the URL's shared selection, then persist selection changes. */
export function initSelectionLocation({ calculator, restoreRecord, restoreTools, view = window }) {
  if (!['http:', 'https:'].includes(view.location.protocol)) return;
  let lastHref, lastHash, lastWorkpoint, lastURLSelection, selected;
  let restoring = false;

  function write(selection) {
    const url = new URL(view.location.href);
    if (url.searchParams.get(selectionParam) !== selection) {
      url.searchParams.set(selectionParam, selection);
      view.history.replaceState(view.history.state, '', url);
    }
    lastHref = view.location.href;
    lastHash = url.hash;
    lastURLSelection = selection;
  }

  function restore() {
    const url = new URL(view.location.href);
    if (url.href === lastHref) return;
    const leavingRecord = /^#record=/.test(lastHash ?? '') && !/^#record=/.test(url.hash);
    const workpoint = url.searchParams.get(calculationParam);
    const selection = url.searchParams.get(selectionParam);
    restoring = true;
    try {
      let toolRestored = false;
      if (workpoint && workpoint !== lastWorkpoint) {
        let record;
        try { if (workpoint.length <= 50000) record = JSON.parse(workpoint); }
        catch { /* The owning tool can report an invalid link. */ }
        const owner = restoreTools.find(tool => tool.tool === record?.tool)
          ?? restoreTools.find(tool => `#${tool.host.id}` === url.hash);
        toolRestored = owner?.restore(record);
      }
      if (url.hash !== lastHash) restoreRecord(url.hash);
      if (selection && selection !== lastURLSelection && selection !== encodeSelection(calculator.getState())) {
        let snapshot;
        try { snapshot = decodeSelection(selection); }
        catch { /* An obsolete selection leaves the catalog default or legacy workpoint available. */ }
        if (snapshot) calculator.restore(snapshot);
      }
      selected = encodeSelection(calculator.getState());
      lastHref = url.href;
      lastHash = url.hash;
      lastWorkpoint = workpoint;
      lastURLSelection = selection;
      if (selection || toolRestored || leavingRecord) write(selected);
    } finally {
      restoring = false;
    }
  }

  restore();
  calculator.onChange(state => {
    const selection = encodeSelection(state);
    if (restoring || selection === selected) return;
    selected = selection;
    write(selection);
  });
  view.addEventListener('hashchange', restore);
  view.addEventListener('popstate', restore);
  view.addEventListener('docs-location-change', restore);
  view.document?.addEventListener('click', event => {
    if (event.target.closest?.('a[data-selection-link]')) write(encodeSelection(calculator.getState()));
  }, true);
}
