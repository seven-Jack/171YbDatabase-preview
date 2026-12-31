import { CATALOG, getDipoleQuantity, getLevelRecord, getQuantity, getTransitionRecord } from '../../catalog/catalog.js';
import { cg, getFs, matrixElement_F_q, reducedFFromJJ } from '../../physics/angular.js';
import { I } from '../../physics/constants.js';
import {displayQuantity, naturalRabiQuantity, rabiDerivedReadings} from '../calculators/solved-quantity.js';
import { initWikiBlockadeData, SECOND_BATCH_TOPICS } from './second-batch-topics.js';

const compilation = '<a href="#diagram-source-ref-01">Kroeze 等的 ¹⁷¹Yb 数据汇编</a>';
const rules = '<a href="https://physics.nist.gov/Pubs/AtSpec/node17.html">NIST 原子光谱选择定则</a>';
const angular = '<a href="#wikiDipole">Wiki 电偶极矩与角动量推导</a>';
const rabiSpectroscopy = '<a href="https://arxiv.org/abs/0906.1419v2">Blatt 等的 Rabi 光谱模型</a>';
const clockExperiment = '<a href="https://doi.org/10.1088/1681-7575/aa4e62">Pizzocaro 等的晶格钟实验</a>';
const quenchingTheory = '<a href="#diagram-source-porsev-2004-pra">Porsev 与 Derevianko 的超精细猝灭理论</a>';
const quenchingExperiment = '<a href="https://doi.org/10.1103/PhysRevLett.113.033003">Xu 等的超精细猝灭实验</a>';
const transition = id => {
  const record = getTransitionRecord(id);
  const lower = getLevelRecord(record.lowerLevelId).attributes;
  const upper = getLevelRecord(record.upperLevelId).attributes;
  return { lower, upper, wavelength: getQuantity(id, 'wavelength_vac_nm'), dipole: getDipoleQuantity(id) };
};
const number = (value, digits = 6) => Number(value.toPrecision(digits)).toString();
const fraction = value => Number.isInteger(value) ? String(value) : `${2 * value}/2`;
const magnetic = value => `${value > 0 ? '+' : ''}${fraction(value)}`;
const formula = (expression, source) => `<div class="wiki-formula"><p>${expression}</p><p class="wiki-formula-source">${source}</p></div>`;

const sectionNames = [
  ['Picture', '物理图像'], ['Theory', '理论推导'], ['Quantum', '量子力学基础'],
  ['Yb', '¹⁷¹Yb 计算与实验'], ['Limits', '适用范围'],
];

export const PHYSICS_TOPICS = [
  {
    id:'wikiRabi', title:'Rabi 振荡与光场耦合', category:'wikiLightAndAtoms', tool:'#secRabi',
    description:'从光束功率和束腰求电场，再由通道矩阵元得到 Rabi 频率和 π 脉冲时间。',
    keywords:'Rabi 拉比 光场耦合 高斯光束 RWA 旋波近似 π脉冲',
    sections:[
      () => `<p>窄带激光接近两个原子态的能量差时，电场会在这两个态之间建立相干叠加。共振下从基态出发，激发态布居先上升，再下降。Rabi 频率描述的是这种受驱动振荡的速度。光谱的载波频率由两个能级的间隔确定。${rabiSpectroscopy}</p>
        <p>计算器给出的 π 脉冲时间表示理想共振下首次完整转移所需的脉冲时长。实验可通过改变照射时间并重复测量激发概率来观察振荡。</p>`,
      () => `<p>把入射光投影到所选通道的偏振分量，再用该分量的功率 P。圆对称高斯光束的强度在半径 w₀ 处降至轴上强度的 1/e²。将强度对横截面按 2πr dr 积分，再用平面波的周期平均强度换算电场振幅。</p>
        ${formula('I(r) = I₀ exp(−2r²/w₀²)<br>I₀ = 2P/(πw₀²)，E₀ = √[2I₀/(cε₀)]', '<a href="#secRabi">Rabi 工具的高斯光束推导</a>')}
        <p>给定通道的偶极振幅与电场相乘得到耦合能量。用 ℏ 换算为角频率，再除以 2π 得普通频率，单位为 Hz。功率取 W，束腰取 m，偶极矩取 C·m。</p>
        ${formula('Ω = |d<sub>eff</sub>|E₀/ℏ，f<sub>R</sub> = Ω/(2π)，t<sub>π</sub> = 1/(2|f<sub>R</sub>|)', '<a href="#secRabi">Rabi 工具的单光子公式</a>')}`,
      () => `<p>电偶极相互作用由 −<b>d</b>·<b>E</b>(t) 给出。将振荡场分成正、负频率分量，旋波近似保留在共振附近缓慢变化的一项。选定激光相位后，有效哈密顿量的非对角元为 ℏΩ/2。</p>
        ${formula('P<sub>e</sub>(t) = sin²(Ωt/2)（共振、初态为基态）', `${rabiSpectroscopy}；<a href="#secRabi">工具公式中的旋波近似</a>`)}
        <p>这个演化给出上述 π 时间。工具用带角向因子的通道矩阵元，详见<a href="#wikiHyperfine">超精细结构与 mF 通道</a>。</p>`,
      () => {
        const {lower, upper, wavelength, dipole} = transition('T2');
        return `<p>以 T2 的 ${lower.term} → ${upper.term} 窄线为例，库中真空重心波长约为 <strong>${number(wavelength.value)} nm</strong>，电子 J 级约化量为 <strong>${dipole.value} ± ${dipole.uncertainty} ea₀</strong>。两项出自 ${compilation}表 10。选定超精细支路与偏振后，工具先用同一套角动量系数求通道振幅，才把振幅代入光束公式。</p>
          <p>${clockExperiment}给出钟线询问的标称 π 脉冲条件，可用来比较理想公式与具体工作点。实验条件、原子运动和光束校准会影响比较，时域拟合需要记录对应的激发布居。</p>
          <p><strong>当前计算工作点</strong> <output id="wikiRabiWorkpoint"></output> <a href="#secRabi">Rabi 工具的输入与结果</a></p>`;
      },
      () => `<p>工具描述圆对称高斯光束腰部中心的单光子 E1 耦合。失谐、原子位置分布、运动边带、激光噪声和退相干需要额外模型。比较不同功率读数时，应先统一原子处功率和偏振分量口径。${rabiSpectroscopy}讨论了非均匀耦合对谱线的影响。</p>`,
    ],
  },
  {
    id:'wikiHyperfine', title:'超精细结构与 mF 通道', category:'wikiAtomicStructure', tool:'#atlasMfPanel',
    description:'用 F、mF、Clebsch–Gordan 系数和 6-j 符号读懂 π、σ⁺ 和 σ⁻ 分量。',
    keywords:'超精细 mF CG Clebsch Gordan Wigner 6-j 选择定则 π σ 偏振',
    sections:[
      () => `<p>核自旋 <b>I</b> 与电子角动量 <b>J</b> 耦合成总角动量 <b>F</b>。在给定量子化轴后，同一个 F 分支还可按投影 m<sub>F</sub> 分解。弱磁场给各投影定义方向和频移，零场超精细能量则依赖 F。${compilation}表 5 给出 ¹⁷¹Yb 低能态的实用参数。</p>
        ${formula('|J−I| ≤ F ≤ J+I，m<sub>F</sub> = −F, −F+1, …, F', `${angular}；${rules}`)}`,
      () => `<p>磁偶极超精细项与 <b>I</b>·<b>J</b> 成正比。将 <b>F</b>² 展开，便可从同一能级重心算各支路的能量偏移。以 A/h 为频率单位时，结果也是普通频率。</p>
        ${formula('ΔE<sub>F</sub>/h = (A/2h)[F(F+1) − I(I+1) − J(J+1)]', `${compilation}表 5；<a href="#atlasHyperfineMfModule">图谱超精细分支</a>`)}
        <p>对 E1 吸收，宇称翻转，角动量三角条件允许 ΔF = 0、±1，且 F = 0 ↔ F′ = 0 禁止。电子 J 仍是好量子数时，电子 E1 还须满足对应的 J 条件。${rules}</p>
        ${formula('m<sub>F</sub>′ − m<sub>F</sub> = q；π：q = 0，σ⁺：q = +1，σ⁻：q = −1', `${rules}；<a href="#secReference">数据库角向因子约定</a>`)}
        <p>π 电场分量沿量子化轴。垂直于量子化轴的线偏振可分成等功率的 σ⁺、σ⁻ 分量。这里按吸收时原子 m<sub>F</sub> 的变化命名。单通道 Rabi 计算使用该分量功率。<a href="#secRabi">Rabi 工具偏振功率定义</a></p>`,
      () => `<p>Clebsch–Gordan 系数给出初态 F 与秩一的电偶极算符耦合到末态 F′ 的权重。按站内 Condon–Shortley 相位约定，Wigner–Eckart 定理将通道振幅拆成磁投影部分和 F 级约化量。</p>
        ${formula('CG = ⟨F m<sub>F</sub>; 1 q | F′ m<sub>F</sub>′⟩<br>d<sub>通道</sub> = CG · d<sub>F</sub>/√(2F′+1)', angular)}
        <p>电子偶极算符作用在电子子空间，核自旋在这个算符下不变。若输入为电子 J 级约化量，用 Wigner 6-j 符号从电子基底重新耦合到 F 基底。</p>
        ${formula('d<sub>F</sub> = (−1)<sup>J′+I+F+1</sup>√[(2F′+1)(2F+1)] {J′ F′ I; F J 1} d<sub>J</sub>', `${angular}；<a href="#secReference">数据库角向因子约定</a>`)}
        <p>表中的振幅保留符号。单通道 Rabi 计算取幅值。输入已经是 F 级约化量时，直接使用 CG 公式。</p>`,
      () => {
        const {lower, upper, dipole} = transition('T2');
        const hf = CATALOG.hyperfine.states[upper.term];
        const [F] = getFs(lower.J);
        const Fp = getFs(upper.J).at(-1);
        const q = 1, m = F, mp = m + q;
        const coefficient = cg(F, m, 1, q, Fp, mp);
        const dF = reducedFFromJJ(upper.J, lower.J, Fp, F, dipole.value);
        const channel = matrixElement_F_q(F, m, Fp, mp, q, dF);
        return `<p>¹⁷¹Yb 的核自旋 I = ${fraction(I)}。对 T2 的 ${lower.term} → ${upper.term}，初态 F = ${fraction(F)}，末态 F′ 可取 ${getFs(upper.J).map(fraction).join('、')}。${upper.term} 的 A/h = <strong>${hf.legacy.A} ± ${hf.uncertainty} ${hf.unit}</strong>，来自 ${compilation}表 5 对光谱测量的汇编。</p>
          <p>例如从 m<sub>F</sub> = ${magnetic(m)} 吸收 σ⁺ 光到 m<sub>F</sub>′ = ${magnetic(mp)}，本站角动量函数给出 CG = ${number(coefficient)}，按表 10 的 J 级矩阵元得到 |d<sub>通道</sub>| ≈ <strong>${number(Math.abs(channel))} ea₀</strong>。在下方图谱入口可核对同一分量。${compilation}表 5、10；${angular}。</p>`;
      },
      () => `<p>分量表采用零场或弱场的 F 基底。较强磁场下要重新求本征态及矩阵元。钟跃迁与部分里德堡分支已有有效 F 级输入，使用它们时省去 J → F 换算。<a href="#wikiClock">查看钟跃迁的有效偶极量</a></p>`,
    ],
  },
  {
    id:'wikiClock', title:'钟跃迁与超精细混合', category:'wikiLightAndAtoms', tool:'#secRabi',
    description:'从电子偶极禁戒出发，理解钟线如何借用跃迁强度，以及工具使用的有效 F 级矩阵元。',
    keywords:'钟跃迁 超精细混合 hyperfine quenching T3 原子钟 有效矩阵元',
    sections:[
      () => `<p>¹⁷¹Yb 光钟询问基态与亚稳钟态之间的一条很窄的光谱线。电子 E1 算符是秩一张量，两个纯 J = 0 态之间的三角条件不成立。超精细相互作用将同宇称、同 F 的 J = 1 成分混入亚稳态。混入的成分可以和基态发生 E1 耦合。${rules}；${quenchingTheory}。</p>`,
      () => `<p>把超精细哈密顿量 H<sub>hfs</sub> 作为微扰。对未混合的亚稳态 |e⟩，按同一 F 和 m<sub>F</sub> 求各中间态 |k⟩ 的混合振幅。能量分母用未扰动能量，保留矩阵元的相位。</p>
        ${formula('|ẽ⟩ ≃ |e⟩ + Σ<sub>k</sub> |k⟩⟨k|H<sub>hfs</sub>|e⟩/(E<sub>e</sub>−E<sub>k</sub>)', quenchingTheory)}
        <p>将混合态代入偶极矩阵元，允许通道的振幅按相位相加。超精细猝灭理论还讨论基态混合项与中间态求和的截断。本站的 Rabi 工具从已采用的有效 F 级矩阵元开始。</p>`,
      () => `<p>超精细哈密顿量在零场下对总角动量是标量，因此混合保留 F 与 m<sub>F</sub>。有效 E1 跃迁仍按秩一算符分成 π、σ⁺、σ⁻ 磁分量。</p>
        ${formula('d<sub>通道</sub> = ⟨F m<sub>F</sub>; 1 q | F′ m<sub>F</sub>′⟩ d<sub>F,有效</sub>/√(2F′+1)', `${quenchingTheory}；<a href="#wikiHyperfineQuantum">数据库的 F 级矩阵元约定</a>`)}
        <p>把通道振幅的绝对值代入<a href="#wikiRabiTheory">单光子 Rabi 公式</a>即可计算理想耦合。电子禁戒的 J = 0 ↔ J′ = 0 矩阵元无需参与再次约化。</p>`,
      () => {
        const {lower, upper, wavelength, dipole} = transition('T3');
        const [F] = getFs(lower.J), [Fp] = getFs(upper.J);
        const pi = matrixElement_F_q(F, F, Fp, F, 0, dipole.value);
        const sigma = matrixElement_F_q(F, F, Fp, -Fp, -1, dipole.value);
        return `<p>数据库 T3 记录的 ${lower.term} → ${upper.term} 真空重心波长约 <strong>${number(wavelength.value)} nm</strong>，出自 ${compilation}表 9。工具对 F = ${fraction(F)} → F′ = ${fraction(Fp)} 采用<a href="#evidenceReview">内部有效 F 级约化量</a> <strong>${dipole.value.toExponential(2)} ea₀</strong>，其原计算工件和不确定度仍待核实。</p>
          <p>从 m<sub>F</sub> = ${magnetic(F)} 出发，该输入和本站角动量函数给出 |d<sub>π</sub>| ≈ <strong>${Math.abs(pi).toExponential(3)} ea₀</strong>，|d<sub>σ⁻</sub>| ≈ <strong>${Math.abs(sigma).toExponential(3)} ea₀</strong>。两值由同一个有效约化量导出。<a href="#wikiHyperfineQuantum">通道换算公式</a></p>
          <p>${quenchingExperiment}从猝灭率检验相应的跃迁强度。${clockExperiment}报告晶格钟询问的标称 π 脉冲。猝灭率与受驱动 Rabi 频率的定义不同，比较时应分别核对支路、偏振和原子处光场。</p>`;
      },
      () => `<p>这里的混合图像适用于弱超精细微扰，磁子态通道采用弱场 F 基底。强场混合、光晶格的运动耦合和失谐对实验布居的影响需要单独处理。数据库当前提供的是理想单光子工作点。<a href="#evidenceReview">钟线工作点的核查边界</a></p>`,
    ],
  },
  ...SECOND_BATCH_TOPICS,
];

export function wikiSections(topic) {
  return sectionNames.map(([suffix, title], index) => ({id:topic.id + suffix, title, content:topic.sections[index]}));
}

export function initPhysicsTopics(documentRef = document) {
  for (const topic of PHYSICS_TOPICS) {
    const sections = wikiSections(topic);
    const root = documentRef.getElementById(topic.id);
    root.innerHTML = `
      <header class="docs-article docs-page-heading">
        <h1 class="section-title" id="${topic.id}Title">${topic.title}</h1>
        <p class="docs-lead">${topic.description}</p>
      </header>
      <nav class="wiki-topic-nav" aria-label="${topic.title}的文章内目录">
        ${sections.map(({id, title}) => `<a href="#${id}">${title}</a>`).join('')}
      </nav>
      ${sections.map(({id, title, content}) => `<section class="wiki-chapter" id="${id}">
        <h2>${title}</h2>${content()}
      </section>`).join('')}
      <nav class="wiki-links wiki-related" aria-label="相关页面">
        <a href="${topic.tool}" data-selection-link>用这个工具计算</a>
        <a href="#${topic.category}">返回专题分类</a>
      </nav>`;
  }
  initWikiBlockadeData(documentRef.getElementById('wikiBlockadeData'));
}

export function initWikiRabiWorkpoint(calculator, output = document.getElementById('wikiRabiWorkpoint')) {
  calculator.onChange(({transition, inputStatus, fR_MHz, rabiWorkpoint}) => {
    if (inputStatus !== 'valid' || !rabiWorkpoint) {
      output.textContent = [transition?.id, '请在计算工具选择有效通道和光束参数。'].filter(Boolean).join(' · ');
      return;
    }
    const frequency = displayQuantity(naturalRabiQuantity('rabi',fR_MHz));
    const {piTime} = rabiDerivedReadings({piTime_s:rabiWorkpoint.tPi,frequency_Hz:rabiWorkpoint.fR,intensity_W_m2:rabiWorkpoint.I0});
    output.textContent = `${transition.id} · Ω/2π = ${frequency} · 理想共振 π 时间 ${piTime}`;
  });
}
