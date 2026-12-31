# ¹⁷¹Yb 里德堡态的弱场塞曼响应

站内采用 `ΔE = g_F μ_B m_F B`。B 是固定量子化轴上的有符号分量，Δm_F 按同一轴定义。图中的能级位移以各自 F 态的零场能量为基准，跃迁频移取上态减下态。图按频移排序并采用示意行距。

磁子态符号与跃迁图式参照 [NIST Atomic Spectroscopy Compendium](https://www.nist.gov/pml/atomic-spectroscopy-compendium-basic-ideas-notation-data-and-formulas/atomic-spectroscopy-zeeman) 和 Peper 等图 9，站内示意图独立绘制。

## F = 1/2 实测与 MQDT

Peper 等，*Phys. Rev. X* **15**, 011009 (2025)，第 III A 节和图 3，以及附录 B 式 (B2) 和附录 A 式 (A21)。[主文 DOI](https://doi.org/10.1103/PhysRevX.15.011009) · [补充表 S26](https://journals.aps.org/prx/supplemental/10.1103/PhysRevX.15.011009/YtterbiumSpectroscopy_PRX_resubmission_supp.pdf#page=27)。

- 表 S26 报告原子束激光光谱的有符号无量纲超精细态 g_F，以及 MQDT 预测。实测误差是式 (B2) 线性拟合的标准误，MQDT 列未报告数值不确定度。原文选用非线性抗磁位移可忽略的磁场，S26 未列逐态拟合场区间。计算器采用实测列。例：ν(F_c=1)=60.1761918，实测 +2.42(13)，MQDT +2.29。
- `data/properties.json` 的 `rydbergZeeman.fHalf` 保存 30 个逐态对应：项目 n = 35、45、55、65、75–100。双方均为 ¹⁷¹Yb、L=0、F=1/2、ν 相对离子芯 F_c=1。R017 的弱超精细连续跟踪态采用 `data/rydberg-series.json` 的零场根及其跟踪来源 ID。逐态核对 S26 的 ν 与 R017，差值绝对值低于 0.0001，未采用相邻的另一根，也未插值；高 n 沿用站内连续跟踪标识。`data/literature/rydberg-audit/peper-s-f12-tables-s25-s27.json` 保存站内逐行抽取与页码。n=29、61 等其余 42 个 R017 F=1/2 态显示缺值。
- 历史 R2、R6、R7 共用 `yb171-6s65s-3s1-triplet-connected`。弱场响应近似参考 65S 的相应 R017 分支。F=1/2 对应上面的 S26 样本，R005 留存的零场分支 ν=60.1761270465。旧标度能量与该文献态能量有差异。页面保留旧选中 ID、光谱数据与原来源，并显式标注此磁响应的分支近似。详见 [站内 65S 来源审计](../references/audits/rydberg-sources.md)。

## F = 3/2 单通道近似

适用于站内 R017 的 n=29–100、F=3/2 单通道（72 个态），并作为历史 65S F=3/2 的分支参考。Peper 第 III A 节以 6sns ³S₁、F_c=1 描述这一分支。按其式 (A21)，L=0、S=J=1、I=1/2，投影到 F=3/2 后，电子与核系数分别为 2/3 和 1/3。

`g_F = [2g_s + g_I^(B)]/3 ≈ +1.334700`，其中 `g_I^(B) = −μ_I/(I μ_B)`，来自 `H = −μ·B`。采用核磁矩 +0.4923(4) μ_N（Kroeze 等表 2，Stone IAEA 原表）、CODATA 2022 `μ_N/μ_B = 1/1836.152673426`。电子自旋 g_s 取 +2.00231930436092。核磁矩误差折合 g_F 约 1.5×10⁻⁷；组态混合与更高阶磁响应的模型误差未量化。此处为单通道模型推导，每个 F=3/2 态使用同一投影式。

本站只在 |B|≤5 G 内显示里德堡线性频移并限制相应扫描；这是界面采用的弱场范围。更强场下需要核验实际的非线性和邻态耦合。R1（历史 50³S₁）、R3（历史 80³S₁）及 R4/R5（历史 65D）仍缺可用的同态磁响应，原文其它同位素、不同 ν/F 或高场条件不作迁移。
