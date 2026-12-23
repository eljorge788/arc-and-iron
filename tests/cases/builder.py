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

GEAR = "S.level=1;for(const k of ['kb','mace','club']){S.eq[k].on=true;S.eq[k].w=['10lb','20lb']}"

@test('A week of only pressing: the next workouts bring in a real pull')
def _(app):
    from harness import log
    h = history(); mv = [{'name': n, 'eq': 'kb', 'wt': 16, 'unit': 'kg'} for n in ('Overhead press', 'Push press', 'Clean & press', 'Goblet squat', 'Two-hand deadlift')]
    h['ironflow-logs'] = [log(n, moves=mv, muscles={}) for n in (5, 3, 1)]
    rows = ['Pullover', 'Bent-over row', 'Gorilla row', 'High pull', 'Offset bent-over row']      # by hand, not from the app's own sorting
    app.open(h); r = app.js("(rows)=>{" + GEAR + """S.useSkills=false;S.level=2;let hit=0,said=0;for(let i=0;i<30;i++){const w=buildWorkout('strength',['kb','mace','club'],30);
      const got=w.blocks.some(b=>(b.moves||[]).some(m=>rows.includes(m.name)));hit+=got;if(/pulling/i.test(balNote(w))){said++;if(!got)return 'claimed a pull that is not there'}}return[hit,said]}""", rows)
    assert r[0] == 30 and r[1] == 30, r
    off = app.js("(rows)=>{S.balance=false;let hit=0;for(let i=0;i<30;i++){const w=buildWorkout('strength',['kb','mace','club'],30);if(w.bal)return -1;hit+=w.blocks.some(b=>(b.moves||[]).some(m=>rows.includes(m.name)))}return hit}", rows)
    assert 0 <= off < 25, f'turning it off changed nothing ({off})'

@test('With only the Basics done, workouts still include a press and a row')
def _(app):
    r = app.open().js("()=>{" + GEAR + """const p={};for(const e in PATHS)PATHS[e].steps.forEach(x=>{if(x.lvl===0)p[x.id]=1});Store.state.path=p;S.useSkills=true;const seen=new Set();
      for(let i=0;i<25;i++)buildWorkout('strength',['kb','mace','club'],30).blocks.forEach(b=>(b.moves||[]).forEach(m=>seen.add(m.name)));return[...seen]}""")
    assert {'Overhead press', 'Offset press', 'Two-hand torch press'} & set(r) and {'Bent-over row', 'Offset bent-over row'} & set(r), r
    hard = {'Snatch', 'Windmill', '360', 'Mill', 'Turkish get-up', 'Clean & press'} & set(r); assert not hard, hard

@test('Over six weeks of training no movement family is left out')
def _(app):
    r = app.open().js("()=>{" + GEAR + """const p={};for(const e in PATHS)PATHS[e].steps.forEach(x=>{if(x.lvl<=1)p[x.id]=1});Store.state.path=p;S.useSkills=true;const real=Date.now,t0=real()-60*864e5,bad=[];Store.logs=[];
      for(let w=0;w<6;w++){const c=famZero();['strength','conditioning','mixed','strength'].forEach((t,i)=>{const now=t0+(w*7+[0,2,4,5][i])*864e5;Date.now=()=>now;const x=buildWorkout(t,activeEq(),30);famCount(c,x);
        const mv=workoutMoves(x).map(m=>({name:m.name,eq:m.eq,flow:!!m.flow}));Store.logs.push({id:'s'+w+i,ts:now,type:t,minutes:30,rpe:6,moves:mv,muscles:musclesFor(mv,t)})});Date.now=real;
        for(const k in c)if(w&&c[k]<1)bad.push('week '+w+' '+k+' '+c[k])}return bad}""")
    assert not r, r

@test('A new weekly plan spreads the families across its days')
def _(app):
    # strength days use one tool each and the club has no true pull, so a pull is wanted in most plans, not all
    r = app.open().js("()=>{" + GEAR + "S.pathLock=false;S.useSkills=false;S.level=2;S.mode='week';S.goal='strength';S.week={Mon:30,Tue:0,Wed:30,Thu:0,Fri:30,Sat:0,Sun:0};let lo=9,pulls=0;for(let i=0;i<20;i++){generate(true);const c=famZero();planNorm().plan[0].days.forEach(d=>famCount(c,d));lo=Math.min(lo,c.push,c.hinge,c.squat);pulls+=c.pull>=.5}return[lo,pulls,PLAN_FAM]}")
    assert r[0] >= 1 and r[1] >= 12 and r[2] is None, r
