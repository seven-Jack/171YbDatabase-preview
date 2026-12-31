#!/usr/bin/env python3
"""对角化 ¹⁷¹Yb 零场轴向 73S 双拉伸态的对态哈密顿量。"""

import argparse
from collections import Counter
import contextlib
from datetime import datetime
from functools import cache
from importlib.resources import files
from itertools import combinations_with_replacement
import json
import math
import os
from pathlib import Path
import resource
import signal
import sys
import time

from probe import GIB, SINGLE_THREAD_ENV, admission, check_threads, process_stat


STATE_ID = 'NS-73-F32'
TIERS = ((4, 3), (8, 8))
R_GRID = sorted({2, 2.5, *range(3, 21), *range(22, 31, 2),
                 *(x / 4 for x in range(124, 149)), 38, 39, 40,
                 42, 44, *range(45, 53), 54, 56, 60, 80, 100, 150, 200, 250})
MODEL = 'Ytterbium171 / MQDT / C Numerov / projected full E1xE1 / L<=2'
TIMELIMIT = 3600


def load_inputs(catalog_path, reference_path):
    catalog = json.loads(catalog_path.read_text())
    reference = json.loads(reference_path.read_text())
    level = next(row for row in catalog['states'] if row['n'] == 73 and row['Fp'] == 1.5)
    point = next(row for row in reference['states'] if row['id'] == STATE_ID)
    commit = files('rydcalc').joinpath('probe-source.txt').read_text().strip()
    if commit != catalog['rydcalcCommit'] or commit != point['rydcalcCommit']:
        raise ValueError('安装的 RydCalc、光谱目录和 C₆ 表提交不一致')
    if (point['sourceStateId'] != level['sourceStateId'] or point['mF'] != 1.5
            or any(point[key] != 0 for key in ('B_T', 'E_V_m', 'theta_rad'))
            or not math.isclose(point['nu'], level['nu'], rel_tol=0, abs_tol=1e-7)):
        raise ValueError('C₆ 锚点与目标零场伸展态不一致')
    return commit, level, point


def pair_basis(atom, target, half_width, window_ghz):
    # Upstream channels may have L different from the nominal MQDT model L.
    model_l = {id(entry['model'].channels): int(entry['L']) for entry in atom.mqdt_models}
    states = [target]
    momenta = [0]
    candidate_states = atom.get_nearby(target, dict(dn=half_width, dl=2, df=2, dm=2))
    for state in candidate_states:
        l = model_l[id(state.channels)]
        if abs(state.nub - target.nub) > half_width:
            continue
        if l == 0 and state.f == target.f and state.m == target.m and abs(state.nub - target.nub) < 1e-7:
            continue
        # RydCalc get_nearby supplies NumPy scalars; pinned SymPy expects built-ins.
        state.f, state.m = float(state.f), float(state.m)
        states.append(state)
        momenta.append(l)

    labels = [(l, state.f, state.m, round(float(state.nub), 9)) for l, state in zip(momenta, states)]
    if len(labels) != len(set(labels)):
        raise ValueError('单原子 MQDT 基底有重复根')
    bare_hz = [state.get_energy_Hz() for state in states]
    energy0_hz = 2 * bare_hz[0]
    even, odd = [], []
    counts = Counter()
    orbital = 'SPD'
    for a, b in combinations_with_replacement(range(len(states)), 2):
        la, lb = momenta[a], momenta[b]
        if (la + lb) % 2 or states[a].m + states[b].m != 2 * target.m:
            continue
        energy_ghz = float((bare_hz[a] + bare_hz[b] - energy0_hz) / 1e9)
        if abs(energy_ghz) > window_ghz:
            continue
        subset = odd if la % 2 else even
        subset.append((a, b, energy_ghz))
        counts['+'.join(orbital[l] for l in sorted((la, lb)))] += 1
    if not even or even[0] != (0, 0, 0.) or not odd:
        raise ValueError('对态基底缺少目标态或 P+P 扇区')
    return states, even, odd, counts


def interaction_block(states, even, odd):
    import numpy as np
    import rydcalc as rc

    prefactor = rc.pair_basis().interaction_prefactor(0, 1, 0, 0) / 1e9
    factor = {q: prefactor * rc.CG(1, q, 1, -q, 2, 0) for q in (-1, 0, 1)}

    @cache
    def dipole(a, c):
        initial, final = states[a], states[c]
        return initial.get_multipole_me(final, k=1) if initial.allowed_multipole(final, k=1) else 0.

    def ordered(a, b, c, d):
        q = int(states[c].m - states[a].m)
        if abs(q) > 1:
            return 0.
        return factor[q] * dipole(a, c) * dipole(b, d)

    couplings = np.empty((len(even), len(odd)), dtype=float)
    for i, (a, b, _) in enumerate(even):
        for j, (c, d, _) in enumerate(odd):
            norm = math.sqrt((1 + (a == b)) * (1 + (c == d)))
            couplings[i, j] = (ordered(a, b, c, d) + ordered(a, b, d, c)) / norm
    if not np.isfinite(couplings).all():
        raise ValueError('对态矩阵包含非有限值')
    return couplings, dipole.cache_info().currsize


def diagonalize(even, odd, couplings, ref_c6):
    import numpy as np
    from scipy.linalg import eigh

    energies = np.array([energy for _, _, energy in even + odd])
    split = len(even)
    dimension = len(energies)
    idx = np.diag_indices(dimension)
    interaction = np.zeros((dimension, dimension), order='F')
    interaction[:split, split:] = couplings
    interaction[split:, :split] = couplings.T
    points = []
    previous = None
    for radius in reversed(R_GRID):
        hamiltonian = interaction / radius**3
        hamiltonian[idx] = energies
        eigenvalues, vectors = eigh(hamiltonian, overwrite_a=True, check_finite=False, driver='evd')
        weights = vectors[0]**2
        pick = int(np.argmax(weights))
        vector = vectors[:, pick].copy()
        potential = float(eigenvalues[pick])
        vdw = ref_c6 / radius**6
        points.append(dict(
            R_um=radius, V_over_h_MHz=potential * 1000, C6_over_h_R6_MHz=vdw * 1000,
            relativeDeviation=abs(potential - vdw) / abs(vdw), targetOverlap=float(weights[pick]),
            belowHalf=bool(weights[pick] < .5), eigenvalueRank=pick + 1,
            overlapWithPreviousR=None if previous is None else float((previous @ vector)**2),
        ))
        previous = vector
    return list(reversed(points))


def analyze_tier(target, atom, half_width, window_ghz, ref_c6):
    import numpy as np

    started = time.monotonic()
    states, even, odd, counts = pair_basis(atom, target, half_width, window_ghz)
    built = time.monotonic()
    print(f'Δν={half_width}, 窗口={window_ghz} GHz，基底 {len(even) + len(odd)}：{dict(counts)}',
          file=sys.stderr, flush=True)
    couplings, links = interaction_block(states, even, odd)
    check_threads()
    coupled = couplings[0] != 0
    gaps = np.array([gap for _, _, gap in odd])[coupled]
    if np.any(abs(gaps) < 1e-9):
        raise ValueError('投影基底的直接耦合对态能隙小于 1 Hz')
    coefficient = math.fsum(-(g**2) / gap for g, gap in zip(couplings[0][coupled], gaps))
    ready = time.monotonic()
    points = diagonalize(even, odd, couplings, ref_c6)
    check_threads()
    finished = time.monotonic()
    crossing = next((dict(
        bracket_um=[inner['R_um'], outer['R_um']],
        linearEstimate_um=inner['R_um'] + (inner['relativeDeviation'] - .1) *
        (outer['R_um'] - inner['R_um']) / (inner['relativeDeviation'] - outer['relativeDeviation']),
    ) for inner, outer in reversed(list(zip(points, points[1:])))
        if inner['relativeDeviation'] > .1 >= outer['relativeDeviation']), None)
    return dict(
        cutoff=dict(deltaNuFc1=half_width, pairWindowGHz=window_ghz, maximumL=2,
                    totalM=3, pairParity='even', exchangeSymmetry='symmetric'),
        basisDimension=len(even) + len(odd), pairCounts=dict(sorted(counts.items())),
        cachedSingleAtomDipoleEvaluations=links, gridPointCount=len(points),
        projectedC6_over_h_GHz_um6=float(coefficient),
        projectedC6RelativeDeviation=float(abs(coefficient - ref_c6) / abs(ref_c6)),
        tenPercentDeviationCrossing=crossing, points=points,
        resources=dict(basisSeconds=built - started, couplingSeconds=ready - built,
                       diagonalizationSeconds=finished - ready, wallSeconds=finished - started,
                       peakRssHighWaterKiBAtTierEnd=process_stat('VmHWM')),
    )


def compute(args):
    import rydcalc as rc

    commit, level, ref = load_inputs(args.catalog, args.c6_table)
    atom = rc.Ytterbium171(use_db=False, cpp_numerov=True)
    target = atom.get_state((level['nu'], 0, 1.5, 1.5))
    if target is None or not math.isclose(target.nub, level['nu'], rel_tol=0, abs_tol=1e-7):
        raise ValueError('73S 目标态与目录根不符')
    check_threads()
    ref_c6 = ref['c6_GHz_um6']
    tiers = [analyze_tier(target, atom, dn, window, ref_c6) for dn, window in TIERS]
    comparisons = []
    for r in (5, 10, 20, 33):
        coarse, fine = (next(p for p in tier['points'] if p['R_um'] == r) for tier in tiers)
        change = fine['V_over_h_MHz'] - coarse['V_over_h_MHz']
        comparisons.append(dict(R_um=r, coarseV_over_h_MHz=coarse['V_over_h_MHz'],
                                fineV_over_h_MHz=fine['V_over_h_MHz'], change_MHz=change,
                                relativeChange=abs(change / fine['V_over_h_MHz']) if fine['V_over_h_MHz'] else None))
    return dict(
        schemaVersion=1, isotope=171, stateId=STATE_ID, n=73, Fp=1.5, mF=1.5,
        B_T=0, E_V_m=0, theta_rad=0, nu=float(target.nub),
        sourceStateId=level['sourceStateId'], model=MODEL, rydcalcCommit=commit,
        calculationDate=datetime.now().astimezone().date().isoformat(), evidenceStatus='本项目计算（RydCalc）',
        energyConvention='V/h = (E_pair(R) - E_bare_target)/h',
        branchRule='Largest squared bare-target overlap at each R, evaluated from large to small R',
        referenceC6_over_h_GHz_um6=ref_c6, referenceRc_um=ref['rc_um'],
        referenceClosestForsterChannel=ref['closestForsterChannel'],
        tierComparisons=comparisons, tiers=tiers,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog', type=Path, required=True)
    parser.add_argument('--c6-table', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    available = admission()
    resource.setrlimit(resource.RLIMIT_AS, (16 * GIB, 16 * GIB))
    os.environ.update(SINGLE_THREAD_ENV)
    os.environ.setdefault('MPLBACKEND', 'Agg')
    check_threads()
    signal.signal(signal.SIGALRM, signal.SIG_DFL)
    signal.setitimer(signal.ITIMER_REAL, TIMELIMIT)
    started = time.monotonic()
    with contextlib.redirect_stdout(sys.stderr):
        out = compute(args)
    usage = resource.getrusage(resource.RUSAGE_SELF)
    out['resources'] = dict(wallSeconds=time.monotonic() - started, cpuSeconds=usage.ru_utime + usage.ru_stime,
                            peakRssKiB=process_stat('VmHWM'), initialMemAvailableKiB=available,
                            processes=1, threads=process_stat('Threads'), timeoutSeconds=TIMELIMIT)
    temporary = args.output.with_suffix('.json.tmp')
    temporary.write_text(json.dumps(out, ensure_ascii=False, allow_nan=False, indent=2) + '\n', encoding='utf-8')
    temporary.replace(args.output)
    signal.setitimer(signal.ITIMER_REAL, 0)


if __name__ == '__main__':
    main()
