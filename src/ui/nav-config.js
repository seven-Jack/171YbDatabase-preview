// Single source of truth for the documentation-style information architecture.
// Internal page ids keep their historical names so existing record fragments,
// saved links and the calculator state continue to resolve unchanged.

export const WIKI_CATEGORIES = Object.freeze([
  Object.freeze({label:'原子结构', href:'#wikiAtomicStructure'}),
  Object.freeze({label:'光与原子', href:'#wikiLightAndAtoms'}),
  Object.freeze({label:'里德堡物理', href:'#wikiRydbergPhysics'}),
  Object.freeze({label:'量子计算应用', href:'#wikiQuantumComputing'}),
  Object.freeze({label:'计算方法与数据', href:'#wikiMethodsAndData'}),
]);

// Exactly two navigation levels are rendered by the sidebar. Third-level
// structure stays inside the page as article-local tables of contents.
export const NAV_GROUPS = Object.freeze([
  Object.freeze({
    id:'levels', title:'原子图谱', href:'#pageLevels',
    items:Object.freeze([
      Object.freeze({label:'能级与跃迁', href:'#secLevel'}),
      Object.freeze({label:'超精细与塞曼结构', href:'#atlasMfPanel'}),
      Object.freeze({label:'里德堡 nS 系列', href:'#rydbergSeriesTable'}),
    ]),
  }),
  Object.freeze({
    id:'tools', title:'计算工具', href:'#pageTools',
    items:Object.freeze([
      Object.freeze({label:'塞曼位移与旋磁比', href:'#secZeeman'}),
      Object.freeze({label:'Rabi 计算', href:'#secRabi'}),
      Object.freeze({label:'寿命与分支比', href:'#secLifetimeTool'}),
      Object.freeze({label:'动态极化率与魔幻波长', href:'#secPolarizabilityTool'}),
      Object.freeze({label:'里德堡相互作用 C₃/C₆', href:'#secRydbergInteraction'}),
    ]),
  }),
  Object.freeze({
    id:'properties', title:'数据查询', href:'#pageProperties',
    items:Object.freeze([
      Object.freeze({label:'基础数据', href:'#pageDatabaseBasics'}),
      Object.freeze({label:'跃迁数据', href:'#databaseTransitions'}),
      Object.freeze({label:'里德堡模型与参数', href:'#pageRydbergPhysics'}),
      Object.freeze({label:'筛选与比较', href:'#secData'}),
    ]),
  }),
  Object.freeze({
    id:'wiki', title:'原子物理 Wiki', href:'#pageWiki',
    items:WIKI_CATEGORIES,
  }),
  Object.freeze({
    id:'reference', title:'方法与文献', href:'#pageReference',
    items:Object.freeze([
      Object.freeze({label:'态命名与选择定则', href:'#secReference'}),
      Object.freeze({label:'使用条件与不确定度', href:'#pageScope'}),
      Object.freeze({label:'参考文献', href:'#secBibliography'}),
    ]),
  }),
  Object.freeze({
    id:'about', title:'关于项目', href:'#pageAbout', separated:true,
    items:Object.freeze([
      Object.freeze({label:'项目简介', href:'#aboutIntro'}),
      Object.freeze({label:'使用指南', href:'#aboutGuide'}),
      Object.freeze({label:'已发布数据概览', href:'#aboutCoverage'}),
      Object.freeze({label:'版本与更新', href:'#updateDiary'}),
    ]),
  }),
]);

export const DOCS_PAGES = Object.freeze(NAV_GROUPS.map(({id, title, href}) => Object.freeze({id, title, href})));
export const PAGE_IDS = Object.freeze(DOCS_PAGES.map(page => page.id));
