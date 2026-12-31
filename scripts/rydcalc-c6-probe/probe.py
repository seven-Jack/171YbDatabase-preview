#!/usr/bin/env python3
"""RydCalc 零场轴向同态拉伸对的 C₆ 二阶 E1×E1 探针。"""

import argparse
import contextlib
import json
import math
import os
from pathlib import Path
import resource
import signal
import sys
import time
from typing import NamedTuple


DEFAULT_TIER = (8, 300)
MODEL = 'Ytterbium171 / MQDT / C Numerov / second-order E1xE1'
ALGORITHM_VERSION = 1
GIB = 1024**3
MAX_JOB_SECONDS = 7200
SINGLE_THREAD_ENV = dict.fromkeys(
    ('OPENBLAS_NUM_THREADS', 'OMP_NUM_THREADS', 'MKL_NUM_THREADS',
     'BLIS_NUM_THREADS', 'NUMEXPR_NUM_THREADS', 'VECLIB_MAXIMUM_THREADS'), '1'
)


class Intermediate(NamedTuple):
    nu: float
    f: float
    mf: float
    energy_hz: float
    dipole_ea0: float


def process_stat(field):
    return next(int(line.split()[1]) for line in Path('/proc/self/status').read_text().splitlines()
                if line.startswith(f'{field}:'))


def axial_c6(args, tier):
    from importlib.resources import files

    from scipy.constants import c
    from scipy.optimize import brentq
    import rydcalc as rc

    catalog = json.loads(args.catalog.read_text())
    commit = files('rydcalc').joinpath('probe-source.txt').read_text().strip()
    if commit != catalog['rydcalcCommit']:
        raise ValueError('RydCalc 提交与目录所用提交不一致')
    f = args.twice_f / 2
    entry = next((s for s in catalog['states'] if s['n'] == args.n and s['Fp'] == f), None)
    if entry is None:
        raise ValueError('目录中没有指定 n、F 的 S 态')
    dn, window_ghz = tier
    atom = rc.Ytterbium171(use_db=False, cpp_numerov=True)
    target = atom.get_state((entry['nu'], 0, f, f))
    if target is None or abs(target.nub - entry['nu']) > 1e-7:
        raise ValueError('求得的 MQDT 根与目录不一致')
    energy = target.get_energy_Hz()
    check_threads()
    available = atom.get_nearby(target, {'dn': dn, 'dl': 1, 'df': 1, 'dm': 1})
    by_q = {-1: [], 0: [], 1: []}
    # Discard each RydCalc state after its single dipole evaluation so cached
    # radial wavefunctions do not accumulate across the whole P basis.
    available.reverse()
    while available:
        state = available.pop()
        # Upstream finds roots from seeds in the window. Check the actual root.
        if abs(state.nub - target.nub) > dn or not target.allowed_multipole(state, k=1):
            continue
        # get_nearby uses NumPy arange scalars. SymPy's Wigner routines require built-ins.
        state.f, state.m = float(state.f), float(state.m)
        q = int(state.m - f)
        by_q[q].append(Intermediate(float(state.nub), state.f, state.m,
                                    float(state.get_energy_Hz()), target.get_multipole_me(state, k=1)))

    terms = []
    pair_count = 0
    prefactor = rc.pair_basis().interaction_prefactor(0, 1, 0, 0)
    for q, states in by_q.items():
        factor = prefactor * float(rc.CG(1, q, 1, -q, 2, 0))
        for a in states:
            for b in by_q[-q]:
                detuning = a.energy_hz + b.energy_hz - 2 * energy
                if abs(detuning) > window_ghz * 1e9:
                    continue
                pair_count += 1
                coupling_at_1um = factor * a.dipole_ea0 * b.dipole_ea0
                if not math.isfinite(coupling_at_1um) or not math.isfinite(detuning):
                    raise ValueError('矩阵元或能量差出现非有限值')
                if coupling_at_1um:
                    if abs(detuning) < 1:
                        raise ValueError('发现小于 1 Hz 的耦合对态能隙，需要简并处理')
                    terms.append((coupling_at_1um**2, detuning, a, b))

    if not terms:
        raise ValueError('截断内没有耦合的中间对态')
    closest = min(terms, key=lambda term: abs(term[1]))
    closest_gap = abs(closest[1])
    c6_hz_um6 = math.fsum(-v2 / gap for v2, gap, _, _ in terms)
    strongest = max(terms, key=lambda term: abs(term[0] / term[1]))
    # Independent finite-distance eigenvalue of the same star Hamiltonian.
    radius = max(30, (100 * math.sqrt(math.fsum(t[0] for t in terms)) / closest_gap)**(1/3))
    r6 = radius**6
    shift = brentq(
        lambda x: x - math.fsum(v2 / (x - gap) for v2, gap, _, _ in terms) / r6,
        -closest_gap / 2, closest_gap / 2, xtol=1e-14,
    )
    check_threads()
    return {
        'rydcalc_commit': commit,
        'model': MODEL,
        'algorithm_version': ALGORITHM_VERSION,
        'state': dict(n=args.n, l=0, f=f, mf=f, nu_fc1=float(target.nub),
                      b_gauss=0, e_v_cm=0, theta_rad=0, phi_rad=0,
                      catalog_state_id=entry['sourceStateId'],
                      energy_hz_relative_to_ionic_centroid=float(energy),
                      wavelength_from_3p0_nm=c * 1e9 / atom.energy_from_3P0_Hz(target),
                      catalog_wavelength_from_3p0_nm=entry['wavelength_nm']),
        'cutoff': dict(delta_nu_fc1=dn, pair_window_ghz=window_ghz, l=1,
                       delta_f_max=1, delta_m_per_atom_max=1, delta_total_m=0),
        'basis_size_including_target': pair_count + 1,
        'coupled_pair_count': len(terms),
        'closest_coupled_gap_ghz': closest_gap / 1e9,
        'closest_forster_channel': dict(
            states=[dict(nu_fc1=s.nu, l=1, f=s.f, mf=s.mf) for s in closest[2:]],
            detuning_ghz=closest[1] / 1e9,
            coupling_over_h_at_1um_magnitude_ghz=math.sqrt(closest[0]) / 1e9,
        ),
        'largest_contribution': dict(
            states=[dict(nu_fc1=s.nu, f=s.f, mf=s.mf) for s in strongest[2:]],
            gap_ghz=strongest[1] / 1e9,
            c6_over_h_ghz_um6=-strongest[0] / strongest[1] / 1e9,
        ),
        'c6_over_h_ghz_um6': c6_hz_um6 / 1e9,
        'long_range_check': dict(radius_um=radius, effective_c6_over_h_ghz_um6=shift * r6 / 1e9),
    }


def check_threads():
    if process_stat('Threads') != 1:
        raise RuntimeError('探针需要恰好一个计算线程')


def admission():
    available = next(int(line.split()[1]) for line in Path('/proc/meminfo').read_text().splitlines()
                     if line.startswith('MemAvailable:'))
    if available < 64 * 1024**2:
        raise RuntimeError('准入检查失败，MemAvailable 小于 64 GiB')
    return available


def tier_argument(text):
    try:
        dn, window = map(float, text.split(':'))
    except ValueError as exc:
        raise argparse.ArgumentTypeError('截断格式为 Δν:GHz') from exc
    if not (0 < dn <= 32 and 0 < window <= 2000):
        raise argparse.ArgumentTypeError('截断需满足 0 < Δν ≤ 32 及 0 < GHz ≤ 2000')
    return dn, window


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog', type=Path, required=True)
    parser.add_argument('--n', type=int, default=65)
    parser.add_argument('--twice-f', type=int, choices=(1, 3), default=3)
    parser.add_argument('--tier', type=tier_argument, default=DEFAULT_TIER)
    parser.add_argument('--timeout-seconds', type=int, default=MAX_JOB_SECONDS)
    args = parser.parse_args()
    if not 1 <= args.timeout_seconds <= MAX_JOB_SECONDS:
        parser.error('墙钟期限须在 1 到 7200 秒之间')
    mem_available = admission()
    resource.setrlimit(resource.RLIMIT_AS, (16 * GIB, 16 * GIB))
    os.environ.update(SINGLE_THREAD_ENV)
    os.environ.setdefault('MPLBACKEND', 'Agg')
    check_threads()
    started = time.monotonic()
    signal.signal(signal.SIGALRM, signal.SIG_DFL)
    signal.setitimer(signal.ITIMER_REAL, args.timeout_seconds)
    with contextlib.redirect_stdout(sys.stderr):
        result = axial_c6(args, args.tier)
    signal.setitimer(signal.ITIMER_REAL, 0)
    usage = resource.getrusage(resource.RUSAGE_SELF)
    result['resources'] = dict(
        wall_seconds=time.monotonic() - started,
        cpu_seconds=usage.ru_utime + usage.ru_stime,
        peak_rss_kib=process_stat('VmHWM'),
        worker_processes=1,
        threads_at_completion=process_stat('Threads'),
        host_mem_available_at_admission_kib=mem_available,
    )
    print(json.dumps(result, allow_nan=False))


if __name__ == '__main__':
    main()
