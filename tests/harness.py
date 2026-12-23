"""Shared pieces for the Arc & Iron tests: a local server, a phone-sized Chrome page with a fixed date and fixed
randomness (so a failure repeats), saved-data samples, and the @test decorator. See README.md."""
import functools, http.server, json, os, shutil, threading
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TZ = ZoneInfo('America/Chicago')
NOW = datetime(2026, 12, 23, 10, 0, tzinfo=TZ)      # a Wednesday
DAY = 864e5
TESTS = []

def test(name):
    """Register a test. The function gets `app` and uses plain asserts. Its group is the file it is in."""
    def deco(fn):
        TESTS.append((fn.__module__.split('.')[-1], name, fn)); return fn
    return deco

def ms(d): return int(d.timestamp() * 1000)
def day(n): return NOW - timedelta(days=n)

# ---------- saved-data samples ----------
def log(n, i=0, **kw):
    d = day(n)
    r = {'id': f'l{n}-{i}', 'date': d.strftime('%Y-%m-%d'), 'ts': ms(d), 'type': 'mixed', 'minutes': 30, 'rpe': 6,
         'eqs': ['kb'], 'moves': [{'name': 'Two-hand swing', 'eq': 'kb', 'wt': 16, 'unit': 'kg', 'flow': False, 'dbl': False}],
         'muscles': {'glutes': .6, 'back': .4}, 'notes': '', 'program': None, 'title': 'Mixed · 30 min'}
    r.update(kw); return r

def history():
    """Everything a long-time user has: logs, check-ins, goal, badges, skill steps, a program in progress."""
    logs = [log(n) for n in (40, 37, 33, 30, 26, 23, 19, 16, 12, 9, 5, 3)]
    prog = {'id': 'swing', 'start': ms(day(9)), 'done': {'w1d1': ms(day(9)), 'w1d2': ms(day(5))}, 'days': ['Mon', 'Wed', 'Fri']}
    state = {'skills': {}, 'program': None, 'recovered': ms(day(20)), 'path': {'kb:basic:rack': ms(day(20)), 'kb:two-hand-swing': ms(day(10))},
             'programs': [prog], 'progDone': [], 'goal': {'n': 2, 'unit': 'days', 'hist': [{'from': '2026-11-09', 'n': 2, 'unit': 'days'}]},
             'ach': {'w-1': ms(day(40)), 'w-10': ms(day(9)), 'path-step': ms(day(20))}, 'plansDone': [], 'coach': {'notes': []}}
    checks = [{'id': 'c1', 'date': '2026-12-20', 'ts': ms(day(3)), 'soreness': {'back': 1}, 'bodyweight': 190}]
    return {'ironflow': {'minutes': 30, 'level': 1, 'goal': 'mixed', 'mode': 'single', 'voice': False},
            'ironflow-logs': logs, 'ironflow-checks': checks, 'ironflow-state': state}

def first_version():
    """How the earliest versions saved: plain-number weights, no setups, one program, a one-week plan keyed by day."""
    w = {'id': 'w1', 'type': 'flow', 'eqs': ['kb'], 'minutes': 20, 'day': 'Mon', 'weekRef': {'id': 'p1', 'day': 'Mon'},
         'opts': {}, 'blocks': [{'kind': 'Cool-down', 'title': 'Cool-down', 'min': 3, 'fmt': '', 'moves': [{'name': 'Thread the needle', 'dose': '45 s'}]}]}
    return {'ironflow': {'eq': {'kb': {'on': True, 'w': [16, 24], 'pair': False, 'unit': 'kg'}, 'mace': {'on': True, 'w': [10], 'pair': False, 'unit': 'lb'},
                                'club': {'on': False, 'w': [], 'pair': False, 'unit': 'lb'}}, 'level': 1, 'goal': 'flow', 'minutes': 20, 'voice': False},
            'ironflow-logs': [{'id': 'old1', 'ts': ms(day(30)), 'type': 'flow', 'minutes': 20, 'rpe': 5, 'eqs': ['mace'], 'moves': [{'name': 'Hand switches', 'eq': 'mace', 'wt': 10}], 'title': 'Flow'}],
            'ironflow-state': {'skills': {'kb:0': ms(day(30))}, 'program': {'id': 'mace-found', 'start': ms(day(8)), 'done': {'w1d1': ms(day(8))}},
                               'week': {'id': 'p1', 'created': ms(day(2)), 'goal': 'flow', 'days': [w, dict(w, id='w2', day='Wed', weekRef={'id': 'p1', 'day': 'Wed'})], 'done': {'Mon': ms(day(2))}}}}

# ---------- the app under test ----------
QUIET = ('ERR_', 'Failed to load resource')
class App:
    def __init__(self, browser, base):
        self.browser, self.base, self.errors, self.ctx, self.page = browser, base, [], None, None

    def open(self, seed=None, now=NOW, width=390, tab='build', extra='', workers='block', onboard=False):
        """Fresh phone each time. seed = {localStorage key: value}; it is written once, so reloads keep what the app saved."""
        if self.ctx: self.ctx.close()
        self.ctx = self.browser.new_context(viewport={'width': width, 'height': 844}, timezone_id='America/Chicago', locale='en-US', service_workers=workers)
        self.ctx.route(lambda u: not u.startswith(self.base), lambda r: r.abort())
        p = self.page = self.ctx.new_page(); p.set_default_timeout(8000)
        p.on('pageerror', lambda e: self.errors.append(str(e)))
        p.on('console', lambda m: self.errors.append(m.text) if m.type == 'error' and not any(q in m.text for q in QUIET) else None)
        p.on('dialog', lambda d: d.dismiss())
        p.clock.install(time=now)
        keys = {k: v if isinstance(v, str) else json.dumps(v) for k, v in (seed or {}).items()}
        if not onboard: keys.setdefault('ironflow-onboard', '1'); keys.setdefault('tour-arc-and-iron', '{"s":"done"}')
        p.add_init_script("(()=>{let a=20261223;Math.random=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})();"
            "if(!localStorage.getItem('__seeded')){localStorage.setItem('__seeded','1');const s=%s;for(const k in s)localStorage.setItem(k,s[k])}%s" % (json.dumps(keys), extra))
        p.goto(self.base + 'index.html' + ('#' + tab if tab else '')); self.settle(); return self

    def settle(self, t=250): self.page.clock.run_for(t); self.page.wait_for_timeout(60)
    def js(self, code, arg=None): return self.page.evaluate(code, arg)
    def reload(self): self.page.reload(); self.settle(); return self
    def saved(self, key): return self.js("k=>JSON.parse(localStorage.getItem(k)||'null')", key)
    def click(self, sel): self.page.click(sel); self.settle(60)
    def close(self):
        if self.ctx: self.ctx.close(); self.ctx = None

def serve():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=ROOT))
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s, f'http://127.0.0.1:{s.server_address[1]}/'

def launch(pw):
    exe = os.environ.get('CHROME') or shutil.which('google-chrome') or shutil.which('chromium')
    return pw.chromium.launch(executable_path=exe) if exe else pw.chromium.launch()
