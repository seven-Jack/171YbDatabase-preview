#!/usr/bin/env bash
set -euo pipefail

if (( $# < 1 || $# > 2 )); then
    echo '用法：install.sh <虚拟环境路径> [离线 wheel 目录]' >&2
    exit 2
fi
here=$(cd -- "$(dirname -- "$0")" && pwd)
venv=$(realpath -m -- "$1")
python=${PYTHON312:-python3.12}
archive_base=${RYDCALC_ARCHIVE_BASE_URL:?请指定 RydCalc 提交归档 URL 前缀}
if [[ -e "$venv" && ! -f "$venv/pyvenv.cfg" ]]; then
    echo '目标已存在且不是虚拟环境，请指定独立路径' >&2
    exit 2
fi
"$python" -c 'import sys; assert sys.version_info[:2] == (3, 12)'
"$python" -m venv "$venv"
py="$venv/bin/python"
pip_options=()
if (( $# == 2 )); then
    pip_options=(--no-index --find-links "$(realpath -- "$2")")
fi
"$py" -m pip --disable-pip-version-check install --only-binary=:all: --require-hashes "${pip_options[@]}" -r "$here/requirements.lock"

read -r commit digest < "$here/rydcalc-source.lock"
staging=$(mktemp -d)
trap 'rm -rf -- "$staging"' EXIT
curl -fsSL --max-time 120 -o "$staging/source.tar.gz" -- "${archive_base%/}/$commit"
sha256sum --check <(printf '%s  %s\n' "$digest" "$staging/source.tar.gz")
tar -xzf "$staging/source.tar.gz" -C "$staging" --strip-components=1
printf '%s\n' "$commit" > "$staging/rydcalc/probe-source.txt"
cat > "$staging/setup.py" <<'PY'
from pathlib import Path

import numpy
from setuptools import Extension, setup

commit = Path('rydcalc/probe-source.txt').read_text().strip()
setup(
    name='rydcalc',
    version=f'0+g{commit}',
    packages=['rydcalc'],
    package_data={'rydcalc': ['*.txt', '*.bib']},
    license_files=['LICENSE'],
    ext_modules=[Extension(
        'rydcalc.arc_c_extensions',
        ['rydcalc/arc_c_extensions.c'],
        include_dirs=[numpy.get_include()],
        extra_compile_args=['-O3'],
    )],
)
PY
"$py" -m pip --disable-pip-version-check install --no-index --no-deps --no-build-isolation "$staging"
"$py" -m pip check
