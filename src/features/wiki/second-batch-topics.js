import { CATALOG, getLevelRecord, getTransitionRecord } from '../../catalog/catalog.js';
import { getLifetimeData } from '../../catalog/lifetime.js';
import { CLOCK_MAGIC_REFERENCES, getDynamicPolarizabilityModel, getPropertySource } from '../../catalog/properties.js';
import { scatteringRate } from '../../physics/lifetime.js';
import { compareMagicWavelengths, createScalarPolarizabilityModel } from '../../physics/polarizability.js';

const formula = (expression, source) => `<div class="wiki-formula"><p>${expression}</p><p class="wiki-formula-source">${source}</p></div>`;
const number = (value, digits = 6) => String(Number(value.toPrecision(digits)));
const signed = (value, digits) => `${value >= 0 ? '+' : '−'}${number(Math.abs(value), digits)}`;
const percent = fraction => `${number(fraction * 100, 3)}%`;
const compilation = '<a href="#diagram-source-ref-01">Kroeze 等《¹⁷¹Yb Reference Data》</a>';
const peper = '<a href="#diagram-source-ref-02">Peper 等的 ¹⁷¹Yb 光谱与 MQDT 研究</a>';
const lehec = '<a href="#diagram-source-ref-11">Lehec 等的 ¹⁷⁴Yb 光谱与 Ritz 拟合</a>';
const bloch = '<a href="https://steck.us/teaching/quantum-optics/quantum-optics-notes.pdf">Steck《Quantum and Atom Optics》的光学 Bloch 方程与稳态解</a>';
const lifetimeTheory = '<a href="#wikiTheory">本站寿命与分支比的速率方程</a>';
const lifetimeTool = '<a href="#secLifetimeTool" data-selection-link>寿命与分支比工具公式</a>';
const pairTool = '<a href="#secRydbergInteraction" data-selection-link>里德堡相互作用工具的 RydCalc 数据与截断记录</a>';
const r017 = '<a href="#diagram-source-internal-r017-ns-20261111">R017 零场 S 系列交付记录</a>';
const model = getDynamicPolarizabilityModel('T3');
const hoehn = `<a href="${getPropertySource(model.sourceIds[0]).url}">Höhn 等的 ¹⁷⁴Yb 实验与半经验模型</a>`;

export const SECOND_BATCH_TOPICS = [
  {
    id: 'wikiPolarizability', cardId: 'wikiTopicPolarizability', title: '动态极化率、光频移与魔幻波长', category: 'wikiLightAndAtoms', tool: '#secPolarizabilityTool',
    description: '从二阶电偶极响应推导差分光频移，并比较钟跃迁的模型交点与实验值。',
    keywords: '动态极化率 光频移 AC Stark 光移 魔幻波长 polarizability magic 459 759',
    sections: [
      () => `<p>振荡电场使原子产生随光场振荡的偶极响应。原子能级的周期平均光移由动态极化率决定。上下能级的极化率相等时，两态仍各有光移，但跃迁频率的一阶光强依赖抵消。满足这一条件的波长称为魔幻波长。${compilation}第 5 节。</p>`,
      () => `<p>对角频率为 ω、峰值电场为 E₀ 的单色场作二阶微扰。场的两个频率分量分别给出共振项与反旋项。令 ω<sub>kg</sub> = (E<sub>k</sub> − E<sub>g</sub>)/ℏ，保留向上和向下跃迁的能量差符号。对工具中的电子 J = 0 初态，用 J 级约化 E1 矩阵元求和。</p>
        ${formula('α₀(ω) = α<sub>余项</sub> + (1/3ℏ) Σ<sub>k</sub> |⟨k∥d∥g⟩|² [1/(ω<sub>kg</sub> − ω) + 1/(ω<sub>kg</sub> + ω)]<br>= α<sub>余项</sub> + (2/3ℏ) Σ<sub>k</sub> ω<sub>kg</sub>|⟨k∥d∥g⟩|²/(ω<sub>kg</sub>² − ω²)', `${compilation}第 5 节与 ${hoehn}补充材料表 I。工具等价地用普通频率 ν 和 h。表 I 部分线宽按补充材料的自发衰变公式转为 J 级约化量。`)}
        <p>每个能级的 U 用同一局域光强 I。以下取 SI 单位，若工具输入 W/cm² 或极化率 a.u.，内部先做单位换算。</p>
        ${formula('I = cε₀E₀²/2，U = −αE₀²/4<br>Δα = α<sub>上</sub> − α<sub>下</sub>，Δν = (U<sub>上</sub> − U<sub>下</sub>)/h = −IΔα/(2hcε₀)<br>魔幻条件 Δα = 0', `${hoehn}补充材料的光移模型与 <a href="#secPolarizabilityTool" data-selection-link>动态极化率工具公式</a>。`)}`,
      () => `<p>两个秩一电偶极算符的乘积可分解成标量、矢量和张量响应。对沿量子化轴定义的 |F,m<sub>F</sub>⟩，令 P<sub>c</sub> 为采用同一矢量极化率符号约定的有符号圆偏振度，θ<sub>k</sub> 为传播方向同量子化轴的夹角，ε 为单位偏振矢量。</p>
        ${formula('α = α₀ + α₁ P<sub>c</sub> cos θ<sub>k</sub> · m<sub>F</sub>/(2F)<br>+ α₂ [(3|ε·ẑ|² − 1)/2] · [3m<sub>F</sub>² − F(F+1)]/[F(2F−1)]', `${compilation}第 5 节。F = 0 时只保留标量项，F &lt; 1 时省略张量项。`)}
        <p>标量项对磁子态和偏振方向不敏感。矢量项在纯线偏振时消失，圆偏振反向时变号。张量项随偏振与量子化轴的几何关系及磁子态改变。Höhn 模型采用无超精细结构的电子 J = 0，工具只求电子标量光移。${compilation}第 5 节与 ${hoehn}补充材料。</p>`,
      () => {
        const comparisons = compareMagicWavelengths(createScalarPolarizabilityModel(model), CLOCK_MAGIC_REFERENCES);
        return `<p>以下用工具的同一求根程序找钟态标量极化率的交点，再减去对应的 ¹⁷¹Yb 实验汇编波长。759 nm 一带的实验条目还涉及 ³P₁ 和特定偏振几何，这里的模型交点只涉及两个钟态。来源为 ${hoehn}补充材料表 I 与 ${compilation}表 7。</p>
          <ul class="wiki-checklist">${comparisons.map(({ record, root, difference }) => {
            const measured = `${record.wavelength.value} ± ${record.wavelength.uncertainty} ${record.wavelength.unit}`;
            return `<li data-wiki-magic="${record.id}"><a href="#property-${record.id}">${measured}</a>（实验汇编）<br>${root
              ? `模型交点 ${number(root.wavelength, 9)} nm，偏差 <strong>${signed(difference, 3)} nm</strong>。`
              : '实验点附近未找到有效模型交点。'}</li>`;
          }).join('')}</ul>`;
      },
      () => `<p>该模型用 ¹⁷⁴Yb 的魔幻与零极化率工作点约束，适用下限约为 ${model.wavelengthMinNm} nm。更高电子态和部分离子芯贡献进入频率无关的偏置。用于 ¹⁷¹Yb 时提供电子标量参考，实验选点应查对应同位素的原始条件。模型未包含超精细介导的矢量光移、共振附近的有限线宽及散射，也未拟合 ¹⁷¹Yb 的逐态偏振依赖。${hoehn}补充材料与 ${compilation}第 5 节。</p>`,
    ],
  },
  {
    id: 'wikiBlockade', cardId: 'wikiTopicBlockade', title: '里德堡相互作用与阻塞', category: 'wikiRydbergPhysics', tool: '#secRydbergInteraction',
    description: '从偶极耦合和 Förster 共振理解对态势能，再用频移与 Rabi 频率比较定义阻塞半径。',
    keywords: '里德堡 相互作用 阻塞 blockade Förster 福斯特 对态 C3 C6 RydCalc',
    sections: [
      () => `<p>一个原子先被激发到里德堡态后，另一个原子如果也进入里德堡态，双激发的能量会因两原子的相互作用改变。在保持激光频率时，第二次激发因此失谐。相互作用引起的频移大于驱动耦合，双激发布居就会受到抑制。${peper}第 IV 节。</p>`,
      () => `<p>远距离时先保留电偶极–电偶极项。d₁ 和 d₂ 为两个原子的电偶极算符，R̂ 为连线方向。将角因子和单原子偶极矩阵元合并，定义不同对态之间的 C₃ 耦合。</p>
        ${formula('V<sub>dd</sub> = [<b>d</b>₁·<b>d</b>₂ − 3(<b>d</b>₁·R̂)(<b>d</b>₂·R̂)]/(4πε₀R³)<br>C<sub>3,j</sub> = R³⟨j|V<sub>dd</sub>|SS⟩', `${peper}第 IV 节与 ${pairTool}。`)}
        <p>同态 nS 对有确定的单原子宇称，一阶对角偶极项为零。非简并极限下，虚耦合到允许的 P+P 对态并在二阶能量修正中求和。记 Δ<sub>j</sub> = (E<sub>j</sub> − E<sub>SS</sub>)/h，按工具约定以频率表示系数和能级间隔。</p>
        ${formula('C₆/h = −Σ<sub>j</sub> |C<sub>3,j</sub>/h|²/Δ<sub>j</sub><br>V<sub>vdW</sub>/h = (C₆/h)/R⁶', `${pairTool}，二阶 E1×E1 计算。C₆ 为正对应远距离排斥，为负对应吸引。`)}`,
      () => `<p>当有非零耦合的对态接近同能量时，发生 Förster 共振。能量分母变小，二阶展开会失效。若只有一个通道在共振附近，在简并子空间中对角化会得到随 R⁻³ 缩放的能级分裂。多个对态一起混合时，工具直接求给定 R 的矩阵本征值。</p>
        ${formula('H/h = diag(Δ<sub>j</sub>) + W/R³<br>V(R)/h = [E<sub>pair</sub>(R) − E<sub>SS</sub>]/h', `${peper}第 IV 节与 ${pairTool}。W 是计算基底中全部保留的偶极对态耦合系数。`)}
        <p>计算逐点选择与裸目标对态平方重叠最大的本征态。重叠降低时，态混合增强。在避免交叉附近，最大重叠规则也可能切换本征支。${pairTool}。</p>`,
      () => `<p>用最近且有耦合的 Förster 通道定义 R<sub>c</sub>。在同一频率单位下，令二阶频移的绝对值等于该通道失谐的绝对值。对有计算势能的态，再从远向近找相对偏差首次越过阈值的网格区间，作线性插值得 R<sub>10%</sub>。</p>
        ${formula('R<sub>c</sub> = (|C₆/h|/|Δ<sub>最近</sub>|)<sup>1/6</sup><br>ε(R) = |V(R) − V<sub>vdW</sub>(R)|/|V<sub>vdW</sub>(R)|，R<sub>10%</sub> 取 ε(R) = 10% 的最外侧跨越', `${pairTool}的全表数据与对角化网格。`)}
        <div id="wikiBlockadeData"><p>正在读取对态势能数据…</p></div>
        <p>${peper}第 IV 节和图 6 在指定磁场、角度和另一组磁子态上，用实测对态频移检验 MQDT。实验条件可在<a href="#pageInteraction">数据库文献锚点</a>核对。</p>`,
      () => `<p>本站用相互作用频移等于单原子 Rabi 频率定义阻塞半径。等式两侧都用普通频率，驱动频率须为正，且对应同一所选跃迁。</p>
        ${formula('|V(R<sub>b</sub>)|/h = Ω/2π<br>R<sub>b,vdW</sub> = [(|C₆|/h)/(Ω/2π)]<sup>1/6</sup>', `${pairTool}的阻塞半径定义。对角化曲线只在已算网格内求根，取同一连续本征支上满足条件的最外侧交点。`)}
        <p>测得的阻塞误差还取决于驱动脉冲、失谐及对态混合。数据库的系数对应零电场、零磁场且量子化轴沿原子连线的同态 nS 拉伸对。接近共振时应优先查看对角化及态重叠。其他场强、角度和通道须用相应哈密顿量重新计算。${peper}第 IV 节与 ${pairTool}。</p>`,
    ],
  },
  {
    id: 'wikiScattering', cardId: 'wikiTopicScattering', title: '散射率与饱和', category: 'wikiLightAndAtoms', tool: '#secLifetimeTool',
    description: '由受驱动的两能级稳态求光子散射率，并用分支比估计循环泄漏。',
    keywords: '散射率 饱和强度 饱和参数 scattering saturation optical Bloch 光学 Bloch 泄漏',
    sections: [
      () => `<p>连续激光将原子从下态激发到上态，上态自发衰变时产生散射光子。弱光下，散射率近似正比于光强。强光下，受激吸收和受激辐射趋于平衡，理想二能级稳态上态布居趋于一半。${bloch}。</p>`,
      () => `<p>令 Γ 为上态总衰减率，Δ 为激光相对原子共振的角频率失谐，Ω 为实数角 Rabi 频率。令 I 为原子处所选偏振分量的周期平均强度，d<sub>eff</sub> 为所选磁子态通道的偶极矩阵元。</p>
        ${formula('Γ = 1/τ，Δ = 2π(ν<sub>光</sub> − ν<sub>原子</sub>)，Ω = |d<sub>eff</sub>|E₀/ℏ<br>I<sub>sat</sub> = cε₀ℏ²Γ²/(4|d<sub>eff</sub>|²)，s = I/I<sub>sat</sub> = 2Ω²/Γ²', `${lifetimeTool}与 <a href="#wikiRabiTheory">高斯光束、场振幅及通道 Rabi 频率</a>。`)}
        ${formula('R = Γρ<sub>ee</sub> = (Γ/2) · s/(1 + s + 4Δ²/Γ²)', `${lifetimeTool}与 ${bloch}。工具输入普通频率失谐 Δ/2π，先换算为角频率。`)}`,
      () => `<p>在激光旋转系并取旋波近似，把 Ω 取实数。密度矩阵的对角元 ρ<sub>ee</sub> 是上态布居。相干项 ρ<sub>ge</sub> 的虚部驱动布居交换，无额外纯退相干时其衰减率为 Γ/2。</p>
        ${formula('ρ̇<sub>ee</sub> = Ω Im(ρ<sub>ge</sub>) − Γρ<sub>ee</sub><br>ρ̇<sub>ge</sub> = −(Γ/2 + iΔ)ρ<sub>ge</sub> + i(Ω/2)(1 − 2ρ<sub>ee</sub>)', `${bloch}。方程采用 Δ = ω<sub>光</sub> − ω<sub>原子</sub> 的约定。`)}
        <p>令两式时间导数为零，先用第二式消去相干项，再把第一式求出的上态布居乘 Γ，得到上述散射率。持续驱动下的稳态和短脉冲的瞬态布居分别由这组方程的不同解给出。</p>`,
      () => {
        const { upperLevelId } = getTransitionRecord('T2');
        const { lifetime, rates } = getLifetimeData(upperLevelId, 'T2');
        const term = getLevelRecord(upperLevelId).attributes.term;
        return `<p>以 T2 激发到 ${term} 为例。<a href="#lifetime-${upperLevelId}">数据库寿命记录</a>采用 ${lifetime.value}${Number.isFinite(lifetime.uncertainty) ? ` ± ${lifetime.uncertainty}` : ''} ${lifetime.unit}。选择有效 m<sub>F</sub> 通道，在零失谐、s = 1 的理想二能级工作点，工具给出约 <strong>${number(scatteringRate(rates.gamma, 0, 1), 4)} s⁻¹</strong>。固定 s 时，改变通道矩阵元会改变达到该 s 所需的物理光强。${lifetimeTool}。</p>`;
      },
      () => `<p>对可衰变至多个末态的原子，先用总寿命求总 Γ。分支速率为 A<sub>j</sub> = β<sub>j</sub>Γ。给定上态布居，流出循环的瞬时速率等于布居乘上所有未回到受驱动态的分支速率之和。</p>
        ${formula('R<sub>流出</sub> = ρ<sub>ee</sub> Σ<sub>j∈未回到受驱动态</sub> A<sub>j</sub>', `${lifetimeTheory}与 <a href="#wikiHyperfine">磁子态通道</a>。计算单条磁子态分支需要相应的角动量权重。`)}
        <p>工具的 β 按电子末态汇总磁子态。关闭再泵浦后，光抽运可把原子积累在暗态，持续散射需要求解多能级布居或密度矩阵。工具给出孤立近共振通道的二能级稳态估计。${lifetimeTool}。</p>`,
    ],
  },
  {
    id: 'wikiQuantumDefect', cardId: 'wikiTopicQuantumDefect', title: '里德堡态与量子亏损', category: 'wikiRydbergPhysics', tool: '#atlasRydbergConvergence',
    description: '从有效主量子数读懂里德堡公式、双电离阈与 R017 零场光谱的适用范围。',
    keywords: '里德堡 量子亏损 量子缺陷 quantum defect Ritz MQDT 电离阈 离子芯 R017',
    sections: [
      () => `<p>里德堡电子大部分时间位于离子芯外，远距离感受到近似库仑势，能量随主量子数增大而接近电离阈。电子波函数在短程仍会受离子芯势和电子关联影响。量子亏损把这部分短程相位的影响吸收到有效主量子数中。${lehec}与 ${peper}。</p>`,
      () => `<p>单通道可用相对于指定阈值的束缚能定义有效主量子数 ν。令 ℛ<sub>Yb</sub> 为含约化质量修正、以普通频率表示的里德堡常数。对孤立系列，可用平滑的 Ritz 形式描述 δ 随 n 的变化。</p>
        ${formula('E<sub>n</sub>/h = E<sub>阈</sub>/h − ℛ<sub>Yb</sub>/ν²，ν = n − δ(n)<br>δ(n) = δ₀ + δ₂/(n − δ₀)² + …', `${lehec}的修正 Ritz 公式。本站对照参数列于<a href="#secData" data-database-tab="defects">量子缺陷档案</a>。`)}`,
      () => `<p>¹⁷¹Yb⁺ 的离子芯电子角动量 J<sub>c</sub> 与核自旋 I 均为 1/2，超精细耦合分出 F<sub>core</sub> = 0 和 1 两个电离阈。阈值附近各通道的长程库仑相位随各自的束缚能变化。短程相互作用又可混合总 F 和宇称相同的通道，造成能级偏离平滑的单系列并改变跃迁强度。${peper}的离子阈值和多通道模型。</p>
        <p>多通道量子亏损理论（MQDT）在长程用各通道阈值描述库仑运动，在短程把通道用耦合矩阵联系起来。满足边界条件的能量是束缚态的根，所求通道振幅可用于算跃迁矩阵元。R017 中的 F′ = 1/2 支跟踪混合态，F′ = 3/2 支在所用 S 态模型中为单通道。F′ 是中性原子的总角动量。${peper}与 ${r017}。</p>`,
      () => {
        const series = CATALOG['rydberg-series'];
        const { ionCentroid_Hz, ionCoreSplitting_Hz, rydberg_Hz, clock_Hz } = series.spectroscopy;
        const lowerThreshold = ionCentroid_Hz - 3 * ionCoreSplitting_Hz / 4;
        const upperThreshold = ionCentroid_Hz + ionCoreSplitting_Hz / 4;
        return `<p>以 Δ<sub>c</sub> 表示两阈的普通频率之差，离子芯重心按两支的简并度加权。R017 采用的阈间隔为 <strong>${number(ionCoreSplitting_Hz / 1e9, 12)} GHz</strong>，由表内重心和间隔换算，低、高阈分别为 ${number(lowerThreshold / 1e12, 14)} THz 和 ${number(upperThreshold / 1e12, 14)} THz。来源为 ${r017}的光谱常数与 ${peper}的离子芯超精细结构。</p>
          ${formula('E₀/h = E<sub>重心</sub>/h − 3Δ<sub>c</sub>/4，E₁/h = E<sub>重心</sub>/h + Δ<sub>c</sub>/4<br>E<sub>n</sub>/h = E₁/h − ℛ<sub>Yb</sub>/ν²，ν<sub>跃迁</sub> = E<sub>n</sub>/h − ν<sub>钟</sub>，λ = c/ν<sub>跃迁</sub>', `${r017}与 <a href="#atlasRydbergConvergence">图谱的 R017 数据口径</a>。ℛ<sub>Yb</sub> = ${number(rydberg_Hz / 1e12, 14)} THz，ν<sub>钟</sub> = ${number(clock_Hz / 1e12, 14)} THz，均取自同一记录。`)}
          <p>这里的 ν 来自已求得的 MQDT 根，并以 F<sub>core</sub> = 1 为参照。收敛图为比较两支而统一采用离子芯重心作能量零点。可在<a href="#rydbergSelection" data-selection-link>图谱输入 n 或 ν</a>后查看两支光谱。</p>`;
      },
      () => {
        const { states, B_T, E_V_m } = CATALOG['rydberg-series'];
        return `<p>${r017}覆盖 ${states[0].n}S–${states.at(-1).n}S 的两支光谱，场条件为 B = ${B_T}、E = ${E_V_m}。表中 D<sub>F</sub> 为从 ³P₀ 到指定 F′ 末态的超精细约化 E1 矩阵元。数值网格检查已经留档，总模型不确定度仍待评估。外场下的混合、其他轨道角动量系列和范围外外推需要单独建模。${lehec}给出的是 ¹⁷⁴Yb 对照，¹⁷¹Yb 应使用对应的 R017 根或经验证的 MQDT 模型。</p>`;
      },
    ],
  },
];

export function initWikiBlockadeData(host) {
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    import('../../catalog/rydberg-c6.js').then(({ getRydbergC6, getRydbergPairPotential, getRydbergPairCoverage }) => {
      const id = 'NS-73-F32';
      const row = getRydbergC6(id);
      const fine = getRydbergPairPotential(id);
      const extended = getRydbergPairPotential(id, 'extended');
      const coverage = getRydbergPairCoverage();
      const r10 = curve => `${number(curve.tenPercentDeviationCrossing.linearEstimate_um, 4)} µm`;
      host.innerHTML = `<p data-wiki-pair-example>${row.n}S，F = ${row.Fp * 2}/2 同态拉伸对的 R<sub>c</sub> 为 <strong>${number(row.rc_um, 4)} µm</strong>，R<sub>10%</sub> 在细档为 <strong>${r10(fine)}</strong>，扩展档为 <strong>${r10(extended)}</strong>。两者来自同一裸目标态的不同对角化基底。${pairTool}。</p>
        <p data-wiki-pair-coverage>二阶 C₆ 表共 ${coverage.c6Count} 项，其中 ${coverage.curveCount} 项有 F = 3/2 细档对角化曲线。${coverage.bracketedCount} 项的交点被网格夹住，R<sub>10%</sub>/R<sub>c</sub> 的最小值、中位数和最大值分别为 ${number(coverage.minRatio, 4)}、${number(coverage.medianRatio, 4)}、${number(coverage.maxRatio, 4)}。${pairTool}。</p>
        ${coverage.unbracketed.map(({ n, outerRadius, deviation }) => `<p>${n}S 曲线到网格最远端 ${outerRadius} µm 仍偏离二阶值 ${percent(deviation)}，网格内未取得 R<sub>10%</sub>。${pairTool}。</p>`).join('')}`;
    }).catch(() => {
      host.textContent = '对态势能数据暂时无法读取。刷新页面可重试。';
    });
  }, { rootMargin: '250px' });
  observer.observe(host);
}
