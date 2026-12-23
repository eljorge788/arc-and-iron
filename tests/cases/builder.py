"""The workout builder: only your gear, the right length, limits respected."""
from harness import test, history

SWEEP = """(o)=>{const bad=[];S.useSkills=o.paths;S.limits=o.limits||[];S.setups[0].eq=S.eq;
  const own={kb:['16kg','24kg'],mace:['10lb','15lb'],club:['10lb']};for(const k in own){S.eq[k].on=true;S.eq[k].w=own[k].slice()}S.eq.bw.on=true;
  const sets=[['kb'],['mace'],['club'],['bw'],['kb','mace','club'],['kb','mace','club','bw']];let n=0;
  for(const lv of [1,2,3])for(const t in GOALS)for(const eqs of sets)for(const m of [10,20,30,45,60]){S.level=lv;const w=buildWorkout(t,eqs,m);n++;const id=[lv,t,eqs.join('+'),m].join(' ');
    const sum=w.blocks.reduce((a,b)=>a+b.min,0);if(Math.abs(sum-m)>1)bad.push(id+': '+sum+' min');
    if(!w.blocks.some(b=>!['Warm-up','Cool-down'].includes(b.kind)))bad.push(id+': no main work');
    w.blocks.forEach(b=>{const ms=(b.moves||[]).concat(b.flow?[{name:b.flow.name,eq:b.flow.eq,wt:b.wt}]:[]);
      ms.forEach(x=>{if(x.eq&&!eqs.includes(x.eq))bad.push(id+': uses '+x.eq);
        if(x.wt&&own[x.eq]&&!own[x.eq].includes(wP(x.wt,unitOf(x.eq)).key))bad.push(id+': weight not owned '+x.wt);
        if(x.eq&&!b.flow&&limitedName(x.name,x.eq))bad.push(id+': limited move '+x.name)});
      if(b.flow&&limitedFlow(b.flow))bad.push(id+': limited flow '+b.flow.name)});
    const st=guidedSteps(w);if(!st.length||st.some(s=>!s.name||(s.secs!=null&&!(s.secs>0))))bad.push(id+': bad guided step');
    try{workoutHTML(w,0);workoutText(w)}catch(e){bad.push(id+': '+e.message)}}
  return{n,bad}}"""

@test('360 workouts across every focus, gear mix, level and length')
def _(app):
    r = app.open().js(SWEEP, {'paths': False}); assert r['n'] == 360 and not r['bad'], r['bad'][:8]

@test('The same sweep building from skill paths')
def _(app):
    r = app.open(history()).js(SWEEP, {'paths': True}); assert not r['bad'], r['bad'][:8]

# written by hand, not read from the app's own rules, so a fault in those rules can't hide itself
NEVER = {'overhead': ['Overhead press', 'Snatch', 'Halo', '360', 'Offset press'], 'knee': ['Goblet squat', 'Reverse lunge', 'Mace front squat'],
         'ballistic': ['Two-hand swing', 'Clean', 'Snatch'], 'twist': ['Gravedigger', 'Uppercut', 'Figure 8'], 'hinge': ['Two-hand deadlift', 'Two-hand swing', 'Clean'],
         'floor': ['Turkish get-up', 'Plank', 'Push-up']}

@test('Movement limits are never broken')
def _(app):
    app.open(); seen = """(o)=>{const out=new Set();S.useSkills=false;S.level=3;S.limits=o;for(const k of ['kb','mace','club','bw']){S.eq[k].on=true;if(k!=='bw')S.eq[k].w=['10lb','20lb']}
      for(let i=0;i<25;i++)for(const t in GOALS)buildWorkout(t,['kb','mace','club','bw'],45).blocks.forEach(b=>{if(b.kind==='Warm-up'||b.kind==='Cool-down')return;(b.moves||[]).forEach(m=>out.add(m.name));if(b.flow)b.flow.steps.forEach(x=>out.add(x))});return[...out]}"""
    free = set(app.js(seen, []))
    for l, names in NEVER.items():
        assert free & set(names), f'{l}: the check has nothing to look for, fix the names'
        got = set(app.js(seen, [l])); bad = got & set(names)
        assert got and not bad, f'{l} is off limits but got {sorted(bad)}'

@test('Weekly plans build every week and keep the main lifts')
def _(app):
    r = app.open(history()).js("""()=>{S.pathLock=false;S.mode='week';S.goal='strength';S.planWeeks=6;generate(true);const p=planNorm(),bad=[];
      for(let k=0;k<6;k++)p.plan[k].days.forEach((d,i)=>{const w=ensureBuilt(k,i);if(w.stub||!w.blocks.length)bad.push(k+':'+i)});
      const main=k=>p.plan[k].days[0].blocks[planMain(p.plan[k].days[0],p.plan[k].days[0].type)].moves.map(m=>m.name).sort().join();
      return{bad,same:main(0)===main(1),light:p.plan[5].days[0].minutes<p.plan[0].days[0].minutes,up:upcoming(42).length}}""")
    assert not r['bad'] and r['same'] and r['light'] and r['up'] > 0, r

@test('Weight goes up after two good sessions and holds after a hard one')
def _(app):
    from harness import log
    def nxt(feel):
        h = history(); mv = {'name': 'Two-hand swing', 'eq': 'kb', 'wt': 16, 'unit': 'kg', 'feel': feel}
        h['ironflow-logs'] = [log(6, moves=[mv]), log(3, moves=[mv])]
        app.open(h); return app.js("()=>{S.eq.kb.w=['16kg','20kg'];const r=progPick('Two-hand swing','kb',false);return [wP(r.wt,'kg').key,r.dir]}")
    assert nxt('r') == ['20kg', 'up'], nxt('r')
    assert nxt('h')[0] == '16kg', nxt('h')

@test('Cardio parts add up, and sprints are never offered before')
def _(app):
    r = app.open().js("""()=>{const bad=[];for(const lv of [1,2,3]){S.level=lv;for(const w of ['pre','post'])for(const k in CARDIO)for(const m of cMins(k,w))for(const st in CSTYLE){
      const c=cNorm({k,min:m,style:st},w);if(!c){if(!(w==='pre'&&k==='sprint'))bad.push(k);continue}
      const ph=cardioPhases(c,w);if(ph.reduce((a,x)=>a+x.secs,0)!==c.min*60||ph.some(x=>!(x.secs>0)))bad.push([lv,w,k,m,st].join())}}
      if(cNorm({k:'sprint',min:10},'pre'))bad.push('sprint before');return bad}""")
    assert not r, r[:8]
