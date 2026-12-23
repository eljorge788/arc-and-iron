#!/usr/bin/env python3
"""Run the Arc & Iron tests:  python3 tests/run.py [words to match] [--no-log]
A full run adds one row to tests/TEST-LOG.md, pass or fail. Exit code 0 only if everything passed."""
import glob, importlib, os, re, subprocess, sys, time, traceback
from datetime import datetime
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'cases')]
import harness as H
from playwright.sync_api import sync_playwright

def git(*a):
    try: return subprocess.run(['git', '-C', H.ROOT, *a], capture_output=True, text=True).stdout.strip()
    except OSError: return ''

def main():
    words = [a.lower() for a in sys.argv[1:] if not a.startswith('--')]
    for f in sorted(glob.glob(os.path.join(HERE, 'cases', '*.py'))): importlib.import_module(os.path.basename(f)[:-3])
    todo = [t for t in H.TESTS if all(w in (t[0] + ' ' + t[1]).lower() for w in words)]
    srv, base = H.serve(); t0 = time.time(); failed = []; groups = {}
    with sync_playwright() as pw:
        br = H.launch(pw)
        for grp, name, fn in todo:
            app = H.App(br, base); t = time.time(); why = ''
            try:
                fn(app); assert not app.errors, f'page errors: {app.errors[:3]}'
            except Exception as e:
                why = (str(e).strip() or traceback.format_exc().strip().splitlines()[-2].strip()).splitlines()[0][:300]
            finally: app.close()
            g = groups.setdefault(grp, [0, 0]); g[1] += 1; g[0] += not why
            print(f"{'FAIL' if why else 'pass'}  {grp:9} {name}  ({time.time() - t:.1f} s)" + (f'\n      -> {why}' if why else ''), flush=True)
            if why: failed.append((name, why))
        br.close()
    srv.shutdown(); n = len(todo); secs = round(time.time() - t0)
    print(f'\n{n - len(failed)} of {n} passed in {secs} s')
    if not words and '--no-log' not in sys.argv:
        v = re.search(r"APP_VERSION='([\d.]+)'", open(os.path.join(H.ROOT, 'index.html'), encoding='utf-8').read())
        on = git('rev-parse', '--short', 'HEAD') + (' + changes' if git('status', '--porcelain', '--', 'index.html', 'demos.js', 'art.js', 'keepawake.js', 'sw.js') else '')
        cell = lambda s: s.replace('|', '/')
        row = f"| {datetime.now(H.TZ):%Y-%m-%d %H:%M} | {v.group(1) if v else '-'} | {on} | {'PASS' if not failed else 'FAIL'} {n - len(failed)}/{n} | " \
              + ', '.join(f'{g} {a}/{b}' for g, (a, b) in groups.items()) + f" | {'<br>'.join(cell(f'{a}: {b}') for a, b in failed) or '-'} |\n"
        with open(os.path.join(HERE, 'TEST-LOG.md'), 'a', encoding='utf-8') as f: f.write(row)
    return 1 if failed or not n else 0
sys.exit(main())
