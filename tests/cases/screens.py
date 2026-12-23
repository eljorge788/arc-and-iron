"""Every tab draws without errors, fits the phone and works on any day."""
from harness import test, history, NOW
from datetime import datetime, timedelta
TABS = ('continue', 'build', 'programs', 'log', 'progress', 'recovery')

@test('All tabs draw and nothing runs off the side (small and large phones)')
def _(app):
    # the second round uses a wide font, as on a phone where the app's own fonts haven't loaded
    for w, wide in [(w, f) for f in (False, True) for w in (320, 390, 430)]:
        app.open(history(), width=w); wide and app.page.add_style_tag(content="*{font-family:'DejaVu Sans',Verdana!important}"); app.js("()=>{generate(true);document.querySelectorAll('details').forEach(d=>{d.open=true})}"); app.settle(400)
        for t in TABS:
            app.js('t=>go(t)', t); app.settle(100); assert app.page.is_visible('#v-' + t)
            sw = app.js('document.documentElement.scrollWidth'); assert sw <= w, f'{t} is {sw} wide on a {w} phone' + (' (wide font)' if wide else '')

@test('Every theme, light and dark')
def _(app):
    app.open(history())
    r = app.js("""()=>{const bad=[],lum=c=>{const v=c.match(/[\\d.]+/g).slice(0,3).map(x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4});return .2126*v[0]+.7152*v[1]+.0722*v[2]};
      for(const s of ['forge','akhara','chalk','patina'])for(const a of ['light','dark']){S.skin=s;S.appearance=a;applyLook();const p=document.createElement('p');p.style.cssText='color:var(--ink);background:var(--bg);transition:none';document.body.appendChild(p);const c=getComputedStyle(p),x=lum(c.color),y=lum(c.backgroundColor);p.remove();
        const r=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);if(r<4.5)bad.push(s+' '+a+' contrast '+r.toFixed(1))}return bad}""")
    assert not r, r

@test('Opens on every weekday, month end, new year, leap day and clock change')
def _(app):
    days = [NOW + timedelta(days=i) for i in range(7)] + [datetime(*d, tzinfo=NOW.tzinfo) for d in ((2026, 12, 31, 23, 58), (2027, 1, 1, 0, 1), (2028, 2, 29, 8), (2027, 3, 14, 1, 59), (2027, 11, 7, 1, 30))]
    for d in days:
        app.open(history(), now=d, tab='continue'); assert app.js('todayStr()') == d.strftime('%Y-%m-%d')
        assert app.js("()=>upcoming(14).every(u=>u.date>=todayStr())&&!!document.querySelector('[data-ck=today]')"), d

@test('A brand-new user gets the walkthrough and can finish it')
def _(app):
    app.open({}, onboard=True, tab=''); app.settle(500); assert app.page.is_visible('#onb')
    app.js('closeOnboard()'); app.reload(); assert not app.page.is_visible('#onb')

@test('Works offline after the first visit')
def _(app):
    app.open(history(), workers='allow'); app.js("async()=>{await navigator.serviceWorker.ready}"); app.page.wait_for_timeout(700); app.reload(); app.page.wait_for_timeout(400)
    app.ctx.set_offline(True); app.reload(); assert app.js('Store.logs.length') == 12 and app.js('!!window.Demos')

@test('Version number shows at the bottom and matches the change log')
def _(app):
    import os, re
    from harness import ROOT
    v = app.open().js('APP_VERSION'); assert v in app.page.inner_text('#appFoot')
    top = re.search(r'^## (\d+\.\d+\.\d+)', open(os.path.join(ROOT, 'CHANGELOG.md'), encoding='utf-8').read(), re.M).group(1)
    assert v == top, f'app says {v}, CHANGELOG.md says {top}'

@test('Icons on a workout stay icon-sized')
def _(app):
    r = app.open(history(), tab='build').js("()=>{S.goal='mixed';generate(true);document.querySelectorAll('details').forEach(d=>d.open=true);return[...document.querySelectorAll('#out .need svg, #out .eqb svg, #out .tag svg')].map(e=>Math.round(e.getBoundingClientRect().width))}")
    assert r and 8 <= min(r) and max(r) <= 40, r

@test('Build my own and Tweak it open the workout settings')
def _(app):
    app.open(history(), tab='build')
    for k in ('own', 'tweak'):
        app.js("()=>{document.getElementById('bs-rec').open=true;document.getElementById('bs-set').open=false}"); app.click(f'[data-r={k}]'); app.settle(200)
        y = app.js("[document.getElementById('bs-set').open,document.getElementById('bs-set').getBoundingClientRect().top]"); assert y[0] and -10 < y[1] < 400, (k, y)

@test('Build shows focus, time and gear; the rest waits under More options')
def _(app):
    app.open(history(), tab='build'); app.js("document.getElementById('bs-set').open=true"); app.settle(200)
    t = app.page.inner_text('#bs-set'); assert all(x in t for x in ('Focus', 'Time', 'Gear', 'More options')) and not any(x in t for x in ('Movement limits', 'Voice', 'Conditioning style')), t
    assert len(t.split()) < 60 and app.js("[...document.querySelectorAll('#bs-set input[type=checkbox]')].filter(e=>e.checkVisibility()).length") == 0, len(t.split())
    app.page.click('#bsMore > summary'); assert app.page.is_visible('#limBox') and app.page.is_visible('#progSet') and app.page.is_visible('#copy')

@test('The workout screen is short, and a tap on a move opens the rest')
def _(app):
    app.open(history(), tab='build'); app.js("()=>{for(const k of ['kb','mace']){S.eq[k].on=true;S.eq[k].w=['10lb','20lb','30lb']}S.useSkills=false;S.goal='strength';S.minutes=30;generate(true)}"); app.settle(200)
    n = app.js("[...document.querySelectorAll('#out button')].filter(e=>e.checkVisibility()).length"); assert n <= 8, n
    assert not app.page.is_visible('#out [data-wa]') and app.page.is_visible('#out .mvd .eqb-w') and app.page.is_visible('#out [data-start]')
    app.page.click('#out .block[data-kind=Strength] .mvd > summary'); row = '#out .block[data-kind=Strength] .mvd >> nth=0'
    was = app.js("current.single.blocks.find(b=>b.kind==='Strength').moves[0].wt"); assert app.page.is_visible('#out .block[data-kind=Strength] [data-sw]') and app.page.is_visible('#out .block[data-kind=Strength] .demo')
    b = app.page.locator('#out .block[data-kind=Strength] [data-wa]:visible'); (b.nth(1) if '10 lb' in was else b.nth(0)).click(); app.settle(200)
    assert app.js("current.single.blocks.find(b=>b.kind==='Strength').moves[0].wt") != was and app.page.locator(row).get_attribute('open') is not None, 'the move folded up after a weight change'
