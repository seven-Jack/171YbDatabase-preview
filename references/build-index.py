#!/usr/bin/env python3
"""Compatibility entry for existing reference-index commands."""
from pathlib import Path
from runpy import run_path

if __name__ == '__main__':
    run_path(str(Path(__file__).resolve().parents[1] / 'scripts/references/build-index.py'), run_name='__main__')
