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

@test('Build, follow a whole guided workout, log it')
def _(app):
    app.open(history()); app.js("()=>{S.goal='conditioning';S.format='intervals';S.minutes=20;generate(true)}")
    n = app.page.inner_text('#out .prepnote'); assert 'Warm up first' in n and 'cool down' in n, n
    app.click('[data-start]'); assert app.page.is_visible('#guide') and app.js("G.steps[0].name===current.single.blocks[0].moves[0].name"), 'it should open on the first move'
    assert run_guided(app), 'the workout never finished'
    app.click('#gDone'); assert app.page.is_visible('#lgSave')
    m = int(app.page.input_value('#lgMin')); assert 12 <= m <= 30, m
    app.click('#lgSave'); l = app.saved('ironflow-logs')[-1]
    assert len(app.saved('ironflow-logs')) == 13 and l['guided'] and l['minutes'] == m and 'cardio' not in l, l
    said = app.page.inner_text('#lgMsg'); assert 'Saved' in said or 'goal met' in said, said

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
    said = app.page.inner_text('#lgMsg'); assert 'did not save' not in said and 'Saved' in said, said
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

@test('Rating a pairing: Not for me stops it until allowed again')
def _(app):
    app.open(history()); app.js("""()=>{for(const k of ['kb','mace']){S.eq[k].on=true;S.eq[k].w=['10lb','20lb']}S.useSkills=false;S.level=2;let w;for(let i=0;i<200;i++){w=buildWorkout('conditioning',['kb','mace'],30,{format:'intervals'});if(w.blocks.some(b=>pairsIn(b).some(p=>p.v.k==='try')))break}current={single:w};keepBuilt();prefillLog(w);go('log')}""")
    a, b = app.js("[pendingLog.pairs[0].a,pendingLog.pairs[0].b]"); assert app.js("pendingLog.pairs[0].t") == 1, 'the one being tried should be asked about first'
    app.click('[data-pf="0:n"]'); app.reload(); app.js("go('log')"); assert app.js("pendingLog.pairs[0].r") == 'n', 'the rating was lost in a reload'
    app.click('#lgSave'); assert app.saved('ironflow-logs')[-1]['pairs'] == [{'a': a, 'b': b, 'r': 'n'}]
    P = "([a,b])=>{const f=k=>({eq:k.split(':')[0],name:k.split(':')[1]});return(pairOf(f(a),f(b))||{}).k}"
    assert app.js(P, [a, b]) == 'no'; app.js("()=>{go('build');document.getElementById('bs-set').open=document.getElementById('bsMore').open=true}")
    app.click('[data-pok]'); assert app.js(P, [a, b]) == 'try'; app.reload(); assert app.js(P, [a, b]) == 'try'

@test('Cardio logged before it was removed still shows and still counts')
def _(app):
    h = history(); h['ironflow-logs'][-1].update({'minutes': 35, 'cardio': [{'when': 'post', 'k': 'row', 'min': 10, 'style': 'steady', 'dist': 2000, 'du': 'm'}]})
    app.open(h, tab='log'); t = app.js("document.getElementById('v-log').textContent"); assert 'After: Row, steady, 10 min, 2000 m' in t and '35 min' in t, t[-600:]
    assert app.js("()=>Store.logs.reduce((a,l)=>a+cardioMin(l),0)") == 10 and app.saved('ironflow-logs')[-1]['cardio'][0]['k'] == 'row'

@test('The log asks only about pairings being tried')
def _(app):
    r = app.open(history()).js("""()=>{for(const k of ['kb','mace','club']){S.eq[k].on=true;S.eq[k].w=['10lb','20lb']}S.useSkills=false;S.level=2;const bad=[];let tried=0,approved=0;
      for(let i=0;i<60;i++)for(const f of ['intervals','tabata']){const w=buildWorkout('conditioning',['kb','mace','club'],30,{format:f});approved+=w.blocks.flatMap(pairsIn).filter(p=>p.v.k==='ok').length;prefillLog(w);
        pendingLog.pairs.forEach(p=>{tried++;if(!['mace:360','mace:10-to-2'].includes(p.a)&&!['mace:360','mace:10-to-2'].includes(p.b))bad.push(p.a+p.b)})}return[bad.length,tried,approved]}""")
    assert r[0] == 0 and r[1] > 5 and r[2] > 5, r

@test('Weight pasted from the Apple Health shortcut, body fat or not')
def _(app):
    app.open(history(), tab='recovery')
    for text, want in (('weight=217.6 lb\nbodyfat=28.1', '217.6'), ('weight=98.5 kg', '217.2'), ('weight=200', '200')):
        app.js("t=>fillFromHealth(parseHealth(t))", text); assert app.page.input_value('#ciBw') == want, (text, app.page.input_value('#ciBw'))
    app.js("()=>fillFromHealth(parseHealth('bodyfat=28'))"); assert "Couldn't find a weight" in app.page.inner_text('#ciPasteHint')
