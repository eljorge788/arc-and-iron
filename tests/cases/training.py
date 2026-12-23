"""Doing a workout and logging it, the way you do it: tap, train, save."""
from harness import test, history, log, NOW
from datetime import timedelta

def run_guided(app, limit=120):
    """Let real time pass (sped up); tap Done on steps that have no timer."""
    for _ in range(limit):
        if app.js('!G||G.done'): return True
        if app.js('!G.lead&&!G.steps[G.i].secs'): app.page.click('#gDone')
        app.page.clock.run_for(30000)
    return False

@test('Build, follow a whole guided workout with cardio, log it')
def _(app):
    app.open(history()); app.js("()=>{S.goal='conditioning';S.format='intervals';S.minutes=20;generate(true)}")
    app.click('details.cardio[data-cwhen=pre] summary'); app.click('[data-cx="0|pre|k|row"]'); app.click('[data-start]')
    assert app.page.is_visible('#guide') and app.js("G.steps[0].kind") == 'Cardio'
    assert run_guided(app), 'the workout never finished'
    app.click('#gDone'); assert app.page.is_visible('#lgSave')
    m = int(app.page.input_value('#lgMin')); assert 15 <= m <= 35, m
    app.click('#lgSave'); l = app.saved('ironflow-logs')[-1]
    assert len(app.saved('ironflow-logs')) == 13 and l['guided'] and l['minutes'] == m + l['cardio'][0]['min'], l
    assert 'Cardio' not in l['kinds'], 'cardio counted as a workout style'
    assert l['cardio'][0]['k'] == 'row' and l['cardio'][0]['min'] in (5, 6), l['cardio']

@test('Every workout style runs to the end in guided mode')
def _(app):
    app.open(history())
    for t, f in (('strength', 'auto'), ('flow', 'auto'), *(('conditioning', x) for x in ('emom', 'tabata', 'amrap', 'ladder', 'deck'))):
        app.js("([t,f])=>{startGuided(buildWorkout(t,['kb','mace'],15,{format:f}),0)}", [t, f])
        assert run_guided(app), (t, f); app.js('gClose()')

@test('A half-finished workout can be picked up after the app closes')
def _(app):
    app.open(history()); app.js("()=>{S.goal='conditioning';S.format='intervals';generate(true);startGuided(current.single,0)}")
    app.page.clock.run_for(240000); a = app.js('[G.i,G.steps[G.i].name]'); app.reload(); app.js("go('continue')")
    app.click('[data-c=resume]'); assert app.js('[G.i,G.steps[G.i].name]') == a, 'came back at a different step'

@test('A finished workout waiting to be logged survives a reload')
def _(app):
    app.open(history()); app.js("()=>{generate(true);prefillLog(current.single);go('log')}"); t = app.js('pendingLog.title')
    app.reload(); assert app.js('pendingLog&&pendingLog.title') == t

@test('A quick log by hand, dated yesterday')
def _(app):
    app.open(history(), tab='log'); app.page.fill('#lgDate', '2026-12-22'); app.page.fill('#lgMin', '42'); app.page.fill('#lgNotes', '<b>hi</b> & "bye"'); app.click('#lgSave')
    l = app.saved('ironflow-logs')[-1]; assert l['date'] == '2026-12-22' and l['minutes'] == 42 and 'cardio' not in l
    assert app.js("!document.querySelector('#history small b')"), 'notes were read as page code'

@test('A program session is ticked off when logged')
def _(app):
    app.open(history()); r = app.js("()=>{const p=PROGRAMS.find(x=>x.id==='swing'),n=progNext(p,progState('swing'));openProgramDay(p,n.w,n.d);prefillLog(current.single);go('log');return progKey(n.w,n.d)}")
    app.click('#lgSave'); assert r in app.saved('ironflow-state')['programs'][0]['done'], r

@test('Recovery check-in saves')
def _(app):
    app.open(history(), tab='recovery'); app.page.fill('#ciBw', '188.4'); app.click('#ciSave')
    c = app.saved('ironflow-checks'); assert len(c) == 2 and c[-1]['bodyweight'] == 188.4, c[-1]

@test('Weekly goal and streak count correctly, across the new year too')
def _(app):
    h = history(); app.open(h); r = app.js("()=>{const g=goalStats();return[g.count,g.streak]}")
    assert r == [0, 5], r   # five full weeks in a row had two days; the oldest week had one
    h['ironflow-logs'] = [log(n) for n in (9, 7, 2, 1)]   # two days in each of the last two full weeks as seen from Jan 1
    app.open(h, now=NOW + timedelta(days=5)); r = app.js("()=>{const g=goalStats();return[g.count,g.streak,g.mon]}")
    assert r == [0, 2, '2026-12-28'], r

@test('Apple Health text carries the total minutes and calories')
def _(app):
    r = app.open(history()).js("""()=>{const l=Object.assign({},Store.logs[0],{minutes:35,cardio:[{when:'pre',k:'row',min:5,style:'easy'}]});
      const j=JSON.parse(decodeURIComponent(hkURL(l).split('text=')[2]||hkURL(l).split('&text=')[1]));return[j.minutes,j.kcal,j.start]}""")
    assert r[0] == 35 and 100 < r[1] < 400 and r[2].endswith('AM'), r
