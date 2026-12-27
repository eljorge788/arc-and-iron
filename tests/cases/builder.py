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

@test('No warm-up, cool-down or cardio is built, and the time is all training')
def _(app):
    r = app.open().js("""()=>{const bad=[],ok=['Flow','Strength','Intervals','EMOM','Tabata','AMRAP','Ladder','Deck of cards'];
      const see=(id,w)=>{const o=w.blocks.map(b=>b.kind).filter(k=>!ok.includes(k)),n=w.blocks.reduce((a,b)=>a+b.min,0);if(o.length)bad.push(id+': '+o);if(w.cardio)bad.push(id+': cardio');if(Math.abs(n-w.minutes)>2)bad.push(id+': '+n+' min of work in '+w.minutes)};
      for(const m of [10,20,30,45,60])for(const t in GOALS)for(let i=0;i<5;i++)see(t+m,buildWorkout(t,['kb','mace','club'],m));
      const p=buildPractice('kb');if(p.blocks.length!==1||p.blocks[0].min!==p.minutes)bad.push('practice');return bad}""")
    assert not r, r[:5]

@test('Program sessions keep the amount of work they had with a warm-up and cool-down')
def _(app):
    # worked out by hand from version 1.3.0: a 20 minute day was 3 + 15 + 2, a 30 minute day 5 + 22 + 3, and so on
    was = {20: 15, 25: 18, 30: 22, 35: 26, 40: 30, 45: 33}
    r = app.open().js("()=>{const o=id=>{const p=PROGRAMS.find(x=>x.id===id);return Array.from({length:p.weeks},(_,w)=>Array.from({length:p.days},(_,d)=>p.day(w+1,d+1).min))};return[o('mace-found'),o('hybrid')]}")
    assert r[0] == [[was[m]] * 3 for m in (20, 20, 25, 25, 30, 30)], r[0]
    assert r[1][0] == [was[35], was[25], was[30], was[30]], r[1][0]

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
    off = app.js("(rows)=>{SMART.balance=0;let hit=0;for(let i=0;i<30;i++){const w=buildWorkout('strength',['kb','mace','club'],30);if(w.bal)return -1;hit+=w.blocks.some(b=>(b.moves||[]).some(m=>rows.includes(m.name)))}return hit}", rows)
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
    # strength days use two tools since 1.3.0, so nearly every plan should hold a pull
    r = app.open().js("()=>{" + GEAR + "S.pathLock=false;S.useSkills=false;S.level=2;S.mode='week';S.goal='strength';S.week={Mon:30,Tue:0,Wed:30,Thu:0,Fri:30,Sat:0,Sun:0};let lo=9,pulls=0;for(let i=0;i<20;i++){generate(true);const c=famZero();planNorm().plan[0].days.forEach(d=>famCount(c,d));lo=Math.min(lo,c.push,c.hinge,c.squat);pulls+=c.pull>=.5}return[lo,pulls,PLAN_FAM]}")
    assert r[0] >= 1 and r[1] >= 18 and r[2] is None, r

PAIR_KIT = """S.useSkills=false;S.level=2;for(const k of ['kb','mace','club']){S.eq[k].on=true;S.eq[k].w=['10lb','20lb']}S.eq.bw.on=true;S.eq.bw.ext=['home','bar','dip'];
  const next=b=>{const o=[];if(b.flow||!b.moves)return o;const n=b.moves.length;if(b.kind==='Strength'||b.kind==='Tabata')for(let i=0;i+1<n;i+=2)o.push([b.moves[i],b.moves[i+1]]);else if(['Intervals','EMOM','AMRAP','Ladder'].includes(b.kind)&&n>1)for(let i=0;i<n;i++)o.push([b.moves[i],b.moves[(i+1)%n]]);return o};
  const many=(n,f)=>{for(let i=0;i<n;i++)for(const [t,s] of [['strength','auto'],['conditioning','intervals'],['conditioning','amrap'],['conditioning','tabata'],['conditioning','emom'],['conditioning','ladder']])buildWorkout(t,activeEq(),30,{format:s}).blocks.forEach(f)};"""
# Chris's approved list, copied by hand from project doc pairings.md, not read from the app
APART = [('360', 'Snatch'), ('360', 'One-arm swing'), ('360', 'Farmer carry'), ('10-to-2', 'Farmer carry'), ('Mill', 'One-arm swing'), ('360', 'Pull-up'), ('Mill', 'Chin-up'),
         ('Bent-over row', 'Two-hand deadlift'), ('Bent-over row', 'Two-hand swing'), ('Offset bent-over row', 'Suitcase deadlift'), ('Overhead press', '360'), ('Overhead press', 'Mill'),
         ('Turkish get-up', 'Overhead press'), ('Windmill', '360'), ('Forward lunge flag press', 'Thrusters')]
GOOD = [('Overhead press', 'Bent-over row'), ('Offset press', 'Offset bent-over row'), ('Shield press', 'Gorilla row'), ('Two-hand torch press', 'Pullover'), ('Push-up', 'Inverted row'), ('Dip', 'Pull-up'),
        ('Mill', 'Goblet squat'), ('Two-hand shield cast', 'Suitcase deadlift'), ('Gravedigger', 'Plank'), ('Two-hand swing', 'Mace front squat'), ('Two-hand swing', 'Push-up'), ('Barbarian squat', 'Single-leg deadlift'),
        ('Uppercut', 'Halo'), ('360', 'Arch hang'), ('360', 'Bent-over row'), ('360', 'Goblet squat'), ('360', 'Halo')]

@test('Every approved pairing is known, and clashing moves never land side by side')
def _(app):
    r = app.open().js("(l)=>{" + PAIR_KIT + """const f=n=>X.find(x=>x.name===n),bad=[];l.good.forEach(([a,b])=>{if(!['ok','try'].includes((pairOf(f(a),f(b))||{}).k))bad.push('not paired: '+a+' + '+b)});
      l.apart.forEach(([a,b])=>{if(!f(a)||!f(b)||(pairOf(f(a),f(b))||{}).k!=='bad')bad.push('not kept apart: '+a+' + '+b)});
      const no=new Set(l.apart.flatMap(([a,b])=>[a+'|'+b,b+'|'+a]));let n=0;many(40,b=>next(b).forEach(([x,y])=>{n++;if(no.has(x.name+'|'+y.name)||(pairOf(x,y)||{}).k==='bad')bad.push(b.kind+': '+x.name+' next to '+y.name)}));return[n,bad.slice(0,8)]}""", {'good': GOOD, 'apart': APART})
    assert r[0] > 500 and not r[1], r

@test('Workouts use approved pairs, mix gear and say why; off means off')
def _(app):
    r = app.open().js("()=>{" + PAIR_KIT + """const go=()=>{let n=0,ok=0,mix=0;for(let i=0;i<60;i++)buildWorkout('strength',activeEq(),30).blocks.forEach(b=>{if(b.kind!=='Strength')return;n++;const s=SMART.pairs;SMART.pairs=1;if(pairsIn(b).length)ok++;SMART.pairs=s;next(b).forEach(([a,c])=>mix+=a.eq!==c.eq);if(s&&pairsIn(b).length&&!pairHTML(b).includes(pairsIn(b)[0].v.why.slice(0,12)))throw new Error('no reason shown')});return[ok/n,mix/n]};
      const on=go();SMART.pairs=0;return[on,go()]}""")
    assert r[0][0] >= .4 and r[1][0] < .15 and r[0][1] > .3, r

@test('After a 360 the four options take turns, and the hang is short')
def _(app):
    r = app.open().js("()=>{" + PAIR_KIT + """const c={},bad=[];many(400,b=>next(b).forEach(([x,y])=>{if(x.name==='360'||x.name==='10-to-2'){c[y.name]=(c[y.name]||0)+1;if(y.name==='Arch hang'&&!/10.15 s/.test(y.dose))bad.push(b.kind+' '+y.dose)}}));return[c,bad]}""")
    assert not r[1], r[1]
    n = {k: r[0].get(k, 0) for k in ('Arch hang', 'Bent-over row', 'Goblet squat', 'Halo')}
    assert min(n.values()) >= 25 and max(n.values()) <= 2.5 * min(n.values()), n

@test('Program sessions keep their set moves in their set order')
def _(app):
    r = app.open().js("()=>{" + PAIR_KIT + """const bad=[];PROGRAMS.forEach(p=>{for(let w=1;w<=p.weeks;w++)for(let d=1;d<=p.days;d++){const s=p.day(w,d);if(!s.force)continue;const mk=()=>buildWorkout(s.type,progEqs(p,s),s.min,{flow:s.flow,format:s.format,force:s.force,reps:s.reps}).blocks.filter(b=>b.moves&&b.moves.some(m=>s.force.includes(m.name))&&!['Warm-up','Strength'].includes(b.kind)).map(b=>b.kind+':'+b.moves.map(m=>m.name)).join(' / ');
      const want=s.force.filter(n=>{const x=X.find(z=>z.name===n);return x&&activeEq().includes(x.eq)&&xOk(x)}).join();if(!mk().includes(want))bad.push(p.id+w+d+': '+mk()+' wanted '+want)}});return bad}""")
    assert not r, r[:4]

@test('The last check splits up a clash the picker missed, but leaves program sections alone')
def _(app):
    r = app.open().js("()=>{" + PAIR_KIT + """const mk=o=>({opts:o,blocks:[{kind:'Intervals',moves:['360','Snatch','Goblet squat','Two-hand swing','Push-up'].map(n=>mv(X.find(x=>x.name===n),'40 s'))}]});
      return [{},{force:['360']}].map(o=>{const w=mk(o);pairOrder(w);return w.blocks[0].moves.map(m=>m.name)})}""")
    ring = r[0] + r[0][:1]; assert not any({'360', 'Snatch'} == set(ring[i:i + 2]) for i in range(5)), r[0]
    assert r[1] == ['360', 'Snatch', 'Goblet squat', 'Two-hand swing', 'Push-up'], r[1]

@test('Partners you have already rated step back until the rest have had a turn')
def _(app):
    r = app.open().js("()=>{" + PAIR_KIT + """Store.logs=[{id:'t1',ts:Date.now()-864e5*30,date:'2026-11-23',type:'conditioning',minutes:20,moves:[],pairs:[]}];for(const a of ['mace:360','mace:10-to-2'])for(const b of ['kb:Goblet squat','kb:Halo','kb:Bent-over row'])Store.logs[0].pairs.push({a,b,r:'o'});
      const c={};many(150,b=>{if(b.kind==='Tabata')return;next(b).forEach(([x,y])=>{if(x.name==='360'||x.name==='10-to-2')c[y.name]=(c[y.name]||0)+1})});return c}""")
    rest = [r.get(k, 0) for k in ('Goblet squat', 'Halo', 'Bent-over row')]; assert r.get('Arch hang', 0) > 1.5 * max(rest), r

@test('Switches a phone turned off before 1.5.0 no longer hold the builder back')
def _(app):
    h = history(); h['ironflow'].update({'pairs': False, 'balance': False, 'fresh': False, 'recov': False})
    assert app.open(h).js("pairsOn()&&balOn()&&freshOn()&&!!SMART.rest")

@test('A weekly plan uses the gear ticked for each day, every week')
def _(app):
    # every mix of one to four tools, every focus: only the ticked gear, and at 30 minutes all of it nearly every time
    r = app.open().js("""()=>{for(const k in S.eq){S.eq[k].on=true;if(k!=='bw')S.eq[k].w=['10lb','20lb','30lb']}S.pathLock=false;S.useSkills=false;S.level=2;S.mode='week';S.planWeeks=4;
      const K=['kb','mace','club','bw'],bad=[];let days=0,full=0;for(const d in S.week)S.week[d]=0;S.week.Mon=S.week.Wed=S.week.Fri=30;
      const used=w=>{const u=new Set();w.blocks.forEach(b=>b.flow?u.add(b.flow.eq):b.moves.forEach(m=>u.add(m.eq)));return[...u]};
      for(const g in GOALS)for(let n=1;n<16;n++){const a=K.filter((k,i)=>n>>i&1);S.goal=g;S.weekEq={Mon:a,Wed:['club'],Fri:a};generate();const p=planNorm();
        p.plan.forEach((x,k)=>x.days.forEach((d,i)=>{const w=ensureBuilt(k,i),want=i===1?['club']:a,u=used(w);days++;if(!w.blocks.length||u.some(e=>!want.includes(e)))bad.push(g+' week '+(k+1)+' '+w.day+' wanted '+want+' got '+u);if(u.length===want.length)full++}))}
      return[days,bad.slice(0,5),full/days]}""")
    assert r[0] == 720 and not r[1] and r[2] > .97, r

@test('Bell, club, bell: ticked on the screen, kept after a reload, held by a different version of the day')
def _(app):
    h = history(); s = h['ironflow']; s.update({'pathLock': False, 'mode': 'week', 'goal': 'strength', 'week': {'Mon': 30, 'Tue': 0, 'Wed': 30, 'Thu': 0, 'Fri': 30, 'Sat': 0, 'Sun': 0}})
    app.open(h, tab='build'); app.js("()=>{for(const k of ['kb','mace','club']){S.eq[k].on=true;S.eq[k].w=['10lb','20lb']}save();renderSettings();document.getElementById('bs-set').open=true}")
    assert not app.page.locator('[data-deq^="Tue"]').count(), 'a rest day should not ask for gear'
    for k in ('Mon:kb', 'Wed:club', 'Fri:kb'): app.page.check(f'[data-deq="{k}"]')
    app.reload(); assert app.page.locator('[data-deq]:checked').count() == 3
    app.js("()=>{S.eq.mace.on=false;save();renderRack()}"); assert not app.page.locator('[data-deq$=":mace"]').count(), 'gear turned off in the setup should leave the day list'
    app.js("()=>generate(true)"); only = "()=>planNorm().plan.flatMap((x,k)=>x.days.map((d,i)=>{const w=ensureBuilt(k,i);return [...new Set(w.blocks.flatMap(b=>b.flow?[b.flow.eq]:b.moves.map(m=>m.eq)))].join()}))"
    weeks = app.js("planNorm().plan.length"); assert app.js(only) == ['kb', 'club', 'kb'] * weeks
    app.js("()=>{for(let i=0;i<5;i++)document.getElementById('reroll').click()}"); assert app.js(only) == ['kb', 'club', 'kb'] * weeks

@test('A day set to gear whose Basics are not done builds nothing and says why')
def _(app):
    app.open(history()); was = app.js("()=>{S.mode='week';S.week={Mon:30,Tue:0,Wed:30,Thu:0,Fri:0,Sat:0,Sun:0};S.pathLock=true;for(const k of ['kb','club']){S.eq[k].on=true;S.eq[k].w=['10lb','20lb']}Store.state.path={};pSteps('kb').filter(s=>s.lvl===0).forEach(s=>Store.state.path[s.id]=1);S.weekEq={Mon:['kb'],Wed:['club']};return JSON.stringify(Store.state.week||null)}")
    app.js("generate(true)"); t = app.js("document.getElementById('msg').textContent"); assert 'No plan built' in t and 'Wednesday' in t and 'Monday' not in t, t
    assert app.js("JSON.stringify(Store.state.week||null)") == was

@test('The plan builder shows what a running program does each day, and flags only hard days that touch')
def _(app):
    from harness import ms, day
    h = history(); h['ironflow'].update({'pathLock': False, 'mode': 'week', 'goal': 'strength', 'week': {'Mon': 0, 'Tue': 30, 'Wed': 0, 'Thu': 30, 'Fri': 0, 'Sat': 30, 'Sun': 0}})
    h['ironflow-state']['programs'] = []; app.open(h, tab='build')
    assert app.page.locator('[data-dw]').count() == 3 and not app.page.locator('[data-dw] em').count() and 'Hybrid' not in app.js("document.getElementById('days').textContent"), 'without a program: only the plan, no notes'
    assert not app.js("()=>{const w=S.week;S.week={Mon:30,Tue:30,Wed:30,Thu:30,Fri:0,Sat:0,Sun:0};S.weekType={Tue:'strength'};renderDays();const n=document.querySelectorAll('[data-dw] em').length;S.week=w;S.weekType={};renderDays();return n}"), 'hard days in a row must not set off notes without a program'
    # Iron Hybrid is strength, flow, conditioning, mixed; a strength plan is strength, flow, strength
    h['ironflow-state']['programs'] = [{'id': 'hybrid', 'start': ms(day(3)), 'done': {'w1d1': ms(day(2))}, 'days': ['Mon', 'Wed', 'Fri', 'Sat']}]
    app.open(h, tab='build'); app.js("document.getElementById('bs-set').open=true")
    look = "()=>Object.fromEntries([...document.querySelectorAll('[data-dw]')].map(e=>[e.dataset.dw,[...e.children].map(c=>{const s=c.querySelector('select');return s?'Your plan: '+s.selectedOptions[0].text.split(' (')[0]:c.textContent}).join(' / ')]))"
    want = {'Mon': 'Iron Hybrid: Strength', 'Tue': 'Your plan: Strength / Hard day right after a hard day', 'Wed': 'Iron Hybrid: Flow & mobility', 'Thu': 'Your plan: Flow & mobility',
            'Fri': 'Iron Hybrid: Conditioning', 'Sat': 'Iron Hybrid: Mixed / Your plan: Strength / Two hard sessions on one day'}
    assert app.js(look) == want, app.js(look)
    app.page.click('#goal button:has-text("Flow & mobility")'); r = app.js(look); assert r['Tue'] == 'Your plan: Flow & mobility' and r['Thu'] == 'Your plan: Strength / Hard day right before a hard day', r
    app.page.click('.dayrow:has(b:text-is("Tue")) button[data-m="0"]'); r = app.js(look); assert 'Tue' not in r and r['Thu'] == 'Your plan: Flow & mobility', r

@test('The types shown before building are the types the plan gets')
def _(app):
    r = app.open().js("""()=>{for(const k of ['kb','mace']){S.eq[k].on=true;S.eq[k].w=['10lb','20lb']}S.pathLock=false;S.useSkills=false;S.mode='week';S.planWeeks=1;const bad=[];
      for(const g in GOALS)for(const w of [{Mon:30,Wed:30,Fri:30},{Mon:20,Tue:45,Thu:10,Sat:30},{Sun:15},{Mon:30,Tue:30,Wed:30,Thu:30,Fri:30,Sat:45,Sun:10}]){S.goal=g;for(const d of WEEK)S.week[d]=w[d]||0;const on=WEEK.filter(d=>w[d]),t=planTypes(on);generate();
        const got=planNorm().plan[0].days.map(d=>d.type);if(got.join()!==t.join())bad.push(g+JSON.stringify(w)+got+' / '+t)}return bad}""")
    assert not r, r[:3]

@test('Pick the type for one day: only that day changes, for every week, and it survives a reload')
def _(app):
    from harness import ms, day
    h = history(); h['ironflow'].update({'pathLock': False, 'mode': 'week', 'goal': 'strength', 'planWeeks': 4, 'week': {'Mon': 0, 'Tue': 30, 'Wed': 0, 'Thu': 30, 'Fri': 0, 'Sat': 0, 'Sun': 30}})
    h['ironflow-state']['programs'] = [{'id': 'hybrid', 'start': ms(day(3)), 'done': {}, 'days': ['Mon', 'Wed', 'Fri', 'Sat']}]
    app.open(h, tab='build'); app.js("document.getElementById('bs-set').open=true"); note = lambda d: app.js("d=>(document.querySelector(`[data-dw=${d}] em`)||{}).textContent||''", d)
    assert 'Hard day' in note('Tue'); app.page.select_option('[data-dt=Tue]', 'flow'); assert note('Tue') == '', 'the note should clear'
    app.reload(); assert app.page.input_value('[data-dt=Tue]') == 'flow' and app.page.input_value('[data-dt=Sun]') == ''
    app.js("()=>{S.week.Tue=60;save();renderDays()}"); assert app.page.input_value('[data-dt=Tue]') == 'flow', 'minutes moved a picked day'
    app.js("()=>{S.week.Tue=30;S.weekEq={Tue:['kb']};for(const k of ['kb','mace']){S.eq[k].on=true;S.eq[k].w=['10lb','20lb']}generate(true)}")
    got = app.js("()=>planNorm().plan.map((x,k)=>x.days.map((d,i)=>{const w=ensureBuilt(k,i);return w.type+(i?'':[...new Set(w.blocks.map(b=>b.flow?b.flow.eq:b.kind))].join())}).join(' '))"); assert got == ['flowkb flow strength'] * 4, got
    app.js("()=>{S.goal='conditioning';save();renderDays();go('build');document.getElementById('bs-set').open=true}"); app.page.select_option('[data-dt=Tue]', ''); assert app.js("planTypes(['Tue','Thu','Sun']).join()") == 'conditioning,strength,conditioning'
