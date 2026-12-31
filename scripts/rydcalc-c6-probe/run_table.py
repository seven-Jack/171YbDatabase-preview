#!/usr/bin/env python3
"""并行生成 ¹⁷¹Yb n=50–80 零场轴向 nS 拉伸对的 C₆ 表。"""

import argparse
from collections import deque
from dataclasses import dataclass
from datetime import datetime
import json
import math
import os
from pathlib import Path
import signal
import subprocess
import sys
import time

from probe import ALGORITHM_VERSION, MODEL, SINGLE_THREAD_ENV, admission


TIERS = ((4, 150), (4, 300), (8, 300))
CASES = tuple((n, twice_f) for n in range(50, 81) for twice_f in (1, 3))
PARALLEL = 4
STATE_TIMEOUT = 30 * 60
BATCH_TIMEOUT = 2 * 60 * 60
THRESHOLD = 1e-4
EVIDENCE_STATUS = '本项目计算（RydCalc）'
DISTANCE_NOTE = 'R < R_c 时不适用 C₆/R⁶ 近似。R_c 为按最近耦合 Förster 通道定义的估计尺度。'


def write_json(path, value):
    temporary = path.with_suffix(path.suffix + '.tmp')
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2, allow_nan=False) + '\n',
                         encoding='utf-8')
    temporary.replace(path)


def local_timestamp():
    return datetime.now().astimezone().isoformat(timespec='seconds')


def status_fields(pid):
    result = {}
    try:
        for line in Path(f'/proc/{pid}/status').read_text().splitlines():
            name, _, value = line.partition(':')
            if name in ('Threads', 'VmRSS'):
                result[name] = int(value.split()[0])
    except (FileNotFoundError, ProcessLookupError):
        pass
    return result


def dirac_resources():
    result = subprocess.run(['ps', '-C', 'dirac.x', '-o', 'rss=,nlwp='],
                            text=True, capture_output=True, check=False)
    if result.returncode not in (0, 1):
        raise RuntimeError(result.stderr)
    values = [tuple(map(int, line.split())) for line in result.stdout.splitlines()]
    return dict(processes=len(values), summedRssKiB=sum(rss for rss, _ in values),
                threads=sum(threads for _, threads in values))


@dataclass
class Job:
    n: int
    twice_f: int
    started: float
    tier_index: int = 0
    proc: subprocess.Popen | None = None
    output: Path | None = None

    @property
    def label(self):
        return f'NS-{self.n}-F{self.twice_f}2'

    def start_tier(self, args, batch_deadline):
        remaining = min(self.started + STATE_TIMEOUT, batch_deadline) - time.monotonic()
        if remaining <= 0:
            raise TimeoutError(f'{self.label} 达到墙钟限额')
        dn, ghz = TIERS[self.tier_index]
        self.output = args.measurements / f'{self.label}-dn{dn}-ghz{ghz}.json'
        temporary = self.output.with_suffix('.json.tmp')
        log = self.output.with_suffix('.stderr.log')
        with temporary.open('wb') as output, log.open('wb') as errors:
            self.proc = subprocess.Popen(
                [sys.executable, '-B', str(Path(__file__).with_name('probe.py')),
                 '--catalog', str(args.catalog), '--n', str(self.n), '--twice-f', str(self.twice_f),
                 '--tier', f'{dn}:{ghz}', '--timeout-seconds', str(math.ceil(remaining))],
                stdout=output, stderr=errors, env=worker_env(args.measurements),
                preexec_fn=lower_priority,
            )

    def finish_tier(self, commit):
        if self.proc.returncode == -signal.SIGALRM:
            raise TimeoutError(f'{self.label} 达到墙钟限额')
        if self.proc.returncode != 0:
            raise RuntimeError(f'{self.label} 失败（退出码 {self.proc.returncode}），见 {self.output.with_suffix(".stderr.log")}')
        temporary = self.output.with_suffix('.json.tmp')
        result = json.loads(temporary.read_text())
        validate_tier(result, self.n, self.twice_f, self.tier_index, commit)
        temporary.replace(self.output)
        log = self.output.with_suffix('.stderr.log')
        if log.stat().st_size == 0:
            log.unlink()
        self.tier_index += 1
        return result


def lower_priority():
    os.nice(max(0, 10 - os.nice(0)))


def worker_env(measurements):
    return os.environ | SINGLE_THREAD_ENV | {'MPLBACKEND': 'Agg', 'MPLCONFIGDIR': str(measurements / 'mplconfig')}


def prepare_font_cache(measurements):
    # RydCalc imports pyplot. An empty Matplotlib cache starts a font-scanning
    # timer thread, so prepare the cache before admitting any computation.
    subprocess.run([sys.executable, '-B', '-c', 'import matplotlib.font_manager'],
                   env=worker_env(measurements), check=True, timeout=60)


def validate_tier(result, n, twice_f, tier_index, commit):
    state = result['state']
    cutoff = result['cutoff']
    channel = result['closest_forster_channel']
    dn, ghz = TIERS[tier_index]
    resources = result['resources']
    if (result['rydcalc_commit'] != commit or result['algorithm_version'] != ALGORITHM_VERSION
            or result['model'] != MODEL or state['n'] != n or state['f'] != twice_f / 2
            or state['mf'] != state['f'] or state['l'] != 0
            or any(state[key] != 0 for key in ('b_gauss', 'e_v_cm', 'theta_rad', 'phi_rad'))
            or cutoff['delta_nu_fc1'] != dn or cutoff['pair_window_ghz'] != ghz
            or resources['worker_processes'] != 1 or resources['threads_at_completion'] != 1
            or not math.isfinite(result['c6_over_h_ghz_um6'])
            or abs(channel['detuning_ghz']) != result['closest_coupled_gap_ghz']
            or not math.isfinite(channel['detuning_ghz']) or channel['detuning_ghz'] == 0):
        raise ValueError(f'原始记录与预期计算条件不符：n={n}, 2F={twice_f}, 档={tier_index + 1}')


def channel_record(result):
    channel = result['closest_forster_channel']
    return dict(delta_GHz=channel['detuning_ghz'], pair=channel['states'],
                coupling_GHz_um3=channel['coupling_over_h_at_1um_magnitude_ghz'])


def make_row(results, calculated_date):
    final = results[-1]
    state = final['state']
    values = [r['c6_over_h_ghz_um6'] for r in results]
    spread = max(values) - min(values)
    relative = spread / abs(values[-1]) if values[-1] else (None if spread else 0.0)
    channel = channel_record(final)
    radius = (abs(values[-1]) / abs(channel['delta_GHz']))**(1/6)
    return dict(
        id=f'NS-{state["n"]}-F{round(2 * state["f"])}2', n=state['n'], Fp=state['f'], mF=state['mf'],
        nu=state['nu_fc1'], sourceStateId=state['catalog_state_id'], B_T=0, E_V_m=0, theta_rad=0,
        c6_GHz_um6=values[-1], rc_um=radius, distanceValidity=DISTANCE_NOTE, closestForsterChannel=channel,
        relativeChange=relative, convergenceThreshold=THRESHOLD,
        convergenceFlag=relative is None or relative > THRESHOLD,
        rydcalcCommit=final['rydcalc_commit'], model=final['model'], calculationDate=calculated_date,
        evidenceStatus=EVIDENCE_STATUS, physicalUncertainty=None,
        cutoffs=[dict(parameters=r['cutoff'], basisSize=r['basis_size_including_target'],
                      c6_GHz_um6=value, closestForsterChannel=channel_record(r))
                 for r, value in zip(results, values)],
    )


def stop_workers(active):
    for job in active:
        if job.proc is not None and job.proc.poll() is None:
            job.proc.kill()
    for job in active:
        if job.proc is not None:
            job.proc.wait()


def sample_workers(active, stats):
    samples = [status_fields(job.proc.pid) for job in active if job.proc.poll() is None]
    threads = [sample.get('Threads', 0) for sample in samples]
    if any(count > 1 for count in threads):
        raise RuntimeError('检测到计算进程使用多个线程')
    summed = sum(sample.get('VmRSS', 0) for sample in samples)
    stats['peakWorkerProcesses'] = max(stats['peakWorkerProcesses'], len(samples))
    stats['peakWorkerThreads'] = max(stats['peakWorkerThreads'], sum(threads))
    stats['sampledPeakWorkerRssKiB'] = max(stats['sampledPeakWorkerRssKiB'], summed)
    stats['sampledPeakTotalRssKiB'] = max(stats['sampledPeakTotalRssKiB'],
                                          summed + status_fields(os.getpid()).get('VmRSS', 0))


def run_batch(args, commit):
    available = admission()
    dirac = dirac_resources()
    args.measurements.mkdir(parents=True, exist_ok=False)
    stats_path = args.measurements / 'run-summary.json'
    started = time.monotonic()
    deadline = started + BATCH_TIMEOUT
    stats = dict(startedAt=local_timestamp(), initialMemAvailableKiB=available, initialDirac=dirac,
                 totalStates=len(CASES), completedStates=0, completedTiers=0, totalCpuSeconds=0.0,
                 peakSingleProcessRssKiB=0, sampledPeakWorkerRssKiB=0, sampledPeakTotalRssKiB=0,
                 peakWorkerProcesses=0, peakWorkerThreads=0, stateTimeoutSeconds=STATE_TIMEOUT,
                 batchTimeoutSeconds=BATCH_TIMEOUT, status='running')
    write_json(stats_path, stats)
    print(f'准入通过，MemAvailable={available / 1024**2:.1f} GiB，DIRAC={dirac}', file=sys.stderr, flush=True)
    queued = deque(CASES)
    active = []
    results = {}
    rows = []
    try:
        prepare_font_cache(args.measurements)
        while queued or active:
            now = time.monotonic()
            if now >= deadline:
                raise TimeoutError('总墙钟达到 2 小时')
            for job in active.copy():
                if now >= job.started + STATE_TIMEOUT:
                    raise TimeoutError(f'{job.label} 三档总墙钟达到 30 分钟')
                if job.proc.poll() is None:
                    continue
                result = job.finish_tier(commit)
                results[job.label].append(result)
                resources = result['resources']
                stats['completedTiers'] += 1
                stats['totalCpuSeconds'] += resources['cpu_seconds']
                stats['peakSingleProcessRssKiB'] = max(stats['peakSingleProcessRssKiB'], resources['peak_rss_kib'])
                if job.tier_index == len(TIERS):
                    active.remove(job)
                    rows.append(make_row(results.pop(job.label), local_timestamp()[:10]))
                    stats['completedStates'] = len(rows)
                    stats['wallSeconds'] = time.monotonic() - started
                    write_json(stats_path, stats)
                    print(f'{len(rows):02d}/{len(CASES)} {job.label}', file=sys.stderr, flush=True)
                else:
                    job.start_tier(args, deadline)
            while queued and len(active) < PARALLEL:
                n, twice_f = queued.popleft()
                job = Job(n, twice_f, time.monotonic())
                active.append(job)
                job.start_tier(args, deadline)
                results[job.label] = []
            sample_workers(active, stats)
            if active:
                time.sleep(0.2)
        stats['status'] = 'complete'
    except BaseException as exc:
        stats.update(status='stopped', error=str(exc))
        raise
    finally:
        stop_workers(active)
        stats.update(finishedAt=local_timestamp(), wallSeconds=time.monotonic() - started)
        write_json(stats_path, stats)
    return sorted(rows, key=lambda row: (row['n'], row['Fp'])), stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog', type=Path, required=True)
    parser.add_argument('--measurements', type=Path, required=True, help='用于保存每档原始 JSON 的新目录')
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    args.measurements = args.measurements.resolve()
    catalog = json.loads(args.catalog.read_text())
    ids = {(state['n'], round(2 * state['Fp'])) for state in catalog['states']}
    if catalog['isotope'] != 171 or not set(CASES) <= ids:
        parser.error('目录须包含 ¹⁷¹Yb n=50–80 的两支 R017 nS 态')
    for sig in (signal.SIGTERM, signal.SIGHUP):
        signal.signal(sig, lambda *_: sys.exit('收到停止信号'))
    rows, stats = run_batch(args, catalog['rydcalcCommit'])
    write_json(args.output, dict(
        schemaVersion=1, isotope=171, B_T=0, E_V_m=0, theta_rad=0,
        sourceId='this-work-rydcalc-c6-' + stats['startedAt'][:10].replace('-', ''),
        catalogSourceId=catalog['sourceId'],
        rydcalcCommit=catalog['rydcalcCommit'], model=MODEL, nuReference='ionic F_c=1',
        c6Convention='Delta E/h = (C6/h)/R^6; negative denotes attraction',
        forsterDetuningConvention='Delta = (E_PP - E_SS)/h; minimum absolute detuning among nonzero couplings',
        distanceValidity=DISTANCE_NOTE, convergenceDefinition='(max(C6) - min(C6)) / abs(C6_widest)',
        run=stats, states=rows,
    ))


if __name__ == '__main__':
    main()
