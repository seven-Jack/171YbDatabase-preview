import {publicUpdates} from '../data/public-updates.js';

function fillPublicUpdateLabels() {
  document.querySelectorAll('[data-public-update]').forEach(element => {
    const update = publicUpdates.find(record => record.id === element.dataset.publicUpdate);
    if (!update) return;
    const date = document.createElement('time');
    date.dateTime = update.publishedAt;
    date.textContent = update.publishedAt.slice(0, 10);
    element.replaceChildren(date, ` · ${update.area} · ${update.summary}`);
  });
}

export function initPageControls(HYPERFINE_DATA) {
  fillPublicUpdateLabels();
  document.querySelectorAll("[data-hfs-a]").forEach(el=>{el.textContent=String(HYPERFINE_DATA[el.dataset.hfsA].A);});
  // Background changes are independent of the selected line palette and physics.
  const opticalStage = document.querySelector('.diagram-wrap[data-canvas-theme]');
  document.querySelectorAll('[data-canvas-tone]').forEach(button => {
    button.addEventListener('click', () => {
      if (!opticalStage || !['silver', 'deep'].includes(button.dataset.canvasTone)) return;
      opticalStage.dataset.canvasTheme = button.dataset.canvasTone;
      document.querySelectorAll('[data-canvas-tone]').forEach(option => {
        option.setAttribute('aria-pressed', String(option === button));
      });
      opticalStage.dispatchEvent(new CustomEvent('canvas-theme-change'));
    });
  });
// ===== Calc-note toggle (计算口径折叠) =====
(function() {
  const panel = document.getElementById('calcNotePanel');
  const header = panel && panel.querySelector('.calc-note-header');
  if (!header) return;
  function togglePanel() {
    const open = panel.classList.toggle('open');
    header.setAttribute('aria-expanded', String(open));
    const icon = header.querySelector('.calc-note-icon');
    if (icon) icon.textContent = open ? '▼' : '▶';
  }
  header.addEventListener('click', togglePanel);
  header.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      togglePanel();
    }
  });
})();



(function() {
  const dialog = document.getElementById('rabiFormulaDialog');
  const trigger = document.getElementById('rabiFormulaOpen');
  let savedOverflow = '';
  trigger.addEventListener('click', function() {
    savedOverflow = document.body.style.overflow;
    dialog.showModal();
    dialog.scrollTop = 0;
    document.body.style.overflow = 'hidden';
  });
  document.getElementById('rabiFormulaClose').addEventListener('click', function() { dialog.close(); });
  dialog.addEventListener('click', function(event) {
    const rect = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
  });
  dialog.addEventListener('close', function() {
    document.body.style.overflow = savedOverflow;
    trigger.focus({ preventScroll: true });
  });
})();

}
