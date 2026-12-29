import { WIKI_CATEGORIES } from '../ui/nav-config.js';
import { PHYSICS_TOPICS } from './physics-topics.js';

const topics = {
  wikiAtomicStructure: [
    {id:'wikiTopicGyromagnetic', title:'旋磁比与 Zeeman 劈裂', href:'#wikiGyromagnetic',
      description:'从磁矩算符推到朗德因子，再用 ¹⁷¹Yb 的能级比较线性 Zeeman 位移。'},
    {id:'wikiTopicStark', title:'Stark 效应'},
  ],
  wikiLightAndAtoms: [
    {id:'wikiTopicLifetime', title:'原子寿命与分支比', href:'#wikiLifetime',
      description:'从自发辐射的等待时间推导寿命和分支比，并与 ¹⁷¹Yb 的荧光及级联测量对照。'},
    {id:'wikiTopicScattering', title:'散射率与饱和'},
    {id:'wikiTopicPolarizability', title:'动态极化率与魔幻波长'},
    {id:'wikiTopicBlackbody', title:'黑体辐射频移'},
  ],
  wikiRydbergPhysics: [
    {id:'wikiTopicQuantumDefect', title:'里德堡态与量子亏损'},
    {id:'wikiTopicBlockade', title:'里德堡相互作用与阻塞'},
    {id:'wikiTopicRydbergDecay', title:'里德堡态衰减通道'},
  ],
  wikiQuantumComputing: [
    {id:'wikiTopicNuclearQubit', title:'¹⁷¹Yb 核自旋量子比特'},
    {id:'wikiTopicTweezers', title:'光镊囚禁与原子温度'},
    {id:'wikiTopicCz', title:'里德堡 CZ 门'},
    {id:'wikiTopicErasure', title:'擦除错误转换'},
  ],
  wikiMethodsAndData: [
    {id:'wikiTopicUnits', title:'单位与换算'},
    {id:'wikiTopicAbInitio', title:'从头算方法入门'},
    {id:'wikiTopicConvergence', title:'计算收敛怎么判断'},
    {id:'wikiTopicEvidence', title:'证据等级与不确定度怎么读'},
  ],
};

const readingSteps = [
  ['核自旋量子比特', '#wikiTopicNuclearQubit'],
  ['超精细与 mF', '#wikiHyperfine'],
  ['Rabi 振荡', '#wikiRabi'],
  ['里德堡相互作用', '#wikiTopicBlockade'],
  ['CZ 门', '#wikiTopicCz'],
  ['擦除错误转换', '#wikiTopicErasure'],
];

export function initWikiDirectory(documentRef = document) {
  documentRef.getElementById('wikiReadingSteps').innerHTML = readingSteps
    .map(([title, href]) => `<li><a href="${href}">${title}</a></li>`).join('');
  for (const {href} of WIKI_CATEGORIES) {
    const id = href.slice(1);
    const grid = documentRef.createElement('div');
    grid.className = 'docs-directory-grid wiki-topic-grid';
    const articles = PHYSICS_TOPICS.filter(topic => topic.category === id)
      .map(topic => ({...topic, id: `${topic.id}Card`, href: `#${topic.id}`}));
    const cards = [...topics[id].filter(topic => topic.href), ...articles, ...topics[id].filter(topic => !topic.href)];
    grid.innerHTML = cards.map(topic => `<article class="docs-directory-card wiki-topic-card" id="${topic.id}">
      <h3>${topic.href ? `<a href="${topic.href}">${topic.title}</a>` : topic.title}</h3>
      ${topic.href ? `<p>${topic.description}</p>` : '<p class="wiki-topic-status">待补充</p>'}
    </article>`).join('');
    documentRef.getElementById(id).append(grid);
  }
}
