// GENERATED from data/polarizability/properties.json by scripts/data/generate/properties-data.cjs. Do not edit.
// Reference records retain evidence and applicability boundaries.
export const propertiesData = {
  "schemaVersion": 1,
  "propertiesVersion": "2026.12.31.3",
  "reviewedAt": "2026-12-31",
  "definition": "物性参考记录必须同时保存数值、量的类型、适用态、条件、证据类型、来源和使用边界；未知量保持 null，不以零或标度估算补位。",
  "sources": [
    {
      "id": "porsev-1999-pra",
      "title": "Electric-dipole amplitudes, lifetimes, and polarizabilities of the low-lying levels of atomic ytterbium",
      "doi": "10.1103/PhysRevA.60.2781",
      "url": "https://arxiv.org/abs/physics/9903004",
      "locations": [
        "Table III, arXiv PDF p.11; static scalar and tensor polarizabilities"
      ]
    },
    {
      "id": "kroeze-2026-arxiv",
      "title": "¹⁷¹Yb Reference Data",
      "doi": "10.48550/arXiv.2509.04416",
      "url": "https://arxiv.org/abs/2509.04416v2",
      "locations": [
        "Section 5, PDF pp.10–17; polarizability definitions and interpretation",
        "Table 7, PDF/printed p.23; magic wavelengths and ¹S₀ model polarizability",
        "表 5，第 21 页，电子 g_J 与弱场塞曼系数",
        "表 2，第 20 页，¹⁷¹Yb 同位素质量、天然丰度与独立核磁矩"
      ]
    },
    {
      "id": "ma-2022-prx",
      "title": "Ma 等，Universal Gate Operations on Nuclear Spin Qubits in an Optical Tweezer Array of ¹⁷¹Yb Atoms",
      "doi": "10.1103/PhysRevX.12.021028",
      "url": "https://doi.org/10.1103/PhysRevX.12.021028",
      "locations": [
        "第 II 节，刊版第 021028-2 页，图 1(d)"
      ]
    },
    {
      "id": "hoehn-2023-pra",
      "title": "State-dependent potentials for the ¹S₀ and ³P₀ clock states of neutral ytterbium atoms",
      "doi": "10.1103/PhysRevA.108.053325",
      "url": "https://arxiv.org/abs/2305.20084v2",
      "locations": [
        "主文图 4；补充材料 Derivation of the empirical ac polarizability model，表 I、图 S6 及线宽换算公式"
      ]
    },
    {
      "id": "stone-2019-iaea",
      "title": "Stone，核磁偶极矩推荐值（IAEA，2019）",
      "doi": "10.61092/iaea.yjpc-cns6",
      "url": "https://doi.org/10.61092/iaea.yjpc-cns6",
      "locations": [
        "PDF 第 34 页，Z=70、A=171、E=0 条目"
      ]
    },
    {
      "id": "peper-2025-prx",
      "title": "Spectroscopy and Modeling of ¹⁷¹Yb Rydberg States for High-Fidelity Two-Qubit Gates",
      "doi": "10.1103/PhysRevX.15.011009",
      "url": "https://doi.org/10.1103/PhysRevX.15.011009",
      "locations": [
        "Section IV and Fig. 6, published PDF p.8; pair-shift benchmark and conditional C₆ anchor",
        "主文第 III A 节、图 3、附录 A 式 (A21)、附录 B 式 (B2)；补充材料表 S26，第 27 页"
      ]
    },
    {
      "id": "muniz-2025-prxq",
      "title": "Muniz 等，High-Fidelity Universal Gates in the 171Yb Ground-State Nuclear-Spin Qubit",
      "doi": "10.1103/PRXQuantum.6.020334",
      "url": "https://doi.org/10.1103/PRXQuantum.6.020334",
      "locations": [
        "图 1(a),(b)，PDF 第 2 页；正文 PDF 第 8 页；附录 D/图 7，PDF 第 11 页；518 G 固定实验场点"
      ]
    }
  ],
  "staticPolarizabilities": [
    {
      "id": "static-6s2-1s0",
      "stateId": "yb171-6s2-1s0",
      "stateLabel": "6s² ¹S₀",
      "alpha0": {
        "value": 118,
        "uncertainty": 45,
        "unit": "a.u."
      },
      "alpha2": {
        "value": null,
        "uncertainty": null,
        "unit": "a.u.",
        "missingReason": "J = 0，张量项不适用"
      },
      "evidenceKind": "theory",
      "reviewStatus": "reference-only",
      "sourceIds": [
        "porsev-1999-pra"
      ],
      "sourceLocator": "Porsev et al. (1999), Table III, arXiv PDF p.11",
      "conditions": [
        "静态极化率 α(0)",
        "电子 J 级结果；未指定同位素、F 或 mF"
      ],
      "boundary": "CI+MBPT 理论参考值，不是 ¹⁷¹Yb 逐超精细态直接测量。"
    },
    {
      "id": "static-6s6p-3p0",
      "stateId": "yb171-6s6p-3p0",
      "stateLabel": "6s6p ³P₀",
      "alpha0": {
        "value": 252,
        "uncertainty": 25,
        "unit": "a.u."
      },
      "alpha2": {
        "value": null,
        "uncertainty": null,
        "unit": "a.u.",
        "missingReason": "J = 0，张量项不适用"
      },
      "evidenceKind": "theory",
      "reviewStatus": "reference-only",
      "sourceIds": [
        "porsev-1999-pra"
      ],
      "sourceLocator": "Porsev et al. (1999), Table III, arXiv PDF p.11",
      "conditions": [
        "静态极化率 α(0)",
        "电子 J 级结果；未指定同位素、F 或 mF"
      ],
      "boundary": "CI+MBPT 理论参考值，不是 ¹⁷¹Yb 逐超精细态直接测量。"
    },
    {
      "id": "static-6s6p-3p1",
      "stateId": "yb171-6s6p-3p1",
      "stateLabel": "6s6p ³P₁",
      "alpha0": {
        "value": 278,
        "uncertainty": 15,
        "unit": "a.u."
      },
      "alpha2": {
        "value": 24.3,
        "uncertainty": 1.5,
        "unit": "a.u."
      },
      "evidenceKind": "theory",
      "reviewStatus": "reference-only",
      "sourceIds": [
        "porsev-1999-pra"
      ],
      "sourceLocator": "Porsev et al. (1999), Table III, arXiv PDF p.11",
      "conditions": [
        "静态极化率 α(0)",
        "α₀ 为标量、α₂ 为电子张量分量",
        "未指定同位素、F 或 mF"
      ],
      "boundary": "CI+MBPT 理论参考值；使用到具体 ¹⁷¹Yb |F,mF⟩ 时仍需角动量和偏振换算。"
    },
    {
      "id": "static-6s6p-3p2",
      "stateId": "yb171-6s6p-3p2",
      "stateLabel": "6s6p ³P₂",
      "alpha0": {
        "value": 383,
        "uncertainty": 32,
        "unit": "a.u."
      },
      "alpha2": {
        "value": -76,
        "uncertainty": 6,
        "unit": "a.u."
      },
      "evidenceKind": "theory",
      "reviewStatus": "reference-only",
      "sourceIds": [
        "porsev-1999-pra"
      ],
      "sourceLocator": "Porsev et al. (1999), Table III, arXiv PDF p.11",
      "conditions": [
        "静态极化率 α(0)",
        "α₀ 为标量、α₂ 为电子张量分量",
        "未指定同位素、F 或 mF"
      ],
      "boundary": "CI+MBPT 理论参考值；使用到具体 ¹⁷¹Yb |F,mF⟩ 时仍需角动量和偏振换算。"
    },
    {
      "id": "static-6s5d-3d1",
      "stateId": "yb171-6s5d-3d1",
      "stateLabel": "6s5d ³D₁",
      "alpha0": {
        "value": 47,
        "uncertainty": null,
        "unit": "a.u.",
        "uncertaintyNote": "原表未给出不确定度；不能解释为零"
      },
      "alpha2": {
        "value": 22,
        "uncertainty": null,
        "unit": "a.u.",
        "uncertaintyNote": "原表未给出不确定度；不能解释为零"
      },
      "evidenceKind": "theory",
      "reviewStatus": "reference-only",
      "sourceIds": [
        "porsev-1999-pra"
      ],
      "sourceLocator": "Porsev et al. (1999), Table III, arXiv PDF p.11",
      "conditions": [
        "静态极化率 α(0)",
        "α₀ 为标量、α₂ 为电子张量分量",
        "未指定同位素、F 或 mF"
      ],
      "boundary": "原作者提示无误差表项可能仅为数量级估计；本站不补写数值不确定度。"
    },
    {
      "id": "static-6s6p-1p1",
      "stateId": "yb171-6s6p-1p1",
      "stateLabel": "6s6p ¹P₁",
      "alpha0": {
        "value": 501,
        "uncertainty": 200,
        "unit": "a.u."
      },
      "alpha2": {
        "value": -118,
        "uncertainty": 60,
        "unit": "a.u."
      },
      "evidenceKind": "theory",
      "reviewStatus": "reference-only",
      "sourceIds": [
        "porsev-1999-pra"
      ],
      "sourceLocator": "Porsev et al. (1999), Table III, arXiv PDF p.11",
      "conditions": [
        "静态极化率 α(0)",
        "α₀ 为标量、α₂ 为电子张量分量",
        "未指定同位素、F 或 mF"
      ],
      "boundary": "CI+MBPT 理论参考值；较大的理论不确定度按原表保留。"
    },
    {
      "id": "static-6s7s-3s1",
      "stateId": "yb171-6s7s-3s1",
      "stateLabel": "6s7s ³S₁",
      "alpha0": {
        "value": 2030,
        "uncertainty": null,
        "unit": "a.u.",
        "uncertaintyNote": "原表未给出不确定度；不能解释为零"
      },
      "alpha2": {
        "value": 0.8,
        "uncertainty": null,
        "unit": "a.u.",
        "uncertaintyNote": "原表未给出不确定度；不能解释为零"
      },
      "evidenceKind": "theory",
      "reviewStatus": "reference-only",
      "sourceIds": [
        "porsev-1999-pra"
      ],
      "sourceLocator": "Porsev et al. (1999), Table III, arXiv PDF p.11",
      "conditions": [
        "静态极化率 α(0)",
        "α₀ 为标量、α₂ 为电子张量分量",
        "低能 6s7s 态；不是高 n 里德堡态"
      ],
      "boundary": "原作者提示无误差表项可能仅为数量级估计；不得将此值外推到 65S。"
    }
  ],
  "dynamicPolarizabilityModels": [
    {
      "id": "hoehn-clock-174",
      "transitionId": "T3",
      "isotope": 174,
      "wavelengthMinNm": 420,
      "evidenceKind": "theory",
      "reviewStatus": "reference-only",
      "sourceIds": [
        "hoehn-2023-pra"
      ],
      "sourceLocator": "Höhn 等（2023），补充材料表 I 与线宽换算公式",
      "conditions": [
        "¹⁷⁴Yb，电子初态 J = 0、各中间态 J′ = 1。只计算 E1 标量项，忽略超精细结构。",
        "表 I 频率为 ΔE/h，单位 THz；部分线宽为 ΓJ′J/(2π)，单位 MHz；J 约化 E1 由同一补充材料的线宽公式推导，单位 ea₀。",
        "原表未给逐项不确定度；有效线的约化量只是模型系数。"
      ],
      "boundary": "按作者的约 420 nm 光学适用下限评价。模型以 ¹⁷⁴Yb 魔幻和零极化率条件拟合，用于 ¹⁷¹Yb 仅作电子标量参考。",
      "levels": [
        {
          "stateId": "yb171-6s2-1s0",
          "offsetHzPerWcm2": -0.79,
          "offsetSourceLocator": "补充材料图 S7 下方最终拟合参数 c(¹S₀)，由基态零极化率点约束",
          "remainder": "显式包含一条 4f 芯激发；更高激发态及其余芯贡献归入作者的频率无关偏置。",
          "lines": [
            {
              "state": "(6s6p) ³P₁",
              "frequencyTHz": 539.3868,
              "partialWidthMHz": 0.183,
              "dipoleEa0": 0.540658916536231,
              "kind": "literature-line",
              "sourceLocator": "补充材料表 I，¹S₀ 第 1 行；Blagoev、Beloy"
            },
            {
              "state": "(6s6p) ¹P₁",
              "frequencyTHz": 751.526389,
              "partialWidthMHz": 29.127,
              "dipoleEa0": 4.14743722673048,
              "kind": "literature-line",
              "sourceLocator": "补充材料表 I，¹S₀ 第 2 行；Takasu"
            },
            {
              "state": "4f¹³5d6s² (7/2,5/2) J=1",
              "frequencyTHz": 865.111516,
              "partialWidthMHz": 11.052,
              "dipoleEa0": 2.06852414384572,
              "kind": "literature-line",
              "sourceLocator": "补充材料表 I，¹S₀ 第 3 行；Blagoev"
            }
          ]
        },
        {
          "stateId": "yb171-6s6p-3p0",
          "offsetHzPerWcm2": null,
          "offsetSourceLocator": null,
          "remainder": "作者采用单一有效极点合并更高激发态及剩余芯贡献；397.6 nm 的弱芯激发线未逐项求和。",
          "lines": [
            {
              "state": "(6s5d) ³D₁",
              "frequencyTHz": 215.870446,
              "partialWidthMHz": 0.308,
              "dipoleEa0": 2.77034509284494,
              "kind": "literature-line",
              "sourceLocator": "补充材料表 I，³P₀ 第 1 行；Beloy"
            },
            {
              "state": "(6s7s) ³S₁",
              "frequencyTHz": 461.867846,
              "partialWidthMHz": 1.516,
              "dipoleEa0": 1.96390874214126,
              "kind": "ls-branching",
              "sourceLocator": "补充材料表 I，³P₀ 第 2 行；Baumann 寿命及 LS 分支"
            },
            {
              "state": "(6s6d) ³D₁",
              "frequencyTHz": 675.14104,
              "partialWidthMHz": 4.081,
              "dipoleEa0": 1.82322316795818,
              "kind": "ls-branching",
              "sourceLocator": "补充材料表 I，³P₀ 第 3 行；Baumann 寿命及 LS 分支"
            },
            {
              "state": "(6s8s) ³S₁",
              "frequencyTHz": 729.293151,
              "partialWidthMHz": 0.625,
              "dipoleEa0": 0.635528604091281,
              "kind": "ls-branching",
              "sourceLocator": "补充材料表 I，³P₀ 第 4 行；Baumann 寿命及 LS 分支"
            },
            {
              "state": "高激发态有效极点",
              "frequencyTHz": 797.204099,
              "partialWidthMHz": 22.889,
              "dipoleEa0": 3.36517319580456,
              "kind": "effective-fit",
              "sourceLocator": "补充材料表 I，³P₀ Empirical 行；原作者拟合"
            }
          ]
        }
      ]
    }
  ],
  "magicWavelengths": [
    {
      "id": "magic-clock-459",
      "transitionLabel": "¹S₀ ↔ ³P₀",
      "state": "¹⁷¹Yb；任意偏振角",
      "specialType": "magic",
      "wavelength": {
        "value": 459.596,
        "uncertainty": 0.0005,
        "unit": "nm",
        "approximate": false
      },
      "frequency": {
        "value": 652.2956,
        "uncertainty": 0.0007,
        "unit": "THz",
        "approximate": false
      },
      "alpha1S0": {
        "value": 469,
        "uncertainty": null,
        "unit": "a.u.",
        "uncertaintyNote": "半经验模型值；原表未给出不确定度"
      },
      "polarizationAngle": {
        "value": null,
        "uncertainty": null,
        "unit": "deg",
        "label": "任意角"
      },
      "evidenceKind": "compilation-of-measurements",
      "reviewStatus": "reference-compilation",
      "sourceIds": [
        "kroeze-2026-arxiv"
      ],
      "sourceLocator": "Kroeze et al. (2026), Table 7 row 3, PDF/printed p.23",
      "conditions": [
        "真空波长",
        "¹S₀ 极化率来自汇编采用的半经验模型"
      ],
      "boundary": "波长是测量汇编值；末列 469 a.u. 始终属于 ¹S₀，不能解释为 ³P₀ 的独立测量。"
    },
    {
      "id": "triple-magic-759",
      "transitionLabel": "¹S₀ ↔ ³P₀ ↔ ³P₁",
      "state": "¹⁷¹Yb；³P₁ F=3/2, mF=−1/2",
      "specialType": "triple-magic",
      "wavelength": {
        "value": 759.3560633,
        "uncertainty": 0.0000031,
        "unit": "nm",
        "approximate": false
      },
      "frequency": {
        "value": 394.7982672,
        "uncertainty": 0.0000016,
        "unit": "THz",
        "approximate": false
      },
      "alpha1S0": {
        "value": 188,
        "uncertainty": null,
        "unit": "a.u.",
        "uncertaintyNote": "半经验模型值；原表未给出不确定度"
      },
      "polarizationAngle": {
        "value": 17,
        "uncertainty": null,
        "unit": "deg",
        "label": "约 17°"
      },
      "evidenceKind": "compilation-of-measurements",
      "reviewStatus": "reference-compilation",
      "sourceIds": [
        "kroeze-2026-arxiv"
      ],
      "sourceLocator": "Kroeze et al. (2026), Table 7 row 5, PDF/printed p.23",
      "conditions": [
        "真空波长",
        "约 17° 仅适用于包含 ³P₁ 的 triple-magic 条件",
        "Birge ratio = 4.3"
      ],
      "boundary": "汇编平均混合 operational 与 E1 magic 测量；¹S₀↔³P₀ 本身对该角度不敏感，188 a.u. 是 ¹S₀ 模型值。"
    },
    {
      "id": "magic-intercombination-486",
      "transitionLabel": "¹S₀ ↔ ³P₁",
      "state": "¹⁷¹Yb；³P₁ F=3/2, mF=±1/2",
      "specialType": "magic",
      "wavelength": {
        "value": 486.78,
        "uncertainty": null,
        "unit": "nm",
        "approximate": false,
        "range": {
          "min": 486.68,
          "max": 486.88
        }
      },
      "frequency": {
        "value": 615.868,
        "uncertainty": null,
        "unit": "THz",
        "approximate": false,
        "range": {
          "min": 615.742,
          "max": 615.995
        }
      },
      "alpha1S0": {
        "value": 370,
        "uncertainty": null,
        "unit": "a.u.",
        "uncertaintyNote": "Kroeze 表 7 的半经验模型值；原表未给出不确定度"
      },
      "polarizationAngle": {
        "value": null,
        "uncertainty": null,
        "unit": "deg",
        "label": "未报告"
      },
      "evidenceKind": "measurement-based-estimate",
      "reviewStatus": "specific-state-reference",
      "sourceIds": [
        "ma-2022-prx",
        "kroeze-2026-arxiv"
      ],
      "sourceLocator": "Ma 等（2022），第 II 节，刊版第 021028-2 页，图 1(d)；¹S₀ 极化率取 Kroeze 等表 7 第 6 行，第 23 页。",
      "conditions": [
        "真空波长",
        "在 486.78 nm 单波长测量后估计的魔幻范围为 ±0.1 nm，未报告该范围的统计置信度",
        "频率区间用 ν = c/λ 分别换算波长两端",
        "偏振相对量子化轴角度未报告"
      ],
      "boundary": "Kroeze 表 7 的 ±0.01 nm 为转录误差。370 a.u. 为 Kroeze 表 7 的 ¹S₀ 半经验极化率。"
    },
    {
      "id": "operational-magic-1036",
      "transitionLabel": "¹S₀ ↔ ³P₁",
      "state": "¹⁷¹Yb；³P₁ F=3/2, mF=±1/2",
      "specialType": "operational-magic",
      "wavelength": {
        "value": 1036.13,
        "uncertainty": 0.01,
        "unit": "nm",
        "approximate": false
      },
      "frequency": {
        "value": 289.3387,
        "uncertainty": 0.0028,
        "unit": "THz",
        "approximate": false
      },
      "alpha1S0": {
        "value": 162,
        "uncertainty": null,
        "unit": "a.u.",
        "uncertaintyNote": "半经验模型值；原表未给出不确定度"
      },
      "polarizationAngle": {
        "value": null,
        "uncertainty": null,
        "unit": "deg",
        "label": "未报告"
      },
      "evidenceKind": "compilation-of-measurements",
      "reviewStatus": "reference-compilation",
      "sourceIds": [
        "kroeze-2026-arxiv"
      ],
      "sourceLocator": "Kroeze et al. (2026), Table 7 row 7, PDF/printed p.23",
      "conditions": [
        "真空波长",
        "operational magic 条件",
        "对残余宽带激光成分敏感",
        "偏振角未报告"
      ],
      "boundary": "这是特定实验条件下的 operational magic 工作点；162 a.u. 是 ¹S₀ 半经验模型值。"
    }
  ],
  "interactionAnchors": [
    {
      "id": "peper-34-c6",
      "isotope": 171,
      "pairState": "triplet-connected |ν=54.28, L=0, F=1/2, mF=−1/2⟩ 原子对",
      "nu": 54.28,
      "n": null,
      "magneticField": {
        "value": 4.88,
        "uncertainty": 0.06,
        "unit": "G"
      },
      "theta": "π/2",
      "c6OverH": {
        "value": 34,
        "uncertainty": null,
        "unit": "GHz·µm⁶",
        "approximate": true,
        "uncertaintyNote": "原文未给出 C₆ 数值不确定度"
      },
      "distanceRange": {
        "min": 3.3,
        "max": 4.5,
        "unit": "µm"
      },
      "evidenceKind": "model-benchmarked-by-measurement",
      "reviewStatus": "specific-state-reference",
      "sourceIds": [
        "peper-2025-prx"
      ],
      "sourceLocator": "Peper et al. (2025), Section IV and Fig. 6, published PDF p.8",
      "conditions": [
        "实验距离按 0.97 因子缩放后与 MQDT pair-shift 比较",
        "角向差异或各向异性约 46%",
        "两个原子均取 mF=−1/2"
      ],
      "boundary": "仅作为该指定态、磁场和几何条件下的近似文献锚点；不得映射成 n=57 的通用 ¹⁷¹Yb C₆，也不得用于 n¹¹ 外推。"
    }
  ],
  "missingQuantities": [
    {
      "quantity": "¹⁷¹Yb 里德堡 nS 逐态静态极化率",
      "status": "pending",
      "reason": "审计资料尚未批准进入生产数据；必须绑定 ν/n、分支、F、mF、离子芯阈值和外场。"
    },
    {
      "quantity": "逐态阻塞半径",
      "status": "pending",
      "reason": "没有经核查的逐态 C₆、Rabi 频率定义和阈值约定；不从历史错误锚点派生。"
    }
  ],
  "rydbergZeeman": {
    "sourceIds": [
      "peper-2025-prx"
    ],
    "supplementUrl": "https://journals.aps.org/prx/supplemental/10.1103/PhysRevX.15.011009/YtterbiumSpectroscopy_PRX_resubmission_supp.pdf#page=27",
    "linearLimitGauss": 5,
    "fHalf": [
      {
        "n": 35,
        "nu": 30.519412,
        "pdfPage": 27,
        "gMeasured": 2.7,
        "standardError": 0.16,
        "gMqdt": 2.63,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=30.5194120）；S26 同支实测 g_F（表 S26，PDF p27）；ν=30.519412 为 30 个匹配 R017/S26 态的最低 ν"
      },
      {
        "n": 45,
        "nu": 40.4541871,
        "pdfPage": 27,
        "gMeasured": 2.54,
        "standardError": 0.14,
        "gMqdt": 2.54,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=40.4541871）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 55,
        "nu": 50.343617,
        "pdfPage": 27,
        "gMeasured": 2.44,
        "standardError": 0.13,
        "gMqdt": 2.42,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=50.3436170）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 65,
        "nu": 60.1761918,
        "pdfPage": 27,
        "gMeasured": 2.42,
        "standardError": 0.13,
        "gMqdt": 2.29,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=60.1761918）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 75,
        "nu": 69.9462919,
        "pdfPage": 27,
        "gMeasured": 2.21,
        "standardError": 0.12,
        "gMqdt": 2.15,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=69.9462919）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 76,
        "nu": 70.9203113,
        "pdfPage": 27,
        "gMeasured": 2.13,
        "standardError": 0.12,
        "gMqdt": 2.13,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=70.9203113）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 77,
        "nu": 71.8940606,
        "pdfPage": 27,
        "gMeasured": 2.15,
        "standardError": 0.12,
        "gMqdt": 2.1,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=71.8940606）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 78,
        "nu": 72.8677352,
        "pdfPage": 27,
        "gMeasured": 2.07,
        "standardError": 0.11,
        "gMqdt": 2.05,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=72.8677352）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 79,
        "nu": 73.841634,
        "pdfPage": 27,
        "gMeasured": 2.01,
        "standardError": 0.11,
        "gMqdt": 1.99,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=73.8416340）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 80,
        "nu": 74.8162104,
        "pdfPage": 27,
        "gMeasured": 1.95,
        "standardError": 0.11,
        "gMqdt": 1.91,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=74.8162104）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 81,
        "nu": 75.7921252,
        "pdfPage": 27,
        "gMeasured": 1.98,
        "standardError": 0.1,
        "gMqdt": 1.78,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=75.7921252）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 82,
        "nu": 76.7702433,
        "pdfPage": 27,
        "gMeasured": 1.63,
        "standardError": 0.09,
        "gMqdt": 1.62,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=76.7702433）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 83,
        "nu": 77.7514588,
        "pdfPage": 27,
        "gMeasured": 1.46,
        "standardError": 0.08,
        "gMqdt": 1.42,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=77.7514588）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 84,
        "nu": 78.7363113,
        "pdfPage": 27,
        "gMeasured": 1.34,
        "standardError": 0.07,
        "gMqdt": 1.22,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=78.7363113）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 85,
        "nu": 79.7246907,
        "pdfPage": 27,
        "gMeasured": 1.05,
        "standardError": 0.06,
        "gMqdt": 1.04,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=79.7246907）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 86,
        "nu": 80.7159718,
        "pdfPage": 27,
        "gMeasured": 0.9,
        "standardError": 0.05,
        "gMqdt": 0.91,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=80.7159718）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 87,
        "nu": 81.7093933,
        "pdfPage": 27,
        "gMeasured": 0.82,
        "standardError": 0.05,
        "gMqdt": 0.81,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=81.7093933）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 88,
        "nu": 82.70431,
        "pdfPage": 27,
        "gMeasured": 0.75,
        "standardError": 0.04,
        "gMqdt": 0.75,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=82.7043100）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 89,
        "nu": 83.7002516,
        "pdfPage": 27,
        "gMeasured": 0.71,
        "standardError": 0.04,
        "gMqdt": 0.71,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=83.7002516）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 90,
        "nu": 84.6968943,
        "pdfPage": 27,
        "gMeasured": 0.74,
        "standardError": 0.04,
        "gMqdt": 0.67,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=84.6968943）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 91,
        "nu": 85.694015,
        "pdfPage": 27,
        "gMeasured": 0.71,
        "standardError": 0.04,
        "gMqdt": 0.65,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=85.6940150）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 92,
        "nu": 86.6914564,
        "pdfPage": 27,
        "gMeasured": 0.54,
        "standardError": 0.04,
        "gMqdt": 0.64,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=86.6914564）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 93,
        "nu": 87.6891013,
        "pdfPage": 27,
        "gMeasured": 0.66,
        "standardError": 0.04,
        "gMqdt": 0.63,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=87.6891013）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 94,
        "nu": 88.6868554,
        "pdfPage": 27,
        "gMeasured": 0.64,
        "standardError": 0.04,
        "gMqdt": 0.63,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=88.6868554）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 95,
        "nu": 89.6846347,
        "pdfPage": 27,
        "gMeasured": 0.66,
        "standardError": 0.04,
        "gMqdt": 0.62,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=89.6846347）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 96,
        "nu": 90.6823533,
        "pdfPage": 27,
        "gMeasured": 0.65,
        "standardError": 0.03,
        "gMqdt": 0.63,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=90.6823533）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 97,
        "nu": 91.6799114,
        "pdfPage": 27,
        "gMeasured": 0.66,
        "standardError": 0.04,
        "gMqdt": 0.63,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=91.6799114）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 98,
        "nu": 92.6771762,
        "pdfPage": 27,
        "gMeasured": 0.65,
        "standardError": 0.04,
        "gMqdt": 0.64,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=92.6771762）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 99,
        "nu": 93.6739504,
        "pdfPage": 27,
        "gMeasured": 0.69,
        "standardError": 0.05,
        "gMqdt": 0.65,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=93.6739504）；S26 同支实测 g_F（表 S26，PDF p27）"
      },
      {
        "n": 100,
        "nu": 94.6699119,
        "pdfPage": 27,
        "gMeasured": 0.65,
        "standardError": 0.05,
        "gMqdt": 0.68,
        "s25EnergyCovered": true,
        "s26GFieldCovered": true,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=94.6699119）；S26 同支实测 g_F（表 S26，PDF p27）"
      }
    ],
    "fHalfModel": [
      {
        "n": 29,
        "nu": 24.5448869845,
        "gModel": 2.654121,
        "s25EnergyCovered": false,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": true,
        "coverageNote": "S25 能量未覆盖；S26 同支 g_F 未覆盖，且 ν=24.544887 低于 S26 同支最低匹配 ν=30.519412，g_F 属向低 ν 的模型外推"
      },
      {
        "n": 30,
        "nu": 25.5407254057,
        "gModel": 2.652706,
        "s25EnergyCovered": false,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": true,
        "coverageNote": "S25 能量未覆盖；S26 同支 g_F 未覆盖，且 ν=25.540725 低于 S26 同支最低匹配 ν=30.519412，g_F 属向低 ν 的模型外推"
      },
      {
        "n": 31,
        "nu": 26.5366967878,
        "gModel": 2.650276,
        "s25EnergyCovered": false,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": true,
        "coverageNote": "S25 能量未覆盖；S26 同支 g_F 未覆盖，且 ν=26.536697 低于 S26 同支最低匹配 ν=30.519412，g_F 属向低 ν 的模型外推"
      },
      {
        "n": 32,
        "nu": 27.5326388455,
        "gModel": 2.647001,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": true,
        "coverageNote": "S25 能量覆盖（S25 ν=27.5326737）；S26 同支 g_F 未覆盖，且 ν=27.532639 低于 S26 同支最低匹配 ν=30.519412，g_F 属向低 ν 的模型外推"
      },
      {
        "n": 33,
        "nu": 28.5284492955,
        "gModel": 2.64297,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": true,
        "coverageNote": "S25 能量覆盖（S25 ν=28.5284580）；S26 同支 g_F 未覆盖，且 ν=28.528449 低于 S26 同支最低匹配 ν=30.519412，g_F 属向低 ν 的模型外推"
      },
      {
        "n": 34,
        "nu": 29.5240608663,
        "gModel": 2.638222,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": true,
        "coverageNote": "S25 能量覆盖（S25 ν=29.5240542）；S26 同支 g_F 未覆盖，且 ν=29.524061 低于 S26 同支最低匹配 ν=30.519412，g_F 属向低 ν 的模型外推"
      },
      {
        "n": 36,
        "nu": 31.5145130046,
        "gModel": 2.626638,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=31.5144948）；S26 同支 g_F 未覆盖（无对应实测点），ν=31.514513 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 37,
        "nu": 32.5092921335,
        "gModel": 2.619814,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=32.5092738）；S26 同支 g_F 未覆盖（无对应实测点），ν=32.509292 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 38,
        "nu": 33.5037417385,
        "gModel": 2.612311,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=33.5037254）；S26 同支 g_F 未覆盖（无对应实测点），ν=33.503742 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 39,
        "nu": 34.4978420615,
        "gModel": 2.604141,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=34.4978290）；S26 同支 g_F 未覆盖（无对应实测点），ν=34.497842 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 40,
        "nu": 35.4915751398,
        "gModel": 2.595323,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=35.4915662）；S26 同支 g_F 未覆盖（无对应实测点），ν=35.491575 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 41,
        "nu": 36.4849242213,
        "gModel": 2.585886,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=36.4849199）；S26 同支 g_F 未覆盖（无对应实测点），ν=36.484924 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 42,
        "nu": 37.4778734246,
        "gModel": 2.575862,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=37.4778739）；S26 同支 g_F 未覆盖（无对应实测点），ν=37.477873 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 43,
        "nu": 38.4704075441,
        "gModel": 2.565293,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=38.4704128）；S26 同支 g_F 未覆盖（无对应实测点），ν=38.470408 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 44,
        "nu": 39.4625119389,
        "gModel": 2.554226,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=39.4625220）；S26 同支 g_F 未覆盖（无对应实测点），ν=39.462512 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 46,
        "nu": 41.4453754681,
        "gModel": 2.530811,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=41.4453946）；S26 同支 g_F 未覆盖（无对应实测点），ν=41.445375 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 47,
        "nu": 42.4361077055,
        "gModel": 2.518576,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=42.4361310）；S26 同支 g_F 未覆盖（无对应实测点），ν=42.436108 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 48,
        "nu": 43.4263563881,
        "gModel": 2.506069,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=43.4263837）；S26 同支 g_F 未覆盖（无对应实测点），ν=43.426356 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 49,
        "nu": 44.4161091404,
        "gModel": 2.493348,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=44.4161402）；S26 同支 g_F 未覆盖（无对应实测点），ν=44.416109 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 50,
        "nu": 45.4053539948,
        "gModel": 2.48047,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=45.4053885）；S26 同支 g_F 未覆盖（无对应实测点），ν=45.405354 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 51,
        "nu": 46.3940793811,
        "gModel": 2.467491,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=46.3941172）；S26 同支 g_F 未覆盖（无对应实测点），ν=46.394079 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 52,
        "nu": 47.382274116,
        "gModel": 2.454461,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=47.3823150）；S26 同支 g_F 未覆盖（无对应实测点），ν=47.382274 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 53,
        "nu": 48.3699273941,
        "gModel": 2.441429,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=48.3699711）；S26 同支 g_F 未覆盖（无对应实测点），ν=48.369927 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 54,
        "nu": 49.3570287804,
        "gModel": 2.428435,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=49.3570751）；S26 同支 g_F 未覆盖（无对应实测点），ν=49.357029 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 56,
        "nu": 51.32953597,
        "gModel": 2.40271,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=51.3295870）；S26 同支 g_F 未覆盖（无对应实测点），ν=51.329536 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 57,
        "nu": 52.3149227424,
        "gModel": 2.390036,
        "s25EnergyCovered": false,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量未覆盖；S26 同支 g_F 未覆盖（无对应实测点），ν=52.314923 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 58,
        "nu": 53.2997195814,
        "gModel": 2.377516,
        "s25EnergyCovered": false,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量未覆盖；S26 同支 g_F 未覆盖（无对应实测点），ν=53.299720 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 59,
        "nu": 54.2839179548,
        "gModel": 2.365163,
        "s25EnergyCovered": false,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量未覆盖；S26 同支 g_F 未覆盖（无对应实测点），ν=54.283918 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 60,
        "nu": 55.267509776,
        "gModel": 2.352985,
        "s25EnergyCovered": false,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量未覆盖；S26 同支 g_F 未覆盖（无对应实测点），ν=55.267510 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 61,
        "nu": 56.2504874551,
        "gModel": 2.34098,
        "s25EnergyCovered": false,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量未覆盖；S26 同支 g_F 未覆盖（无对应实测点），ν=56.250487 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 62,
        "nu": 57.2328439688,
        "gModel": 2.329142,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=57.2329053）；S26 同支 g_F 未覆盖（无对应实测点），ν=57.232844 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 63,
        "nu": 58.2145729566,
        "gModel": 2.317454,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=58.2146355）；S26 同支 g_F 未覆盖（无对应实测点），ν=58.214573 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 64,
        "nu": 59.1956688502,
        "gModel": 2.305891,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=59.1957325）；S26 同支 g_F 未覆盖（无对应实测点），ν=59.195669 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 66,
        "nu": 61.1559441426,
        "gModel": 2.282971,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=61.1560098）；S26 同支 g_F 未覆盖（无对应实测点），ν=61.155944 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 67,
        "nu": 62.1351182525,
        "gModel": 2.271493,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=62.1351847）；S26 同支 g_F 未覆盖（无对应实测点），ν=62.135118 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 68,
        "nu": 63.1136494417,
        "gModel": 2.259885,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=63.1137165）；S26 同支 g_F 未覆盖（无对应实测点），ν=63.113649 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 69,
        "nu": 64.0915403285,
        "gModel": 2.248018,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=64.0916080）；S26 同支 g_F 未覆盖（无对应实测点），ν=64.091540 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 70,
        "nu": 65.0687969279,
        "gModel": 2.23572,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=65.0688651）；S26 同支 g_F 未覆盖（无对应实测点），ν=65.068797 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 71,
        "nu": 66.0454298551,
        "gModel": 2.222751,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=66.0454983）；S26 同支 g_F 未覆盖（无对应实测点），ν=66.045430 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 72,
        "nu": 67.0214560726,
        "gModel": 2.208775,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=67.0215248）；S26 同支 g_F 未覆盖（无对应实测点），ν=67.021456 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 73,
        "nu": 67.9969014735,
        "gModel": 2.193314,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=67.9969702）；S26 同支 g_F 未覆盖（无对应实测点），ν=67.996901 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      },
      {
        "n": 74,
        "nu": 68.971804778,
        "gModel": 2.17567,
        "s25EnergyCovered": true,
        "s26GFieldCovered": false,
        "belowS26GValidationRange": false,
        "coverageNote": "S25 能量覆盖（S25 ν=68.9718735）；S26 同支 g_F 未覆盖（无对应实测点），ν=68.971805 位于 S26 同支覆盖范围内，模型值非低 ν 外推"
      }
    ],
    "fHalfModelEvidence": {
      "sourceIds": [
        "peper-2025-prx"
      ],
      "sourceLocator": "Peper 等，补充表 S6（PDF 第 5 页，171Yb L=0 F=1/2 七通道 MQDT 参数）；本次以 rydcalc commit d17b981af24b0ef7132819d53504bc84c42f95b2 复算",
      "method": "rydcalc Ytterbium171.get_state/get_g：按式 (21)/(B2) 的磁偶极矩阵元计算 g_F；未含核磁矩项，与 S26 的 g_th 口径一致。",
      "modelVersion": "rydcalc d17b981af24b0ef7132819d53504bc84c42f95b2；numpy 1.26.4；scipy 1.14.1",
      "validation": {
        "s26RowsChecked": 69,
        "s26MaxAbsDiff": 0.004935128,
        "r017MeasuredRowsChecked": 30,
        "r017MeasuredMaxAbsDiff": 0.196585077,
        "r017NuMaxAbsDiff": 0,
        "note": "复现 S26 全部 69 行 g_th，最大差 0.00494（g_th 仅印两位小数）；与 30 个 R017 对应实测 g_exp 最大差 0.197（n=75，1.98 对 1.78）；30 个匹配 R017/S26 态的最低 ν=30.519412；S25 能量匹配 64 个 R017 F=1/2 态，最低同支 ν=27.5326737；模型误差未量化。",
        "s26MatchedRows": 30,
        "s26MatchedMinNu": 30.519412,
        "s25EnergyMatchedRows": 64,
        "s25MatchedMinNu": 27.5326737
      },
      "conditions": [
        "¹⁷¹Yb，L=0，F=1/2，ν 相对离子芯 F_c=1 阈值",
        "R017 弱超精细连续跟踪支（混合态）",
        "模型计算值，非实验测量；不确定度未量化"
      ],
      "boundary": "用于 R017 n=29–100 中 42 个缺 S26 实测值的 F=1/2 分支。逐态覆盖：n=29–34 的 ν 均低于 S26 同支最低匹配 ν=30.519412，g_F 属向低 ν 的模型外推；其中 n=32–34 有 S25 能量覆盖，n=29–31 无 S25 能量覆盖；n=57–61 无 S25 能量覆盖但位于 S26 同支 ν 覆盖范围内；其余模型态有 S25 能量覆盖且位于 S26 同支 ν 范围内。所有模型态均无 S26 同支实测 g_F；不得外推到更高场或其它同位素/分支。"
    },
    "fieldApplicability": {
      "rydberg": {
        "measurementConditions": "Peper 等（2025）原子束激光光谱：磁场由 n′³S₁←n¹S₀ 的射频塞曼分裂标定并取 g(³S₁)=g_s≈2.0023；对 ΔE_Zeeman=m g μ_B B 作线性拟合（附录 B 式 B2，主文 PDF 第 17 页）。原文只说明在足够小的磁场下测量以避免非线性抗磁位移；未给逐态磁场区间或具体场点。",
        "fitFieldRange": null,
        "fitFieldRangeNote": "文献未给逐态适用范围",
        "firstOrderModelRange": null,
        "firstOrderModelRangeNote": "文献未给逐态一阶模型适用区间；本站沿用 |B|≤5 G 弱场显示口径，该显示范围独立于各态实验拟合区间。",
        "siteLimitGauss": 5,
        "fixedFieldPoints": [
          {
            "value": 4.88,
            "uncertainty": 0.06,
            "unit": "G",
            "context": "Peper 等图 6（主文 PDF 第 8 页）原子对相互作用谱实验条件，非 g_F 拟合区间",
            "kind": "experiment"
          },
          {
            "value": 5.03,
            "uncertainty": 0.06,
            "unit": "G",
            "context": "Peper 等图 7（主文 PDF 第 9 页）原子对相互作用谱实验条件，非 g_F 拟合区间",
            "kind": "experiment"
          },
          {
            "value": 30,
            "uncertainty": null,
            "unit": "G",
            "context": "Peper 等图 22/附录 G（主文 PDF 第 26 页）C6 预测模型条件，非 g_F 拟合区间，也不是固定实验场点",
            "kind": "model"
          },
          {
            "value": 518,
            "uncertainty": null,
            "unit": "G",
            "context": "Muniz 等（2025）图 1/正文（PDF 第 2、8、11 页）65S F=3/2 固定实验条件，非弱场 g_F 拟合",
            "kind": "experiment"
          }
        ],
        "sourceLocator": "Peper 等，附录 B 式 (B2)（主文 PDF 第 17 页）与补充表 S26（PDF 第 27–28 页）；Muniz 等，PRX Quantum 6, 020334 (2025)",
        "modelRangeEvidence": {
          "criterion": "|ΔE_dia(B)| ≤ 0.01 |ΔE_lin(B)|，取 |m_F|=1/2 的最不利通道；ΔE_dia/h = C2 B²（Peper 式 (25) 抗磁哈密顿量对角元），ΔE_lin/h = g_F μ_B/h m_F B。",
          "units": "G",
          "modelValidation": "MQDT 波函数与 S26 全部 69 行 g_th 复现最大差 0.00494；R017 ν 与模型本征值最大差 0；抗磁矩阵元由 rydcalc diamagnetic_int 按 Peper 式 (25) 计算。",
          "evidenceLevel": "模型推导（本次工作），模型不确定度未量化，不是实验拟合范围。",
          "note": "高 n 混合态与近简并态的模型一阶估计短于本站 5 G 显示口径，例如 n=100 F=1/2 的 1% 抗磁判据估计约 0.237 G，而本站显示上限为 5 G；两者含义不同，估算不提升为实验上限。n=29–34 的模型 g 低于 S26 同支最低 ν=30.519412（n=32–34 有 S25 能量覆盖，n=29–31 无）；本站计算上限仍沿用 5 G，未用该估计改写计算边界。"
        }
      },
      "lowStates": [
        {
          "stateId": "yb171-6s2-1s0",
          "term": "¹S₀",
          "measurementConditions": "Kroeze 等（2025）表 5（PDF/印刷第 21 页）：J=0，F=1/2，弱场一阶系数 −0.7505(6) kHz/G（μ_B g_F/h 约定，由 Stone 核磁矩 [73] 推得）；A/h=0 为 J=0 定义。",
          "fitFieldRange": null,
          "fitFieldRangeNote": "文献未给逐态适用范围",
          "modelBoundary": "Kroeze §4.2（PDF 第 6 页）：孤立精细结构模型仅在塞曼作用远小于精细结构分裂时成立；¹S₀–³P₀ 钟跃迁总位移含二阶塞曼项 ηB²，η = −0.06084(6) Hz/G²（修正后 −0.06021(12) Hz/G²，式 25）。",
          "siteLimitNote": "本站 J=0 线性模型沿用该弱场系数；与里德堡态组合时取两端已知上限的较小值。"
        },
        {
          "stateId": "yb171-6s6p-3p0",
          "term": "³P₀",
          "measurementConditions": "Kroeze 等（2025）表 5（第 21 页）：J=0，F=1/2，弱场一阶系数 −1.1496(6) kHz/G（含超精细混合 ghfs = −0.0001425496(14)）；A/h=0 为 J=0 定义。",
          "fitFieldRange": null,
          "fitFieldRangeNote": "文献未给逐态适用范围",
          "modelBoundary": "Kroeze §4.2（PDF 第 6 页）：孤立精细结构模型仅在塞曼作用远小于精细结构分裂时成立；³P₀ 与 ³P₁ 的混合产生二阶塞曼项 ηB²（钟跃迁 η = −0.06084(6) Hz/G²，修正后 −0.06021(12) Hz/G²，式 25）；高场下 ³P₀ 精细结构混合不可忽略。按最不利 π 通道 |ηB²| ≤ 1% |线性项| 的模型估计约 |B| ≤ 33 G（未量化模型误差）。",
          "siteLimitNote": "本站 J=0 线性模型沿用该弱场系数；与里德堡态组合时取两端已知上限的较小值。"
        },
        {
          "stateId": "yb171-6s6p-3p1",
          "term": "³P₁",
          "measurementConditions": "Kroeze 等（2025）表 5（第 21 页）：g_J = 1.492820(31)，A/h = 3957.85(5) MHz；弱场 F=1/2 系数 2786.10(6) kHz/G、F=3/2 系数 1392.674(29) kHz/G。",
          "fitFieldRange": null,
          "fitFieldRangeNote": "文献未给逐态适用范围",
          "modelBoundary": "Kroeze §4.2（PDF 第 6 页）：孤立 J 能级模型仅在塞曼作用远小于精细结构分裂时成立；本站按孤立 J 的 Breit–Rabi 模型计算。",
          "siteLimitNote": "本站沿用孤立 J 模型；与里德堡态组合时取两端已知上限的较小值。"
        },
        {
          "stateId": "yb171-6s6p-1p1",
          "term": "¹P₁",
          "measurementConditions": "Kroeze 等（2025）表 5（第 21 页）：g_J = 1.035(5)，A/h = −214.06(17) MHz；弱场 F=1/2 系数 1932(9) kHz/G、F=3/2 系数 965(5) kHz/G。",
          "fitFieldRange": null,
          "fitFieldRangeNote": "文献未给逐态适用范围",
          "modelBoundary": "Kroeze §4.2（PDF 第 6 页）：孤立 J 能级模型仅在塞曼作用远小于精细结构分裂时成立；本站按孤立 J 的 Breit–Rabi 模型计算。",
          "siteLimitNote": "本站沿用孤立 J 模型；与里德堡态组合时取两端已知上限的较小值。"
        },
        {
          "stateId": "yb171-6s6p-3p2",
          "term": "³P₂",
          "measurementConditions": "Kroeze 等（2025）表 5（第 21 页）：g_J = 1.501（理论星号，纯 LS），A/h = 2680.9(20) MHz；弱场 F=3/2、F=5/2 系数为理论近似 ~2521、~1681 kHz/G。",
          "fitFieldRange": null,
          "fitFieldRangeNote": "文献未给逐态适用范围",
          "modelBoundary": "Kroeze §4.2（PDF 第 6 页）：孤立 J 能级模型仅在塞曼作用远小于精细结构分裂时成立；g_J 为纯 LS 理论近似，本站按孤立 J 模型计算。",
          "siteLimitNote": "本站沿用孤立 J 模型；与里德堡态组合时取两端已知上限的较小值。"
        },
        {
          "stateId": "yb171-6s5d-3d1",
          "term": "³D₁",
          "measurementConditions": "Kroeze 等（2025）表 5（第 21 页）：g_J = 0.499（理论星号，纯 LS），A/h = −2038.30(11) MHz；弱场 F=1/2、F=3/2 系数为理论近似 ~931、~465 kHz/G。",
          "fitFieldRange": null,
          "fitFieldRangeNote": "文献未给逐态适用范围",
          "modelBoundary": "Kroeze §4.2（PDF 第 6 页）：孤立 J 能级模型仅在塞曼作用远小于精细结构分裂时成立；g_J 为纯 LS 理论近似，本站按孤立 J 模型计算。",
          "siteLimitNote": "本站沿用孤立 J 模型；与里德堡态组合时取两端已知上限的较小值。"
        },
        {
          "stateId": "yb171-6s7s-3s1",
          "term": "³S₁",
          "measurementConditions": "Kroeze 等（2025）表 5（第 21 页）：g_J = 2.01(1)，A/h = 6838.41(26) MHz；弱场 F=1/2 系数 3751(19) kHz/G、F=3/2 系数 1875(9) kHz/G。",
          "fitFieldRange": null,
          "fitFieldRangeNote": "文献未给逐态适用范围",
          "modelBoundary": "Kroeze §4.2（PDF 第 6 页）：孤立 J 能级模型仅在塞曼作用远小于精细结构分裂时成立；本站按孤立 J 的 Breit–Rabi 模型计算。",
          "siteLimitNote": "本站沿用孤立 J 模型；与里德堡态组合时取两端已知上限的较小值。"
        }
      ],
      "historicalMissing": [
        {
          "transitionId": "R1",
          "levelId": "yb171-6s50s-3s1",
          "reason": "历史 50³S₁ 的 F 分支与零场能量未核实：旧标度能量 33105.94 cm⁻¹ 与 R017 n=50 的 50389.99 cm⁻¹ 冲突，且历史 ID 未指定 F 分支；R017 n=50 分支另列，不自动改写历史 ID。"
        },
        {
          "transitionId": "R3",
          "levelId": "yb171-6s80s-3s1",
          "reason": "历史 80³S₁ 的 F 分支与零场能量未核实：旧标度能量 33136.35 cm⁻¹ 与 R017 n=80 的 50423.61 cm⁻¹ 冲突，且历史 ID 未指定 F 分支；R017 n=80 分支另列，不自动改写历史 ID。"
        },
        {
          "transitionId": "R4",
          "levelId": "yb171-6s65d-3d1",
          "reason": "历史 65³D₁ 的 ν、F 与混合归属未核实：旧标度能量 33127.49 cm⁻¹ 与里德堡 D 态不符；Peper 补充表 S39–S42 的 L=2 态按 ν、F 区分且 ³D₁/¹D₂/³D₂ 混合，不能对应旧 65³D₁，保持缺值。"
        },
        {
          "transitionId": "R5",
          "levelId": "yb171-6s65d-3d2",
          "reason": "历史 65³D₂ 的 ν、F 与混合归属未核实：旧标度能量 33127.48 cm⁻¹ 与里德堡 D 态不符；Peper 补充表 S39–S42 的 L=2 态按 ν、F 区分且 ³D₂/¹D₂/³D₃ 混合，不能对应旧 65³D₂，保持缺值。"
        }
      ]
    },
    "modelFieldRanges": [
      {
        "n": 29,
        "F": 0.5,
        "diamagneticHzPerG2": 90.288,
        "linearRangeGauss": 205.717
      },
      {
        "n": 29,
        "F": 1.5,
        "diamagneticHzPerG2": 90.415,
        "linearRangeGauss": 103.3124
      },
      {
        "n": 30,
        "F": 0.5,
        "diamagneticHzPerG2": 105.942,
        "linearRangeGauss": 175.2272
      },
      {
        "n": 30,
        "F": 1.5,
        "diamagneticHzPerG2": 106.036,
        "linearRangeGauss": 88.0928
      },
      {
        "n": 31,
        "F": 0.5,
        "diamagneticHzPerG2": 123.537,
        "linearRangeGauss": 150.1324
      },
      {
        "n": 31,
        "F": 1.5,
        "diamagneticHzPerG2": 123.606,
        "linearRangeGauss": 75.5708
      },
      {
        "n": 32,
        "F": 0.5,
        "diamagneticHzPerG2": 143.231,
        "linearRangeGauss": 129.33
      },
      {
        "n": 32,
        "F": 1.5,
        "diamagneticHzPerG2": 143.279,
        "linearRangeGauss": 65.1944
      },
      {
        "n": 33,
        "F": 0.5,
        "diamagneticHzPerG2": 165.186,
        "linearRangeGauss": 111.97
      },
      {
        "n": 33,
        "F": 1.5,
        "diamagneticHzPerG2": 165.216,
        "linearRangeGauss": 56.5382
      },
      {
        "n": 34,
        "F": 0.5,
        "diamagneticHzPerG2": 189.57,
        "linearRangeGauss": 97.392
      },
      {
        "n": 34,
        "F": 1.5,
        "diamagneticHzPerG2": 189.583,
        "linearRangeGauss": 49.2714
      },
      {
        "n": 35,
        "F": 0.5,
        "diamagneticHzPerG2": 216.558,
        "linearRangeGauss": 85.0787
      },
      {
        "n": 35,
        "F": 1.5,
        "diamagneticHzPerG2": 216.553,
        "linearRangeGauss": 43.135
      },
      {
        "n": 36,
        "F": 0.5,
        "diamagneticHzPerG2": 246.33,
        "linearRangeGauss": 74.6216
      },
      {
        "n": 36,
        "F": 1.5,
        "diamagneticHzPerG2": 246.305,
        "linearRangeGauss": 37.9247
      },
      {
        "n": 37,
        "F": 0.5,
        "diamagneticHzPerG2": 279.072,
        "linearRangeGauss": 65.6956
      },
      {
        "n": 37,
        "F": 1.5,
        "diamagneticHzPerG2": 279.023,
        "linearRangeGauss": 33.4776
      },
      {
        "n": 38,
        "F": 0.5,
        "diamagneticHzPerG2": 314.975,
        "linearRangeGauss": 58.0404
      },
      {
        "n": 38,
        "F": 1.5,
        "diamagneticHzPerG2": 314.898,
        "linearRangeGauss": 29.6636
      },
      {
        "n": 39,
        "F": 0.5,
        "diamagneticHzPerG2": 354.237,
        "linearRangeGauss": 51.4461
      },
      {
        "n": 39,
        "F": 1.5,
        "diamagneticHzPerG2": 354.128,
        "linearRangeGauss": 26.3775
      },
      {
        "n": 40,
        "F": 0.5,
        "diamagneticHzPerG2": 397.062,
        "linearRangeGauss": 45.742
      },
      {
        "n": 40,
        "F": 1.5,
        "diamagneticHzPerG2": 396.914,
        "linearRangeGauss": 23.5341
      },
      {
        "n": 41,
        "F": 0.5,
        "diamagneticHzPerG2": 443.659,
        "linearRangeGauss": 40.7888
      },
      {
        "n": 41,
        "F": 1.5,
        "diamagneticHzPerG2": 443.467,
        "linearRangeGauss": 21.0636
      },
      {
        "n": 42,
        "F": 0.5,
        "diamagneticHzPerG2": 494.244,
        "linearRangeGauss": 36.4722
      },
      {
        "n": 42,
        "F": 1.5,
        "diamagneticHzPerG2": 493.999,
        "linearRangeGauss": 18.909
      },
      {
        "n": 43,
        "F": 0.5,
        "diamagneticHzPerG2": 549.039,
        "linearRangeGauss": 32.6976
      },
      {
        "n": 43,
        "F": 1.5,
        "diamagneticHzPerG2": 548.733,
        "linearRangeGauss": 17.0229
      },
      {
        "n": 44,
        "F": 0.5,
        "diamagneticHzPerG2": 608.27,
        "linearRangeGauss": 29.3863
      },
      {
        "n": 44,
        "F": 1.5,
        "diamagneticHzPerG2": 607.895,
        "linearRangeGauss": 15.3662
      },
      {
        "n": 45,
        "F": 0.5,
        "diamagneticHzPerG2": 672.171,
        "linearRangeGauss": 26.4728
      },
      {
        "n": 45,
        "F": 1.5,
        "diamagneticHzPerG2": 671.717,
        "linearRangeGauss": 13.9062
      },
      {
        "n": 46,
        "F": 0.5,
        "diamagneticHzPerG2": 740.981,
        "linearRangeGauss": 23.902
      },
      {
        "n": 46,
        "F": 1.5,
        "diamagneticHzPerG2": 740.438,
        "linearRangeGauss": 12.6155
      },
      {
        "n": 47,
        "F": 0.5,
        "diamagneticHzPerG2": 814.945,
        "linearRangeGauss": 21.6276
      },
      {
        "n": 47,
        "F": 1.5,
        "diamagneticHzPerG2": 814.303,
        "linearRangeGauss": 11.4712
      },
      {
        "n": 48,
        "F": 0.5,
        "diamagneticHzPerG2": 894.314,
        "linearRangeGauss": 19.6103
      },
      {
        "n": 48,
        "F": 1.5,
        "diamagneticHzPerG2": 893.561,
        "linearRangeGauss": 10.4537
      },
      {
        "n": 49,
        "F": 0.5,
        "diamagneticHzPerG2": 979.344,
        "linearRangeGauss": 17.8168
      },
      {
        "n": 49,
        "F": 1.5,
        "diamagneticHzPerG2": 978.47,
        "linearRangeGauss": 9.5466
      },
      {
        "n": 50,
        "F": 0.5,
        "diamagneticHzPerG2": 1070.3,
        "linearRangeGauss": 16.2185
      },
      {
        "n": 50,
        "F": 1.5,
        "diamagneticHzPerG2": 1069.292,
        "linearRangeGauss": 8.7357
      },
      {
        "n": 51,
        "F": 0.5,
        "diamagneticHzPerG2": 1167.448,
        "linearRangeGauss": 14.7911
      },
      {
        "n": 51,
        "F": 1.5,
        "diamagneticHzPerG2": 1166.294,
        "linearRangeGauss": 8.0091
      },
      {
        "n": 52,
        "F": 0.5,
        "diamagneticHzPerG2": 1271.063,
        "linearRangeGauss": 13.5136
      },
      {
        "n": 52,
        "F": 1.5,
        "diamagneticHzPerG2": 1269.753,
        "linearRangeGauss": 7.3566
      },
      {
        "n": 53,
        "F": 0.5,
        "diamagneticHzPerG2": 1381.427,
        "linearRangeGauss": 12.3679
      },
      {
        "n": 53,
        "F": 1.5,
        "diamagneticHzPerG2": 1379.946,
        "linearRangeGauss": 6.7691
      },
      {
        "n": 54,
        "F": 0.5,
        "diamagneticHzPerG2": 1498.824,
        "linearRangeGauss": 11.3385
      },
      {
        "n": 54,
        "F": 1.5,
        "diamagneticHzPerG2": 1497.162,
        "linearRangeGauss": 6.2392
      },
      {
        "n": 55,
        "F": 0.5,
        "diamagneticHzPerG2": 1623.547,
        "linearRangeGauss": 10.4118
      },
      {
        "n": 55,
        "F": 1.5,
        "diamagneticHzPerG2": 1621.692,
        "linearRangeGauss": 5.76
      },
      {
        "n": 56,
        "F": 0.5,
        "diamagneticHzPerG2": 1755.893,
        "linearRangeGauss": 9.576
      },
      {
        "n": 56,
        "F": 1.5,
        "diamagneticHzPerG2": 1753.834,
        "linearRangeGauss": 5.3261
      },
      {
        "n": 57,
        "F": 0.5,
        "diamagneticHzPerG2": 1896.165,
        "linearRangeGauss": 8.8208
      },
      {
        "n": 57,
        "F": 1.5,
        "diamagneticHzPerG2": 1893.892,
        "linearRangeGauss": 4.9322
      },
      {
        "n": 58,
        "F": 0.5,
        "diamagneticHzPerG2": 2044.673,
        "linearRangeGauss": 8.1373
      },
      {
        "n": 58,
        "F": 1.5,
        "diamagneticHzPerG2": 2042.176,
        "linearRangeGauss": 4.5741
      },
      {
        "n": 59,
        "F": 0.5,
        "diamagneticHzPerG2": 2201.731,
        "linearRangeGauss": 7.5176
      },
      {
        "n": 59,
        "F": 1.5,
        "diamagneticHzPerG2": 2199.002,
        "linearRangeGauss": 4.2478
      },
      {
        "n": 60,
        "F": 0.5,
        "diamagneticHzPerG2": 2367.659,
        "linearRangeGauss": 6.9547
      },
      {
        "n": 60,
        "F": 1.5,
        "diamagneticHzPerG2": 2364.693,
        "linearRangeGauss": 3.9502
      },
      {
        "n": 61,
        "F": 0.5,
        "diamagneticHzPerG2": 2542.784,
        "linearRangeGauss": 6.4427
      },
      {
        "n": 61,
        "F": 1.5,
        "diamagneticHzPerG2": 2539.575,
        "linearRangeGauss": 3.6782
      },
      {
        "n": 62,
        "F": 0.5,
        "diamagneticHzPerG2": 2727.434,
        "linearRangeGauss": 5.9762
      },
      {
        "n": 62,
        "F": 1.5,
        "diamagneticHzPerG2": 2723.983,
        "linearRangeGauss": 3.4292
      },
      {
        "n": 63,
        "F": 0.5,
        "diamagneticHzPerG2": 2921.947,
        "linearRangeGauss": 5.5504
      },
      {
        "n": 63,
        "F": 1.5,
        "diamagneticHzPerG2": 2918.257,
        "linearRangeGauss": 3.2009
      },
      {
        "n": 64,
        "F": 0.5,
        "diamagneticHzPerG2": 3126.661,
        "linearRangeGauss": 5.1611
      },
      {
        "n": 64,
        "F": 1.5,
        "diamagneticHzPerG2": 3122.742,
        "linearRangeGauss": 2.9913
      },
      {
        "n": 65,
        "F": 0.5,
        "diamagneticHzPerG2": 3341.923,
        "linearRangeGauss": 4.8046
      },
      {
        "n": 65,
        "F": 1.5,
        "diamagneticHzPerG2": 3337.79,
        "linearRangeGauss": 2.7986
      },
      {
        "n": 66,
        "F": 0.5,
        "diamagneticHzPerG2": 3568.079,
        "linearRangeGauss": 4.4776
      },
      {
        "n": 66,
        "F": 1.5,
        "diamagneticHzPerG2": 3563.759,
        "linearRangeGauss": 2.6211
      },
      {
        "n": 67,
        "F": 0.5,
        "diamagneticHzPerG2": 3805.481,
        "linearRangeGauss": 4.1772
      },
      {
        "n": 67,
        "F": 1.5,
        "diamagneticHzPerG2": 3801.012,
        "linearRangeGauss": 2.4575
      },
      {
        "n": 68,
        "F": 0.5,
        "diamagneticHzPerG2": 4054.48,
        "linearRangeGauss": 3.9006
      },
      {
        "n": 68,
        "F": 1.5,
        "diamagneticHzPerG2": 4049.918,
        "linearRangeGauss": 2.3065
      },
      {
        "n": 69,
        "F": 0.5,
        "diamagneticHzPerG2": 4315.426,
        "linearRangeGauss": 3.6455
      },
      {
        "n": 69,
        "F": 1.5,
        "diamagneticHzPerG2": 4310.855,
        "linearRangeGauss": 2.1669
      },
      {
        "n": 70,
        "F": 0.5,
        "diamagneticHzPerG2": 4588.668,
        "linearRangeGauss": 3.4097
      },
      {
        "n": 70,
        "F": 1.5,
        "diamagneticHzPerG2": 4584.202,
        "linearRangeGauss": 2.0377
      },
      {
        "n": 71,
        "F": 0.5,
        "diamagneticHzPerG2": 4874.543,
        "linearRangeGauss": 3.1911
      },
      {
        "n": 71,
        "F": 1.5,
        "diamagneticHzPerG2": 4870.347,
        "linearRangeGauss": 1.9179
      },
      {
        "n": 72,
        "F": 0.5,
        "diamagneticHzPerG2": 5173.375,
        "linearRangeGauss": 2.9879
      },
      {
        "n": 72,
        "F": 1.5,
        "diamagneticHzPerG2": 5169.683,
        "linearRangeGauss": 1.8069
      },
      {
        "n": 73,
        "F": 0.5,
        "diamagneticHzPerG2": 5485.459,
        "linearRangeGauss": 2.7981
      },
      {
        "n": 73,
        "F": 1.5,
        "diamagneticHzPerG2": 5482.611,
        "linearRangeGauss": 1.7038
      },
      {
        "n": 74,
        "F": 0.5,
        "diamagneticHzPerG2": 5811.042,
        "linearRangeGauss": 2.6201
      },
      {
        "n": 74,
        "F": 1.5,
        "diamagneticHzPerG2": 5809.535,
        "linearRangeGauss": 1.6079
      },
      {
        "n": 75,
        "F": 0.5,
        "diamagneticHzPerG2": 6150.298,
        "linearRangeGauss": 2.4518
      },
      {
        "n": 75,
        "F": 1.5,
        "diamagneticHzPerG2": 6150.866,
        "linearRangeGauss": 1.5187
      },
      {
        "n": 76,
        "F": 0.5,
        "diamagneticHzPerG2": 6503.264,
        "linearRangeGauss": 2.2911
      },
      {
        "n": 76,
        "F": 1.5,
        "diamagneticHzPerG2": 6507.022,
        "linearRangeGauss": 1.4355
      },
      {
        "n": 77,
        "F": 0.5,
        "diamagneticHzPerG2": 6869.761,
        "linearRangeGauss": 2.1354
      },
      {
        "n": 77,
        "F": 1.5,
        "diamagneticHzPerG2": 6878.426,
        "linearRangeGauss": 1.358
      },
      {
        "n": 78,
        "F": 0.5,
        "diamagneticHzPerG2": 7249.242,
        "linearRangeGauss": 1.9812
      },
      {
        "n": 78,
        "F": 1.5,
        "diamagneticHzPerG2": 7265.506,
        "linearRangeGauss": 1.2857
      },
      {
        "n": 79,
        "F": 0.5,
        "diamagneticHzPerG2": 7640.573,
        "linearRangeGauss": 1.8239
      },
      {
        "n": 79,
        "F": 1.5,
        "diamagneticHzPerG2": 7668.699,
        "linearRangeGauss": 1.2181
      },
      {
        "n": 80,
        "F": 0.5,
        "diamagneticHzPerG2": 8041.784,
        "linearRangeGauss": 1.6579
      },
      {
        "n": 80,
        "F": 1.5,
        "diamagneticHzPerG2": 8088.444,
        "linearRangeGauss": 1.1549
      },
      {
        "n": 81,
        "F": 0.5,
        "diamagneticHzPerG2": 8450.104,
        "linearRangeGauss": 1.477
      },
      {
        "n": 81,
        "F": 1.5,
        "diamagneticHzPerG2": 8525.189,
        "linearRangeGauss": 1.0957
      },
      {
        "n": 82,
        "F": 0.5,
        "diamagneticHzPerG2": 8863.093,
        "linearRangeGauss": 1.2789
      },
      {
        "n": 82,
        "F": 1.5,
        "diamagneticHzPerG2": 8979.387,
        "linearRangeGauss": 1.0403
      },
      {
        "n": 83,
        "F": 0.5,
        "diamagneticHzPerG2": 9281.6,
        "linearRangeGauss": 1.0723
      },
      {
        "n": 83,
        "F": 1.5,
        "diamagneticHzPerG2": 9451.497,
        "linearRangeGauss": 0.9883
      },
      {
        "n": 84,
        "F": 0.5,
        "diamagneticHzPerG2": 9712.107,
        "linearRangeGauss": 0.8785
      },
      {
        "n": 84,
        "F": 1.5,
        "diamagneticHzPerG2": 9941.984,
        "linearRangeGauss": 0.9396
      },
      {
        "n": 85,
        "F": 0.5,
        "diamagneticHzPerG2": 10163.618,
        "linearRangeGauss": 0.7182
      },
      {
        "n": 85,
        "F": 1.5,
        "diamagneticHzPerG2": 10451.317,
        "linearRangeGauss": 0.8938
      },
      {
        "n": 86,
        "F": 0.5,
        "diamagneticHzPerG2": 10641.874,
        "linearRangeGauss": 0.5978
      },
      {
        "n": 86,
        "F": 1.5,
        "diamagneticHzPerG2": 10979.975,
        "linearRangeGauss": 0.8507
      },
      {
        "n": 87,
        "F": 0.5,
        "diamagneticHzPerG2": 11148.077,
        "linearRangeGauss": 0.5111
      },
      {
        "n": 87,
        "F": 1.5,
        "diamagneticHzPerG2": 11528.44,
        "linearRangeGauss": 0.8103
      },
      {
        "n": 88,
        "F": 0.5,
        "diamagneticHzPerG2": 11681.191,
        "linearRangeGauss": 0.4489
      },
      {
        "n": 88,
        "F": 1.5,
        "diamagneticHzPerG2": 12097.199,
        "linearRangeGauss": 0.7722
      },
      {
        "n": 89,
        "F": 0.5,
        "diamagneticHzPerG2": 12239.866,
        "linearRangeGauss": 0.4032
      },
      {
        "n": 89,
        "F": 1.5,
        "diamagneticHzPerG2": 12686.749,
        "linearRangeGauss": 0.7363
      },
      {
        "n": 90,
        "F": 0.5,
        "diamagneticHzPerG2": 12823.134,
        "linearRangeGauss": 0.3683
      },
      {
        "n": 90,
        "F": 1.5,
        "diamagneticHzPerG2": 13297.59,
        "linearRangeGauss": 0.7025
      },
      {
        "n": 91,
        "F": 0.5,
        "diamagneticHzPerG2": 13430.496,
        "linearRangeGauss": 0.3409
      },
      {
        "n": 91,
        "F": 1.5,
        "diamagneticHzPerG2": 13930.227,
        "linearRangeGauss": 0.6706
      },
      {
        "n": 92,
        "F": 0.5,
        "diamagneticHzPerG2": 14061.827,
        "linearRangeGauss": 0.3187
      },
      {
        "n": 92,
        "F": 1.5,
        "diamagneticHzPerG2": 14585.174,
        "linearRangeGauss": 0.6404
      },
      {
        "n": 93,
        "F": 0.5,
        "diamagneticHzPerG2": 14717.292,
        "linearRangeGauss": 0.3002
      },
      {
        "n": 93,
        "F": 1.5,
        "diamagneticHzPerG2": 15262.949,
        "linearRangeGauss": 0.612
      },
      {
        "n": 94,
        "F": 0.5,
        "diamagneticHzPerG2": 15397.29,
        "linearRangeGauss": 0.2846
      },
      {
        "n": 94,
        "F": 1.5,
        "diamagneticHzPerG2": 15964.076,
        "linearRangeGauss": 0.5851
      },
      {
        "n": 95,
        "F": 0.5,
        "diamagneticHzPerG2": 16102.444,
        "linearRangeGauss": 0.2712
      },
      {
        "n": 95,
        "F": 1.5,
        "diamagneticHzPerG2": 16689.086,
        "linearRangeGauss": 0.5597
      },
      {
        "n": 96,
        "F": 0.5,
        "diamagneticHzPerG2": 16833.652,
        "linearRangeGauss": 0.2599
      },
      {
        "n": 96,
        "F": 1.5,
        "diamagneticHzPerG2": 17438.515,
        "linearRangeGauss": 0.5357
      },
      {
        "n": 97,
        "F": 0.5,
        "diamagneticHzPerG2": 17592.218,
        "linearRangeGauss": 0.2504
      },
      {
        "n": 97,
        "F": 1.5,
        "diamagneticHzPerG2": 18212.906,
        "linearRangeGauss": 0.5129
      },
      {
        "n": 98,
        "F": 0.5,
        "diamagneticHzPerG2": 18380.141,
        "linearRangeGauss": 0.2431
      },
      {
        "n": 98,
        "F": 1.5,
        "diamagneticHzPerG2": 19012.805,
        "linearRangeGauss": 0.4913
      },
      {
        "n": 99,
        "F": 0.5,
        "diamagneticHzPerG2": 19200.745,
        "linearRangeGauss": 0.2382
      },
      {
        "n": 99,
        "F": 1.5,
        "diamagneticHzPerG2": 19838.768,
        "linearRangeGauss": 0.4708
      },
      {
        "n": 100,
        "F": 0.5,
        "diamagneticHzPerG2": 20060.06,
        "linearRangeGauss": 0.2371
      },
      {
        "n": 100,
        "F": 1.5,
        "diamagneticHzPerG2": 20691.354,
        "linearRangeGauss": 0.4514
      }
    ]
  },
  "magneticResponse": [
    {
      "id": "electron-g-1p1",
      "stateId": "yb171-6s6p-1p1",
      "quantity": "electron-g",
      "measurement": {
        "value": 1.035,
        "uncertainty": 0.005,
        "unit": "无量纲"
      },
      "evidenceKind": "compilation-of-measurements",
      "reviewStatus": "reference-compilation",
      "sourceIds": [
        "kroeze-2026-arxiv"
      ],
      "sourceLocator": "Kroeze 等，¹⁷¹Yb Reference Data v2，表 5，第 21 页，[171] Baumann 与 Wandel，Phys. Lett. A 28, 200（1968）",
      "conditions": [
        "中性 ¹⁷¹Yb 低能态",
        "电子精细结构 J 级 g 因子"
      ],
      "boundary": "采用表中实验汇编值，按已指定的 J 能级建模。"
    },
    {
      "id": "electron-g-3p1",
      "stateId": "yb171-6s6p-3p1",
      "quantity": "electron-g",
      "measurement": {
        "value": 1.49282,
        "uncertainty": 0.000031,
        "unit": "无量纲"
      },
      "evidenceKind": "compilation-of-measurements",
      "reviewStatus": "reference-compilation",
      "sourceIds": [
        "kroeze-2026-arxiv"
      ],
      "sourceLocator": "Kroeze 等，¹⁷¹Yb Reference Data v2，表 5，第 21 页，[171] Baumann 与 Wandel，Phys. Lett. A 28, 200（1968）和 [180] Budick 与 Snir，Phys. Lett. A 24, 689（1967）",
      "conditions": [
        "中性 ¹⁷¹Yb 低能态",
        "电子精细结构 J 级 g 因子"
      ],
      "boundary": "采用表中实验汇编值，按已指定的 J 能级建模。"
    },
    {
      "id": "electron-g-3s1",
      "stateId": "yb171-6s7s-3s1",
      "quantity": "electron-g",
      "measurement": {
        "value": 2.01,
        "uncertainty": 0.01,
        "unit": "无量纲"
      },
      "evidenceKind": "compilation-of-measurements",
      "reviewStatus": "reference-compilation",
      "sourceIds": [
        "kroeze-2026-arxiv"
      ],
      "sourceLocator": "Kroeze 等，¹⁷¹Yb Reference Data v2，表 5，第 21 页，[196] Baumann 等，J. Phys. B 18, L601（1985）",
      "conditions": [
        "中性 ¹⁷¹Yb 低能态",
        "电子精细结构 J 级 g 因子"
      ],
      "boundary": "采用表中实验汇编值，按已指定的 J 能级建模。"
    },
    {
      "id": "electron-g-3p2",
      "stateId": "yb171-6s6p-3p2",
      "quantity": "electron-g",
      "measurement": {
        "value": 1.50115965218046,
        "uncertainty": null,
        "unit": "无量纲",
        "uncertaintyNote": "纯 LS 模型未给出组态混合等系统误差"
      },
      "evidenceKind": "theory",
      "reviewStatus": "reference-only",
      "sourceIds": [
        "kroeze-2026-arxiv"
      ],
      "sourceLocator": "Kroeze 等，¹⁷¹Yb Reference Data v2，表 5，第 21 页的理论星号项；本站 Wiki 式 (G2) 重算",
      "conditions": [
        "中性 ¹⁷¹Yb 低能态",
        "纯 LS 耦合，L = 1、S = 1、J = 2，g_L = 1，g_S = 2.00231930436092（CODATA 2022）"
      ],
      "boundary": "理论（LS），模型不包含组态混合修正。"
    },
    {
      "id": "electron-g-3d1",
      "stateId": "yb171-6s5d-3d1",
      "quantity": "electron-g",
      "measurement": {
        "value": 0.49884034781954,
        "uncertainty": null,
        "unit": "无量纲",
        "uncertaintyNote": "纯 LS 模型未给出组态混合等系统误差"
      },
      "evidenceKind": "theory",
      "reviewStatus": "reference-only",
      "sourceIds": [
        "kroeze-2026-arxiv"
      ],
      "sourceLocator": "Kroeze 等，¹⁷¹Yb Reference Data v2，表 5，第 21 页的理论星号项；本站 Wiki 式 (G2) 重算",
      "conditions": [
        "中性 ¹⁷¹Yb 低能态",
        "纯 LS 耦合，L = 2、S = 1、J = 1，g_L = 1，g_S = 2.00231930436092（CODATA 2022）"
      ],
      "boundary": "理论（LS），模型不包含组态混合修正。"
    },
    {
      "id": "linear-zeeman-1s0",
      "stateId": "yb171-6s2-1s0",
      "quantity": "linear-zeeman",
      "measurement": {
        "value": -0.7505,
        "uncertainty": 0.0006,
        "unit": "kHz/G"
      },
      "evidenceKind": "derived",
      "reviewStatus": "reference-compilation",
      "sourceIds": [
        "kroeze-2026-arxiv",
        "stone-2019-iaea"
      ],
      "sourceLocator": "Kroeze 等，¹⁷¹Yb Reference Data v2，第 5 页式 (18)–(19)、第 21 页表 5，引 [73] Stone（IAEA，2019）",
      "conditions": [
        "中性 ¹⁷¹Yb，J = 0，F = 1/2",
        "弱场一阶项，Δν = 系数 × m_F × B"
      ],
      "boundary": "该值是乘以 m_F 的有符号系数，汇编由 Stone 的核磁矩推得。"
    },
    {
      "id": "linear-zeeman-3p0",
      "stateId": "yb171-6s6p-3p0",
      "quantity": "linear-zeeman",
      "measurement": {
        "value": -1.1496,
        "uncertainty": 0.0006,
        "unit": "kHz/G"
      },
      "evidenceKind": "compilation-of-measurements",
      "reviewStatus": "reference-compilation",
      "sourceIds": [
        "kroeze-2026-arxiv"
      ],
      "sourceLocator": "Kroeze 等，¹⁷¹Yb Reference Data v2，表 5，第 21 页，[49,50,83,84]；其中 [83] Zhang 等，Chin. Phys. B 32, 020601（2023）",
      "conditions": [
        "中性 ¹⁷¹Yb，J = 0，F = 1/2",
        "弱场一阶项，Δν = 系数 × m_F × B"
      ],
      "boundary": "该值是乘以 m_F 的有符号系数；³P₀ 的系数包含超精细混合。"
    },
    {
      "id": "nuclear-g-effective",
      "stateId": null,
      "quantity": "nuclear-g-effective",
      "measurement": {
        "value": -0.0005362152523374836,
        "uncertainty": 4.286864109293673e-7,
        "unit": "无量纲"
      },
      "evidenceKind": "derived",
      "reviewStatus": "reference-compilation",
      "sourceIds": [
        "kroeze-2026-arxiv"
      ],
      "sourceLocator": "Kroeze 等，¹⁷¹Yb Reference Data v2，表 5，第 21 页 ¹S₀ 弱场系数；CODATA 2022 μ_B/h，本站 Wiki 式 (G3–G4)",
      "conditions": [
        "能移约定 ΔE = g_F μ_B m_F B",
        "同一有效核项用于 J 非零的 Breit–Rabi 模型"
      ],
      "boundary": "按 Kroeze 汇编的 ¹S₀ 弱场系数反推（汇编式 (18)–(19) 由 Stone 核磁矩推得），现有出处未单独分离抗磁屏蔽。"
    },
    {
      "id": "nuclear-moment",
      "stateId": null,
      "quantity": "nuclear-moment",
      "measurement": {
        "value": 0.4923,
        "uncertainty": 0.0004,
        "unit": "μ_N"
      },
      "evidenceKind": "compilation-of-measurements",
      "reviewStatus": "reference-compilation",
      "sourceIds": [
        "kroeze-2026-arxiv",
        "stone-2019-iaea"
      ],
      "sourceLocator": "Kroeze、Kristensen、Pucher，¹⁷¹Yb Reference Data v2，表 2，第 20 页；[73] Stone，IAEA（2019）",
      "conditions": [
        "¹⁷¹Yb 核，I = 1/2，核磁子为单位"
      ],
      "boundary": "此条为 Stone 的独立核磁矩推荐值，以核磁子为单位。塞曼模型另列由汇编弱场系数反推的无量纲有效 gI。"
    }
  ],
  "isotopeReferences": [
    {
      "id": "isotope-mass",
      "measurement": {
        "value": 170.936331515,
        "uncertainty": 1.4e-8,
        "unit": "u"
      },
      "evidenceKind": "compilation-of-measurements",
      "reviewStatus": "reference-compilation",
      "sourceIds": [
        "kroeze-2026-arxiv"
      ],
      "sourceLocator": "Kroeze、Kristensen、Pucher，¹⁷¹Yb Reference Data v2，表 2，第 20 页；[16] M. Wang 等，AME 2020，Chin. Phys. C 45, 030003（2021）",
      "conditions": [
        "中性 ¹⁷¹Yb，同位素原子质量"
      ],
      "boundary": "用于同位素质量；天然镱的标准原子量单列。"
    },
    {
      "id": "natural-abundance",
      "measurement": {
        "value": 14.239,
        "uncertainty": 0.005,
        "unit": "%"
      },
      "evidenceKind": "compilation-of-measurements",
      "reviewStatus": "reference-compilation",
      "sourceIds": [
        "kroeze-2026-arxiv"
      ],
      "sourceLocator": "Kroeze、Kristensen、Pucher，¹⁷¹Yb Reference Data v2，表 2，第 20 页；[17] J. Wang 等，J. Anal. At. Spectrom. 30, 1377（2015）",
      "conditions": [
        "天然镱样品中 ¹⁷¹Yb 的丰度"
      ],
      "boundary": "天然丰度为汇编参考值，具体样品可有差异。"
    }
  ]
};
