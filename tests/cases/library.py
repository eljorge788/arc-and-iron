"""Moves, flows, paths and programs: every item is complete and points at things that exist."""
from harness import test, history

@test('Every move and flow is on a skill path once, with muscles and a demo')
def _(app):
    r = app.open().js("""()=>{const bad=[],ids=new Set();
      const on=eq=>PATHS[eq].steps.concat(PATHS[eq].alts||[]).filter(s=>s.kind!=='basic').map(s=>s.m);
      X.concat(FLOWS).forEach(x=>{const n=on(x.eq).filter(m=>m===x.name).length;if(n!==1)bad.push(x.name+' on path '+n+' times')});
      X.forEach(x=>{if(!MUSCLE_MAP[x.eq+':'+x.name])bad.push('no muscles: '+x.name);if(!Demos.has(x.name,x.eq))bad.push('no demo: '+x.name)});
      FLOWS.forEach(f=>{if(!hasFlowAnim(f))bad.push('no flow demo: '+f.name)});
      Object.values(PATHS).forEach(P=>P.steps.forEach(s=>{if(ids.has(s.id))bad.push('double id '+s.id);ids.add(s.id)}));return bad}""")
    assert not r, r[:12]

@test('Skill step ids never change (they hold everyone\'s progress)')
def _(app):
    import json, os
    f = os.path.join(os.path.dirname(__file__), '..', 'step-ids.json'); want = json.load(open(f))
    have = set(app.open().js("()=>Object.values(PATHS).flatMap(P=>P.steps.concat(P.alts||[]).map(s=>s.id))"))
    gone = [i for i in want if i not in have]; assert not gone, f'missing: {gone[:8]}'

@test('Every day of every program builds')
def _(app):
    r = app.open(history()).js("""()=>{S.pathLock=false;S.useSkills=false;Object.keys(EQ).forEach(k=>{S.eq[k].on=true;if(!EQ[k].bw&&!S.eq[k].w.length)S.eq[k].w=['16kg']});const bad=[];
      PROGRAMS.forEach(p=>{for(let w=1;w<=p.weeks;w++)for(let d=1;d<=p.days;d++){const s=p.day(w,d),x=buildWorkout(s.type,progEqs(p,s),s.min,{flow:s.flow,format:s.format,force:s.force,reps:s.reps});
        if(!x.blocks.some(b=>!['Warm-up','Cool-down'].includes(b.kind)))bad.push(p.id+' w'+w+'d'+d+' has no main work');
        if(s.flow&&!FLOWS.some(f=>f.name===s.flow))bad.push(p.id+' unknown flow '+s.flow)}});return bad}""")
    assert not r, r[:8]

@test('Help guide and tour point at things that exist')
def _(app):
    # sections that only show once there is something in them
    later = {'Add to Calendar'}
    r = app.open(history()).js("()=>IronTour._guide().flatMap(g=>g.items).concat(IronTour._steps()).filter(i=>i.sel&&!document.querySelector(i.sel)).map(i=>i.t)")
    assert not set(r) - later, r

@test('Six programs are offered, and a retired one can still be finished')
def _(app):
    from harness import ms, day
    h = history(); done = {f'w{w}d{d}': ms(day(20)) for w in range(1, 5) for d in range(1, 4)}; del done['w4d3']
    h['ironflow-state']['programs'] = [{'id': 'bell-club', 'start': ms(day(28)), 'done': done, 'days': ['Mon', 'Wed', 'Fri']}]; h['ironflow-state']['progDone'] = [{'id': 'bell-mace', 'start': 1, 'end': ms(day(60)), 'done': {}, 'days': []}]
    app.open(h, tab='programs'); app.js("()=>document.querySelectorAll('details').forEach(d=>d.open=true)")
    offered = app.js("[...document.querySelectorAll('#progs [data-pf^=\"p-\"]')].map(e=>e.dataset.pf)"); assert offered == ['p-mace-found', 'p-club-found', 'p-swing', 'p-bw-found', 'p-arsenal', 'p-hybrid'], offered
    assert 'no longer offered' in app.page.inner_text('#progCur') and not app.js("!!document.querySelector('[data-ps=bell-mace]')") and 'Bell & Mace' in app.page.inner_text('#progs')
    app.js("()=>{S.eq.club.on=true;S.eq.club.w=['10lb'];openProgramDay(PROGRAMS.find(p=>p.id==='bell-club'),4,3);prefillLog(current.single);go('log')}"); app.click('#lgSave')
    s = app.saved('ironflow-state'); assert s['programs'] == [] and s['progDone'][0]['id'] == 'bell-club' and s['ach']['prog-bell-club'], s['progDone']
