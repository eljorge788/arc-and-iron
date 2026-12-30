"""Your data: nothing an update does may lose or rewrite saved history."""
import json
from harness import test, history, first_version

@test('Long-time data survives opening and reopening')
def _(app):
    h = history(); app.open(h, tab='continue')
    for _i in range(2):
        assert app.saved('ironflow-logs') == h['ironflow-logs'], 'the log changed'
        assert app.saved('ironflow-checks') == h['ironflow-checks'], 'check-ins changed'
        st = app.saved('ironflow-state')
        for k in ('path', 'ach', 'goal'):
            for x, v in h['ironflow-state'][k].items(): assert st[k].get(x) == v, f'{k}.{x} lost'
        assert st['programs'][0]['done'] == h['ironflow-state']['programs'][0]['done'], 'program progress lost'
        app.reload()

@test('Nothing is written before saved data has been read (the November wipe)')
def _(app):
    app.open(history(), extra=""";{const s=Storage.prototype.setItem;window.__early=[];Storage.prototype.setItem=function(k,v){
      if(/^ironflow-(state|logs|checks)$/.test(k)){let l=false;try{l=Store.loaded}catch(e){}if(!l)window.__early.push(k)}return s.call(this,k,v)}}""")
    assert app.js('window.__early') == [], app.js('window.__early')
    assert app.js("()=>{const k='ironflow-state',b=localStorage.getItem(k);Store.loaded=false;Store.state={skills:{}};Store.saveState();Store.saveLocal();const same=localStorage.getItem(k)===b;Store.loaded=true;return same}"), 'saving is not blocked before loading'

@test('Data from the first versions still opens')
def _(app):
    app.open(first_version(), tab='continue')
    r = app.js("""()=>{const p=planNorm();return{w:S.eq.kb.w,setups:S.setups.length,prog:progList().map(x=>[x.id,Object.keys(x.done)]),
      plan:p&&p.plan[0].days.length,done:p&&Object.keys(p.done),logs:Store.logs.length,last:!!lastFor('Prayer switch','mace')}}""")
    assert r['w'] == ['16kg', '24kg'] and r['setups'] == 1, r
    assert r['prog'] == [['mace-found', ['w1d1']]], r
    assert r['plan'] == 2 and r['done'] == ['1:Mon'] and r['logs'] == 1, r
    assert r['last'], 'history of a renamed move was lost'

@test('One damaged entry does not take the rest of the data with it')
def _(app):
    h = history()
    for bad, good in (('ironflow-state', 'ironflow-logs'), ('ironflow-checks', 'ironflow-logs'), ('ironflow-logs', 'ironflow-state')):
        s = dict(h); s[bad] = '{"broken":'; app.open(s, tab='log')
        app.js('()=>{Store.saveLocal()}')
        kept = app.saved(good)
        if good == 'ironflow-logs': assert len(kept) == len(h[good]), f'{bad} damaged: the log went from {len(h[good])} to {len(kept)} workouts'
        else: assert 'kb:two-hand-swing' in kept.get('path', {}), f'{bad} damaged: skill steps lost'
        assert app.js("k=>Object.keys(localStorage).some(x=>x.startsWith(k+'-damaged'))", bad), f'{bad}: the damaged copy was not kept'

@test('A save that fails says so and keeps the form')
def _(app):
    app.open(history(), tab='log')
    app.js("()=>{const s=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='ironflow-logs')throw new DOMException('full','QuotaExceededError');return s.call(this,k,v)}}")
    app.page.fill('#lgMin', '25'); app.page.fill('#lgNotes', 'keep me'); app.click('#lgSave')
    m = app.page.inner_text('#lgMsg')
    assert 'Saved' not in m, f'it claimed: {m}'
    assert app.page.input_value('#lgNotes') == 'keep me', 'the form was cleared'
    assert app.js('Store.logs.length') == 12, 'the unsaved workout shows in history'

@test('Backup file restores everything on a new phone')
def _(app):
    h = history(); app.open(h); b = app.js('JSON.stringify(bkData())')
    app.open({}); app.page.set_input_files('#bkFile', {'name': 'b.json', 'mimeType': 'application/json', 'buffer': b.encode()}); app.settle(400)
    assert app.saved('ironflow-logs') == h['ironflow-logs'] and app.saved('ironflow-checks') == h['ironflow-checks']
    assert app.saved('ironflow-state')['path'] == h['ironflow-state']['path']
    app.page.set_input_files('#bkFile', {'name': 'b.json', 'mimeType': 'application/json', 'buffer': b.encode()}); app.settle(400)
    assert len(app.saved('ironflow-logs')) == 12, 'restoring twice doubled the log'

@test('A wrong or broken backup file changes nothing')
def _(app):
    app.open(history()); before = app.js("localStorage.getItem('ironflow-logs')")
    for body in ('not json', '{"app":"other","logs":[]}'):
        app.page.set_input_files('#bkFile', {'name': 'x.json', 'mimeType': 'application/json', 'buffer': body.encode()}); app.settle(300)
        assert 'not an Arc & Iron backup' in app.page.text_content('#bkMsg')
    assert app.js("localStorage.getItem('ironflow-logs')") == before

@test('Daily copy on the phone is made and can be rolled back')
def _(app):
    app.open(history()); app.page.wait_for_timeout(150)
    assert len(app.js('IronBackup.list()')) == 1
    app.js("()=>{localStorage.setItem('ironflow-logs','[]')}")
    with app.page.expect_navigation(): app.js("()=>{IronBackup.restore('2026-12-23')}")
    app.settle(); assert len(app.saved('ironflow-logs')) == 12

@test('Deleting a workout removes only that one')
def _(app):
    app.open(history(), tab='log'); app.js("()=>Store.remove('log','l5-0')")
    ids = [l['id'] for l in app.saved('ironflow-logs')]; assert len(ids) == 11 and 'l5-0' not in ids

@test('Damaged settings are set aside and Continue says how to roll back')
def _(app):
    s = history(); s['ironflow'] = '{"eq":'; app.open(s, tab='continue')
    assert app.saved('ironflow-logs') == s['ironflow-logs'] and app.js("localStorage.getItem('ironflow-damaged')") == '{"eq":'
    assert app.page.is_visible('#damNote'); app.click('#damOk'); app.reload(); assert not app.page.is_visible('#damNote')

def _load(app, d):
    app.page.set_input_files('#bkFile', {'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(d).encode()}); app.settle(400)

@test('An old backup file never overwrites newer progress or settings')
def _(app):
    app.open(history()); old = json.loads(app.js('JSON.stringify(bkData())')); app.close()
    now = history(); st = now['ironflow-state']
    st['path']['kb:goblet-squat'] = 5; del st['path']['kb:basic:rack']               # one step learned since, one missing here
    st['programs'][0]['done']['w1d3'] = 7; st['goal'] = {'n': 4, 'unit': 'days', 'hist': [{'from': '2026-12-21', 'n': 4, 'unit': 'days'}]}
    now['ironflow'].update(minutes=45, myFlows=[{'id': 'mf2', 'name': 'New one', 'eq': 'kb', 'sw': 'none', 'steps': ['Two-hand swing', 'Goblet squat'], 'doses': []}])
    old['settings'].update(minutes=20, myFlows=[{'id': 'mf1', 'name': 'Old one', 'eq': 'kb', 'sw': 'none', 'steps': ['Two-hand swing', 'Halo'], 'doses': []}])
    old['logs'].append(dict(old['logs'][0], id='only-in-file')); old['state']['ach']['pr-1'] = 9
    app.open(now); _load(app, old); s, S = app.saved('ironflow-state'), app.saved('ironflow')
    assert 'kb:goblet-squat' in s['path'] and 'kb:basic:rack' in s['path'], s['path']
    assert set(s['programs'][0]['done']) == {'w1d1', 'w1d2', 'w1d3'} and len(s['programs']) == 1, s['programs']
    assert s['goal']['n'] == 4 and s['ach']['pr-1'] == 9 and S['minutes'] == 45, (s['goal'], S['minutes'])
    assert sorted(f['name'] for f in S['myFlows']) == ['New one', 'Old one'] and len(app.saved('ironflow-logs')) == 13
    assert 'were kept' in app.page.text_content('#bkMsg')

@test('An old backup file does not restart a program finished since')
def _(app):
    app.open(history()); old = json.loads(app.js('JSON.stringify(bkData())')); app.close()
    now = history(); p = now['ironflow-state']['programs'].pop(); now['ironflow-state']['progDone'] = [dict(p, end=p['start'] + 9)]
    app.open(now); _load(app, old); s = app.saved('ironflow-state'); assert s['programs'] == [] and len(s['progDone']) == 1, s['programs']

@test('A new phone takes settings and progress from the file')
def _(app):
    h = history(); h['ironflow']['minutes'] = 55; app.open(h); d = json.loads(app.js('JSON.stringify(bkData())'))
    app.open({}); _load(app, d); assert app.saved('ironflow')['minutes'] == 55 and app.saved('ironflow-state')['goal']['n'] == 2
    app.reload(); assert app.saved('ironflow')['minutes'] == 55 and len(app.saved('ironflow-state')['programs']) == 1

@test('Any refused save shows a red bar until it works')
def _(app):
    app.open(history()); app.js("()=>{window.__s=Storage.prototype.setItem;Storage.prototype.setItem=function(k){throw new DOMException('full','QuotaExceededError')}}")
    app.js("setStep('kb:goblet-squat',true)"); assert app.page.is_visible('.sf-bar') and 'NOT saved' in app.page.inner_text('.sf-bar')
    app.js('()=>{Storage.prototype.setItem=window.__s}'); app.click('[data-safe=retry]')
    assert not app.page.is_visible('.sf-bar') and 'kb:goblet-squat' in app.saved('ironflow-state')['path']

@test('A plan, saved workouts and a half-done workout from before 1.4.0 lose only the warm-up, cool-down and cardio')
def _(app):
    warm = {'kind': 'Warm-up', 'title': 'Warm-up', 'min': 5, 'fmt': '', 'moves': [{'name': 'Hip circles', 'dose': '30 s'}]}
    cool = {'kind': 'Cool-down', 'title': 'Cool-down', 'min': 3, 'fmt': '', 'moves': [{'name': 'Thread the needle', 'dose': '45 s'}]}
    app.open(history()); new = app.js("()=>JSON.parse(JSON.stringify(buildWorkout('conditioning',['kb'],22,{format:'intervals'})))")
    def old(i, **k): return {**new, 'id': i, 'minutes': 30, 'blocks': [warm, *new['blocks'], cool], 'cardio': {'pre': {'k': 'row', 'min': 5, 'style': 'easy'}}, **k}
    ref = lambda d, w: {'weekRef': {'id': 'p1', 'day': d, 'wk': w}, 'day': d}
    stub = lambda d, w: {**ref(d, w), 'type': 'conditioning', 'eqs': ['kb'], 'minutes': 30, 'stub': 1, 'fullMin': 30}
    h = history(); st = h['ironflow-state']
    st['week'] = {'id': 'p1', 'created': new['built'], 'goal': 'mixed', 'weeks': 2, 'phases': ['learn', 'build'], 'done': {'1:Mon': new['built']}, 'skip': {},
                  'plan': [{'days': [old('a', **ref('Mon', 1)), old('b', **ref('Wed', 1))]}, {'days': [stub('Mon', 2), stub('Wed', 2)]}]}
    st['saved'] = [old('c'), old('d', tweak={'base': old('e'), 'min': 30, 'eqs': ['kb'], 'type': 'conditioning'})]; st['lastBuilt'] = old('c')
    h['ironflow-resume'] = {'w': old('f'), 'i': 9, 'left': 10, 'elapsed': 400, 'total': 40, 'name': 'x', 'ts': new['built']}
    look = """()=>{const p=planNorm(),d=[...p.plan[0].days,...savedList()],T=savedList()[1].tweak;return{kinds:[...d,T.base].map(w=>w.blocks.map(b=>b.kind).join()),mins:[...d,T.base].map(w=>w.minutes),t:T.min,
      stubs:p.plan[1].days.map(x=>[x.stub,x.minutes,x.fullMin]),done:Object.keys(p.done),r:[readResume().w.blocks.map(b=>b.kind).join(),readResume().i],extra:[...d].some(w=>w.cardio)}}"""
    app.open(h); r = app.js(look); want = ','.join(b['kind'] for b in new['blocks'])
    assert r['kinds'] == [want] * 5 and r['mins'] == [22] * 5 and r['t'] == 22 and not r['extra'], r
    assert r['stubs'] == [[1, 22, 22]] * 2 and r['done'] == ['1:Mon'] and r['r'] == [want, 0], r
    app.js("Store.saveState()"); app.reload(); assert app.js(look) == r, 'a second open took more minutes off'
    app.js("go('continue')"); app.click('[data-c=resume]'); assert app.js("G.i===0&&G.w.blocks.length") == len(new['blocks'])
    assert app.js("ensureBuilt(1,0).minutes") == 22

OLD_BODY = {'waist': 38, 'bf': 28.1, 'muscle': 150, 'skm': 40, 'visc': 11, 'water': 50, 'bmr': 1900, 'meas': {'arm': 15, 'chest': 44}}

@test('Body readings and profile from before 1.5.0 stay saved, even though nothing shows them')
def _(app):
    h = history(); prof = {'sex': 'm', 'age': 45, 'ageAt': 1, 'hIn': 71, 'hUnit': 'imp', 'wUnit': 'lb', 'goalLb': 180, 'act': 'mod', 'goalBf': 20}
    h['ironflow']['profile'] = prof; h['ironflow-checks'][0].update(OLD_BODY)
    app.open(h, tab='progress'); app.js("()=>document.querySelectorAll('details').forEach(d=>d.open=true)")
    t = app.page.inner_text('#ps-body'); assert '190 lb' in t and '180 lb' in t and not any(x in t for x in ('BMI', '28.1', 'NaN', 'undefined')), t
    app.js("()=>{const g=document.getElementById('pfGoal');g.value='175';g.onchange()}"); app.js("go('recovery')"); app.page.fill('#ciBw', '189'); app.click('#ciSave')
    p = app.saved('ironflow')['profile']; assert p == {**prof, 'goalLb': 175}, p
    c = app.saved('ironflow-checks'); assert len(c) == 2 and all(c[0][k] == v for k, v in OLD_BODY.items()), c
    assert app.js("JSON.stringify(bkData()).includes('\"bf\":28.1')"), 'missing from the backup file'
    app.js("()=>{go('progress');document.querySelectorAll('details').forEach(d=>d.open=true)}"); app.click('[data-bwdel=c1]'); app.click('[data-bwdel=c1]'); app.settle(200)
    c = app.saved('ironflow-checks'); a = next(x for x in c if x['id'] == 'c1'); assert 'bodyweight' not in a and a['bf'] == 28.1 and a['meas']['arm'] == 15, a

@test('Badges earned before the cut to 16 are kept')
def _(app):
    h = history(); st = h['ironflow-state']; old = {'w-1': 1764000000000, 'h-10': 1764100000000, 'path-kb': 1764200000000, 'plan-1': 1764300000000, 'pl-kb-0': 1764400000000, 'pl-kb-1': 1764500000000, 'prog-bell-club': 1764600000000, 'prog-mace-found': 1764700000000, 'rest-flow': 1764800000000}
    st['ach'] = dict(old); app.open(h, tab='progress'); app.js("()=>document.querySelectorAll('details').forEach(d=>d.open=true)")
    now = app.saved('ironflow-state')['ach']; assert all(now[k] == v for k, v in old.items()), now
    assert app.js("document.querySelectorAll('#ach [data-ach]').length") == 16
    t = lambda k: app.page.inner_text(f'[data-ach="{k}"]')
    assert 'Kettlebell: Beginner' in t('tool-kb') and 'Intermediate: ' in t('tool-kb') and 'Programs finished: 2' in t('progs') and 'Bell & Club' in t('progs') and 'Earned' in t('rest-flow')
    e = app.page.inner_text('#achOld'); assert 'Earned earlier (4)' in e and all(x in e for x in ('First session', '10 hours', 'Full week', 'original')), e
    lab = app.page.inner_text('#psS-ach'); assert lab == app.page.inner_text('#achSum').replace('.', '').strip(), lab

PILE = [{'w': 5, 'n': 2}, {'w': 10, 'n': 1}]
def plated(app):
    """Home with a plate-loaded mace on a shared set, and a plate-loaded bell with its own plates"""
    app.open(history(), tab='build'); app.js("""p=>{const h=activeSetup();h.name='Home';h.plates=[{id:'pA',name:'Garage plates',u:'lb',p}];
      Object.assign(S.eq.mace,{on:true,w:[],both:[],adj:[{id:'m1',type:'plate',speed:'slow',name:'Adex',base:'10lb',pset:'pA',own:{p:[]},hide:[]}]});
      Object.assign(S.eq.kb,{on:true,w:['20lb'],both:[],adj:[{id:'k1',type:'plate',speed:'slow',name:'',base:'10lb',pset:'own',own:{p:[{w:2.5,n:2}]},hide:[]}]});linkSetups();save();renderRack()}""", PILE)
    app.js("()=>document.querySelectorAll('#bs-gear,#gearBox,#bs-eq').forEach(d=>d.open=true)")
MACE = ['10lb', '15lb', '20lb', '25lb', '30lb']

@test('A new setup brings the plate sets along, and changing it leaves the first one alone')
def _(app):
    plated(app); assert app.js("S.eq.mace.adj[0].w") == MACE
    app.js("()=>{activeSetup().plates.push({id:'pB',name:'Not in use yet',u:'kg',p:[{w:2,n:2}]});save()}")
    app.js("newSetup()"); assert app.js("activeSetup().plates.map(x=>x.name)") == ['Garage plates', 'Not in use yet'], 'every set comes along, used or not'
    assert app.js("S.setups.length") == 2 and app.js("S.eq.mace.adj[0].w") == MACE, app.js("S.eq.mace.adj[0].w")
    app.js("()=>{activeSetup().plates[0].p=[];linkSetups();save()}"); app.reload()
    assert app.js("S.setups[0].plates[0].p") == PILE and app.js("S.setups[0].eq.mace.adj[0].w") == MACE

@test('A setup that lost its plate sets before 1.9.0 gets them back; plates typed in since are kept')
def _(app):
    plated(app); app.js("()=>{for(const id of ['s2','s3']){const e=JSON.parse(JSON.stringify(S.eq));e.mace.w=[];e.mace.adj[0].w=[];if(id==='s3')e.mace.adj[0].own={p:[{w:3,n:1}]};S.setups.push({id,name:id,eq:e,plates:[]})}S.active='s2';save()}")
    app.reload(); assert app.js("S.setups[1].eq.mace.adj[0].w") == MACE and app.js("S.setups[1].plates[0].name") == 'Garage plates'
    assert app.js("S.setups[2].eq.mace.adj[0].w") == ['10lb', '13lb'] and app.js("S.setups[2].plates.length") == 0

@test('Plates from lists the plates in other setups, and picking one copies it in')
def _(app):
    plated(app); assert not app.page.locator('#rack optgroup').count(), 'one setup: nothing to offer'
    app.js("()=>{const e=JSON.parse(JSON.stringify(S.eq));for(const k in e)Object.assign(e[k],{on:false,w:[],adj:[],both:[]});Object.assign(e.club,{on:true,adj:[{id:'c1',type:'plate',speed:'slow',base:'8lb',pset:'own',own:{p:[]},hide:[]}]});S.setups.push({id:'s2',name:'Church gym',eq:e,plates:[]});S.active='s2';linkSetups();save();renderRack()}")
    got = app.js("()=>[...document.querySelectorAll('#rack optgroup')].map(g=>[g.label,[...g.children].map(o=>o.textContent.split(':')[0])])"); assert got == [['From Home', ['Garage plates', 'Adjustable kettlebell plates']]], got
    app.js("()=>{let e=document.querySelector('#rack [data-ap]');while(e){if(e.tagName==='DETAILS')e.open=true;e=e.parentElement}}")
    app.page.select_option('#rack [data-ap]', 'from:' + app.js("S.setups[0].id") + ':pA')
    app.js("()=>{activeSetup().plates[0].p[0].n=9}"); assert app.js("S.setups[0].plates[0].p") == PILE, 'the copy is tied to the original'
    app.js("()=>{activeSetup().plates[0].p[0].n=2;linkSetups();save()}"); app.reload()
    assert app.js("S.eq.club.adj[0].w") == ['8lb', '13lb', '18lb', '23lb', '28lb'] and app.js("activeSetup().plates.map(x=>x.name)") == ['Garage plates']
    assert app.js("()=>[...document.querySelectorAll('#rack optgroup option')].map(o=>o.textContent.split(':')[0])") == ['Adjustable kettlebell plates'], 'a copied set should not be offered again'
    app.js("()=>{activeSetup().plates[0].p=[{w:1,n:1}];linkSetups();save()}"); assert app.js("S.setups[0].plates[0].p") == PILE, 'the copy changed the original'

@test('Turning off a fixed weight for today leaves the same weight on the adjustable, and the other way around')
def _(app):
    app.open(history(), tab='build'); app.js("""()=>{for(const k in S.eq)S.eq[k].on=false;Object.assign(S.eq.mace,{on:true,w:['10lb','15lb','20lb'],both:['10lb','20lb'],adj:[{id:'m1',type:'sel',speed:'quick',name:'Adex',w:['10lb','15lb','20lb']}]});
      S.mode='single';S.useSkills=false;S.level=2;save();renderRack();document.querySelectorAll('#v-build details').forEach(d=>d.open=true)}""")
    on = "()=>[...document.querySelectorAll('[data-tw]')].filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.tw.slice(5))"
    use = "()=>['10lb','15lb','20lb'].map(w=>{const a=adjFor('mace',w);return effEq('mace').w.includes(w)?(a?a.name:'fixed'):'none'})"
    assert len(app.js(on)) == 5 and app.js(use) == ['fixed', 'Adex', 'fixed']
    app.click('[data-tw="mace:f|10lb"]'); app.click('[data-tw="mace:f|20lb"]')
    assert app.js(on) == ['m1|10lb', 'm1|15lb', 'm1|20lb'] and app.js(use) == ['Adex'] * 3, (app.js(on), app.js(use))
    app.reload(); assert app.js(use) == ['Adex'] * 3
    app.js("()=>{S.goal='strength';generate(true)}"); t = app.js("()=>JSON.stringify(needList(current.single))"); assert 'Adex' in t and 'Fixed' not in t, t
    app.js("()=>{document.querySelectorAll('#v-build details').forEach(d=>d.open=true)}"); app.click('#todayReset'); app.click('[data-tw="mace:m1|20lb"]')
    assert app.js(use) == ['fixed', 'Adex', 'fixed'] and 'm1|20lb' not in app.js(on) and 'f|20lb' in app.js(on)
    app.click('[data-tw="mace:m1|20lb"]'); assert len(app.js(on)) == 5
    for x in ('f|10lb', 'f|20lb', 'm1|10lb', 'm1|15lb', 'm1|20lb'): app.click(f'[data-tw="mace:{x}"]')
    assert not app.js("effEq('mace').on") and app.js("S.eq.mace.on"), 'turning off the last one turns the mace off for today only'
    app.js("()=>{S.today={date:new Date().toLocaleDateString('en-CA'),setup:S.active,off:[],offW:{mace:['20lb']}};save();renderRack()}")
    assert app.js(use) == ['fixed', 'Adex', 'none'], 'a choice saved before the update'
    app.js("document.querySelectorAll('#v-build details').forEach(d=>d.open=true)"); app.click('[data-tw="mace:m1|20lb"]'); assert app.js(use) == ['fixed', 'Adex', 'Adex']

@test('With two adjustables, turning a weight off on one leaves it on the other and stops the pair')
def _(app):
    app.open(history(), tab='build'); app.js("()=>{for(const k in S.eq)S.eq[k].on=false;Object.assign(S.eq.kb,{on:true,pair:false,w:['20lb','30lb'],both:[],adj:[{id:'a1',type:'sel',speed:'quick',name:'One',w:['20lb','30lb']},{id:'a2',type:'sel',speed:'quick',name:'Two',w:['20lb']}]});S.mode='single';save();renderRack();document.querySelectorAll('#v-build details').forEach(d=>d.open=true)}")
    look = "()=>[adjItems('kb').map(a=>a.name+':'+a.w.join()),adjFor('kb','20lb').name,hasPair('kb')]"
    assert app.js(look) == [['One:20lb,30lb', 'Two:20lb'], 'One', True], app.js(look)
    app.click('[data-tw="kb:a1|20lb"]'); assert app.js(look) == [['One:30lb', 'Two:20lb'], 'Two', False], app.js(look)

# Plate plan: loads the workout, then follows guided mode's written instructions plate by plate and checks every set
PLAN = r"""()=>{
  window.plW=(wts,pile,load,bal)=>{activeSetup().plates[0].p=pile;const a=S.eq.mace.adj[0];a.load=load;a.bal=!!bal;linkSetups();save();
    return {id:'t',type:'strength',minutes:20,blocks:wts.map((wt,i)=>({title:'Part '+(i+1),kind:'Strength',sets:2,reps:5,moves:[{name:'Mace front squat',eq:'mace',wt,piece:'m1',dose:'5 reps'}]}))}};
  const N={no:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8};
  window.plRead=(steps,from,on)=>{on=Object.assign({},on);const bad=[],lines=[];let moved=0;
    steps.slice(from).forEach(s=>{(s.adjPl||[]).forEach(p=>p.lines.forEach(l=>{lines.push(l);const sg=/^Take off/.test(l)?-1:1,load=/^Load|^Use it empty/.test(l);if(load)on={};
        for(const m of l.matchAll(/(\w+) ([\d.]+) lb plate/g)){on[m[2]]=(on[m[2]]||0)+sg*N[m[1]];if(!load)moved+=N[m[1]];if(on[m[2]]<0)bad.push('took off a plate that is not on: '+l)}}));
      if(!s.rest&&!s.prep&&s.eq==='mace'){const t=10+Object.entries(on).reduce((x,[w,n])=>x+w*n,0),want=parseFloat(s.wt);if(Math.abs(t-want)>.01)bad.push(s.wt+' set has '+t+' on it')}});
    return{on,bad,lines,moved}}}"""

@test('Plate changes are planned over the whole workout, for Fewest and Smallest plates')
def _(app):
    plated(app); app.js(PLAN)
    run = "([w,p,l,b])=>{const x=plW(w,p,l,b),r=plRead(guidedSteps(x),0,{});r.start=plateNeed(x).start['mace|m1'];r.out=plateNeed(x).piles.map(y=>y.txt);return r}"
    p = [{'w': 10, 'n': 1}, {'w': 5, 'n': 2}, {'w': 2.5, 'n': 4}]
    r = app.js(run, [['20lb', '15lb'], p, 'few', False]); assert not r['bad'], r
    assert r['start'] == 'two 5 lb plates' and r['lines'] == ['Load two 5 lb plates', 'Take off one 5 lb plate'] and r['out'] == ['2 × 5 lb'], r
    r = app.js(run, [['20lb'], p, 'few', False]); assert r['start'] == 'one 10 lb plate', r   # nothing to change: just the fewest
    r = app.js(run, [['20lb', '15lb'], p, 'small', False]); assert not r['bad'] and r['moved'] == 2 and '5 lb' not in r['start'].replace('2.5 lb', ''), r
    r = app.js(run, [['30lb', '25lb', '20lb', '15lb'], p, 'small', False]); assert not r['bad'] and r['moved'] == 4, r   # the least there is with no 10 lb plate
    assert '10 lb' not in ' '.join(r['lines']), 'a bigger plate than the workout needs'
    r = app.js(run, [['30lb', '20lb'], [{'w': 10, 'n': 2}, {'w': 5, 'n': 4}], 'few', True]); assert not r['bad'] and r['moved'] == 2, r

@test('Two pieces on one pile: every set can be loaded, and the pile is never overdrawn')
def _(app):
    plated(app); r = app.js("""p=>{const h=activeSetup();h.plates[0].p=p;Object.assign(S.eq.kb,{w:[],both:[]});Object.assign(S.eq.kb.adj[0],{pset:'pA',name:'Bell',load:'small',w:[]});linkSetups();
      const mk=(m,k)=>({title:m+k,kind:'Strength',sets:3,reps:5,moves:[{name:'Mace front squat',eq:'mace',wt:m,piece:'m1'},{name:'Goblet squat',eq:'kb',wt:k,piece:'k1'}]});
      const w={type:'strength',minutes:20,blocks:[mk('20lb','15lb'),mk('15lb','20lb'),mk('25lb','15lb')]},ev=[],bad=[];
      guidedSteps(w).forEach(s=>{for(const k in s.plOn)s.plOn[k].c.forEach((v,i)=>{const t=Object.values(s.plOn).reduce((a,x)=>a+x.c[i],0);if(t>p[i].n)bad.push('overdrawn')});
        if(!s.rest&&!s.prep){const x=s.plOn[s.eq==='mace'?'mace|m1':'kb|k1'];if(!x||x.key!==s.wt)bad.push(s.name+' '+s.wt+' has '+(x&&x.key))}});
      return[bad,guidedSteps(w).filter(s=>s.adjPl).length]}""", [{'w': 10, 'n': 1}, {'w': 5, 'n': 3}, {'w': 2.5, 'n': 2}])
    assert r[0] == [] and r[1] == 6, r   # one change per piece per part: nothing taken off a piece still in use

@test('Changing a weight in the middle of a workout keeps the plate steps true to what is on the piece')
def _(app):
    p = [{'w': 10, 'n': 1}, {'w': 5, 'n': 2}, {'w': 2.5, 'n': 4}]
    for load in ('few', 'small'):
        for where in ('set', 'ready'):
            for d in ('1', '-1'):
                plated(app); app.js(PLAN); app.js("([p,l])=>startGuided(plW(['20lb','15lb','25lb','20lb'],p,l),0)", [p, load])
                app.js("w=>{G.i=G.steps.findIndex(s=>s.bi===1&&(w==='set'?!s.rest&&!s.prep:s.prep));const seen=G.steps.slice(0,G.i+(w==='set'?1:0));window.ON=plRead(seen,0,{}).on;gDraw()}", where)
                assert app.page.locator('#guide [data-gw]').count(), (where, 'no weight buttons')
                app.js("d=>{const b=[...document.querySelectorAll('#guide [data-gw]')].find(x=>x.dataset.gw.split(':')[2]===d);b.click()}", d)
                r = app.js("()=>Object.assign(plRead(G.steps,G.i,window.ON),{wt:G.w.blocks[1].moves[0].wt,name:G.steps[G.i].name})")
                assert r['wt'] != '15lb' and not r['bad'] and len(r['lines']) > 1, (load, where, d, r)
                assert not any(l.startswith('Load') for l in r['lines']), ('forgot what was already on it', r['lines'])
                app.js("()=>snapGuided()"); app.reload(); s = app.js(PLAN) or app.js("()=>{const r=readResume();startGuided(r.w,0,r);return plRead(G.steps,G.i,window.ON||{}).lines}")
                assert s == r['lines'], ('after a reload', s, r['lines'])

@test('Starting part way into a workout says what to load, not what to take off')
def _(app):
    plated(app); app.js(PLAN); p = [{'w': 10, 'n': 1}, {'w': 5, 'n': 2}, {'w': 2.5, 'n': 4}]
    r = app.js("p=>{const w=plW(['20lb','15lb','25lb'],p,'few');startGuided(w,1,null,true);const a=plRead(G.steps,G.i,{});startGuided(w,0);return[a,plRead(G.steps,0,{}),w.plAt||null]}", p)
    assert r[0]['lines'][0].startswith('Load ') and not r[0]['bad'] and not r[1]['bad'] and r[2] is None, r
