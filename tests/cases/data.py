"""Your data: nothing an update does may lose or rewrite saved history."""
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
