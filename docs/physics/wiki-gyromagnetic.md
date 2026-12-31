<!-- wiki-article:begin -->
<header class="docs-article docs-page-heading" id="wikiGyromagneticIntro">
  <p class="wiki-kicker">原子物理 Wiki · 磁场响应</p>
  <h1 class="section-title" id="wikiGyromagneticTitle">旋磁比与 Zeeman 劈裂</h1>
  <p class="docs-lead">旋磁比把角动量与磁矩联系起来，也把外磁场直接换算成 Larmor 进动频率。下面从磁矩算符出发，依次得到电子态的 g<sub>J</sub>、超精细态的 g<sub>F</sub>，最后计算 ¹⁷¹Yb 的线性 Zeeman 系数。</p>
</header>
<nav class="wiki-topic-nav" aria-label="旋磁比文章目录">
  <a href="#wikiGyroDefinition">定义与符号</a>
  <a href="#wikiGyroElectronic">电子态 gJ</a>
  <a href="#wikiGyroHyperfine">超精细态 gF</a>
  <a href="#wikiGyroYb171">¹⁷¹Yb 理论计算</a>
  <a href="#wikiGyroLimits">适用范围</a>
</nav>

<section class="wiki-chapter" id="wikiGyroDefinition">
<h2>定义与符号约定</h2>
<section class="wiki-module">
<h3>从磁矩到旋磁比</h3>
<p>对方向与总角动量平行或反平行的定态，把磁矩沿角动量方向的投影写成</p>
<div class="eq wiki-numbered" id="wikiGyroEq1"><math display="block" aria-label="磁矩等于负旋磁比乘角动量"><mover><mi>μ</mi><mo>→</mo></mover><mo>=</mo><mo>−</mo><mi>γ</mi><mover><mi>F</mi><mo>→</mo></mover><mo>,</mo><mspace width="1em"/><msub><mi>γ</mi><mi>F</mi></msub><mo>=</mo><msub><mi>g</mi><mi>F</mi></msub><mfrac><msub><mi>μ</mi><mi>B</mi></msub><mi>ℏ</mi></mfrac><mo>.</mo></math><a class="wiki-eqno" href="#wikiGyroEq1" aria-label="旋磁比公式 1">(G1)</a></div>
<p>这里采用原子光谱常用约定：Zeeman 能移为 ΔE = g<sub>F</sub>μ<sub>B</sub>m<sub>F</sub>B。于是 Larmor 角频率 ω<sub>L</sub> = γ<sub>F</sub>B，而实验仪器常读出的普通频率为 ν<sub>L</sub> = ω<sub>L</sub>/2π。</p>
<table class="wiki-table wiki-quantity-table"><caption>三个量的区别。正负号给出进动方向；只讨论劈裂大小时常取绝对值。</caption><thead><tr><th>量</th><th>表达式</th><th>常用单位</th></tr></thead><tbody>
<tr><th scope="row">角频率旋磁比</th><td>γ<sub>F</sub> = g<sub>F</sub>μ<sub>B</sub>/ℏ</td><td>rad·s⁻¹·T⁻¹</td></tr>
<tr><th scope="row">普通频率旋磁比</th><td>γ<sub>F</sub>/2π = g<sub>F</sub>μ<sub>B</sub>/h</td><td>Hz/T、MHz/G</td></tr>
<tr><th scope="row">相邻磁子态劈裂</th><td>Δν = (γ<sub>F</sub>/2π)BΔm<sub>F</sub></td><td>Hz</td></tr>
</tbody></table>
<div class="docs-admonition" role="note"><p class="docs-admonition-title">本站的符号约定</p><p>γ 保留 g 因子的符号，ω<sub>L</sub> 也因此可为负。若文献把 γ 定义成正的大小，必须另外注明进动方向，不能只比较数值。</p></div>
</section>
</section>

<section class="wiki-chapter" id="wikiGyroElectronic">
<h2>电子态的朗德因子 g<sub>J</sub></h2>
<section class="wiki-module">
<h3>LS 耦合下的磁矩投影</h3>
<p>电子的轨道和自旋磁矩分别与 L、S 相关。电子带负电，因此磁矩方向与对应角动量相反：</p>
<div class="eq long"><math display="block" aria-label="电子磁矩算符"><mover><mi>μ</mi><mo>→</mo></mover><mo>=</mo><mo>−</mo><mfrac><msub><mi>μ</mi><mi>B</mi></msub><mi>ℏ</mi></mfrac><mo>(</mo><msub><mi>g</mi><mi>L</mi></msub><mover><mi>L</mi><mo>→</mo></mover><mo>+</mo><msub><mi>g</mi><mi>S</mi></msub><mover><mi>S</mi><mo>→</mo></mover><mo>)</mo><mo>,</mo></math></div>
<p>在弱磁场、J 仍是好量子数时，只需要磁矩在 J 方向上的平均投影。利用 J = L + S，以及 2L·J = J² + L² − S²、2S·J = J² − L² + S²，可得</p>
<div class="eq long wiki-numbered" id="wikiGyroEq2"><math display="block" aria-label="朗德 g J 因子"><msub><mi>g</mi><mi>J</mi></msub><mo>=</mo><msub><mi>g</mi><mi>L</mi></msub><mfrac><mrow><mi>J</mi><mo>(</mo><mi>J</mi><mo>+</mo><mn>1</mn><mo>)</mo><mo>+</mo><mi>L</mi><mo>(</mo><mi>L</mi><mo>+</mo><mn>1</mn><mo>)</mo><mo>−</mo><mi>S</mi><mo>(</mo><mi>S</mi><mo>+</mo><mn>1</mn><mo>)</mo></mrow><mrow><mn>2</mn><mi>J</mi><mo>(</mo><mi>J</mi><mo>+</mo><mn>1</mn><mo>)</mo></mrow></mfrac><mo>+</mo><msub><mi>g</mi><mi>S</mi></msub><mfrac><mrow><mi>J</mi><mo>(</mo><mi>J</mi><mo>+</mo><mn>1</mn><mo>)</mo><mo>−</mo><mi>L</mi><mo>(</mo><mi>L</mi><mo>+</mo><mn>1</mn><mo>)</mo><mo>+</mo><mi>S</mi><mo>(</mo><mi>S</mi><mo>+</mo><mn>1</mn><mo>)</mo></mrow><mrow><mn>2</mn><mi>J</mi><mo>(</mo><mi>J</mi><mo>+</mo><mn>1</mn><mo>)</mo></mrow></mfrac><mo>.</mo></math><a class="wiki-eqno" href="#wikiGyroEq2" aria-label="旋磁比公式 2">(G2)</a></div>
<p>非相对论近似取 g<sub>L</sub> = 1、g<sub>S</sub> ≈ 2.002319。以 ³P₁ 为例，L = 1、S = 1、J = 1，纯 LS 耦合给出 <strong id="wikiGyroLSExample"></strong>。实际 ¹⁷¹Yb 汇编值为 g<sub>J</sub> = 1.492820(31)，差异来自相对论效应和组态混合，所以高精度计算应采用测量值或多体结构计算，而不是把 LS 公式当作精确值。</p>
</section>
</section>

<section class="wiki-chapter" id="wikiGyroHyperfine">
<h2>超精细态的朗德因子 g<sub>F</sub></h2>
<section class="wiki-module">
<h3>把电子角动量和核自旋投影到 F</h3>
<p>对 ¹⁷¹Yb，核自旋 I = 1/2，总角动量 F = I + J。电子磁矩和核磁矩都要投影到 F。把核贡献换成玻尔磁子单位，记作有符号的 g<sub>I</sub><sup>(B)</sup>，得到</p>
<div class="eq long wiki-numbered" id="wikiGyroEq3"><math display="block" aria-label="超精细朗德 g F 因子"><msub><mi>g</mi><mi>F</mi></msub><mo>=</mo><msub><mi>g</mi><mi>J</mi></msub><mfrac><mrow><mi>F</mi><mo>(</mo><mi>F</mi><mo>+</mo><mn>1</mn><mo>)</mo><mo>+</mo><mi>J</mi><mo>(</mo><mi>J</mi><mo>+</mo><mn>1</mn><mo>)</mo><mo>−</mo><mi>I</mi><mo>(</mo><mi>I</mi><mo>+</mo><mn>1</mn><mo>)</mo></mrow><mrow><mn>2</mn><mi>F</mi><mo>(</mo><mi>F</mi><mo>+</mo><mn>1</mn><mo>)</mo></mrow></mfrac><mo>+</mo><msubsup><mi>g</mi><mi>I</mi><mrow><mo>(</mo><mi>B</mi><mo>)</mo></mrow></msubsup><mfrac><mrow><mi>F</mi><mo>(</mo><mi>F</mi><mo>+</mo><mn>1</mn><mo>)</mo><mo>+</mo><mi>I</mi><mo>(</mo><mi>I</mi><mo>+</mo><mn>1</mn><mo>)</mo><mo>−</mo><mi>J</mi><mo>(</mo><mi>J</mi><mo>+</mo><mn>1</mn><mo>)</mo></mrow><mrow><mn>2</mn><mi>F</mi><mo>(</mo><mi>F</mi><mo>+</mo><mn>1</mn><mo>)</mo></mrow></mfrac><mo>.</mo></math><a class="wiki-eqno" href="#wikiGyroEq3" aria-label="旋磁比公式 3">(G3)</a></div>
<p>这里 g<sub>I</sub><sup>(B)</sup> 已包含核磁子与玻尔磁子的比值以及本站的能移符号。¹S₀、F = 1/2 的线性 Zeeman 系数为 −0.7505(6) kHz/G，对应 <strong id="wikiGyroNuclearG"></strong>。<span id="wikiGyroNuclearBoundary"></span></p>
<p>独立核磁矩 <strong id="wikiGyroNuclearMoment"></strong> 以核磁子为单位。<a href="https://arxiv.org/pdf/2509.04416v2#page=20">Kroeze 等，表 2，第 20 页</a> · <a href="https://doi.org/10.61092/iaea.yjpc-cns6">Stone 原表</a></p>
<h4>从 g<sub>F</sub> 到实验频率</h4>
<div class="eq long wiki-numbered" id="wikiGyroEq4"><math display="block" aria-label="线性 Zeeman 频移"><mfrac><mrow><mi>Δ</mi><mi>E</mi></mrow><mi>h</mi></mfrac><mo>=</mo><msub><mi>g</mi><mi>F</mi></msub><mfrac><msub><mi>μ</mi><mi>B</mi></msub><mi>h</mi></mfrac><msub><mi>m</mi><mi>F</mi></msub><mi>B</mi><mo>,</mo><mspace width="1em"/><mfrac><msub><mi>μ</mi><mi>B</mi></msub><mi>h</mi></mfrac><mo>=</mo><mn>1.39962449171</mn><mo>×</mo><msup><mn>10</mn><mn>10</mn></msup><mtext> Hz/T</mtext><mo>.</mo></math><a class="wiki-eqno" href="#wikiGyroEq4" aria-label="旋磁比公式 4">(G4)</a></div>
<p>由于 1 T = 10⁴ G，μ<sub>B</sub>/h = <strong id="wikiGyroBohrScale"></strong> kHz/G。相邻 m<sub>F</sub> 态的频率间隔就是 g<sub>F</sub> 乘这个换算因子再乘 B。</p>
</section>
</section>

<section class="wiki-chapter" id="wikiGyroYb171">
<h2>¹⁷¹Yb 的理论计算</h2>
<section class="wiki-module">
<h3>逐步算 ³P₁，F = 3/2</h3>
<ol class="wiki-steps">
<li>采用汇编值 g<sub>J</sub> = 1.492820，I = 1/2、J = 1、F = 3/2。</li>
<li>代入式 (G3)，电子投影系数为 2/3，核投影系数为 1/3，得到 <strong id="wikiGyroWorkedGF"></strong>。</li>
<li>乘以 μ<sub>B</sub>/h，得到 γ<sub>F</sub>/2π = <strong id="wikiGyroWorkedGamma"></strong> kHz/G。</li>
<li>若 B = 5 G，相邻 m<sub>F</sub> 子能级相差 <strong id="wikiGyroWorkedSplit"></strong> MHz；m<sub>F</sub> = +3/2 相对零场移动该间隔的 3/2 倍。</li>
</ol>
<h3>低能态结果与汇编值比较</h3>
<div class="wiki-table-scroll" role="region" tabindex="0" aria-label="可横向滚动的旋磁比计算结果"><table class="wiki-table wiki-gyro-results">
<caption>计算列使用式 (G3) 和 CODATA 2022 的 μ<sub>B</sub>/h。J = 0 的 ¹S₀、³P₀ 直接使用表列的弱场系数。</caption>
<thead><tr><th scope="col">态</th><th scope="col">F</th><th scope="col">g<sub>J</sub></th><th scope="col">g<sub>F</sub> 计算值</th><th scope="col">γ<sub>F</sub>/2π 计算值<br>(kHz/G)</th><th scope="col">汇编值<br>(kHz/G)</th><th scope="col">证据</th></tr></thead>
<tbody id="wikiGyroRows"></tbody>
</table></div>
<p>³P₁ 两个超精细支的计算值与表 5 的汇编值在显示精度内一致。³P₂、³D₁ 的“约”值由理论 g<sub>J</sub> 推导，因此不能当作独立实验测量。³S₁ 的小差异来自表中 g<sub>J</sub> 只保留到 2.01，而 Zeeman 系数来自更完整的实验结果。</p>
</section>
</section>

<section class="wiki-chapter" id="wikiGyroLimits">
<h2>适用范围与常见错误</h2>
<section class="wiki-module">
<h3>线性 Zeeman 近似何时失效</h3>
<ul class="wiki-checklist">
<li><strong>弱场条件：</strong>Zeeman 能量必须远小于相关超精细分裂，F、m<sub>F</sub> 才仍是好量子数。场变强后应对“超精细 + Zeeman”哈密顿量整体对角化。</li>
<li><strong>J = 0 不等于完全不响应磁场：</strong>¹S₀ 和 ³P₀ 的电子一阶贡献为零，但核磁矩、超精细混合和高阶 Zeeman 效应仍可产生小的磁场响应。</li>
<li><strong>γ 与 γ/2π 不可混用：</strong>前者对应 rad/s，后者对应 Hz。漏掉 2π 会让频率相差约 6.283 倍。</li>
<li><strong>单位换算：</strong>1 T = 10⁴ G。把 MHz/T 直接当成 MHz/G 会造成 10⁴ 倍错误。</li>
<li><strong>跃迁频移是上下能级之差：</strong>光谱线的线性移动为 Δν<sub>transition</sub> = [g<sub>F′</sub>m<sub>F′</sub> − g<sub>F</sub>m<sub>F</sub>](μ<sub>B</sub>/h)B，不是任一能级的 γ 单独乘 B。</li>
</ul>
</section>
<section class="wiki-module" id="wikiGyroReferences">
<h3>参考来源</h3>
<ol class="wiki-references">
<li>Kroeze、Kristensen、Pucher，<i>¹⁷¹Yb Reference Data</i>，表 5：低能态 g<sub>J</sub>、超精细常数和线性 Zeeman 系数。<a href="https://arxiv.org/abs/2509.04416v2" target="_blank" rel="noopener noreferrer">arXiv:2509.04416v2</a></li>
<li>NIST Atomic Spectroscopy Compendium，Zeeman effect：以 ΔE = gMμ<sub>B</sub>B 定义能级 g 值。<a href="https://www.nist.gov/pml/atomic-spectroscopy-compendium-basic-ideas-notation-data-and-formulas/atomic-spectroscopy-zeeman" target="_blank" rel="noopener noreferrer">NIST 原文</a></li>
<li>NIST CODATA 2022，玻尔磁子频率换算 μ<sub>B</sub>/h = 1.39962449171(44) × 10¹⁰ Hz/T。<a href="https://physics.nist.gov/cgi-bin/cuu/Value?mubshhz" target="_blank" rel="noopener noreferrer">常数页面</a></li>
</ol>
</section>
</section>
<nav class="wiki-links wiki-related" aria-label="旋磁比相关页面">
<a href="#secZeeman" data-selection-link>用这个工具计算</a>
<a href="#atlasMfPanel">查看磁子态与偏振通道</a>
<a href="#secReference">查看超精细常数</a>
<a href="#wikiLifetime">阅读寿命与分支比</a>
</nav>
<!-- wiki-article:end -->
