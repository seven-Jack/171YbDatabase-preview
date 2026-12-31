// GENERATED from data/properties.json by scripts/properties-data.cjs. Do not edit.
// Reference records retain evidence and applicability boundaries.
export const propertiesData = {
  "schemaVersion": 1,
  "propertiesVersion": "2026.12.31.1",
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
        "gMqdt": 2.63
      },
      {
        "n": 45,
        "nu": 40.4541871,
        "pdfPage": 27,
        "gMeasured": 2.54,
        "standardError": 0.14,
        "gMqdt": 2.54
      },
      {
        "n": 55,
        "nu": 50.343617,
        "pdfPage": 27,
        "gMeasured": 2.44,
        "standardError": 0.13,
        "gMqdt": 2.42
      },
      {
        "n": 65,
        "nu": 60.1761918,
        "pdfPage": 27,
        "gMeasured": 2.42,
        "standardError": 0.13,
        "gMqdt": 2.29
      },
      {
        "n": 75,
        "nu": 69.9462919,
        "pdfPage": 27,
        "gMeasured": 2.21,
        "standardError": 0.12,
        "gMqdt": 2.15
      },
      {
        "n": 76,
        "nu": 70.9203113,
        "pdfPage": 27,
        "gMeasured": 2.13,
        "standardError": 0.12,
        "gMqdt": 2.13
      },
      {
        "n": 77,
        "nu": 71.8940606,
        "pdfPage": 27,
        "gMeasured": 2.15,
        "standardError": 0.12,
        "gMqdt": 2.1
      },
      {
        "n": 78,
        "nu": 72.8677352,
        "pdfPage": 27,
        "gMeasured": 2.07,
        "standardError": 0.11,
        "gMqdt": 2.05
      },
      {
        "n": 79,
        "nu": 73.841634,
        "pdfPage": 27,
        "gMeasured": 2.01,
        "standardError": 0.11,
        "gMqdt": 1.99
      },
      {
        "n": 80,
        "nu": 74.8162104,
        "pdfPage": 27,
        "gMeasured": 1.95,
        "standardError": 0.11,
        "gMqdt": 1.91
      },
      {
        "n": 81,
        "nu": 75.7921252,
        "pdfPage": 27,
        "gMeasured": 1.98,
        "standardError": 0.1,
        "gMqdt": 1.78
      },
      {
        "n": 82,
        "nu": 76.7702433,
        "pdfPage": 27,
        "gMeasured": 1.63,
        "standardError": 0.09,
        "gMqdt": 1.62
      },
      {
        "n": 83,
        "nu": 77.7514588,
        "pdfPage": 27,
        "gMeasured": 1.46,
        "standardError": 0.08,
        "gMqdt": 1.42
      },
      {
        "n": 84,
        "nu": 78.7363113,
        "pdfPage": 27,
        "gMeasured": 1.34,
        "standardError": 0.07,
        "gMqdt": 1.22
      },
      {
        "n": 85,
        "nu": 79.7246907,
        "pdfPage": 27,
        "gMeasured": 1.05,
        "standardError": 0.06,
        "gMqdt": 1.04
      },
      {
        "n": 86,
        "nu": 80.7159718,
        "pdfPage": 27,
        "gMeasured": 0.9,
        "standardError": 0.05,
        "gMqdt": 0.91
      },
      {
        "n": 87,
        "nu": 81.7093933,
        "pdfPage": 27,
        "gMeasured": 0.82,
        "standardError": 0.05,
        "gMqdt": 0.81
      },
      {
        "n": 88,
        "nu": 82.70431,
        "pdfPage": 27,
        "gMeasured": 0.75,
        "standardError": 0.04,
        "gMqdt": 0.75
      },
      {
        "n": 89,
        "nu": 83.7002516,
        "pdfPage": 27,
        "gMeasured": 0.71,
        "standardError": 0.04,
        "gMqdt": 0.71
      },
      {
        "n": 90,
        "nu": 84.6968943,
        "pdfPage": 27,
        "gMeasured": 0.74,
        "standardError": 0.04,
        "gMqdt": 0.67
      },
      {
        "n": 91,
        "nu": 85.694015,
        "pdfPage": 27,
        "gMeasured": 0.71,
        "standardError": 0.04,
        "gMqdt": 0.65
      },
      {
        "n": 92,
        "nu": 86.6914564,
        "pdfPage": 27,
        "gMeasured": 0.54,
        "standardError": 0.04,
        "gMqdt": 0.64
      },
      {
        "n": 93,
        "nu": 87.6891013,
        "pdfPage": 27,
        "gMeasured": 0.66,
        "standardError": 0.04,
        "gMqdt": 0.63
      },
      {
        "n": 94,
        "nu": 88.6868554,
        "pdfPage": 27,
        "gMeasured": 0.64,
        "standardError": 0.04,
        "gMqdt": 0.63
      },
      {
        "n": 95,
        "nu": 89.6846347,
        "pdfPage": 27,
        "gMeasured": 0.66,
        "standardError": 0.04,
        "gMqdt": 0.62
      },
      {
        "n": 96,
        "nu": 90.6823533,
        "pdfPage": 27,
        "gMeasured": 0.65,
        "standardError": 0.03,
        "gMqdt": 0.63
      },
      {
        "n": 97,
        "nu": 91.6799114,
        "pdfPage": 27,
        "gMeasured": 0.66,
        "standardError": 0.04,
        "gMqdt": 0.63
      },
      {
        "n": 98,
        "nu": 92.6771762,
        "pdfPage": 27,
        "gMeasured": 0.65,
        "standardError": 0.04,
        "gMqdt": 0.64
      },
      {
        "n": 99,
        "nu": 93.6739504,
        "pdfPage": 27,
        "gMeasured": 0.69,
        "standardError": 0.05,
        "gMqdt": 0.65
      },
      {
        "n": 100,
        "nu": 94.6699119,
        "pdfPage": 27,
        "gMeasured": 0.65,
        "standardError": 0.05,
        "gMqdt": 0.68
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
