// Location describes navigation, not completion or scientific validation.
// Section highlighting and breadcrumbs are owned by docs-navigation.js; this
// module keeps the search focus shortcut.
export function initWorkflowNavigation() {
  function focusSearch(event) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const search = document.getElementById('dataSearch');
    if (!search) return;
    const core = document.getElementById('data-tab-core');
    if (core?.getAttribute('aria-selected') === 'false') core.click();
    requestAnimationFrame(() => {
      search.focus({preventScroll:true});
      search.scrollIntoView({block:'nearest', behavior:'instant'});
    });
  }
  const searchLinks = [...document.querySelectorAll('[data-open-search]')];
  searchLinks.forEach(link => link.addEventListener('click', focusSearch));

  return Object.freeze({destroy() {
    searchLinks.forEach(link => link.removeEventListener('click', focusSearch));
  }});
}
