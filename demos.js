/* Arc & Iron animated move demos.
   Each move is posed once in 3D and drawn from two cameras at the same moment: a front view
   and a side view. Units are centimetres; x points to the figure's left, y up, z the way the
   figure faces. The side camera stands at the figure's right, so the figure faces screen right
   there and its right limbs are the near ones.
   A move is a list of keyframes [seconds, pose]. A pose may leave things out; they carry over
   from the keyframe before. `pass:true` keeps the motion flowing through a keyframe instead of
   easing to a stop there. Add moves to MOVES; flows chain them automatically. */
(function(){
'use strict';
const S=0.84,GY=268,TEMPO=1.25;            // px per cm, ground line, slow everything a touch
const TORSO=50,UARM=30,FARM=27,THIGH=44,SHIN=43,MACE=95,CLUB=62,FOOT=17;
const REACH1=55.5;   // locked-arm reach of one hand from its shoulder (two hands: the farther arm straight, see reachB)
const CAM={
  front:{x:p=>120+p[0]*S,depth:p=>p[2],label:'Front'},
  side:{x:p=>136+p[2]*S,depth:p=>-p[0],label:'Side'}
};

/* ---------- vectors ---------- */
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],
  mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  len=a=>Math.hypot(a[0],a[1],a[2]),norm=a=>{const l=len(a)||1e-9;return [a[0]/l,a[1]/l,a[2]/l]},
  lerp=(a,b,u)=>a+(b-a)*u,vl=(a,b,u)=>[lerp(a[0],b[0],u),lerp(a[1],b[1],u),lerp(a[2],b[2],u)],
  rotY=(v,deg)=>{const r=deg*Math.PI/180,c=Math.cos(r),s=Math.sin(r);return [v[0]*c+v[2]*s,v[1],-v[0]*s+v[2]*c]};
const mx=v=>[-v[0],v[1],v[2]];          // mirror left <-> right

/* ---------- poses ---------- */
const STAND={P:[0,94,0],pitch:0,yaw:0,roll:0,hipYaw:0,feet:{L:[12,8,0],R:[-12,8,0]},turn:8,fyL:0,fyR:0,tL:0,tR:0,
  G:[0,104,22],D:[0,1,0],gR:0,gL:10,choke:6,len:MACE,offL:0,offR:0,freeL:[20,92,4],freeR:[-20,92,4],
  eL:[1,-0.8,-0.3],eR:[-1,-0.8,-0.3],kneeOut:0.3,kb:0,W:[1,0,0],hR:-4.5,hL:4.5,hD:0};
// Kettlebell (kb:1): G is the middle of the handle and D points from the handle to the centre of the bell.
// W runs along the handle toward the figure's left. Each hand sits at G + D*hD + W*hR (or hL): side by
// side on the handle with hD 0, or on the horns with hD about 5.
// Pose fields: P pelvis, pitch (forward lean, deg), yaw (torso turn, + toward the figure's left),
// hipYaw, feet (ankle points), turn (toe-out), fyL/fyR (extra foot pivot), tL/tR (0..1 up on the toes),
// G (reference point on the shaft) and D (shaft direction, toward the head), gR/gL (where each hand
// sits along the shaft from G), choke (cm from the butt end to G), offL/offR (0..1 hand off the mace,
// moving to freeL/freeR), eL/eR and kneeOut (which way elbows and knees bend), len (implement length:
// MACE or CLUB; a club is drawn as a short handle that swells toward the end).

/* helpers for writing moves */
function torsoFrame(P,pitch,yaw,roll=0,twist=0){
  let l=rotY([1,0,0],yaw);const f0=rotY([0,0,1],yaw),r=pitch*Math.PI/180;
  let u=add(mul([0,1,0],Math.cos(r)),mul(f0,Math.sin(r)));let f=sub(mul(f0,Math.cos(r)),mul([0,1,0],Math.sin(r)));
  if(roll){const q=roll*Math.PI/180,c=Math.cos(q),s=Math.sin(q);const u2=add(mul(u,c),mul(l,s));l=sub(mul(l,c),mul(u,s));u=u2}
  // twist: the chest turns about the spine (positive drops the left shoulder toward the chest side)
  if(twist){const q=twist*Math.PI/180,c=Math.cos(q),s=Math.sin(q);const l2=add(mul(l,c),mul(f,s));f=sub(mul(f,c),mul(l,s));l=l2}
  return {l,u,f,f0};
}
// a point fixed to the torso: lat toward the figure's left, h up the spine from the pelvis, fw forward
function onBody(pose,lat,h,fw){const F=torsoFrame(pose.P,pose.pitch||0,pose.yaw||0,pose.roll||0,pose.twist||0);
  return add(add(add(pose.P,mul(F.l,lat)),mul(F.u,h)),mul(F.f,fw))}
// order position placed on the body (belly button) for whatever the hips and torso are doing
const hold=pose=>Object.assign({G:onBody(pose,0,10,22),D:[0,1,0],eL:STAND.eL,eR:STAND.eR},pose);
// mirror a pose left <-> right; grip:true also swaps which hand is on top
function mirror(p,grip=true){
  const o=Object.assign({},p),sw=(a,b,f)=>{if(a in p||b in p){const A=p[a],B=p[b];if(B!==undefined)o[a]=f(B);else delete o[a];if(A!==undefined)o[b]=f(A);else delete o[b]}};
  const id=v=>v,neg=v=>-v;
  for(const k of ['P','G','D'])if(p[k])o[k]=mx(p[k]);
  if('yaw' in p)o.yaw=-p.yaw;if('hipYaw' in p)o.hipYaw=-p.hipYaw;if('roll' in p)o.roll=-p.roll;if('twist' in p)o.twist=-p.twist;
  if(p.feet)o.feet={L:mx(p.feet.R),R:mx(p.feet.L)};
  sw('eL','eR',mx);sw('freeL','freeR',mx);sw('kpL','kpR',mx);sw('scL','scR',id);if('nturn' in p)o.nturn=-p.nturn;if(grip){sw('gL','gR',id);sw('offL','offR',id)}sw('tL','tR',id);sw('fyL','fyR',neg);
  if(p.W)o.W=mx(p.W);sw('hL','hR',id);
  if(p.lock==='R')o.lock='L';else if(p.lock==='L')o.lock='R';
  return o;
}
const mirrorKF=(kf,grip=true)=>kf.map(([t,p])=>[t,mirror(p,grip)]);
// play keyframe lists one after another
function chain(...parts){
  const out=[];let t0=0;
  parts.forEach((kf,i)=>{const off=i?t0+0.1:0;kf.forEach(([t,p])=>out.push([t+off,p]));t0=out[out.length-1][0]});
  return out;
}
const both=(kf,grip=true)=>chain(kf,mirrorKF(kf,grip));
// swap which hand is on top without moving anything. The lead side is the top hand, and a two-hand club
// is held on the top hand's side of the body, so a move built with the club on the right takes the
// right hand on top; both() then gives the left side with the left hand on top.
const topSwap=kf=>kf.map(([t,p])=>{const o=Object.assign({},p);
  if('gL' in p||'gR' in p){o.gL=p.gR;o.gR=p.gL;if(o.gL===undefined)delete o.gL;if(o.gR===undefined)delete o.gR}
  if('offL' in p||'offR' in p){o.offL=p.offR;o.offR=p.offL;if(o.offL===undefined)delete o.offL;if(o.offR===undefined)delete o.offR}
  return [t,o]});
const shaft=(G,tip)=>norm(sub(tip,G));
// in-between keyframes that move the mace by its head (the working hand), not by its base, so a hand
// sliding along the shaft follows a sensible path. a and b must be full poses.
function viaHead(a,b,n,dt){
  const headOf=p=>add(p.G,mul(p.D,Math.max(p.gL,p.gR)));
  const ha=headOf(a),hb=headOf(b),out=[];
  for(let i=1;i<n;i++){const u=i/n,o={};
    for(const k of ['pitch','yaw','roll','twist','hipYaw','turn','kneeOut','gL','gR','choke','tL','tR','fyL','fyR'])if(k in a&&k in b)o[k]=lerp(a[k],b[k],u);
    o.P=vl(a.P,b.P,u);o.feet={L:vl(a.feet.L,b.feet.L,u),R:vl(a.feet.R,b.feet.R,u)};o.eL=vl(a.eL,b.eL,u);o.eR=vl(a.eR,b.eR,u);
    o.D=norm(vl(a.D,b.D,u));const h=vl(ha,hb,u);o.G=sub(h,mul(o.D,Math.max(o.gL,o.gR)));o.pass=true;
    out.push([dt*u,o]);}
  return out;
}   // direction from the hands toward where the head should be
// wide grip: one hand on the base, the working hand right at the head. Places the shaft through both
// hands and slides the butt so the head sits just past the working hand.
function wide(base,head,work='R',extra){
  const d=len(sub(head,base)),o={G:base,D:norm(sub(head,base)),choke:Math.max(0,MACE-d-6)};
  if(work==='R'){o.gL=0;o.gR=d}else{o.gR=0;o.gL=d}
  return Object.assign(o,{offL:0,offR:0},extra||{});
}
// STAND is the order position (Chris): the lead hand on top, hands centered in front of the belly button,
// mace straight up. Here the left hand leads (on top); mirror() gives the right.

function tenToTwo(){
  // Left hand on top, so the first swing goes to the side that hand points to (the right): over the
  // right shoulder, the head swings low behind the back while the hands pass over the head, over the
  // left shoulder, then back over the right shoulder and return to the order position.
  const shL={G:[14,135,14],D:[0.45,0.75,-0.48],eL:[1,-0.6,0],eR:[0,-1,0.5]};
  const q1={G:[10,163,4],D:[0.55,-0.45,-0.7],eL:[1,0,0.2],eR:[-0.5,-0.3,0.8],pass:true};
  const mid={G:[0,180,-2],D:[0,-0.92,-0.38],eL:[1,0.5,0.3],eR:[-1,0.5,0.3],pass:true};
  const q3={G:mx(q1.G),D:mx(q1.D),eL:[0.5,-0.3,0.8],eR:[-1,0,0.2],pass:true};
  const shR={G:mx(shL.G),D:mx(shL.D),eL:[0,-1,0.5],eR:[-1,-0.6,0]};
  const hold={G:STAND.G,D:STAND.D,eL:STAND.eL,eR:STAND.eR};
  return [[0,STAND],[0.25,{}],[0.75,shR],[0.9,{}],[1.2,q3],[1.5,mid],[1.8,q1],[2.15,shL],[2.3,{}],
    [2.6,q1],[2.9,mid],[3.2,q3],[3.55,shR],[3.7,{}],[4.2,hold],[4.45,{}]];
}
function barbarianSquat(){
  // Standing pullover: the mace goes back over the head and hangs behind the back, then comes back over
  // the top all the way into the order position in front. Only then squat, and stand with it there.
  const wide2={L:[16,8,0],R:[-16,8,0]};
  const pull={G:[0,160,14],D:norm([0,0.5,-0.87]),eL:[1,0.3,0.4],eR:[-1,0.3,0.4],pass:true};
  const behind={G:[0,176,-4],D:norm([0,-0.92,-0.38]),eL:[1,0.6,0.3],eR:[-1,0.6,0.3]};
  const over={G:[0,166,10],D:norm([0,0.6,-0.8]),eL:[1,0.3,0.4],eR:[-1,0.3,0.4],pass:true};
  const front=Object.assign({},STAND,{feet:wide2,turn:15});
  const bottom=hold({P:[0,56,-14],pitch:22,yaw:0,feet:wide2,turn:15});
  return [[0,STAND],[0.5,pull],[0.9,behind],[1.1,{}],[1.5,over],[1.95,front],[2.1,{}],[2.8,bottom],[3.05,{}],
    [3.75,front],[3.9,{}],[4.2,Object.assign({},STAND)],[4.4,{}]];
}

// A step for the lunges: in-between poses from a to b in which the stepping foot (leg 'L' or 'R') leaves the
// floor, travels and lands, so the step reads as a step and not a slide. down: the foot lands before the body
// lowers; otherwise (coming back up) the body rises as the foot comes back. Returns keyframes between t0 and t1.
function stepKF(a,b,t0,t1,leg,down,lift=20){
  const L=(x,y,u)=>x+(y-x)*u,V=(x,y,u)=>[L(x[0],y[0],u),L(x[1],y[1],u),L(x[2],y[2],u)];
  const mid=f=>{
    const fb=down?f*f:1-(1-f)*(1-f),o={pass:true};
    for(const k of new Set(Object.keys(a).concat(Object.keys(b)))){
      if(k==='pass'||k==='feet')continue;
      const x=k in a?a[k]:b[k],y=k in b?b[k]:a[k];
      if(Array.isArray(x)&&x.length===3)o[k]=(k==='D'||k==='W'||k[0]==='e')?norm(V(x,y,fb)):V(x,y,fb);
      else if(typeof x==='number'&&typeof y==='number')o[k]=L(x,y,fb);
      else o[k]=y;
    }
    const fa=a.feet||STAND.feet,fz=b.feet||STAND.feet;
    o.feet={L:V(fa.L,fz.L,f),R:V(fa.R,fz.R,f)};o.feet[leg]=add(o.feet[leg],[0,lift*Math.sin(Math.PI*f),0]);
    o['t'+leg]=0;
    return o;
  };
  return [0.3,0.65].map(f=>[L(t0,t1,f),mid(f)]);
}
function reverseLunge(side){            // side = the leg that steps back
  const feet=side==='L'?{L:[12,15,-88],R:[-12,8,6]}:{L:[12,8,6],R:[-12,15,-88]};
  const bottom=Object.assign({},STAND,{P:[0,54,-36],pitch:5,feet,G:[0,64,-15],tL:side==='L'?1:0,tR:side==='R'?1:0});
  return [[0,STAND]].concat(stepKF(STAND,bottom,0,0.8,side,true),[[0.8,bottom],[1.1,{}]],stepKF(bottom,STAND,1.1,1.9,side,false),[[1.9,STAND],[2.2,{}]]);
}

function frontSquat(){
  // mace pressed out in front, still vertical, held there through the squat
  const out=pose=>Object.assign({G:onBody(pose,0,28,44),D:[0,1,0],eL:[1,-0.6,-0.4],eR:[-1,-0.6,-0.4]},pose);
  const wide={L:[16,8,0],R:[-16,8,0]};
  const top=out({P:STAND.P,pitch:0,yaw:0,feet:wide,turn:15});
  const bottom=out({P:[0,56,-14],pitch:22,yaw:0,feet:wide,turn:15});
  return [[0,STAND],[0.55,top],[0.7,{}],[1.5,bottom],[1.75,{}],[2.55,top],[2.7,{}],[3.2,Object.assign({},STAND)],[3.4,{}]];
}
function lateralLunge(){return both(lateralLungeKF())}
function lateralLungeKF(){
  // Lateral lunge (Chris): from the order position (left hand on top), the left foot stays planted for the
  // leg that will stretch out and the right takes a big step out, all the weight onto it; the top hand
  // slides to the head and punches it down low and parallel along the straight leg. Rise to center, prayer
  // switch at the head, punch down along the other side. To close, the hand at the head (now the right)
  // lifts the mace head above the head as the right leg steps up into a high knee, standing tall; then the
  // right hand slides down to the base, on top, in the order position as the foot comes down to normal
  // stance. both() repeats it leading with the right.
  const DX=-36,sx=p=>{const o=Object.assign({},p),f=v=>v&&[v[0]+DX,v[1],v[2]];
    for(const k of ['P','G'])if(p[k])o[k]=f(p[k]);if(p.feet)o.feet={L:f(p.feet.L),R:f(p.feet.R)};return o};
  const feet={L:[48,8,0],R:[-48,8,0]};
  const P=[38,44,-14],hipR=[P[0]-9,P[1],P[2]],legDir=shaft(hipR,feet.R);
  const base=add(add(hipR,mul(sub(feet.R,hipR),0.05)),[0,4,12]),head=add(base,mul(legDir,56));
  // bent left, straight right leg: right hand on the head
  const punchL0=Object.assign({P,pitch:33,roll:-25,yaw:0,feet,turn:14,kneeOut:0.1,eL:[1,-0.8,0],eR:[-0.6,-0.8,0.3]},wide(base,head,'R'));
  const c=wide([0,40,34],[0,118,30],'R');
  const center0=Object.assign({P:[0,82,0],pitch:0,yaw:0,roll:0,feet,turn:14,kneeOut:0.3,eL:[1,-1,0.2],eR:[-1,-1,0.2]},c,{gL:c.gR-4,pass:true});
  const full=p=>Object.assign({},STAND,p,{tL:0,tR:0});
  const pL=full(sx(punchL0)),pR=full(sx(mirror(punchL0))),ctr=full(sx(center0));
  // stand tall on the left leg, right knee high, right hand at the head holding it up above the head
  const knee=Object.assign({},STAND,{P:[5,95,0],pitch:0,roll:2,feet:{L:[12,8,0],R:[-11,50,38]},turn:8,kneeOut:0.3,eL:[1,-1,0.3],eR:[-1,0.3,0.2]},
    wide([2,124,24],[-14,194,12],'R'));
  const leg=(a,b,t0,dt)=>viaHead(a,b,3,dt).map(([t,p])=>[t0+t,p]);
  const kf=[[0,STAND]].concat(stepKF(STAND,pR,0,0.9,'R',true,18),[[0.9,pR],[1.2,{}]],
    leg(pR,ctr,1.2,0.6),[[1.8,ctr]],leg(ctr,pL,1.8,0.6),[[2.4,pL],[2.7,{}],
    [3.15,Object.assign({},pL,{P:[-14,78,-6],pitch:10,roll:-8,feet:{L:[12,8,0],R:[-60,22,8]},G:add(pL.G,[8,40,10]),D:norm([-0.4,0.8,0.1]),pass:true})],
    [3.55,knee],[3.85,{}],[4.4,Object.assign({},mirror(STAND))],[4.65,{}]]);
  return kf;
}
function frontLunge(){
  // left foot steps forward; front shin near vertical; then the right
  const bottom=hold({P:[0,54,26],pitch:4,yaw:0,feet:{L:[12,8,72],R:[-12,15,-18]},tR:1});
  const top=Object.assign({},STAND,{tR:0}),low=Object.assign({},STAND,bottom);
  const L=[[0,STAND]].concat(stepKF(STAND,low,0,0.8,'L',true),[[0.8,bottom],[1.1,{}]],stepKF(low,top,1.1,1.9,'L',false),[[1.9,top]]);
  return both(L.concat([[2.0,{}]]),false);
}

function threeSixty(){
  // Left hand on top. Elbows stay vertical and tight to the head the whole time.
  // Vertical press just off to the right, pull over the right shoulder, the head circles low behind
  // the back, comes up over the left shoulder, and finishes in a vertical press just off to the left.
  const up=[-0.3,1,0.15],upL=[0.3,1,0.15];
  const pressR={G:[-9,150,18],D:norm([-0.1,1,0]),eL:[0.4,-1,0.4],eR:[-0.4,-1,0.4]};
  const overR={G:[-7,172,-4],D:norm([-0.3,0.35,-0.88]),eL:upL,eR:up,pass:true};
  const behindR={G:[-3,175,-6],D:norm([-0.45,-0.55,-0.7]),eL:upL,eR:up,pass:true};
  const low={G:[0,176,-6],D:norm([0,-0.92,-0.38]),eL:upL,eR:up,pass:true};
  const behindL={G:[3,175,-6],D:norm([0.45,-0.55,-0.7]),eL:upL,eR:up,pass:true};
  const overL={G:[7,172,-4],D:norm([0.3,0.35,-0.88]),eL:upL,eR:up,pass:true};
  const pressL={G:[9,150,18],D:norm([0.1,1,0]),eL:[0.4,-1,0.4],eR:[-0.4,-1,0.4]};
  return [[0,STAND],[0.25,{}],[0.65,pressR],[0.8,{}],[1.1,overR],[1.35,behindR],[1.6,low],[1.85,behindL],[2.1,overL],
    [2.45,pressL],[2.6,{}],[3.0,{G:STAND.G,D:STAND.D,eL:STAND.eL,eR:STAND.eR}],[3.2,{}]];
}

function pendulum(one){
  // Pendulum swing (Chris): the mace moves with the arms. Two hands: hands together, arms long, the shoulders
  // and torso turn together and the arms and mace swing as one from the shoulders. One hand: the shoulder
  // is the pivot. Choked up so the head hangs clear of the floor, in line with the arms.
  const piv=one?[-17,140,4]:[0,140,4],R=one?55:44;
  // two hands: the torso turns with the swing and the arms carry the rest from the shoulders
  const at=(deg,pass)=>{const yw=one?0:deg*0.5,r=(deg-yw)*Math.PI/180,dir=rotY(norm([Math.sin(r),-Math.cos(r),one?0.32:0.4]),yw),H=rotY(add(piv,mul(rotY(dir,-yw),R)),yw);
    const o={G:one?H:sub(H,mul(dir,3.5)),D:dir,choke:38,eL:[1,-0.2,-0.3],eR:[-1,-0.2,-0.3],pass:!!pass};
    if(one)Object.assign(o,{gR:0,gL:0,offL:1,freeL:[20,92,4],eR:[-1,0,-0.2]});else Object.assign(o,{gR:0,gL:7,yaw:yw,hipYaw:yw*0.4});
    return o};
  const set=one?{G:[-14,104,26],D:[0,0.1,1],choke:20,gR:0,gL:0,offL:1,freeL:[20,92,4],pass:true}:{G:[0,104,30],D:[0,0.1,1],choke:20,pass:true};
  const home=one?{G:C_STAND_R(),D:[0,1,0],choke:6,gL:0,gR:0,offL:1,freeL:[20,92,4],eR:STAND.eR}:{G:STAND.G,D:STAND.D,choke:6,gL:10,gR:0,yaw:0,hipYaw:0,eL:STAND.eL,eR:STAND.eR};
  const A=one?30:34,kf=[[0,one?Object.assign({},STAND,home):STAND],[0.4,set],[0.8,at(0)]];let t=0.8;
  for(let i=0;i<2;i++){kf.push([t+0.25,at(A*0.7,true)],[t+0.45,at(A)],[t+0.7,at(0,true)],[t+0.95,at(-A*0.7,true)],[t+1.15,at(-A)],[t+1.4,at(0,true)]);t+=1.4}
  kf.push([t+0.25,at(0)],[t+0.65,set],[t+1.05,Object.assign({},home)],[t+1.3,{}]);
  return one?both(kf):kf;
}
const C_STAND_R=()=>[-14,104,22];
function gravedigger(reps=2){
  // Gravedigger (Chris), left lead, like shovelling dirt and throwing it over the shoulder:
  //  1. High ready in the offset grip (base hand at the other hip, the lead hand along the shaft).
  //  2. The torso turns toward the support (right) side and the straight support arm reaches out to that side,
  //     letting the lead hand bring the head down: low, mostly level, slightly diagonal, head toward the lead foot.
  //  3. The torso turns back the other way for a huge sweep up in front of the lead side, the support hand
  //     travelling from the support side to over the lead shoulder, finishing with the mace level and high
  //     over the lead shoulder, head behind. Back to high ready. Mirrored for the right lead.
  const OFF=34,gl=MACE-6-OFF;                    // the lead hand sits this far below the head (offset grip)
  const feet={L:[18,8,4],R:[-18,8,-2]};
  // a pose placed by the support (base) hand: at a point, or reached out from the right shoulder
  const at=(body,base,D,el,er,pass)=>{const b=Object.assign({},STAND,{feet,turn:12},body);
    const B=Array.isArray(base[0])?null:base.length===4?add(shoulderOf(b,'R'),mul(norm(base.slice(0,3)),base[3])):base;
    return Object.assign(b,{G:B,D:norm(D),choke:6,gR:0,gL:gl,offL:0,offR:0,eL:el,eR:er,pass:!!pass})};
  const hr=HIGH_READY(),hrD=norm(hr.D);
  const high=at({P:[0,94,0],pitch:0,yaw:0,twist:0,kneeOut:0.35},hr.G,hrD,[1,-1,0.2],[-1,-0.6,0.2]);
  // turning to the support side, the support arm going out straight, the head coming down
  const sink=at({P:[-1,80,-10],pitch:30,yaw:-14,twist:6,kneeOut:0.45},[-40,92,32],[0.9,-0.25,0.2],[1,-0.6,0.3],[-1,-0.3,0.2],true);
  // the low position: mace mostly level, head a little lower, toward the lead foot
  const low=at({P:[-2,66,-16],pitch:48,yaw:-28,twist:10,kneeOut:0.6},[-0.5,-0.7,0.5,54],[1,-0.32,0.12],[1,-0.4,0.4],[-1,-0.2,0.2]);
  // the sweep: the torso turns back toward the lead side, arms long, up in front of the lead side
  const scoop=at({P:[0,80,-10],pitch:28,yaw:10,twist:-10,kneeOut:0.45},[-12,96,12],[0.85,-0.1,0.5],[1,-0.3,0.3],[-1,-0.3,0.2],true);
  const lift=at({P:[0,92,-3],pitch:6,yaw:26,twist:-16,kneeOut:0.35},[8,140,40],[0.45,0.55,-0.7],[1,-0.2,0.3],[-1,-0.3,0.3],true);
  // thrown: the support hand over the lead shoulder, the mace level and high, head behind
  const thrown=at({P:[0,94,0],pitch:-4,yaw:34,twist:-10,kneeOut:0.3,tR:0.3,fyR:20},[12,172,34],[0.05,0.05,-1],[1,0.2,0.2],[-1,0.3,0.4]);
  const one=[[0,STAND],[0.6,high],[0.9,{}]];let t=0.9;
  for(let r=0;r<reps;r++){one.push([t+0.35,sink],[t+0.7,low],[t+0.9,{}],[t+1.3,scoop],[t+1.65,lift],[t+2.0,thrown],[t+2.3,{}],[t+2.9,Object.assign({},high,{tR:0,fyR:0})],[t+3.1,{}]);t+=3.1}
  one.push([t+0.6,Object.assign({},STAND,{twist:0})],[t+0.8,{}]);
  return one;
}
// Row position (Chris): split hold, the base hand on the base, the lead hand toward or at the head; the mace
// level and held to the lead side in a dead hang on long arms, head facing behind and the shaft pointing out
// to the front. ROW_L has the left hand leading (left side); ROW_R is its mirror. G is the base hand.
// The arms hang long and straight (a dead hang): the lead hand hangs from its shoulder at the side, a little
// behind, and the base hand reaches straight down and across to the front end of the shaft.
const ROW_L=(extra)=>{
  const body=Object.assign({},STAND,{P:[0,93,0],pitch:4,yaw:14,hipYaw:6,feet:{L:[16,8,0],R:[-16,8,0]},turn:12,tL:0,tR:0,fyL:0,fyR:0},extra||{});
  const sL=shoulderOf(body,'L'),sR=shoulderOf(body,'R'),R=REACH1-0.5;
  // the lead hand hangs back toward the head (it sits about a hand's width from the head), the base hand
  // reaches forward to the end of the shaft; lean the lead arm back until the hands are that far apart
  let L,B,d;
  for(let back=0.36;back<1.2;back+=0.04){
    L=add(sL,mul(norm([0.06,-1,-back]),R));const fwd=norm([-0.22,0.2,1]);
    d=40;while(d<90&&len(sub(add(L,mul(fwd,d)),sR))<R)d+=0.5;   // slide forward along the shaft to the base hand's reach
    B=add(L,mul(fwd,d));if(d>=74)break;
  }
  return Object.assign(body,{G:B,D:norm(sub(L,B)),choke:6,gR:0,gL:len(sub(L,B)),offL:0,offR:0,eL:[1,-0.2,-0.4],eR:[-1,-0.2,0.3]})};
const ROW_R=(extra)=>mirror(ROW_L(extra&&Object.assign({},extra,'twist' in extra?{twist:-extra.twist}:{},'hipYaw' in extra?{hipYaw:-extra.hipYaw}:{})));
// Sword switch (Chris): from the row position the base hand lets go; the lead hand drives the mace forward
// like a sword thrust; the other hand takes it at the same spot and carries it down into the row position on
// the other side. from: a row position with the right hand leading (head hand) or the left (by D side).
function swordSwitch(from){
  const right=from.gR>from.gL;                 // right hand is the lead (on the head side)
  const L=right?mirror(from):from;              // build it for a left lead, mirror back if needed
  const lead=add(L.G,mul(L.D,L.gL));
  const tip=[6,120,48],dir=norm([0,-0.05,-1]),d=L.gL;
  const thrust=Object.assign({},L,{P:[0,93,0],pitch:0,yaw:0,hipYaw:0,twist:0,G:sub(tip,mul(dir,d)),D:dir,gL:d,gR:d,offR:1,offL:0,freeR:[-20,92,4],
    eL:[1,-0.5,-0.2],eR:[-1,-0.5,-0.2],pass:false});
  const let_=Object.assign({},L,{offR:1,freeR:[-20,92,4]});
  const caught=Object.assign({},thrust,{offR:0});
  const handed=Object.assign({},caught,{offL:1,freeL:[20,92,4]});
  const to=mirror(Object.assign({},L));
  const k=[[0,L],[0.2,let_],[0.7,thrust],[0.9,caught],[1.05,handed],[1.6,Object.assign({},mirror(let_),{offL:1,freeL:[20,92,4]})],[1.8,to]];
  void lead;
  return right?mirrorKF(k):k;
}
function swordSwitchMove(){
  // order -> row position (left leads) -> sword switch to the right -> sword switch back -> order
  const a=ROW_L(),b=ROW_R();
  return chain([[0,STAND],[0.7,a],[1.0,{}]],swordSwitch(a),[[0,b],[0.4,{}]],swordSwitch(b),[[0,Object.assign({},a)],[0.3,{}],[1.0,Object.assign({},STAND)],[1.2,{}]]);
}
function uppercut(){
  // Starts in the row position (Chris): right hand (the lead) at the head, the mace level along the right side,
  // head behind. Wide grip, right side working (right hand on the head). Horizontal along the right side with the head
  // toward the rear; the hips and shoulders turn it through a diagonal in front of the body (head up) to
  // horizontal along the left side; then back down the same way.
  const pose=(yaw,pitch,base,head,extra)=>Object.assign({P:[0,90,-2],pitch,yaw,hipYaw:yaw*0.5,feet:{L:[16,8,4],R:[-16,8,-4]},turn:12,
    eL:[1,-0.8,-0.2],eR:[-1,-0.8,-0.2]},wide(base,head,'R'),extra||{});
  // the row position, wound up, head to the rear; through a diagonal in front with the
  // head low; finish level and high along the left side
  // twist: the chest turns on the spine with the mace, loaded toward the right side at the start and wound
  // through to the left at the finish (positive twist turns the chest to the right)
  const start=ROW_R({twist:32,hipYaw:-12});
  const mid=Object.assign(pose(-10,16,[16,136,22],[-20,84,30],{pass:true,twist:6}),{P:[0,88,-3]});
  const end=Object.assign(pose(30,0,[30,162,-50],[18,164,20],{tR:0.4,fyR:24,eL:[1,0,-0.3],eR:[-0.6,-0.6,0.4],twist:-30}),{P:[0,92,0]});
  const swing=Object.assign(pose(-22,12,[-4,122,40],[-30,88,-4],{pass:true,twist:22}),{P:[0,89,-3]});
  const back=Object.assign({},mid,{tR:0.15,fyR:8});
  const home=Object.assign({},STAND,{tR:0,fyR:0,twist:0});
  const st=Object.assign({},start,{tR:0,fyR:0}),sw2=Object.assign({},swing,{tR:0,fyR:0});
  const reps=[[0,st],[0.2,{}],[0.4,swing],[0.6,mid],[0.95,end],[1.15,{}],[1.5,back],[1.7,sw2],[1.9,st],[2.1,{}],
    [2.3,swing],[2.5,mid],[2.85,end],[3.05,{}],[3.4,back],[3.6,sw2],[3.8,st],[4.0,{}]];
  if(arguments[0]==='parts')return {st,swing,mid,end,back,sw2};
  const sword=swordSwitch(st);
  return chain([[0,mirror(STAND)],[0.6,start],[0.9,{}]],reps.slice(1).map(([t,p])=>[t-0.2+0.2,p]),sword,mirrorKF(reps).slice(1),
    [[0,Object.assign({},home)],[0.25,{}]]);
}

function paddle(){
  // Paddle (Chris), from the row position on the lead (left) side: the lead hand pushes the head straight out
  // to the front, level, while the support hand brings the shaft up to vertical (base up, head down in front, like a paddle
  // blade in the water). The head is drawn down and back in a paddling arc as the support hand pushes the
  // base down; the arc finishes with the lead hand bringing the head back up behind and the support hand
  // settling the mace back into the row position. Three strokes, a sword switch, the other side.
  // poses placed by the lead hand (near the head, as in the row position); the base hand is up the shaft
  const row=ROW_L(),gl=row.gL;
  const at=(lead,D,pitch,yaw,pass)=>{const d=norm(D);return Object.assign({},row,{G:sub(lead,mul(d,gl)),D:d,pitch,yaw,P:[0,93-pitch*0.15,-pitch*0.2],pass:!!pass})};
  // the forward push is level: the head travels straight forward past the hip as the base rises
  const reach=at([18,108,6],[0.05,-0.97,-0.25],8,10,true);     // head beside the hip, shaft near vertical
  const catch_=at([17,100,38],[0.1,-0.9,0.42],12,8);           // head out in front at the same height, base up
  const pull=at([16,82,20],[0.12,-1,-0.05],26,12,true);        // head down beside the leg
  const back=at([15,98,-12],[0.12,-0.6,-0.8],10,16,true);      // head coming back up behind
  const stroke=t=>[[t+0.45,reach],[t+0.75,catch_],[t+0.95,{}],[t+1.4,pull],[t+1.75,back],[t+2.05,Object.assign({},row)],[t+2.25,{}]];
  let left=[[0,row],[0.3,{}]];for(let i=0;i<3;i++)left=left.concat(stroke(0.3+2.25*i));
  const right=mirrorKF(left);
  return chain([[0,STAND],[0.7,row],[0.9,{}]],left.slice(1),swordSwitch(row),right.slice(1),
    [[0,ROW_R()],[0.7,Object.assign({},mirror(STAND))],[0.95,{}]]);
}

function handSwitches(){
  // Wide grip: right hand on the head out level to the right, left hand on the base. The head travels
  // level to the center while the base swings down and the left hand slides up the shaft to meet the right
  // at the head (prayer). Then the left hand carries the head out level to the left while the right hand
  // slides down to the base. The head stays at the same height the whole time.
  const H=124,X=52,SP=84,N=4;
  const at=(k,dir)=>{                         // k: 0 at the side .. 1 at the center
    const th=k*Math.PI/2,head=[dir*X*(1-k),H,24+6*k];
    const D=norm([dir*Math.cos(th),Math.sin(th),-0.04*k]);
    const G=sub(head,mul(D,SP));
    const o={G,D,choke:MACE-SP-6,eL:[1,-0.8,-0.1],eR:[-1,-0.8,-0.1],pass:k>0&&k<1};
    if(dir<0){o.gR=SP;o.gL=SP*0.95*k}else{o.gL=SP;o.gR=SP*0.95*k}
    return o;
  };
  const toCenter=(dir,t0)=>{const out=[];for(let i=0;i<=N;i++)out.push([t0+0.6*i/N,at(i/N,dir)]);return out};
  const fromCenter=(dir,t0)=>{const out=[];for(let i=N;i>=0;i--)out.push([t0+0.6*(N-i)/N,at(i/N,dir)]);return out};
  if(arguments[0]==='parts')return {at,toCenter,fromCenter};
  // center pose: both hands on the head; the centers from each side are the same place
  const seq=[[0,STAND],[0.6,at(0,-1)],[0.8,{}]]
    .concat(toCenter(-1,0.8).slice(1)).concat(fromCenter(1,1.4).slice(1)).concat([[2.2,{}]])
    .concat(toCenter(1,2.2).slice(1)).concat(fromCenter(-1,2.8).slice(1)).concat([[3.6,{}]])
    .concat([[4.2,Object.assign({},STAND)],[4.4,{}]]);
  return seq;
}

// High ready, or seatbelt (Chris): the lead hand at the mace head, the other at the base; the mace across
// the front of the body on a diagonal, head at the lead shoulder and base at the other hip. Left leads here.
const HIGH_READY=()=>Object.assign(wide([-15,94,20],[19,138,16],'L'),{eL:[1,-1,0.2],eR:[-1,-0.6,0.2]});
function highReady(){
  const one=[[0,STAND],[0.4,{}],[1.0,HIGH_READY()],[2.4,{}],[3.0,Object.assign({},STAND)],[3.3,{}]];
  return both(one);
}
function archerHold(){
  // Archer hold (Chris): the mace in line with the shoulders, the lead hand holding just below the head
  // straight out to the side, the other hand at the base by the chest. Prayer switch to the other side.
  const Y=138,d=76,X=72;
  const at=(k,dir,pass)=>{                  // k 0: archer to that side (dir 1 = left), 1: prayer at the center
    const th=k*Math.PI/2,head=[dir*X*(1-k),Y-12*k,6+22*k],D=norm([dir*Math.cos(th),Math.sin(th),0.02]);
    const o={P:STAND.P,pitch:0,yaw:0,G:sub(head,mul(D,d)),D,choke:MACE-d-14,pass:!!pass,
      eL:dir>0?vl([1,0,0],[1,-1,0],k):vl([1,0,-0.6],[1,-1,0],k),eR:dir>0?vl([-1,0,-0.6],[-1,-1,0],k):vl([-1,0,0],[-1,-1,0],k)};
    if(dir>0){o.gL=d;o.gR=d*0.94*k}else{o.gR=d;o.gL=d*0.94*k}
    return o};
  const sw=(t0,dir)=>{const o=[];for(let i=1;i<=4;i++)o.push([t0+0.15*i,at(i/4,dir,i<4)]);return o};
  const back=(t0,dir)=>{const o=[];for(let i=3;i>=0;i--)o.push([t0+0.15*(4-i),at(i/4,dir,i>0)]);return o};
  if(arguments[0]==='parts')return {at,sw,back};
  // starts from high ready and returns through it to the order position
  const hr=HIGH_READY(),T=1.1;
  return [[0,STAND],[0.6,hr],[0.9,{}],[0.8+T,at(0,1)],[2.3+T,{}]].concat(sw(2.3+T,1),back(2.9+T,-1),[[4.9+T,{}]],sw(4.9+T,-1),back(5.5+T,1),[[6.6+T,{}]],
    [[7.2+T,Object.assign({},hr)],[7.5+T,{}],[8.1+T,Object.assign({},STAND)],[8.3+T,{}]]);
}
function shieldPress(){
  // Shield press (Chris): the lead hand holds at the head, the other at the base; press the mace straight out
  // in front to full extension with the shaft vertical, like pushing out a shield, and bring it back.
  const g=(b,h,el,er,pass)=>Object.assign(wide(b,h,'L'),{eL:el,eR:er,pass:!!pass});
  const rack=g([0,92,24],[0,156,24],[0.7,-1,0.1],[-0.7,-1,0.1]),out=g([0,108,42],[0,172,42],[0.6,-0.6,0],[-0.6,-0.6,0]);
  // starts from high ready and returns through it to the order position
  const hr=HIGH_READY(),one=[[0,STAND],[0.6,hr],[0.9,{}],[1.4,rack],[1.6,{}]];let t=1.6;
  for(let i=0;i<3;i++){one.push([t+0.55,out],[t+0.85,{}],[t+1.4,Object.assign({},rack)],[t+1.6,{}]);t+=1.6}
  one.push([t+0.5,Object.assign({},hr)],[t+0.8,{}],[t+1.4,Object.assign({},STAND)],[t+1.6,{}]);
  return both(one);
}
function offsetPress(){return both(offsetPressKF(2))}
function offsetPressKF(reps){
  // mace horizontal with the head out to the left; pressed from the clean-rack position to overhead
  // offset hold (Chris): one hand on the base, the lead hand along the shaft; the closer it sits to the head
  // the easier it feels. Here the left hand leads, the head out to the left.
  const rack={G:[-17,132,18],D:[1,0,0.04],gR:0,gL:32,eL:[0.6,-1,0],eR:[-1,-1,0]};
  const tilt={G:[-8,118,24],D:norm([0.7,0.7,0.1]),gR:0,gL:20,pass:true};
  const top={G:[-17,188,6],D:[1,0,0.02],gR:0,gL:32,eL:[1,0.2,-0.2],eR:[-1,0.2,-0.2]};
  const one=[[0,STAND],[0.35,tilt],[0.7,rack],[0.95,{}]];let t=0.95;
  for(let i=0;i<reps;i++){one.push([t+0.6,top],[t+0.85,{}],[t+1.45,Object.assign({},rack)],[t+1.65,{}]);t+=1.65}
  one.push([t+0.35,Object.assign({},tilt)],[t+0.7,{G:STAND.G,D:STAND.D,gR:0,gL:10,eL:STAND.eL,eR:STAND.eR}],[t+0.85,{}]);
  return one;
}
function curl(sw){
  // Wide grip: the working hand (right) holds the head, the left hand the base. The shaft runs from
  // the left chest down to the right thigh; the right hand curls nearly straight up to the front of the
  // shoulder while the base swings out to the left.
  const low=wide([30,140,26],[-20,88,22],'R',{eL:[1,-1,0],eR:[-0.4,-1,-0.2]});
  const top=wide([50,128,22],[-20,132,26],'R',{eL:[1,-1,0],eR:[-0.4,-1,0.3]});
  const home={G:STAND.G,D:STAND.D,choke:6,gL:10,gR:0,eL:STAND.eL,eR:STAND.eR};
  if(!sw){
    // Ballistic curl 360 (Chris): from order to the curl as before, but the curl throws the mace into a 360 as
    // the curling (lead) hand slides down to the standard grip on top of the base hand. Back at the front,
    // the bottom (support) hand lets go, the mace falls to that side and the same hand catches it at the
    // head, ready to curl on that side; as it curls, the new support hand slides down to the base.
    const g={gL:0,gR:10,choke:6};               // right hand slid down on top of the left
    const o360=[
      {G:[-14,170,6],D:norm([-0.45,0.6,-0.66]),eL:[1,0.3,0.4],eR:[-0.4,0.6,0.4],pass:true},
      {G:[-7,172,-4],D:norm([-0.3,0.35,-0.88]),eL:[0.3,1,0.15],eR:[-0.3,1,0.15],pass:true},
      {G:[-3,175,-6],D:norm([-0.45,-0.55,-0.7]),eL:[0.3,1,0.15],eR:[-0.3,1,0.15],pass:true},
      {G:[0,176,-6],D:norm([0,-0.92,-0.38]),eL:[0.3,1,0.15],eR:[-0.3,1,0.15],pass:true},
      {G:[3,175,-6],D:norm([0.45,-0.55,-0.7]),eL:[0.3,1,0.15],eR:[-0.3,1,0.15],pass:true},
      {G:[7,172,-4],D:norm([0.3,0.35,-0.88]),eL:[0.3,1,0.15],eR:[-0.3,1,0.15],pass:true},
      {G:[9,150,18],D:norm([0.1,1,0]),eL:[0.4,-1,0.4],eR:[-0.4,-1,0.4],pass:true}].map(p=>Object.assign(p,g));
    // the 360 goes the other way from the curl: across and over the far (left) shoulder first, behind the
    // back, over the curling side's shoulder and back to the front
    o360.splice(0,o360.length,...o360.map(p=>Object.assign(mirror(p,false),g)));
    const front=Object.assign({G:[0,116,24],D:[0,1,0],eL:[1,-0.8,-0.3],eR:[-1,-0.8,-0.3]},g);
    // left hand lets go and the head falls to the left; the left hand catches it at the head while the
    // right hand, still 10 cm up the shaft, slides down to the base during the curl
    const fall=Object.assign({},front,{G:[2,118,26],D:norm([0.75,0.45,0.1]),offL:1,freeL:[22,110,18],pass:true});
    const lowL=mirror(low),topL=mirror(top),catchL=Object.assign({},lowL,{G:sub(lowL.G,mul(lowL.D,10)),gR:10,gL:lowL.gL+10});
    const side=[[0,low],[0.25,{}],[0.55,top]].concat(o360.map((p,k)=>[0.8+0.2*k,p]),[[2.25,front],[2.45,{}],[2.7,fall],[2.95,catchL],[3.15,{}],[3.45,topL]]);
    // the left curl goes on into the mirrored 360 and back to the front with the left hand on top
    const o360L=o360.map(p=>mirror(p)),frontL=mirror(front);
    const rest=o360L.map((p,k)=>[3.7+0.2*k,p]).concat([[5.15,frontL],[5.35,{}],[5.9,Object.assign({},STAND)],[6.1,{}]]);
    return [[0,STAND],[0.75,low]].concat(side.slice(1).map(([t,p])=>[t+0.75,p]),rest.map(([t,p])=>[t+0.75,p]));
  }
  // switch curl: keep the curl going up into an arc over the top; the hands meet at the head in the
  // middle of the arc and the left hand catches it into the low curl position on the left
  const arc=Object.assign(wide([0,88,22],[0,168,26],'R',{eL:[1,-1,0.3],eR:[-1,-1,0.3],pass:true}),{gL:wide([0,88,22],[0,168,26]).gR-4});
  const arcR=mirror(arc);
  const topL=mirror(top),lowL=mirror(low);
  return [[0,STAND],[0.75,low],[0.95,{}],[1.25,top],[1.55,arc],[1.85,topL],[2.2,lowL],[2.4,{}],
    [2.7,topL],[3.0,arcR],[3.3,top],[3.65,low],[3.85,{}],[4.15,top],[4.45,arc],[4.75,topL],[5.1,lowL],[5.3,{}],
    [5.8,Object.assign({},home,{gL:0,gR:10})],[6.1,home],[6.3,{}]];
}

function offsetRow(){
  // Offset bent-over row (Chris): offset grip (base hand on the base, lead hand along the shaft), the mace
  // level and low in front of the body with the head out to the lead side. Hinge with a flat back and row
  // it to the ribs, keeping it level in front the whole time. Left leads here; both().
  const base={P:[0,86,-18],pitch:55,yaw:0,feet:{L:[16,8,4],R:[-16,8,4]},turn:12};
  const grip={D:[1,0,0.03],choke:6,gR:0,gL:32};
  const low=Object.assign({},STAND,grip,{feet:base.feet,turn:12,G:[-17,90,20],eL:[1,-0.4,-0.3],eR:[-1,-0.4,-0.3]});
  const hang=Object.assign({},base,grip,{G:onBody(base,-16,44,52),eL:[1,-0.3,-0.4],eR:[-1,-0.3,-0.4],sc:[0,2]});
  const row=Object.assign({},base,grip,{G:onBody(base,-16,24,16),eL:[0.6,0.6,-0.6],eR:[-0.6,0.6,-0.6],sc:[0,-3]});
  const lift=Object.assign({},STAND,{G:[-8,100,26],D:norm([0.7,0.6,0.1]),gR:0,gL:20,pass:true});
  const one=[[0,STAND],[0.35,lift],[0.75,low],[1.1,{}],[1.7,hang],[1.9,{}],[2.4,row],[2.6,{}],[3.1,hang],[3.25,{}],[3.75,row],[3.95,{}],[4.45,hang],
    [5.05,Object.assign({},low)],[5.3,{}],[5.65,Object.assign({},lift)],[6.0,Object.assign({},STAND)],[6.2,{}]];
  return both(one);
}
function offsetMarch(){
  // bar horizontal at chest height with the weight out to the left; slow marching steps
  const hold={G:[-16,124,24],D:[1,0,0.05],gR:0,gL:32,eL:[0.6,-1,0],eR:[-1,-1,0]};
  const set={G:[-6,114,26],D:norm([0.7,0.7,0.1]),gR:0,gL:20,pass:true};
  const kneeL={feet:{L:[12,42,18],R:[-12,8,0]}},kneeR={feet:{L:[12,8,0],R:[-12,42,18]}},down={feet:STAND.feet};
  const one=[[0,STAND],[0.35,set],[0.7,hold],[0.9,{}],[1.35,kneeL],[1.8,down],[2.25,kneeR],[2.7,down],[3.15,kneeL],[3.6,down],
    [4.05,kneeR],[4.5,down],[4.85,set],[5.2,{G:STAND.G,D:STAND.D,gR:0,gL:10,eL:STAND.eL,eR:STAND.eR}],[5.4,{}]];
  return both(one);
}
function shoulderedLunge(){
  // mace resting on the right shoulder, head behind; reverse lunge each leg
  const sh={G:[-8,124,18],D:norm([-0.3,0.6,-0.74]),eL:[0.4,-1,0.5],eR:[-0.8,-1,0]};
  const set={G:[-6,118,24],D:norm([-0.2,0.9,-0.2]),pass:true};
  const bottom=side=>{const feet=side==='L'?{L:[12,15,-88],R:[-12,8,6]}:{L:[12,8,6],R:[-12,15,-88]};
    const pose={P:[0,54,-36],pitch:5,yaw:0,feet,tL:side==='L'?1:0,tR:side==='R'?1:0};
    return Object.assign(pose,{G:onBody(pose,-8,30,18),D:sh.D})};
  const up=Object.assign({},sh,{P:STAND.P,pitch:0,feet:STAND.feet,tL:0,tR:0});
  const upF=Object.assign({},STAND,up),bL=Object.assign({},upF,bottom('L')),bR=Object.assign({},upF,bottom('R'));
  return [[0,STAND],[0.4,set],[0.8,sh],[1.0,{}]].concat(stepKF(upF,bL,1.0,1.8,'L',true),[[1.8,bottom('L')],[2.1,{}]],stepKF(bL,upF,2.1,2.9,'L',false),
    [[2.9,up],[3.1,{}]],stepKF(upF,bR,3.1,3.9,'R',true),[[3.9,bottom('R')],[4.2,{}]],stepKF(bR,upF,4.2,5.0,'R',false),[[5.0,up],
    [5.2,{}],[5.55,set],[5.9,{G:STAND.G,D:STAND.D,eL:STAND.eL,eR:STAND.eR}],[6.1,{}]]);
}
function lungeTo360(){
  const lunge=reverseLunge('L'),turn=threeSixty();
  return both(chain(lunge,turn));
}
function plankPullThrough(){
  // high plank; the mace lies on the floor to the left. The right hand reaches under the chest and drags
  // it across to the right side, then the left hand drags it back.
  const feet={L:[16,8,-108],R:[-16,8,-108]};
  const plank=Object.assign({},STAND,{P:[0,40,-28],pitch:70,yaw:0,hipYaw:0,feet,turn:0,tL:1,tR:1,
    G:[18,4,-50],D:[0,0,1],gR:70,gL:70,choke:6,offL:1,offR:1,freeL:[17,3,18],freeR:[-17,3,18],
    eL:[1,0,-0.5],eR:[-1,0,-0.5],sc:[0,2]});
  const dip={P:[0,34,-28],pitch:72};
  const grabR=Object.assign({offR:0,eR:[-0.6,0.4,-0.4]},dip);
  const dragR={G:[-18,4,-50],D:[0,0,1],P:[0,38,-28],pitch:70};
  const relR={offR:1,eR:[-1,0,-0.5]};
  const grabL=Object.assign({offL:0,eL:[0.6,0.4,-0.4]},dip);
  const dragL={G:[18,4,-50],D:[0,0,1],P:[0,38,-28],pitch:70};
  const relL={offL:1,eL:[1,0,-0.5]};
  return [[0,plank],[0.5,{}],[1.0,grabR],[1.7,dragR],[2.0,relR],[2.4,{}],[2.9,grabL],[3.6,dragL],[3.9,relL],[4.3,{}]];
}


/* ---------- steel club ----------
   Reference: Dangerously Fit's "5 Best Steel Club Exercises for Beginners" and "Steel Club Training for
   Beginners: Complete Guide" (notes in the Arc & Iron project, steel-club-exercises.md). One club. The right hand
   works by default (gR:0 sits at G, just above the knob); one-handed moves park the left hand at the
   hip (offL:1). Two-handed moves stack the left hand above the right. both() mirrors to the other side. */
const CB2={len:CLUB,choke:3,gR:0,gL:7,offL:0,offR:0};                 // two hands, stacked
const CB1={len:CLUB,choke:3,gR:0,gL:7,offL:1,offR:0,freeL:[21,87,3]};  // right hand only
const C_ORDER2={G:[7,124,22],D:[0,1,0],eL:[1,-1,-0.25],eR:[-1,-1,-0.25]};      // order: hands at the sternum, elbows by the ribs, favouring the lead (top hand, left) side
const C_ORDER1={G:[-16,118,22],D:[0,1,0],eR:[-0.8,-1,-0.1]};                   // order position, right shoulder
const C_TWO=Object.assign({},STAND,CB2,C_ORDER2),C_ONE=Object.assign({},STAND,CB1,C_ORDER1);
const HINGE={P:[0,88,-3],pitch:16,feet:{L:[23,8,0],R:[-23,8,0]},turn:14,kneeOut:0.6};
const UPRIGHT={P:STAND.P,pitch:0,yaw:0,hipYaw:0,feet:STAND.feet,turn:STAND.turn,kneeOut:STAND.kneeOut};

function sideRocker(){
  // Two hands, wide hinge, club hanging in front of the shins. Rock it side to side like a pendulum and
  // shift onto the leg it swings toward.
  const hang=Object.assign({},HINGE,{G:[0,90,25],D:[0,-1,0.06],eL:[1,-0.5,-0.4],eR:[-1,-0.5,-0.4]});
  const to=x=>({P:[x*6,88,-3],yaw:x*6,hipYaw:x*3,G:[x*7,91,25],D:norm([x*0.62,-0.78,0.06])});
  return [[0,C_TWO],[0.25,{}],[0.75,hang],[1.25,to(1)],[1.8,to(-1)],[2.35,to(1)],[2.9,to(-1)],[3.4,{P:HINGE.P,yaw:0,hipYaw:0,G:hang.G,D:hang.D}],
    [3.95,Object.assign({},UPRIGHT,C_ORDER2)],[4.2,{}]];
}
function lateralSwing(){
  // One hand (right), wide hinge. The arm stays straight with the elbow locked and the shoulder is the pivot:
  // the hand stays at arm's length from the shoulder and the club stays in line with the arm as it swings
  // across the front, from outside the right leg to outside the left. The torso turns with it and the free
  // arm moves the other way. Keyframes every few degrees keep the hand on the arc, so the elbow never bends.
  const H=(f)=>{const yaw=f*16;return {P:[6*f,88,-3],pitch:16,yaw,hipYaw:yaw*0.45,roll:0,feet:{L:[23,8,0],R:[-23,8,0]},turn:14,kneeOut:0.6}};
  // f runs from -1 (club out past the right leg) to 1 (out past the left leg)
  const at=(f,pass)=>{const b=H(f),a=f*36*Math.PI/180,u=norm([Math.sin(a)*1.1,-Math.cos(a),0.27]);
    return Object.assign({},b,{G:add(shoulderOf(b,'R'),mul(u,57.5)),D:u,eR:[-0.3,-0.3,-1],freeL:[22-5*f,86,12-22*f],pass})};
  const sweep=(from,to,t0,dt)=>{const out=[],n=6;for(let k=1;k<=n;k++){const f=from+(to-from)*k/n;out.push([t0+dt*k/n,at(f,k<n)])}return out};
  const hang=at(0,false);
  return [[0,C_ONE],[0.25,{}],[0.75,hang]].concat(sweep(0,-1,0.75,0.5),sweep(-1,1,1.25,0.55),sweep(1,-1,1.8,0.55),sweep(-1,1,2.35,0.55),sweep(1,0,2.9,0.5),
    [[3.95,Object.assign({},UPRIGHT,C_ORDER1,{freeL:CB1.freeL})],[4.2,{}]]);
}
// Side swing (Dangerously Fit, "Steel Club Side Swing"; notes in the Arc & Iron project,
// steel-club-side-swing.md). The normal swing turned sideways: feet shoulder-width with the toes forward,
// cast the club low to one side with a 45-degree hinge back and toward that side, wait for it to cross in
// front of the knees, then snap the hips forward so it rises across the front to shoulder height on the
// other side, arms locked and the chest and eyes turned to the club. Same path back. Built swinging up to
// the right: the right arm is the long arm, so the right hand is on top (lead side) and the left hand is
// "married to the pommel". both() gives the other set, up to the left with the hands swapped.
const SS_FEET={L:[14,8,0],R:[-14,8,0]};
// hands at locked-arm length from the shoulders, out along u (world direction); the club carries on along D
function ssArms(body,u,D,extra){
  const mid=vl(shoulderOf(body,'L'),shoulderOf(body,'R'),0.5);
  return Object.assign({},body,{G:add(mid,mul(norm(u),45)),D:norm(D),eL:[1,-0.3,-0.2],eR:[-1,-0.3,-0.2]},extra||{});
}
function ssBody(P,pitch,yaw,extra){
  return Object.assign({P,pitch,yaw,hipYaw:yaw*0.45,roll:0,feet:SS_FEET,turn:4,kneeOut:0.35,tL:0,tR:0,fyL:0,fyR:0},extra||{});
}
// one hand on the handle (the right), at locked-arm length from that shoulder
function ssArm1(body,u,D,free,extra){
  return Object.assign({},body,{G:add(shoulderOf(body,'R'),mul(norm(u),55)),D:norm(D),eR:[-1,-0.3,-0.2],freeL:free,eL:[1,-0.4,-0.6]},extra||{});
}
function sideSwingKF(one){
  // weight on the right foot as the club casts low to the left (the coach's cue), hips back at 45 degrees
  const bottomB=ssBody([-4,85,-11],44,30);
  const lowB=ssBody([-1,87,-8],32,4);                 // still hinged while the club crosses the knees
  const riseB=ssBody([2,92,-3],12,-34);               // hips snapping through
  const topB=ssBody([4,94,0],0,-60);                  // tall, chest facing the club
  const standB=ssBody([0,94,0],0,0);
  const castB=ssBody([-2,90,-4],16,16);              // first cast: out to the side in front, then back
  let start,cast,bottom,low,rise,top;
  if(!one){
    const grip={len:CLUB,choke:3,gL:0,gR:7,offL:0,offR:0};
    start=Object.assign({},STAND,grip,ssArms(standB,[0,-0.94,0.34],[0,-1,0.12]));
    cast=ssArms(castB,[0.32,-0.88,0.36],[0.62,-0.62,0.48],{pass:true});
    bottom=ssArms(bottomB,[0.36,-0.9,0.24],[0.25,-0.72,-0.64]);
    low=ssArms(lowB,[0,-0.92,0.4],[-0.15,-0.9,0.4],{pass:true});
    rise=ssArms(riseB,[-0.72,-0.5,0.48],[-0.78,-0.38,0.5],{pass:true});
    top=ssArms(topB,[-0.9,0.02,0.44],[-0.88,0.18,0.44]);
  }else{
    // free arm held out the other way for balance
    const grip={len:CLUB,choke:3,gR:0,gL:7,offL:1,offR:0,freeL:[21,87,3]};
    const freeOut=(b,dir)=>add(shoulderOf(b,'L'),mul(norm(dir),52));
    start=Object.assign({},STAND,grip,ssArm1(standB,[0.05,-0.96,0.28],[0,-1,0.12],[21,87,3]));
    cast=ssArm1(castB,[0.36,-0.86,0.36],[0.62,-0.62,0.48],freeOut(castB,[0.6,-0.6,-0.5]),{pass:true});
    bottom=ssArm1(bottomB,[0.42,-0.86,0.3],[0.25,-0.72,-0.64],freeOut(bottomB,[0.5,-0.2,-0.84]));
    low=ssArm1(lowB,[0.08,-0.92,0.38],[-0.15,-0.9,0.4],freeOut(lowB,[0.8,-0.5,-0.3]),{pass:true});
    rise=ssArm1(riseB,[-0.75,-0.45,0.48],[-0.78,-0.38,0.5],freeOut(riseB,[0.85,-0.3,-0.4]),{pass:true});
    top=ssArm1(topB,[-0.9,0.02,0.44],[-0.88,0.18,0.44],freeOut(topB,[0.86,0.02,-0.5]));
  }
  const c=o=>Object.assign({},o);
  // the club travels the same path both ways: up through low and rise, back down through rise and low
  return [[0,start],[0.3,{}],[0.6,c(cast)],[0.95,c(bottom)],[1.05,{}],[1.35,c(low)],[1.6,c(rise)],[1.9,c(top)],[2.05,{}],
    [2.35,c(rise)],[2.6,c(low)],[2.95,c(bottom)],[3.1,{}],[3.4,c(low)],[3.65,c(rise)],[3.95,c(top)],[4.1,{}],
    [4.4,c(rise)],[4.7,Object.assign({},low)],[5.15,c(start)],[5.4,{}]];
}

function swipe(){
  // One hand (right, the lead), from order (Chris). Cast the club out to the front to full extension, then
  // swing it down with the arm straight, hinging at the waist as it goes past the outside of the knee and
  // behind you. Drive the hips (glutes) to swing it back up with the arm straight to full extension in front,
  // then come back in from extension as you cast the club behind the shoulder (the arm cast, elbow in at 90
  // degrees), and pull it back to order. The club stays outside the legs. both() gives the left side.
  const free={freeL:[22,92,6]};
  const B=(P,pitch,extra)=>Object.assign({P,pitch,yaw:0,hipYaw:0,roll:0,feet:WIDE,turn:15,kneeOut:0.5},extra||{});
  const arm=(b,u,D,pass)=>Object.assign({},b,{G:add(shoulderOf(b,'R'),mul(norm(u),REACH1)),D:norm(D),eR:[-1,-0.3,-0.2],lock:'R',pass:!!pass},free);
  const up=B([0,94,0],0),mid=B([0,91,-3],14),low=B([0,86,-6],32),deep=B([0,84,-8],40);
  const ext=arm(up,[-0.12,0.05,1],[-0.08,0.25,0.96],true);             // cast out in front, full extension
  const down=arm(mid,[-0.22,-0.6,0.77],[-0.2,-0.55,0.81],true);
  const knee=arm(low,[-0.3,-0.95,0.08],[-0.28,-0.92,-0.25],true);       // past the outside of the knee
  const behind=arm(deep,[-0.28,-0.8,-0.53],[-0.22,-0.45,-0.86]);         // behind you, hips back
  const drive=arm(mid,[-0.22,-0.5,0.84],[-0.15,-0.15,0.98],true);       // glutes: hips through
  const top=arm(up,[-0.12,0.3,0.95],[-0.06,0.62,0.78],true);            // back to full extension in front
  const U=Object.assign({},UPRIGHT,{feet:WIDE,turn:15},free);
  const tip=Object.assign({},U,{G:[-15,150,10],D:norm([-0.05,0.3,-0.95]),eR:[-0.3,0.6,1],pass:true});
  const cast=Object.assign({},U,{G:[-15,160,-2],D:norm([0.1,-0.9,-0.42]),eR:[-0.3,0.6,1]});
  const pull=Object.assign({},U,{G:[-15,154,10],D:norm([0,0.8,-0.6]),eR:[-0.3,0.6,1],pass:true});
  return [[0,C_ONE],[0.25,{}],[0.6,ext],[0.85,down],[1.05,knee],[1.25,behind],[1.4,{}],[1.65,Object.assign({},knee)],[1.85,drive],
    [2.1,top],[2.4,tip],[2.7,cast],[2.85,{}],[3.2,pull],[3.55,Object.assign({},UPRIGHT,C_ONE)],[3.75,{}]];
}
function sideClean(){
  // Two hands, club upright in order on the left side. Turn the torso to the right with the weight on the
  // left leg (held by the left glute) and cast the club out to the right; it swings down in front of the
  // body and up to the left while the weight shifts across to the right leg, then swings back up the same
  // path and is caught in left-side order again. both() gives the right side.
  const order=Object.assign({},TALL,{G:[13,124,20],D:norm([0.08,1,0]),eL:[1,-1,-0.25],eR:[-0.6,-1,-0.25]});
  const start=Object.assign({},C_TWO,order);
  const turnR={P:[5,93,0],pitch:0,yaw:-30,hipYaw:-12,feet:WIDE,turn:15,kneeOut:0.4,tR:0.25,fyR:-14,tL:0,fyL:0};
  const wind=Object.assign({},turnR,{G:onBody(turnR,9,30,22),D:norm([0.1,1,0]),eL:[1,-1,-0.25],eR:[-0.6,-1,-0.25]});
  const castR=Object.assign({},turnR,{G:[-22,126,32],D:norm([-0.82,0.25,0.5]),eL:[1,-0.4,-0.2],eR:[-1,-0.4,-0.2],pass:true});
  const low={P:[0,89,-3],pitch:12,yaw:0,hipYaw:0,tR:0,fyR:0,tL:0,fyL:0,feet:WIDE,turn:15,kneeOut:0.5,G:[0,98,30],D:norm([0,-0.8,0.6]),eL:[1,-0.6,-0.3],eR:[-1,-0.6,-0.3],pass:true};
  const left={P:[-5,92,-1],pitch:4,yaw:22,hipYaw:10,tL:0.25,fyL:14,tR:0,fyR:0,feet:WIDE,turn:15,kneeOut:0.4,G:[22,106,26],D:norm([0.85,-0.3,0.3]),eL:[1,-0.5,-0.2],eR:[-1,-0.5,-0.2]};
  return [[0,start],[0.25,{}],[0.65,wind],[0.8,{}],[1.15,castR],[1.5,low],[1.85,left],[1.95,{}],
    [2.3,Object.assign({},low)],[2.65,Object.assign({},castR)],[3.05,Object.assign({},wind,{pass:true})],[3.35,Object.assign({},start)],[3.55,{}]];
}

// One-handed circles (right hand, the lead; both() gives the left). Each starts with a horizontal push out
// in front from order, the club staying vertical; then the club drops into its swing with the arm long, so
// its offset weight turns the body (the torso turns with it and the weight shifts against it). The circle
// stays in front of the body, never over the head, and finishes caught with the elbow bent 90 degrees out
// to the right side, club upright; then the arm comes back to order. arm(body,u) puts the hand at arm's
// length from the right shoulder in direction u.
const armAt=(body,u,D,extra)=>Object.assign({},body,{G:add(shoulderOf(body,'R'),mul(norm(u),50)),D:norm(D),eR:[-0.4,-0.6,0.6],freeL:[22,92,6]},extra||{});
const CB_BODY={P:[0,93,0],pitch:0,yaw:0,hipYaw:0,roll:0,feet:{L:[16,8,0],R:[-16,8,0]},turn:15,kneeOut:0.4};
const body=(yaw,px)=>Object.assign({},CB_BODY,{yaw,hipYaw:yaw*0.45,P:[px,93,0]});
// order held on a turned body: elbow tight to the side, club upright at the right shoulder
const orderOn=b=>Object.assign({},b,{G:onBody(b,-16,24,22),D:[0,1,0],eR:[-0.6,-1,0.1],freeL:[22,92,6]});
// arm extended straight out from the turned torso at shoulder height, club still upright
const pushOn=b=>{const F=torsoFrame(b.P,b.pitch||0,b.yaw||0,b.roll||0,b.twist||0);
  return Object.assign({},b,{G:add(shoulderOf(b,'R'),add(mul(F.f,48),[0,-5,0])),D:[0,1,0],eR:[-1,-0.4,0],freeL:[22,92,6]})};
const PUSH=()=>pushOn(CB_BODY);
// the swing comes back to a 90-degree elbow with the elbow tucked to the side of the body, club upright
const CATCH90=()=>{const b=body(-6,2);return Object.assign({},b,{G:onBody(b,-19,22,28),D:norm([0,1,-0.05]),eR:[-0.3,-1,-0.1],freeL:[22,92,6]})};
// circle start: from order the torso turns to aim the club (still in order) the way the swing goes, then
// the arm extends to push it out. dir>0 turns toward the inside (left) for inside circles and mills,
// dir<0 toward the lead side (right) for outside circles and reverse mills.
function circleStart(dir){
  const b=body(30*dir,-2*dir);
  return [[0,C_ONE],[0.3,{}],[0.75,orderOn(b)],[0.9,{}],[1.3,pushOn(b)],[1.45,{}]];
}
// inside circle swing: drops in across the body, down, out to the right and up the right side
const insideSwing=()=>[
  armAt(body(14,-3),[0.55,0.05,0.83],[0.8,0.35,0.45],{pass:true}),
  armAt(body(16,-4),[0.35,-0.5,0.8],[0.4,-0.82,0.42],{pass:true}),
  armAt(body(2,0),[-0.1,-0.78,0.62],[-0.1,-0.95,0.3],{pass:true}),
  armAt(body(-14,4),[-0.72,-0.42,0.55],[-0.9,-0.3,0.3],{pass:true}),
  armAt(body(-16,4),[-0.95,0,0.32],[-0.6,0.76,0.25],{pass:true})];
// outside circle swing: drops out to the right, down, across the front to the left, up the inside and back
// across the front (below the head) to the right side
const outsideSwing=()=>[
  armAt(body(-14,3),[-0.6,0.05,0.8],[-0.8,0.35,0.45],{pass:true}),
  armAt(body(-16,4),[-0.45,-0.5,0.75],[-0.45,-0.8,0.4],{pass:true}),
  armAt(body(-2,0),[0.05,-0.78,0.62],[0.1,-0.95,0.3],{pass:true}),
  armAt(body(14,-4),[0.6,-0.42,0.68],[0.9,-0.3,0.3],{pass:true}),
  armAt(body(16,-4),[0.6,0.1,0.8],[0.5,0.78,0.35],{pass:true}),
  armAt(body(4,-1),[0.05,0.1,1],[-0.35,0.88,0.3],{pass:true})];
const seq=(t0,dt,poses)=>poses.map((p,i)=>[t0+i*dt,p]);
function circleKF(swing,dir){
  const sw=seq(1.7,0.3,swing);const t=sw[sw.length-1][0];
  return circleStart(dir).concat(sw,[[t+0.35,CATCH90()],[t+0.55,{}],[t+1.0,Object.assign({},UPRIGHT,C_ONE)],[t+1.2,{}]]);
}
function insideCircle(){return circleKF(insideSwing(),1)}
function outsideCircle(){return circleKF(outsideSwing(),-1)}
// Arm cast, two hands (also called a pullover), order on the lead (left, top hand) side. Arm cast over the left shoulder; the lead
// (top) elbow stays in at 90 degrees in front, and the supporting (right) elbow goes vertical, the bicep by
// the ear and the forearm reaching over the top of the head to the club. Then pull it back over the
// shoulder to order.
// Side swipe: one hand (right), from order. An outside circle carries the club to the far (left) side, low; then the return swing
// carries the club up the right side, and instead of stopping at shoulder height it goes on up and over the
// shoulder into a side arm cast: the elbow opens out to the side and the club drops behind the right shoulder. Pull it back over the
// shoulder to order.
function sideSwipe(){
  // from order: turn toward the lead side and push out, and an outside circle (out, down and across the
  // front) carries the club to the far side, low, where the side swing's return begins
  const kf=sideSwingKF(true),pose=at=>kf.find(([t])=>Math.abs(t-at)<1e-6)[1];
  const circ=circleStart(-1).concat(seq(1.7,0.28,outsideSwing().slice(0,4)));const tc=circ[circ.length-1][0];
  const head=circ.concat([[tc+0.3,Object.assign({},pose(0.95),{pass:true})],[tc+0.6,pose(1.35)],[tc+0.85,pose(1.6)]]);const t=head[head.length-1][0];
  const free=[21,87,3];
  const high=ssArm1(ssBody([2,94,-1],2,-34),[-0.85,0.45,0.28],[-0.5,0.85,0.15],free,{pass:true});
  const b=ssBody([0,94,0],0,-12);
  // the club carries on up and over the shoulder, toward the head and back, before it drops behind
  const over=Object.assign({},ssBody([0,94,0],0,-18),{G:[-22,162,6],D:norm([0.2,0.6,-0.77]),eR:[-1,0.3,0.2],freeL:free,pass:true});
  const openCast=Object.assign({},b,{G:[-23,163,-2],D:norm([-0.05,-0.9,-0.42]),eR:[-1,0.3,0],freeL:free});
  const pull=Object.assign({},ssBody([0,94,0],0,-6),{G:[-20,156,10],D:norm([-0.1,0.8,-0.58]),eR:[-1,0.2,0.3],freeL:free,pass:true});
  const front=Object.assign({},ssBody([0,94,0],0,0),{G:[-16,146,24],D:norm([-0.2,0.7,0.68]),eR:[-1,-0.6,0.2],freeL:free,pass:true});
  return head.concat([[t+0.3,high],[t+0.55,over],[t+0.8,openCast],[t+0.95,{}],[t+1.25,pull],[t+1.5,front],[t+1.9,Object.assign({},C_ONE)],[t+2.1,{}]]);
}
// the two-hand arm cast's positions, shared by the arm cast, the arm cast to flag press, the barbarian squat
// and the gamma cast so the arm cast looks the same in all of them
const AC2={order:{G:[9,124,22],D:[0,1,0],eL:[1,-1,-0.25],eR:[-1,-1,-0.25]},
  tip:{G:[11,156,10],D:norm([0.1,0.35,-0.93]),eL:[0.4,-0.5,1],eR:[-0.3,1,0.2],pass:true},
  back:{G:[9,177,-4],D:norm([0.08,-0.9,-0.42]),eL:[0.4,-0.5,1],eR:[-0.2,1,0.1]},
  pull:{G:[11,162,8],D:norm([0.05,0.8,-0.6]),eL:[0.4,-0.5,1],eR:[-0.3,1,0.2],pass:true}};
const ac2=(k,extra)=>Object.assign({},AC2[k],extra||{});
function twoArmCast(){
  return [[0,Object.assign({},C_TWO,AC2.order)],[0.3,{}],[0.7,ac2('tip')],[1.05,ac2('back')],[1.3,{}],[1.65,ac2('pull')],[2.0,ac2('order')],[2.25,{}]];
}
// Arm cast, one hand (right hand; also called a pullover): arm cast over the right shoulder with the elbow bent 90 degrees and in,
// club hanging behind; pull it back over the shoulder to order.
function armCast(){
  const tip={G:[-15,150,10],D:norm([-0.05,0.3,-0.95]),eR:[-0.3,0.6,1],pass:true};
  const back={G:[-15,160,-2],D:norm([0.1,-0.9,-0.42]),eR:[-0.3,0.6,1]};
  const pull={G:[-15,154,10],D:norm([0,0.8,-0.6]),eR:[-0.3,0.6,1],pass:true};
  return [[0,C_ONE],[0.3,{}],[0.7,tip],[1.05,back],[1.3,{}],[1.65,pull],[2.0,Object.assign({},C_ORDER1)],[2.25,{}]];
}
function flagPress(){
  // One hand. From order on the right, press the club straight out in front at shoulder height, club
  // upright, then bring it back to order. Twice.
  const out={G:[-16,136,56],D:norm([0,1,0.05]),eR:[-1,-0.3,0]};
  return [[0,C_ONE],[0.3,{}],[0.8,out],[1.05,{}],[1.55,Object.assign({},C_ORDER1)],[1.75,{}],[2.25,Object.assign({},out)],[2.5,{}],[3.0,Object.assign({},C_ORDER1)],[3.2,{}]];
}
function flagPressTwo(){
  // Two hands, order on the lead (left, top hand) side: press straight out in front at shoulder height, club
  // upright, and back. Twice.
  const order=Object.assign({},C_ORDER2,{G:[9,124,22]});
  const out={G:[6,136,50],D:norm([0,1,0.05]),eL:[1,-0.3,0],eR:[-1,-0.3,0]};
  return [[0,Object.assign({},C_TWO,order)],[0.3,{}],[0.8,out],[1.05,{}],[1.55,Object.assign({},order)],[1.75,{}],[2.25,Object.assign({},out)],[2.5,{}],[3.0,Object.assign({},order)],[3.2,{}]];
}
function torchPressTwo(){
  // Two hands, club upright in order on the lead side; press it straight up and lower, club vertical.
  const order=Object.assign({},C_ORDER2,{G:[9,124,22]});
  const top={G:[7,181,22],D:[0,1,0],eL:[1,-0.2,0.2],eR:[-1,-0.2,0.2]};
  return [[0,Object.assign({},C_TWO,order)],[0.3,{}],[0.9,top],[1.15,{}],[1.75,Object.assign({},order)],[1.95,{}],[2.55,Object.assign({},top)],[2.8,{}],[3.4,Object.assign({},order)],[3.6,{}]];
}
function mill(){
  // One hand (right). Big circle: push out, then an inside circle with the arm long, rising up the right side
  // with the elbow opening out to the side (club upright). Small circle, with no stop: cast it behind
  // the head, let it swing down behind the right shoulder and round, and pull it back in front to order. The
  // body turns against the weight the whole way.
  const big=circleStart(1).concat(seq(1.7,0.28,insideSwing()));
  const t=big[big.length-1][0]+0.32;
  const cast=Object.assign({},body(12,0),{G:[-26,166,-2],D:norm([0.55,0.1,-0.83]),eR:[-1,0.2,0.3],pass:true});
  const behind=Object.assign({},body(16,-3),{G:[-15,160,-2],D:norm([0.15,-0.9,-0.4]),eR:[-0.3,0.6,1]});
  const round=Object.assign({},body(8,0),{G:[-16,158,6],D:norm([-0.92,-0.2,-0.3]),pass:true});
  const front=Object.assign({},body(0,0),{G:[-15,146,26],D:norm([-0.3,0.65,0.7]),eR:[-1,-0.6,0.2],pass:true});
  // from the 90 at the side the elbow lifts out to the side (club still upright) before the cast behind the head
  const out90=Object.assign({},body(-8,3),{G:[-36,160,8],D:norm([-0.1,1,-0.05]),eR:[-1,-0.3,-0.2],pass:true});
  return big.concat([[t,out90],[t+0.3,cast],[t+0.6,behind],[t+0.75,{}],[t+1.05,round],[t+1.35,front],[t+1.75,Object.assign({},UPRIGHT,C_ONE)],[t+1.95,{}]]);
}
function reverseMill(){
  // One hand (right). Big circle: push out, then an outside circle with the arm long. Small circle, the same
  // way round, with no stop in between: cast it over the right (lead)
  // shoulder, let it swing down behind, carry on round behind the head to the left and up, and pull it back
  // over the lead shoulder to order. The body turns against the weight.
  const big=circleStart(-1).concat(seq(1.7,0.28,outsideSwing()));
  const t=big[big.length-1][0]+0.32;
  const outR=Object.assign({},body(-12,2),{G:[-20,163,0],D:norm([-0.85,0.1,-0.5]),eR:[-0.5,0.5,0.8],pass:true});
  const down=Object.assign({},body(-14,3),{G:[-15,160,-2],D:norm([0.15,-0.9,-0.4]),eR:[-0.3,0.6,1]});
  const left=Object.assign({},body(-4,0),{G:[-13,164,-2],D:norm([0.9,-0.05,-0.42]),eR:[-0.3,0.7,0.8],pass:true});
  const up=Object.assign({},body(4,0),{G:[-18,166,0],D:norm([-0.25,0.88,-0.4]),eR:[-0.4,0.6,0.8],pass:true});
  const front=Object.assign({},body(0,0),{G:[-17,150,22],D:norm([-0.2,0.7,0.68]),eR:[-1,-0.6,0.2],pass:true});
  return big.concat([[t,outR],[t+0.3,down],[t+0.45,{}],[t+0.75,left],[t+1.0,up],[t+1.3,front],[t+1.7,Object.assign({},UPRIGHT,C_ONE)],[t+1.9,{}]]);
}
// ---- from the Dangerously Fit switch and half mill videos ----
// a body turned to one side (dir 1 = turned left, -1 = turned right), pivoting on the back foot ("squish
// the bug": heel up, ball of the foot turning)
const tb=(dir,deg=35)=>Object.assign({},CB_BODY,{yaw:deg*dir,hipYaw:deg*0.55*dir,P:[-3*dir,93,0],
  tR:dir>0?0.45:0,fyR:dir>0?deg:0,tL:dir<0?0.45:0,fyL:dir<0?-deg:0});
// rotational torch press, right hand: from order on a turned body, drive the club forward and up in the
// direction you've turned, finishing in a forearm lock with the club upright like a torch; the free arm
// reaches forward and out; pull it back down to order with the lat.
function rtpTop(b){
  const F=torsoFrame(b.P,b.pitch||0,b.yaw||0,b.roll||0,b.twist||0),sR=shoulderOf(b,'R'),sL=shoulderOf(b,'L');
  const u=norm(add(mul(F.f,0.55),[0,0.84,0]));
  return Object.assign({},b,{G:add(sR,mul(u,54)),D:[0,1,0],eR:[-1,-0.2,0.2],freeL:add(sL,mul(norm(add(mul(F.f,0.8),mul(F.l,0.55))),50))});
}
// Rotational torch press (Chris): cross-body only. The lead (right) hand turns in toward the other side: a
// full 90 degree turn of the torso, pivoting on the back (right) foot, pressing the club up to a forearm lock
// as you turn. Then turn back to the front, bringing the club back in to order on the way.
function rotTorchPress(){
  const b90=Object.assign({},tb(1,90),{fyR:70,tR:0.6}),b45=Object.assign({},tb(1,45),{fyR:38,tR:0.35});
  const top=rtpTop(b90);
  const mid=b=>{const o=orderOn(b),t=rtpTop(b);return Object.assign({},t,{G:mul(add(o.G,t.G),0.5),D:[0,1,0],eR:[-0.8,-0.6,0.3],pass:true})};
  return [[0,C_ONE],[0.25,{}],[0.75,mid(b45)],[1.25,top],[1.5,{}],[2.0,mid(b45)],[2.5,Object.assign({},UPRIGHT,C_ONE)],[2.7,{}]];
}
// the half reverse mill done facing front, for flows: over the lead shoulder, down behind, round behind the
// head and up, and back to order in front
function halfRevMillFront(){
  const step=(deg,extra)=>Object.assign({},tb(deg>=0?1:-1,Math.abs(deg)),extra);
  return [[0,C_ONE],[0.2,{}],
    [0.5,step(-14,{G:[-20,163,0],D:norm([-0.85,0.1,-0.5]),eR:[-0.5,0.5,0.8],pass:true})],
    [0.8,step(-8,{G:[-15,160,-2],D:norm([0.15,-0.9,-0.4]),eR:[-0.3,0.6,1],pass:true})],
    [1.1,step(6,{G:[-13,164,-2],D:norm([0.9,-0.05,-0.42]),eR:[-0.3,0.7,0.8],pass:true})],
    [1.35,step(4,{G:[-18,166,0],D:norm([-0.25,0.88,-0.4]),eR:[-0.4,0.6,0.8],pass:true})],
    [1.65,Object.assign({},UPRIGHT,{G:[-17,150,22],D:norm([-0.2,0.7,0.68]),eR:[-1,-0.6,0.2],pass:true})],
    [1.95,Object.assign({},UPRIGHT,C_ONE)],[2.15,{}]];
}
// half reverse mill: from order turned left, the small outside circle behind the head (over the right
// shoulder, down behind, round behind the head and up), and the club whips the body round to face right
function halfReverseMill(){
  const a=tb(1),z=tb(-1);
  const step=(deg,extra)=>Object.assign({},tb(deg>=0?1:-1,Math.abs(deg)),extra);
  return [[0,Object.assign({},C_ONE,orderOn(a))],[0.2,{}],
    [0.5,step(25,{G:[-20,163,0],D:norm([-0.85,0.1,-0.5]),eR:[-0.5,0.5,0.8],pass:true})],
    [0.8,step(10,{G:[-15,160,-2],D:norm([0.15,-0.9,-0.4]),eR:[-0.3,0.6,1],pass:true})],
    [1.1,step(-8,{G:[-13,164,-2],D:norm([0.9,-0.05,-0.42]),eR:[-0.3,0.7,0.8],pass:true})],
    [1.35,step(-22,{G:[-18,166,0],D:norm([-0.25,0.88,-0.4]),eR:[-0.4,0.6,0.8],pass:true})],
    [1.7,orderOn(z)],[1.9,{}]];
}
// half mill: from order turned right, the small inside circle behind the head (elbow out to the side, cast
// behind the head, down behind the right shoulder and round to the front), whipping the body back to the left
function halfMill(){
  const a=tb(-1),z=tb(1);
  const step=(deg,extra)=>Object.assign({},tb(deg>=0?1:-1,Math.abs(deg)),extra);
  return [[0,Object.assign({},C_ONE,orderOn(a))],[0.2,{}],
    [0.5,step(-22,{G:[-36,160,8],D:norm([-0.1,1,-0.05]),eR:[-1,-0.3,-0.2],pass:true})],
    [0.8,step(-6,{G:[-26,166,-2],D:norm([0.55,0.1,-0.83]),eR:[-1,0.2,0.3],pass:true})],
    [1.1,step(10,{G:[-15,160,-2],D:norm([0.15,-0.9,-0.4]),eR:[-0.3,0.6,1],pass:true})],
    [1.4,step(24,{G:[-16,158,6],D:norm([-0.92,-0.2,-0.3]),pass:true})],
    [1.75,orderOn(z)],[1.95,{}]];
}
// switch moves change hands every rep: the free hand catches the club as it arrives on that hand's side
// (or at the navel for the shield cast), and the next rep starts from there with the new hand. Each is
// built right hand to left; both() mirrors it for the way back.
// the free (left) hand catches the club upright in left-side order; the right hand lets go
const catchLeft=()=>({G:[16,118,22],D:[0,1,0],offL:0,offR:0,gR:0,gL:7,eL:[1,-1,-0.1],eR:[-0.5,-1,0.6],yaw:0,hipYaw:0});
const leftHas=()=>Object.assign({},UPRIGHT,mirror(C_ONE));
// switch shield cast: the cast starts and ends at the navel; the club comes down to the navel, where the
// other hand catches it and begins its own cast
function switchShield(){
  const navel={G:[-2,108,26],D:[0,1,0],eR:[-0.6,-1,0.2],freeL:[22,92,6]};
  const k=oneArmShield();
  const mid=k.filter(([t])=>t>=0.5&&t<=2.4);          // lift ... front
  const t=mid[mid.length-1][0];
  return [[0,Object.assign({},C_ONE,navel)],[0.25,{}]].concat(mid,[[t+0.4,Object.assign({},navel,{G:[-1,108,26],pass:true})],
    [t+0.6,{G:[0,108,26],D:[0,1,0],offL:0,offR:0,gR:0,gL:7,eL:[1,-1,-0.1],eR:[-1,-1,-0.1]}],[t+0.8,{}]]);
}
// switch reverse mill: the reverse mill, then an extra outside circle carries the club across to the left
// side, where the left hand catches it
function switchRevMill(){
  const k=reverseMill();const body=k.slice(0,k.length-2);   // up to the pull to the front, without stopping at order
  const t=body[body.length-1][0];
  const circ=seq(t+0.3,0.28,outsideSwing().slice(0,5));const tc=circ[circ.length-1][0];
  return body.concat(circ,[[tc+0.35,catchLeft()],[tc+0.5,{}],[tc+0.75,leftHas()],[tc+0.9,{}]]);
}
// switch 180, right hand to left: order with the elbow tucked; rotate through the upper back (away from the
// club); cast it away to the right with the arm locked; it swings down and across the front in a low U and
// up the left side, where the left hand catches it upright on top.
// one-hand 180 (right hand, it never leaves it): order with the elbow tucked; rotate through the upper back
// and cast the club away to the right with the arm locked; it swings down and across the front in a low
// U (an outside circle) and up the left side into a cross-body order, club upright in front of the left
// chest. Then cast it back out to the left to reverse the circle, down and across, and up to order.
function oneHand180(){
  const free=[21,87,3];
  const armR=(b,u,D,extra)=>Object.assign({},b,{G:add(shoulderOf(b,'R'),mul(norm(u),55)),D:norm(D),eR:[-1,-0.3,-0.2],freeL:free},extra||{});
  const B=(yaw,extra)=>Object.assign({},CB_BODY,{yaw,hipYaw:yaw*0.35},extra||{});
  const rot=B(20);
  const castOut=armR(B(12),[-0.95,-0.05,0.3],[-0.75,0.6,0.2],{pass:true});
  const downR=armR(B(-4),[-0.6,-0.72,0.35],[-0.55,-0.8,0.25],{pass:true});
  const bottom=armR(B(-2,{P:[0,90,-2],pitch:6}),[0.1,-0.92,0.38],[0.05,-1,0.15],{pass:true});
  const upL=armR(B(-14),[0.6,-0.55,0.58],[0.7,-0.6,0.3],{pass:true});
  const highL=armR(B(-18),[0.62,-0.05,0.78],[0.55,0.78,0.3],{pass:true});
  // cross-body order: right hand in front of the left chest, club upright, elbow across the body
  const cross=Object.assign({},B(-20),{G:[9,124,24],D:[0,1,0],eR:[-0.2,-1,0.5],freeL:free});
  // and back: cast out to the left, down and across, up the right side to order
  const castL=armR(B(-12),[0.85,-0.05,0.55],[0.75,0.6,0.2],{pass:true});
  const downL=armR(B(4),[0.55,-0.7,0.48],[0.55,-0.8,0.25],{pass:true});
  const bottom2=armR(B(2,{P:[0,90,-2],pitch:6}),[-0.05,-0.92,0.38],[-0.05,-1,0.15],{pass:true});
  const upR=armR(B(14),[-0.65,-0.55,0.5],[-0.7,-0.6,0.3],{pass:true});
  const highR=armR(B(16),[-0.92,-0.05,0.38],[-0.55,0.78,0.3],{pass:true});
  return [[0,C_ONE],[0.25,{}],[0.6,Object.assign({},rot,{G:onBody(rot,-16,24,22),D:[0,1,0],eR:[-0.6,-1,0.1],freeL:free})],[0.75,{}],
    [1.05,castOut],[1.35,downR],[1.6,bottom],[1.85,upL],[2.1,highL],[2.45,cross],[2.65,{}],
    [2.95,castL],[3.25,downL],[3.5,bottom2],[3.75,upR],[4.0,highR],[4.35,Object.assign({},UPRIGHT,C_ONE)],[4.55,{}]];
}
function switch180(){
  const free=[21,87,3],rot=Object.assign({},CB_BODY,{yaw:20,hipYaw:6});
  const armR=(b,u,D,extra)=>Object.assign({},b,{G:add(shoulderOf(b,'R'),mul(norm(u),55)),D:norm(D),eR:[-1,-0.3,-0.2],freeL:free},extra||{});
  const castOut=armR(Object.assign({},CB_BODY,{yaw:12,hipYaw:4}),[-0.95,-0.05,0.3],[-0.75,0.6,0.2],{pass:true});
  const downR=armR(Object.assign({},CB_BODY,{yaw:-4,hipYaw:-2}),[-0.6,-0.72,0.35],[-0.55,-0.8,0.25],{pass:true});
  const bottomB=Object.assign({},CB_BODY,{yaw:-2,hipYaw:-1,P:[0,90,-2],pitch:6});
  const bottom=armR(bottomB,[0.1,-0.92,0.38],[0.05,-1,0.15],{pass:true});
  // the right arm carries on across and up the left side, where the left hand catches it
  const upL=armR(Object.assign({},CB_BODY,{yaw:-14,hipYaw:-5}),[0.6,-0.55,0.58],[0.7,-0.6,0.3],{pass:true});
  const highL=armR(Object.assign({},CB_BODY,{yaw:-18,hipYaw:-6}),[0.62,-0.05,0.78],[0.55,0.78,0.3],{pass:true});
  return [[0,C_ONE],[0.25,{}],[0.6,Object.assign({},rot,{G:onBody(rot,-16,24,22),D:[0,1,0]})],[0.75,{}],
    [1.05,castOut],[1.35,downR],[1.6,bottom],[1.85,upL],[2.1,highL],[2.4,catchLeft()],[2.55,{}],[2.8,leftHas()],[2.95,{}]];
}
function shieldCast(){
  // Two hands, club upright in front of the chest and close to the body like a shield. Hands rise beside
  // the right side of the head and the club drops behind that shoulder to hang down the back; the head of
  // the club circles round behind and comes back out over the same shoulder to the front.
  const shield={G:[-4,122,18],D:norm([0.28,0.96,0]),eL:[1,-1,0.1],eR:[-1,-1,0.1]};
  const behind={G:[-13,163,-2],D:norm([0.12,-0.9,-0.42]),eL:[0.5,1,0.2],eR:[-0.4,1,0.2]};
  const round={G:[-15,164,5],D:norm([-0.9,-0.2,-0.35]),pass:true};
  const over={G:[-10,152,16],D:norm([-0.45,0.6,0.66]),eL:[1,-0.6,0.2],eR:[-1,-0.6,0.2],pass:true};
  return [[0,Object.assign({},C_TWO,{G:[-7,124,22]})],[0.25,{}],[0.6,shield],[1.0,behind],[1.2,{}],[1.55,round],[1.85,over],[2.25,Object.assign({},C_ORDER2,{G:[-7,124,22]})],[2.45,{}]];
}
function torchPress(){
  // One hand. Club upright like a torch at the shoulder; press it up and a little out in front, club
  // vertical, and lower.
  const rack={G:[-17,128,12],D:[0,1,0],eR:[-0.5,-1,0.3]};
  const top={G:[-17,188,20],D:[0,1,0],eR:[-1,-0.2,0.2]};
  return [[0,C_ONE],[0.4,rack],[0.6,{}],[1.2,top],[1.45,{}],[2.05,rack],[2.25,{}],[2.65,Object.assign({},C_ORDER1)],[2.8,{}]];
}

const WIDE={L:[16,8,0],R:[-16,8,0]};
const atOrder=pose=>Object.assign({G:onBody(pose,7,30,22),D:[0,1,0],eL:C_ORDER2.eL,eR:C_ORDER2.eR},pose);
const SQUAT={P:[0,56,-14],pitch:22,yaw:0,hipYaw:0,feet:WIDE,turn:15,kneeOut:0.5};
const TALL={P:STAND.P,pitch:0,yaw:0,hipYaw:0,feet:WIDE,turn:15,kneeOut:0.3,tL:0,tR:0,fyL:0,fyR:0};
// side order: body turned toward one side (s=-1 right, 1 left), club upright in front of the turned chest;
// the back foot pivots on its toes
function sideOrder(s){
  const pose={P:STAND.P,pitch:0,yaw:s*38,hipYaw:s*24,feet:WIDE,turn:15,kneeOut:0.3,
    tL:s<0?0.45:0,tR:s>0?0.45:0,fyL:s<0?-38:0,fyR:s>0?38:0};
  return Object.assign({},pose,{G:onBody(pose,0,30,22),D:[0,1,0],eL:[1,-1,-0.2],eR:[-1,-1,-0.2]});
}
// two-hand arm cast positions: hands behind the head, elbows up beside the ears, club down the back
const BEHIND2={G:[0,166,-12],D:norm([0,-0.93,-0.36]),eL:[1,0.9,0.15],eR:[-1,0.9,0.15]};
const TIPBACK2={G:[0,146,14],D:norm([0,0.35,-0.94]),eL:[1,0,0.3],eR:[-1,0,0.3],pass:true};
const PULL2={G:[0,152,16],D:norm([0,0.85,-0.5]),eL:[1,-0.4,0.4],eR:[-1,-0.4,0.4],pass:true};

function oneArmShield(){
  // One hand (right), from order. Cast the club over the opposite (left) ear so it swings down behind the
  // head and left shoulder, carry it round behind the back and pull it over the right (lead) shoulder back
  // to the front and into order. Like the two-hand shield cast.
  const lift={G:[-10,150,20],D:norm([0.25,0.85,-0.45]),eR:[-0.7,-0.2,1],pass:true};
  const overL={G:[-4,160,8],D:norm([0.55,0.35,-0.76]),eR:[-0.5,0.2,1],pass:true};
  const behindL={G:[-2,162,0],D:norm([0.25,-0.88,-0.4]),eR:[-0.4,0.5,1]};
  const across={G:[-12,162,-2],D:norm([-0.3,-0.85,-0.42]),eR:[-0.4,0.5,1],pass:true};
  const outR={G:[-17,160,0],D:norm([-0.88,-0.2,-0.42]),eR:[-0.4,0.6,0.9],pass:true};
  const overR={G:[-16,154,10],D:norm([-0.15,0.75,-0.64]),eR:[-0.4,0.4,1],pass:true};
  const front={G:[-15,146,24],D:norm([-0.2,0.7,0.68]),eR:[-1,-0.6,0.2],pass:true};
  return [[0,C_ONE],[0.25,{}],[0.6,lift],[0.9,overL],[1.2,behindL],[1.35,{}],[1.6,across],[1.85,outR],[2.1,overR],[2.35,front],
    [2.75,Object.assign({},C_ORDER1)],[2.95,{}]];
}
function cleanKF(){
  // Hinge and let the club drop between the legs, then drive the hips so it floats up; tighten to stop in order.
  const drop={G:[0,102,28],D:norm([0,-0.55,0.84]),eL:[1,-0.6,-0.3],eR:[-1,-0.6,-0.3],pass:true};
  const back={P:[0,84,-8],pitch:38,feet:WIDE,turn:15,kneeOut:0.6,G:[0,76,10],D:norm([0,-0.6,-0.8])};
  const fwd={P:STAND.P,pitch:0,feet:WIDE,G:[0,108,34],D:norm([0,0.45,0.9]),pass:true};
  return [[0.5,drop],[0.95,back],[1.1,{}],[1.5,fwd],[1.85,atOrder(TALL)],[2.05,{}]];
}
function twoClean(){return [[0,C_TWO],[0.25,{}]].concat(cleanKF()).concat([[2.45,Object.assign({},UPRIGHT,C_ORDER2)],[2.6,{}]])}
function gamma(){
  // Two hands. Arm cast over the lead (left) shoulder; then, with the club still hanging behind, carry the
  // hands over the top of the head to the right shoulder (no swing of the club) and pull it over that
  // shoulder to order on the right. both() comes back the other way.
  const backR={G:[-9,177,-4],D:norm([-0.08,-0.9,-0.42]),eL:[0.2,1,0.1],eR:[-0.4,-0.5,1]};
  const over={G:[0,181,-6],D:norm([0,-0.9,-0.43]),eL:[0.5,1,0.2],eR:[-0.5,1,0.2],pass:true};
  const pullR={G:[-11,162,8],D:norm([-0.05,0.8,-0.6]),eL:[0.3,1,0.2],eR:[-0.4,-0.5,1],pass:true};
  const orderR={G:[-9,124,22],D:[0,1,0],eL:[1,-1,-0.25],eR:[-1,-1,-0.25]};
  return [[0,Object.assign({},C_TWO,AC2.order)],[0.3,{}],[0.7,ac2('tip')],[1.05,ac2('back')],[1.25,{}],
    [1.65,over],[2.05,backR],[2.25,{}],[2.6,pullR],[2.95,orderR],[3.15,{}]];
}
function swingSquat(){
  // From order, cast forward into a swing with the arms locked out, then catch the club back in order as
  // you sit into the squat; stand and return to order.
  const cast={P:STAND.P,G:[0,132,48],D:norm([0,0.15,1]),eL:[1,-0.5,0],eR:[-1,-0.5,0],pass:true};
  const low={P:[0,90,-4],pitch:14,feet:WIDE,turn:15,G:[0,92,34],D:norm([0,-0.85,-0.5]),pass:true};
  const up={G:[0,118,44],D:norm([0,0.9,0.45]),pass:true};
  return [[0,C_TWO],[0.25,{}],[0.65,cast],[1.05,low],[1.4,up],[1.85,atOrder(SQUAT)],[2.1,{}],[2.8,atOrder(TALL)],[2.95,{}],
    [3.3,Object.assign({},UPRIGHT,C_ORDER2)],[3.5,{}]];
}
function castFlag(){
  // Two hands, order on the lead (left, top hand) side. The two-hand arm cast exactly as in its own demo:
  // cast over the left shoulder, club behind, and pull it back over; then press it straight out in front at
  // shoulder height, club upright, exactly like the two-hand flag press, and back to order. both() does the other side.
  const flag={G:[6,136,50],D:norm([0,1,0.05]),eL:[1,-0.3,0],eR:[-1,-0.3,0]};   // the two-hand flag press's end position
  return [[0,Object.assign({},C_TWO,AC2.order)],[0.3,{}],[0.7,ac2('tip')],[1.05,ac2('back')],[1.3,{}],[1.65,ac2('pull')],
    [2.0,flag],[2.3,{}],[2.85,ac2('order')],[3.05,{}]];
}
function cleanPress(){
  // Clean to order, then drive the club forward and up to straight arms, still upright; lower to order.
  const top={G:[7,180,24],D:[0,1,0],eL:[1,-0.2,0],eR:[-1,-0.2,0]};
  return [[0,C_TWO],[0.25,{}]].concat(cleanKF()).concat([[2.65,top],[2.9,{}],[3.55,atOrder(TALL)],[3.75,{}],
    [4.1,Object.assign({},UPRIGHT,C_ORDER2)],[4.3,{}]]);
}
// Reverse lunge arm cast (Chris): the mace's reverse lunge with a club. Arm cast as you step back into the
// lunge with the lead side leg (one hand: the working hand's leg; two hands: the top hand's leg), club hanging
// behind at the bottom; pull it back over the shoulder to order as you stand and step back to the start.
function lungeBody(leg,f){                         // f: 0 standing, 1 bottom of the reverse lunge (as the mace demo)
  const back=leg==='L'?'L':'R',front=back==='L'?'R':'L',x=back==='L'?12:-12;
  const lift=f>0&&f<0.8?20*Math.sin(Math.PI*f/0.8):0;   // the stepping foot leaves the floor, travels, lands; then the body lowers
  const feet={};feet[back]=[x,8+7*f+lift,-94*f];feet[front]=[-x,8,6*f];
  const o={P:[0,94-40*f*f,-36*f],pitch:5*f,yaw:0,hipYaw:0,roll:0,feet,turn:8,fyL:0,fyR:0,tL:0,tR:0};
  o['t'+back]=f>0.9?1:0;return o;
}
function lungeArmCast(two){
  const leg=two?'L':'R',base=two?C_TWO:C_ONE;
  const H=two?{tip:AC2.tip,back:AC2.back,pull:AC2.pull,order:AC2.order}:{
    tip:{G:[-15,150,10],D:norm([-0.05,0.3,-0.95]),eR:[-0.3,0.6,1]},
    back:{G:[-15,160,-2],D:norm([0.1,-0.9,-0.42]),eR:[-0.3,0.6,1]},
    pull:{G:[-15,154,10],D:norm([0,0.8,-0.6]),eR:[-0.3,0.6,1]},
    order:C_ORDER1};
  const at=(f,k,pass)=>{const src=Object.assign({},base,H[k],{W:[1,0,0]});const o=carry(lungeBody(leg,f),src);delete o.W;if(pass)o.pass=true;else delete o.pass;return o};
  const mix=(f,k1,k2,w)=>{const a=at(f,k1,true),b=at(f,k2,true);a.G=add(mul(a.G,1-w),mul(b.G,w));a.D=norm(add(mul(a.D,1-w),mul(b.D,w)));return a};
  return [[0,base],[0.3,{}],[0.6,mix(0.3,'order','tip',0.6)],[0.85,at(0.6,'tip',true)],[1.2,at(1,'back')],[1.45,{}],
    [1.75,at(0.6,'pull',true)],[2.0,mix(0.3,'pull','order',0.6)],[2.3,at(0,'order')],[2.55,{}]];
}
// Forward lunge flag press (Chris): the mace front lunge with a club. Step forward into the lunge with the lead
// side leg as the club is pressed straight out in front (one hand or two); come back to order as you step back
// to the starting stance.
function fwdLungeBody(leg,f){                      // f: 0 standing, 1 bottom of the front lunge (as the mace demo)
  const back=leg==='L'?'R':'L',x=leg==='L'?12:-12;
  const lift=f>0&&f<0.8?20*Math.sin(Math.PI*f/0.8):0;   // the stepping foot leaves the floor, travels, lands; then the body lowers
  const feet={};feet[leg]=[x,8+lift,72*f];feet[back]=[-x,8+7*f,-18*f];
  const o={P:[0,94-40*f*f,26*f],pitch:4*f,yaw:0,hipYaw:0,roll:0,feet,turn:8,fyL:0,fyR:0,tL:0,tR:0};
  o['t'+back]=f>0.6?1:0;return o;
}
function lungeFlagPress(two){
  const leg=two?'L':'R',base=two?C_TWO:C_ONE;
  const H=two?{order:C_ORDER2,out:{G:[6,136,50],D:norm([0,1,0.05]),eL:[1,-0.3,0],eR:[-1,-0.3,0]}}
             :{order:C_ORDER1,out:{G:[-16,136,56],D:norm([0,1,0.05]),eR:[-1,-0.3,0]}};
  const at=(f,k)=>{const o=carry(fwdLungeBody(leg,f),Object.assign({},base,H[k],{W:[1,0,0]}));delete o.W;delete o.pass;return o};
  const half=f=>{const o=carry(fwdLungeBody(leg,f),Object.assign({},base,H.order,{W:[1,0,0]}));const q=carry(fwdLungeBody(leg,f),Object.assign({},base,H.out,{W:[1,0,0]}));
    o.G=mul(add(o.G,q.G),0.5);o.D=norm(add(o.D,q.D));delete o.W;o.pass=true;return o};
  return [[0,base],[0.3,{}],[0.6,half(0.3)],[0.85,half(0.6)],[1.2,at(1,'out')],[1.5,{}],[1.8,half(0.6)],[2.05,half(0.3)],[2.35,at(0,'order')],[2.6,{}]];
}
// Clock squat (Chris), one hand or two. Built for a right lead (two hands: mirrored to a left lead, top hand
// on the lead side). From order, cast out into an outside circle and bring the club to rest across the
// opposite shoulder, close to horizontal and behind the head so the weight is centred; squat. As you stand,
// cast it out from that side into another circle and rest it across the lead shoulder; squat again. Stand
// and return to order.
function clockSquat(two){
  const B=(yaw,extra)=>Object.assign({},TALL,{yaw,hipYaw:yaw*0.35},extra||{});
  const eLof=e=>[-e[0],e[1],e[2]];
  const hands=o=>{if(two){o.offL=0;o.offR=0;o.eL=o.eL||eLof(o.eR)}else o.freeL=[21,87,3];return o};
  const anchor=b=>two?mul(add(shoulderOf(b,'R'),shoulderOf(b,'L')),0.5):shoulderOf(b,'R');
  const armR=(b,u,D,extra)=>hands(Object.assign({},b,{G:add(anchor(b),mul(norm(u),two?35:55)),D:norm(D),eR:[-1,-0.3,-0.2]},extra||{}));
  // resting across a shoulder: handle on top of that shoulder, club pointing across and behind the neck
  const restL={G:two?[20,146,8]:[15,147,1],D:norm([-0.92,0.03,-0.4]),eR:[0.1,-0.4,1]};
  const restR={G:two?[-21,146,9]:[-16,148,2],D:norm([0.92,0.03,-0.4]),eR:[-0.6,-0.2,1]};
  const onTall=src=>hands(Object.assign({},TALL,src));
  const onSquat=src=>{const h=hands(Object.assign({},TALL,src,{W:[1,0,0]}));const o=carry(SQUAT,Object.assign({eL:eLof(h.eR)},h));delete o.W;if(!two)delete o.eL;return o};
  const start=hands(Object.assign({},STAND,CB2,two?{G:[-7,124,22],D:[0,1,0],eR:[-1,-1,-0.25]}:C_ORDER1));
  if(!two)Object.assign(start,{offL:1});
  // first circle: out to the lead side, down, across the front, up the far side, onto the far shoulder
  const c1=[armR(B(10),[-0.95,-0.05,0.3],[-0.75,0.6,0.2],{pass:true}),
    armR(B(-2),[-0.6,-0.72,0.35],[-0.55,-0.8,0.25],{pass:true}),
    armR(B(-4,{P:[0,90,-2],pitch:6}),[0.1,-0.92,0.38],[0.05,-1,0.15],{pass:true}),
    armR(B(-10),[0.6,-0.55,0.58],[0.7,-0.6,0.3],{pass:true}),
    armR(B(-8),[0.55,0.1,0.82],[0.3,0.85,-0.2],{pass:true})];
  // second circle: from the far shoulder out to that side, down, across, up the lead side, onto the lead shoulder
  const c2=[armR(B(-10),[0.8,0.05,0.6],[0.75,0.6,0.2],{pass:true}),
    armR(B(2),[0.55,-0.7,0.48],[0.55,-0.8,0.25],{pass:true}),
    armR(B(4,{P:[0,90,-2],pitch:6}),[-0.05,-0.92,0.38],[-0.05,-1,0.15],{pass:true}),
    armR(B(10),[-0.65,-0.55,0.5],[-0.7,-0.6,0.3],{pass:true}),
    armR(B(8),[-0.75,0.15,0.62],[-0.3,0.85,-0.2],{pass:true})];
  const kf=[[0,start],[0.3,{}],[0.6,c1[0]],[0.85,c1[1]],[1.05,c1[2]],[1.25,c1[3]],[1.45,c1[4]],[1.75,onTall(restL)],[1.95,{}],
    [2.8,onSquat(restL)],[3.05,{}],[3.85,onTall(restL)],
    [4.15,c2[0]],[4.4,c2[1]],[4.6,c2[2]],[4.8,c2[3]],[5.0,c2[4]],[5.15,onTall({G:two?[-14,148,16]:[-14,152,10],D:norm([0.55,0.6,-0.55]),eR:[-0.7,-0.3,1],pass:true})],[5.3,onTall(restR)],[5.5,{}],
    [6.35,onSquat(restR)],[6.6,{}],[7.4,onTall(restR)],[7.55,{}],[7.8,onTall({G:[-13,136,12],D:norm([0.45,0.75,-0.45]),eR:[-0.8,-0.7,0.5],pass:true})],[8.05,Object.assign({},start)],[8.25,{}]];
  return two?mirrorKF(kf,false):kf;
}
// Bullwhip (Chris), one hand only (right; both() gives the left). Cast out into an outside circle and rotate
// the torso to the far side as the club comes across; the wrist turns so the hand rises up that far side with
// the club hanging down. The hand passes the far-side ear and the club half mills behind the head (the small
// circle), is pulled over the lead shoulder and cast out into an inside circle. The inside circle swings the
// club out to a straight arm at shoulder height on the lead side and straight back into the outside circle
// for the next rep; after the last rep it comes back to order.
function bullwhip(){
  const os=outsideSwing(),is=insideSwing(),P=x=>Object.assign({},x,{pass:true});
  const farLow=armAt(body(30,-4),[0.75,-0.35,0.55],[0.35,-0.92,0.15],{eR:[0.3,-0.8,0.6],pass:true});
  const farHigh=Object.assign({},body(28,-4),{G:[20,156,10],D:norm([0.12,-0.97,0.15]),eR:[0.2,0.1,1],freeL:[22,92,6],pass:true});
  const pastEar=Object.assign({},body(18,-3),{G:[2,172,-2],D:norm([0.3,-0.85,-0.45]),eR:[0.1,0.7,0.7],freeL:[22,92,6],pass:true});
  const left=Object.assign({},body(6,0),{G:[-11,166,-3],D:norm([0.9,-0.1,-0.42]),eR:[-0.3,0.7,0.8],freeL:[22,92,6],pass:true});
  const up=Object.assign({},body(-4,0),{G:[-18,166,0],D:norm([-0.25,0.88,-0.4]),eR:[-0.4,0.6,0.8],freeL:[22,92,6],pass:true});
  const over=Object.assign({},body(-6,1),{G:[-18,152,20],D:norm([-0.25,0.7,0.66]),eR:[-1,-0.6,0.2],freeL:[22,92,6],pass:true});
  const whip=[farLow,farHigh,pastEar,left,up,over];
  const kf=circleStart(-1);let t=kf[kf.length-1][0]+0.25;
  const add_=(poses,dt)=>{for(const p of poses){kf.push([t,P(p)]);t+=dt}};
  add_(os.slice(0,4),0.26);add_(whip,0.28);          // rep 1: outside circle, far side, half mill, over the lead shoulder
  add_(is,0.26);                                     // inside circle out to a straight arm at shoulder height
  add_(os.slice(1,4),0.26);add_(whip,0.28);          // straight back into the outside circle: rep 2
  kf.push([t+0.15,Object.assign({},UPRIGHT,C_ONE)],[t+0.35,{}]);
  return kf;
}
// H2H clean (hand to hand), two hands, a switch move. Built from a right lead (right hand on top, club on the
// right); both() gives the way back. From order, a two-hand front swing: cast forward, down and back between
// the legs, then drive the hips. On the way back up the bottom hand lets go and the club slides out until the
// top hand rests against the pommel; the loose hand takes hold again above it, so it is now the top (lead)
// hand, and the club comes to order on that side.
function h2hClean(){
  const eTwo={eL:[1,-0.5,0],eR:[-1,-0.5,0]};
  const start=Object.assign({},STAND,CB2,{gL:0,gR:7,G:[-7,124,22],D:[0,1,0],eL:[1,-1,-0.25],eR:[-1,-1,-0.25]});
  const cast=Object.assign({G:[0,128,46],D:norm([0,0.2,1]),pass:true},eTwo);
  const low=Object.assign({P:[0,88,-6],pitch:24,feet:WIDE,turn:15,kneeOut:0.5,G:[0,84,24],D:norm([0,-0.8,-0.5]),pass:true},eTwo);
  const back=Object.assign({P:[0,84,-8],pitch:38,feet:WIDE,turn:15,kneeOut:0.6,G:[0,76,10],D:norm([0,-0.6,-0.8])},eTwo);
  // driving up: the bottom (left) hand lets go and stays close to the club
  const fwd=Object.assign({},TALL,{G:[0,106,34],D:norm([0,0.4,0.9]),offL:1,freeL:[10,104,30],pass:true},eTwo);
  // the club slides through the top hand until that hand rests on the pommel
  const slide=Object.assign({},TALL,{G:[1,116,34],D:norm([0,0.78,0.62]),gR:0,offL:1,freeL:[10,124,32],eR:[-1,-0.7,0.1],eL:[1,-0.8,0.2],pass:true});
  // the loose hand takes hold above it and becomes the top hand
  const regrip=Object.assign({},TALL,{G:[3,120,28],D:norm([0,0.95,0.3]),gR:0,gL:7,offL:0,eL:[1,-1,-0.1],eR:[-1,-1,-0.1],pass:true});
  const order=Object.assign({},UPRIGHT,{G:[7,124,22],D:[0,1,0],gR:0,gL:7,offL:0,offR:0,eL:[1,-1,-0.25],eR:[-1,-1,-0.25]});
  return [[0,start],[0.25,{}],[0.6,cast],[0.95,low],[1.15,back],[1.3,{}],[1.65,fwd],[1.9,slide],[2.15,regrip],[2.45,order],[2.65,{}]];
}
// ---- two clubs: the right club is G/D, the left club G2/D2 (left hand on its pommel) ----
// the same club position in both hands, mirrored, on a square body
function dblClub(p){
  if(!Object.keys(p).length)return {};
  const m=mirror(p),o=Object.assign({},p,{offL:0,offR:0});
  if('yaw' in p||'P' in p){o.yaw=0;o.hipYaw=0}
  if(p.P)o.P=[0,p.P[1],p.P[2]];
  if(p.G){o.G2=m.G;o.D2=m.D}
  if(p.eR)o.eL=m.eL;
  if(p.lock)o.lock='2';
  return o;
}
// Double swipe (Chris): a club in each hand, both sides swipe at the same time
function doubleSwipe(){return swipe().map(([t,p])=>[t,dblClub(p)])}
// Double mill (Chris): a club in each hand. Each hand on its own does a full mill over and over (inside
// circle, then the half mill behind the head, then straight into the next inside circle); the two hands are
// half a cycle apart, so one does the inside circle while the other does the half mill, then they swap.
function doubleMill(){
  const B=Object.assign({},CB_BODY);
  const at=(u,D,eR)=>({G:add(shoulderOf(B,'R'),mul(norm(u),50)),D:norm(D),eR:eR||[-0.4,-0.6,0.6]});
  const C=[at([0.55,0.05,0.83],[0.8,0.35,0.45]),at([0.35,-0.5,0.8],[0.4,-0.82,0.42]),at([-0.1,-0.78,0.62],[-0.1,-0.95,0.3]),
    at([-0.72,-0.42,0.55],[-0.9,-0.3,0.3]),at([-0.95,0,0.32],[-0.6,0.76,0.25]),           // inside circle
    {G:[-36,160,8],D:norm([-0.1,1,-0.05]),eR:[-1,-0.3,-0.2]},{G:[-26,166,-2],D:norm([0.55,0.1,-0.83]),eR:[-1,0.2,0.3]},
    {G:[-15,160,-2],D:norm([0.15,-0.9,-0.4]),eR:[-0.3,0.6,1]},{G:[-16,158,6],D:norm([-0.92,-0.2,-0.3]),eR:[-0.3,0.6,1]},
    {G:[-15,146,26],D:norm([-0.3,0.65,0.7]),eR:[-1,-0.6,0.2]}];                        // half mill
  const N=C.length,both=i=>{const r=C[i%N],l=mirror(C[(i+N/2)%N]);
    return Object.assign({},B,{G:r.G,D:r.D,eR:r.eR,G2:l.G,D2:l.D,eL:l.eL,pass:true})};
  const order=Object.assign({},STAND,CB2,{G:C_ORDER1.G,D:[0,1,0],eR:C_ORDER1.eR,G2:mx(C_ORDER1.G),D2:[0,1,0],eL:mx(C_ORDER1.eR),offL:0,offR:0,gR:0,gL:0});
  const kf=[[0,order],[0.3,{}]];let t=0.75;
  for(let i=0;i<2*N;i++){kf.push([t,both(i)]);t+=0.28}
  kf.push([t+0.2,Object.assign({},UPRIGHT,{G:C_ORDER1.G,D:[0,1,0],eR:C_ORDER1.eR,G2:mx(C_ORDER1.G),D2:[0,1,0],eL:mx(C_ORDER1.eR)})],[t+0.45,{}]);
  return kf;
}
// Front lever hold (Chris): a single flag press with a pause at extension. One hand.
function frontLever(){
  const out={G:[-16,136,56],D:norm([0,1,0.05]),eR:[-1,-0.3,0]};
  return [[0,C_ONE],[0.3,{}],[0.8,out],[2.6,{}],[3.1,Object.assign({},C_ORDER1)],[3.3,{}]];
}
// Side lever hold (Chris): a single side press, the flag press straight out to the side with a straight arm,
// club upright, with a pause at extension. One hand.
function sideLever(){
  const out={G:add(shoulderOf(STAND,'R'),[-54,-3,3]),D:norm([-0.05,1,0]),eR:[0,-1,0.4],freeL:[21,87,3]};
  return [[0,C_ONE],[0.3,{}],[0.85,out],[2.65,{}],[3.2,Object.assign({},C_ORDER1)],[3.4,{}]];
}
function clubBarbarian(){
  // Start with the two-hand arm cast over the lead (left) shoulder. As the club is pulled back to the front,
  // sink into the squat and lock the arms out, club upright in front. Arm cast again as you stand, and
  // repeat; finish standing in order.
  const lock=pose=>Object.assign({G:onBody(pose,7,42,50),D:[0,1,0],eL:[1,-0.4,0],eR:[-1,-0.4,0]},pose);
  const MID={P:[0,76,-8],pitch:11,yaw:0,hipYaw:0,feet:WIDE,turn:15,kneeOut:0.4};
  const onMid=k=>{const o=carry(MID,Object.assign({},AC2[k],{W:[1,0,0]}));delete o.W;return o};
  const tall=k=>Object.assign({},TALL,AC2[k]);
  return [[0,Object.assign({},C_TWO,AC2.order)],[0.3,{}],[0.7,tall('tip')],[1.05,tall('back')],[1.3,{}],
    [1.7,onMid('pull')],[2.15,lock(SQUAT)],[2.35,{}],
    [2.8,onMid('tip')],[3.2,tall('back')],[3.4,{}],
    [3.8,onMid('pull')],[4.25,lock(SQUAT)],[4.45,{}],[5.15,lock(TALL)],[5.3,{}],[5.65,Object.assign({},UPRIGHT,C_ORDER2)],[5.85,{}]];
}
function orderSquat(){
  return [[0,C_TWO],[0.3,atOrder(TALL)],[0.45,{}],[1.25,atOrder(SQUAT)],[1.5,{}],[2.3,atOrder(TALL)],[2.45,{}],
    [2.8,Object.assign({},UPRIGHT,C_ORDER2)],[3.0,{}]];
}

/* ---------- kettlebell ----------
   From Chris's lesson notes (Mark Wildman, Wildman Athletica, kettlebell lessons 1 to 4): two-hand deadlift,
   two-hand swing, around the world and the single-direction halo. */
const KFEET={L:[16,8,0],R:[-16,8,0]};
const KB=Object.assign({},STAND,{kb:1,feet:KFEET,turn:0,kneeOut:0.35,W:[1,0,0],hR:-4.5,hL:4.5,hD:0,offL:0,offR:0,
  eL:[1,0,-0.6],eR:[-1,0,-0.6]});
// middle of the shoulders for a pose, and the handle point reached with straight arms in a direction
function shoulderMid(p){const F=torsoFrame(p.P,p.pitch||0,p.yaw||0,p.roll||0,p.twist||0);return add(add(p.P,mul(F.u,TORSO)),mul(F.u,-4))}
const armsTo=(p,dir,reach=53)=>add(shoulderMid(p),mul(norm(dir),reach));
const kbArms=(pose,dir,reach)=>Object.assign({},pose,{G:armsTo(pose,dir,reach),D:norm(dir)});

function kbDeadlift(){
  // Feet shoulder-width, toes straight, bell between the insteps. Hips back to about knee height, torso
  // about 45 degrees, knees behind the toes, arms hanging straight. Stand all the way up, then touch down.
  const bottom=Object.assign({},KB,{P:[0,54,-34],pitch:54,G:[0,25.5,3],D:[0,-1,0]});
  const top=kbArms(Object.assign({},KB,{P:[0,94,0],pitch:0}),[0,-1,0.22]);
  const mid=Object.assign(kbArms(Object.assign({},KB,{P:[0,72,-17],pitch:27}),[0,-1,0.06]),{pass:true});
  return [[0,bottom],[0.35,{}],[0.8,mid],[1.25,top],[1.75,{}],[2.2,mid],[2.65,bottom],[3.0,{}],[3.45,mid],[3.9,top],[4.4,{}],[4.85,mid],[5.3,bottom],[5.6,{}]];
}
function kbSwing(){
  // Bell about 40 cm in front. Hinge, reach out with straight arms and tip it toward you. Hike it back high
  // between the thighs, snap the hips and stand tall so it floats to about chest height on straight arms.
  // On the last back-swing, track it out in front and park it, then stand up.
  const floorG=[0,23.6,32.8],floorD=norm([0,-0.876,0.482]);
  const standFree=Object.assign({},KB,{G:floorG,D:floorD,offL:1,offR:1,freeL:[20,86,2],freeR:[-20,86,2],eL:[1,-0.4,-0.6],eR:[-1,-0.4,-0.6]});
  const setup=Object.assign({},KB,{P:[0,62,-32],pitch:74,G:floorG,D:floorD,eL:[1,0.3,-0.3],eR:[-1,0.3,-0.3]});
  const hike=kbArms(Object.assign({},KB,{P:[0,74,-20],pitch:48}),[0,-0.766,-0.643]);
  const pass=Object.assign(kbArms(Object.assign({},KB,{P:[0,88,-8],pitch:18}),[0,-1,0.35]),{pass:true});
  const top=kbArms(Object.assign({},KB,{P:[0,94,0],pitch:0}),[0,-0.08,1]);
  const rep=t=>[[t,pass],[t+0.28,top],[t+0.56,pass],[t+0.84,hike]];
  const reach=Object.assign({},setup,{offL:1,offR:1,freeL:[16,46,16],freeR:[-16,46,16]});   // hands near the knees, about to grip
  let kf=[[0,standFree],[0.35,{}],[1.15,reach],[1.4,setup],[1.6,{}],[2.05,hike]];
  for(let i=0;i<3;i++)kf=kf.concat(rep(2.05+0.84*i+0.0001).slice(0));
  const end=kf[kf.length-1][0];
  return kf.concat([[end+0.45,setup],[end+0.65,{}],[end+0.85,reach],[end+1.65,standFree],[end+1.95,{}]]);
}
function kbAroundTheWorld(){
  // Feet together, legs straight, bell hanging in front of the hips in both hands. The right hand takes it
  // round the right hip; swap thumb to thumb behind the back; the left hand brings it round the left hip and
  // they swap in front. Two laps one way, then two the other.
  const base=Object.assign({},KB,{feet:{L:[5,8,0],R:[-5,8,0]},P:[0,94,0],kneeOut:0.1,pitch:0,roll:0});
  const at=th=>{const r=th*Math.PI/180,c=Math.cos(r),sn=Math.sin(r);
    return {G:[-25*sn,89,c>=0?15*c:18*c],D:[0,-1,0],
      pitch:-1.5*c,roll:3*sn,P:[1.5*sn,94,1.5*c]}};   // lean a little away from the bell
  const both={hR:-3,hL:3,offL:0,offR:0},rightOnly={hR:0,offL:1,offR:0},leftOnly={hL:0,offR:1,offL:0};
  const lap=t0=>[
    [t0,Object.assign(at(0),both)],[t0+0.18,Object.assign(at(12),rightOnly,{pass:true})],
    [t0+0.42,Object.assign(at(60),{pass:true})],[t0+0.66,Object.assign(at(110),{pass:true})],
    [t0+0.9,Object.assign(at(160),{offL:0.5,pass:true})],[t0+1.05,Object.assign(at(180),both)],
    [t0+1.2,Object.assign(at(200),leftOnly,{pass:true})],[t0+1.44,Object.assign(at(250),{pass:true})],
    [t0+1.68,Object.assign(at(300),{pass:true})],[t0+1.92,Object.assign(at(345),{offR:0.5,pass:true})],[t0+2.1,Object.assign(at(360),both)]];
  const one=[[0,Object.assign({},base,at(0),both)],[0.3,{}]].concat(lap(0.3).slice(1),lap(2.4).slice(1),[[4.7,{}]]);
  return chain(one,mirrorKF(one));
}
function kbHalo(){
  // Bell upside down by the horns in front of the chest: elbows on the body, forearms flat. The right hand
  // goes past the left ear, the bell circles behind the head close to the nape and comes back to the front.
  // Pause, and after two the left hand leads past the right ear.
  const base=Object.assign({},KB,{P:[0,94,0],pitch:0,hR:-8,hL:8,hD:5}),at=haloAt;
  const rep=(t0,dir)=>{const out=[];for(let i=1;i<=8;i++)out.push([t0+0.26*i,Object.assign(at(dir*45*i),{pass:i<8})]);return out};
  const kf=[[0,Object.assign({},base,at(0))],[0.3,{}]].concat(rep(0.3,1),[[2.68,{}]],rep(2.68,1),[[5.06,{}]],
    rep(5.06,-1),[[7.44,{}]],rep(7.44,-1),[[9.82,{}]]);
  return kf;
}
function haloAt(deg){{const r=deg*Math.PI/180,c=Math.cos(r),sn=Math.sin(r),k=(1-c)/2;
    const rad=c>=0?lerp(19,29,c):lerp(19,14,-c);
    const H=[sn*rad,106+54*Math.sqrt(k),c*rad];
    const D=norm(add(mul([0,1,0],c),mul([sn,0,c],Math.abs(sn)*0.9+0.25)));
    return {G:sub(H,mul(D,5)),D,W:[Math.cos(r),0,-Math.sin(r)],
      eL:norm(vl([0.3,-1,0],[0.4,0.7,0.7],k)),eR:norm(vl([-0.3,-1,0],[-0.4,0.7,0.7],k))}}
}

/* one-hand kettlebell work (lessons 5-16). Positions are for the right hand; mirror() gives the left. */
function shoulderOf(p,side){const F=torsoFrame(p.P,p.pitch||0,p.yaw||0,p.roll||0,p.twist||0),b=blade(p,side);
  return add(add(add(add(p.P,mul(F.u,TORSO)),mul(F.l,side==='L'?17:-17)),mul(F.u,-4+b[0])),mul(F.f,b[1]))}
/* shoulder blades: scL/scR (or sc for both) = [elevation, protraction] in cm. Elevation lifts the shoulder toward
   the ear (negative pulls it down), protraction moves it forward round the ribs (negative squeezes the blades
   together). The torso outline follows the shoulders, so a shrug or a squeeze shows. */
function blade(p,side){const v=p['sc'+side]||p.sc;return v?[v[0]||0,v[1]||0]:[0,0]}
const UP_KB=Object.assign({},KB,{P:[0,94,0],pitch:0,yaw:0,roll:0,hipYaw:0});
const ONE_R={hR:0,hL:0,offL:1,offR:0,freeL:[20,86,2]};                 // right hand only, left arm down
// the rack: hand vertical with the thumb at collarbone height, elbow tucked to the hip, handle 45 degrees
// down across the palm, bell resting on the outside of the forearm below the shoulder joint
const RACK_R=Object.assign({},UP_KB,ONE_R,{G:[-6,134,12],D:norm([-15,-11,-9]),W:norm([0.35,-0.45,0.82]),eR:[0,-1,0]});
const rackHandR=RACK_R.G;
// overhead lockout: arm straight up beside the head, bell sitting behind the hand
const LOCK_R=Object.assign({},UP_KB,ONE_R,{G:[-14,190,-1],D:norm([-0.25,-0.55,-0.8]),W:norm([0.2,-0.6,0.75]),eR:[-1,0,0]});
// press half-way: elbow coming away from the body as the bell rises
const PRESS_MID_R=Object.assign({},UP_KB,ONE_R,{G:[-21,168,3],D:norm([-0.35,-0.75,-0.55]),W:norm([0.2,-0.5,0.85]),eR:[-0.7,-0.7,0.1],pass:true});
// one hand, straight arm from the right shoulder in a direction (bell beyond the hand along the arm)
const perpTo=(D,h)=>{const d=norm(D);return norm(sub(h,mul(d,dot(h,d))))};
function armR(pose,dir,reach=54,hint=[0,0,1]){const d=norm(dir);return Object.assign({},pose,{G:add(shoulderOf(pose,'R'),mul(d,reach)),D:d,W:perpTo(d,hint)})}
// slide a whole pose (or keyframes) forward along the floor
function moveZ(p,dz){const o=Object.assign({},p),f=v=>v&&[v[0],v[1],v[2]+dz];
  for(const k of ['P','G','freeL','freeR'])if(p[k])o[k]=f(p[k]);if(p.feet)o.feet={L:f(p.feet.L),R:f(p.feet.R)};return o}
const moveZKF=(kf,dz)=>kf.map(([t,p])=>[t,moveZ(p,dz)]);

// shared pieces: free hands hanging from the shoulders, the floor spots, hinge depths
const freeL_=p=>Object.assign({},p,{offL:1,freeL:add(shoulderOf(p,'L'),[4,-52,6])});
const free_=p=>Object.assign({},freeL_(p),{offR:1,freeR:add(shoulderOf(p,'R'),[-4,-52,6])});
const R1=p=>freeL_(Object.assign({},p,{hR:0,hL:0,offR:0}));                    // right hand on, left hangs
const FLOOR_IN={G:[0,25.5,3],D:[0,-1,0],W:[1,0,0]};                             // between the insteps
const FLOOR_AHEAD=(()=>{const D=norm([0,-0.876,0.482]);return {G:[0,23.6,32.8],D,W:perpTo(D,[0,0,1])}})(); // tipped, handle pointing away
const DL_P={P:[0,54,-34],pitch:54},SET_P={P:[0,62,-32],pitch:74},HIKE_P={P:[0,76,-20],pitch:45},PASS_P={P:[0,88,-8],pitch:18};
const TWO={hR:-3,hL:3,offL:0,offR:0,W:[1,0,0]};
const DL_MID2=Object.assign(kbArms(Object.assign({},UP_KB,TWO,{P:[0,72,-17],pitch:27}),[0,-1,0.06]),{W:[1,0,0],pass:true});
// two hands: floor between the insteps -> deadlift up -> curl into the right rack, left hand cupped under
function pickupToRack(){
  const flStand=free_(Object.assign({},UP_KB,FLOOR_IN));
  const dlBot=Object.assign({},UP_KB,DL_P,FLOOR_IN,TWO,{eL:[1,0,-0.6],eR:[-1,0,-0.6]});
  const dlTop=kbArms(Object.assign({},UP_KB,TWO),[0,-1,0.22]);
  const curl=Object.assign({},UP_KB,TWO,{G:[-4,114,22],D:[0,-1,0.1],eL:[1,-1,0],eR:[-1,-1,0],pass:true});
  const rackSup=Object.assign({},RACK_R,{freeL:add(RACK_R.G,[3,-9,4]),eL:[1,-1,0]});
  return [[0,flStand],[0.3,{}],[1.1,dlBot],[1.3,{}],[1.65,DL_MID2],[2.0,dlTop],[2.35,curl],[2.75,rackSup],[3.15,{}],[3.45,Object.assign({},RACK_R)],[3.6,{}]];
}
// from the right rack: the other hand grabs, both arms straighten, set it down between the insteps, stand
function setDownFromRack(){
  const rackBoth=Object.assign({},RACK_R,{hL:4,offL:0,eL:[1,-1,0]});
  const dlTop=kbArms(Object.assign({},UP_KB,TWO),[0,-1,0.22]);
  const dlBot=Object.assign({},UP_KB,DL_P,FLOOR_IN,TWO,{eL:[1,0,-0.6],eR:[-1,0,-0.6]});
  return [[0,rackBoth],[0.3,{}],[0.75,dlTop],[1.15,DL_MID2],[1.55,dlBot],[1.75,{}],[2.45,free_(Object.assign({},UP_KB,FLOOR_IN))],[2.7,{}]];
}
// right-hand swing and clean positions
const HIKE_R=R1(armR(Object.assign({},UP_KB,HIKE_P,{eR:[-1,0,-0.5]}),[0.25,-0.8,-0.55]));      // forearm on the high inner thigh
const SWPASS_R=Object.assign(R1(armR(Object.assign({},UP_KB,PASS_P),[0.12,-1,0.3])),{pass:true});
const SWTOP_R=R1(armR(Object.assign({},UP_KB),[0.15,-0.7,0.7]));                               // about 45 degrees below level
const PINNED_R=Object.assign(R1(Object.assign({},UP_KB,{G:[-12,104,31],D:norm([0,-0.85,0.5]),W:[1,0,0],eR:[0,-1,-0.2]})),{pass:true}); // elbow pinned, bell travelling out
const FLOAT_R=Object.assign(R1(Object.assign({},UP_KB,{G:[-8,108,24],D:norm([0,-0.9,-0.3]),W:[1,0,0],eR:[0,-1,0]})),{pass:true});      // stood up, bell close, about to land
const SWITCH_TOP=Object.assign(kbArms(Object.assign({},UP_KB,TWO),[0,-0.7,0.7]),{W:[1,0,0]});   // both hands at the top of a swing
const setOne=fl=>R1(Object.assign({},UP_KB,SET_P,fl,{eR:[-1,0.3,-0.3]}));
const reachFree=fl=>Object.assign(free_(Object.assign({},UP_KB,SET_P,fl)),{freeL:[16,46,16],freeR:[-16,46,16]});
const standFree=fl=>free_(Object.assign({},UP_KB,fl));
// cleans (Chris): a one-hand swing that brings the bell up into the rack in one movement: hike, swing
// through, the elbow pulls in so the bell rides up close, and it lands in the rack, all without a stop
const cleanUp=t=>[[t+0.27,SWPASS_R],[t+0.48,FLOAT_R],[t+0.7,RACK_R],[t+1.05,{}]];
const cleanRep=t=>[[t,PINNED_R],[t+0.3,HIKE_R]].concat(cleanUp(t+0.3));
// start a set from the floor: bell ahead, reach in, hike it back and clean it straight up into the rack
const cleanStart=()=>[[0,standFree(FLOOR_AHEAD)],[0.35,{}],[1.1,reachFree(FLOOR_AHEAD)],[1.35,setOne(FLOOR_AHEAD)],[1.55,{}],[2.0,HIKE_R]].concat(cleanUp(2.0));
// finish from the rack: drop into the swing and park the bell where it started
const cleanFinish=t=>[[t+0.3,PINNED_R],[t+0.6,HIKE_R],[t+1.05,setOne(FLOOR_AHEAD)],[t+1.25,{}],[t+1.45,reachFree(FLOOR_AHEAD)],[t+2.2,standFree(FLOOR_AHEAD)],[t+2.45,{}]];
const pressRep=(t,fist)=>[[t,Object.assign({},PRESS_MID_R,fist)],[t+0.55,Object.assign({},LOCK_R,fist)],[t+0.9,{}],
  [t+1.3,Object.assign({},PRESS_MID_R,fist)],[t+1.75,Object.assign({},RACK_R,fist)],[t+2.05,{}]];
const shift=(kf,dt)=>kf.map(([t,p])=>[t+dt,p]);
const endOf=kf=>kf[kf.length-1][0];

function kbFigure8(back){
  // Stance about 1.5 times shoulder width, feet straight. Front to back: the left hand passes the bell back
  // between the legs under the right leg, the right hand reaches round behind that leg and takes it thumb to
  // thumb, then stands tall and carries it round the right hip to the front; then right under left.
  // Back to front: the right hand passes it from behind forward under the right leg, the left hand meets it
  // in front, stands and carries it round the left hip to the back; then left under left.
  const feet={L:[24,8,0],R:[-24,8,0]};
  const up=Object.assign({},UP_KB,{feet,kneeOut:0.5});
  const low=Object.assign({},up,{P:[0,64,-24],pitch:58,kneeOut:0.9});
  const hang=(G,extra)=>Object.assign({D:[0,-1,0],W:[1,0,0]},{G},extra||{});
  const onlyR={hR:0,offL:1,offR:0},onlyL={hL:0,offR:1,offL:0},both={hR:-3,hL:3,offL:0,offR:0};
  const fr=(p,o)=>{const q=Object.assign({},p,o);if(q.offL)q.freeL=add(shoulderOf(q,'L'),[4,-52,6]);if(q.offR)q.freeR=add(shoulderOf(q,'R'),[-4,-52,6]);return q};
  let half;
  if(!back){
    half=[
      [0,fr(up,Object.assign(hang([0,89,15]),onlyL))],
      [0.5,fr(low,Object.assign(hang([0,52,10]),onlyL,{eL:[1,0.2,-0.6],pass:true}))],
      [0.85,fr(low,Object.assign(hang([-8,48,-12]),both,{eL:[1,0.2,-0.6],eR:[-1,0,0]}))],
      [1.05,{}],
      [1.25,fr(low,Object.assign(hang([-14,50,-12]),onlyR,{eR:[-1,0,0]}))],
      [1.5,fr(Object.assign({},up,{P:[0,76,-14],pitch:36,kneeOut:0.7}),Object.assign(hang([-18,66,-12]),onlyR,{eR:[-1,-0.2,-0.3],pass:true}))],
      [1.75,fr(up,Object.assign(hang([-21,86,-9]),onlyR,{eR:[-1,-0.3,-0.3],pass:true}))],
      [2.05,fr(up,Object.assign(hang([-26,88,4]),onlyR,{pass:true}))],
      [2.35,fr(up,Object.assign(hang([-6,89,15]),onlyR))],[2.55,{}]];
  }else{
    half=[
      [0,fr(up,Object.assign(hang([-16,88,-16]),onlyR,{eR:[-1,-0.3,-0.3]}))],
      [0.5,fr(low,Object.assign(hang([-12,48,-12]),onlyR,{eR:[-1,0,0],pass:true}))],
      [0.85,fr(low,Object.assign(hang([0,50,8]),onlyR,{eR:[-1,0,0],pass:true}))],
      [1.1,fr(low,Object.assign(hang([2,52,14]),both,{eL:[1,-0.2,-0.4],eR:[-1,0,0]}))],
      [1.3,fr(low,Object.assign(hang([4,52,14]),onlyL,{eL:[1,-0.2,-0.4]}))],
      [1.8,fr(up,Object.assign(hang([8,88,16]),onlyL,{pass:true}))],
      [2.1,fr(up,Object.assign(hang([26,88,2]),onlyL,{pass:true}))],
      [2.4,fr(up,Object.assign(hang([16,88,-16]),onlyL,{eL:[1,-0.3,-0.3]}))],[2.6,{}]];
  }
  const other=mirrorKF(half.slice(1));
  return half.concat(shift(other,endOf(half)-other[0][0]+0.3),[[endOf(half)*2+0.4,{}]]);
}
function kbAltHalo(){
  // The halo, changing direction every rep: right hand past the left ear, then left hand past the right ear.
  const base=Object.assign({},KB,{P:[0,94,0],pitch:0,hR:-8,hL:8,hD:5});
  const rep=(t0,dir)=>{const out=[];for(let i=1;i<=8;i++)out.push([t0+0.26*i,Object.assign(haloAt(dir*45*i),{pass:i<8})]);out.push([t0+2.38,{}]);return out};
  let kf=[[0,Object.assign({},base,haloAt(0))],[0.3,{}]],t=0.3;
  for(const d of [1,-1,1,-1]){kf=kf.concat(rep(t,d));t+=2.38}
  return kf;
}
function kbRackPickup(){
  // Two hands to the rack, one hand down: pick up with two hands, find the rack, touch the bell with the free
  // hand to check it, straighten the arm, thumb back, and lower it to the floor with one straight arm.
  const touch=Object.assign({},RACK_R,{freeL:[-6,124,20],eL:[1,-1,0]});
  const straight=R1(armR(Object.assign({},UP_KB),[0.12,-1,0.2],54,[1,0,0]));
  const lowR=R1(Object.assign({},UP_KB,DL_P,FLOOR_IN,{eR:[-1,0,-0.6]}));
  const midR=Object.assign(R1(armR(Object.assign({},UP_KB,{P:[0,72,-17],pitch:27}),[0.15,-1,0.06],54,[1,0,0])),{pass:true});
  const one=pickupToRack().concat([[4.1,touch],[4.6,{}],[4.95,Object.assign({},RACK_R)],[5.5,straight],[5.95,midR],[6.4,lowR],[6.6,{}],
    [7.3,standFree(FLOOR_IN)],[7.5,{}]]);
  return both(one);
}
function kbOneArmSwing(){
  // Baby single-arm swing: bell 12-18 inches ahead, handle pointing away. Reach in thumb down, hike it
  // back, snap up so the arm floats to about 45 degrees below level; forearm meets the inner thigh at the
  // bottom. Park it where it started. Then the other hand.
  let kf=[[0,standFree(FLOOR_AHEAD)],[0.35,{}],[1.1,reachFree(FLOOR_AHEAD)],[1.35,setOne(FLOOR_AHEAD)],[1.55,{}],[2.0,HIKE_R]];
  for(let i=0;i<3;i++){const t=2.0+1.1*i;kf=kf.concat([[t+0.27,SWPASS_R],[t+0.55,SWTOP_R],[t+0.82,SWPASS_R],[t+1.1,HIKE_R]])}
  const e=endOf(kf);
  kf=kf.concat([[e+0.45,setOne(FLOOR_AHEAD)],[e+0.65,{}],[e+0.85,reachFree(FLOOR_AHEAD)],[e+1.6,standFree(FLOOR_AHEAD)],[e+1.85,{}]]);
  return both(kf);
}
function kbHandToHand(){
  // Swing, and at the top, where the bell weighs almost nothing, roll the thumb up and let the other hand
  // take the free side of the handle thumb to thumb; go down with the new hand, thumb back.
  const HL=mirror(HIKE_R),PL=mirror(SWPASS_R),TL=mirror(SWTOP_R);
  let kf=[[0,standFree(FLOOR_AHEAD)],[0.35,{}],[1.1,reachFree(FLOOR_AHEAD)],[1.35,setOne(FLOOR_AHEAD)],[1.55,{}],[2.0,HIKE_R]];
  let t=2.0;const up=(pass,top)=>{kf=kf.concat([[t+0.27,pass],[t+0.55,top],[t+0.7,SWITCH_TOP]]);t+=0.7};
  const down=(pass,hike)=>{kf=kf.concat([[t+0.28,pass],[t+0.55,hike]]);t+=0.55};
  for(let i=0;i<2;i++){up(SWPASS_R,SWTOP_R);down(PL,HL);up(PL,TL);down(SWPASS_R,HIKE_R)}
  kf=kf.concat([[t+0.45,setOne(FLOOR_AHEAD)],[t+0.65,{}],[t+0.85,reachFree(FLOOR_AHEAD)],[t+1.6,standFree(FLOOR_AHEAD)],[t+1.85,{}]]);
  return kf;
}
function kbPushBack(){
  // From a two-hand pickup to the rack: elbow pinned to the hip, push the bell back, thumb rolls back and
  // the arm straightens; sit back so the legs absorb it, forearm high on the inner thigh. Set it down out
  // in front, stand up, step up to it, and go again on the other side.
  const floorAhead={G:[0,25.5,34],D:[0,-1,0],W:[1,0,0]};
  const setDown=R1(Object.assign({},UP_KB,SET_P,floorAhead,{eR:[-1,0.3,-0.3]}));
  const one=pickupToRack().concat([[4.1,PINNED_R],[4.45,HIKE_R],[4.65,{}],[5.2,setDown],[5.4,{}],
    [5.65,reachFree(floorAhead)],[6.4,standFree(floorAhead)],[6.6,{}]]);
  const st=standFree(floorAhead),e=endOf(one);
  const step1=Object.assign({},st,{feet:{L:[16,15,15],R:[-16,8,0]},P:[2,95,8],pass:true}),step1b=Object.assign({},st,{feet:{L:[16,8,31],R:[-16,8,0]},P:[1,94,15]});
  const step2=Object.assign({},st,{feet:{L:[16,8,31],R:[-16,15,15]},P:[-2,95,23],pass:true}),step2b=Object.assign({},st,{feet:{L:[16,8,31],R:[-16,8,31]},P:[0,94,31]});
  for(const q of [step1,step1b,step2,step2b]){q.freeL=add(shoulderOf(q,'L'),[4,-52,6]);q.freeR=add(shoulderOf(q,'R'),[-4,-52,6])}
  const steps=[[e+0.35,step1],[e+0.7,step1b],[e+1.05,step2],[e+1.4,step2b],[e+1.6,{}]];
  const second=shift(moveZKF(mirrorKF(one),31),endOf(steps)-one[0][0]+0.1);
  return one.concat(steps,second.slice(1));
}
function kbClean(){
  // Swing clean: two-hand pickup to the rack. Pin the elbow, push back, thumb back, absorb with the hips;
  // snap the hips with the elbow pinned so the bell floats in close, and catch it in the rack, thumb at the
  // collarbone. Pause and check. To finish, the other hand grabs, both arms straighten, set it down.
  let kf=cleanStart();
  kf=kf.concat(cleanRep(endOf(kf)+0.1));
  kf=kf.concat(cleanFinish(endOf(kf)));
  return both(kf);
}
function kbCleanTransitions(){
  // Swing cleans that change hands without setting the bell down: "down, up, down, up". Down into a swing,
  // up and switch hands at the top, down with the new hand, up into the rack on the new side.
  const HL=mirror(HIKE_R),PL=mirror(SWPASS_R),FL=mirror(FLOAT_R),RL=mirror(RACK_R),PNL=mirror(PINNED_R);
  let kf=cleanStart();
  let t=endOf(kf);
  const add_=(...ps)=>{for(const [d,p] of ps){t+=d;kf.push([t,p])}};
  add_([0.3,PINNED_R],[0.3,HIKE_R],[0.3,SWPASS_R],[0.3,SWITCH_TOP],[0.3,PL],[0.3,HL],[0.27,PL],[0.21,FL],[0.22,RL],[0.35,{}]);
  add_([0.3,PNL],[0.3,HL],[0.27,PL],[0.21,FL],[0.22,RL],[0.35,{}]);
  add_([0.3,PNL],[0.3,HL],[0.3,PL],[0.3,SWITCH_TOP],[0.3,SWPASS_R],[0.3,HIKE_R],[0.27,SWPASS_R],[0.21,FLOAT_R],[0.22,RACK_R],[0.35,{}]);
  return kf.concat(cleanFinish(t));
}
function kbPress(){
  // Two-hand pickup to the rack; free arm out to the side with a tight fist. Open the shoulder and press to
  // lockout, biceps by the ear; pull it down and fold it in, elbow to hip, thumb to collarbone. Pause.
  const fist={freeL:add(shoulderOf(UP_KB,'L'),[54,-2,4]),eL:[0,-1,0]};
  let kf=pickupToRack();
  kf.push([endOf(kf)+0.45,Object.assign({},RACK_R,fist)]);
  for(let i=0;i<2;i++)kf=kf.concat(pressRep(endOf(kf)+0.1,fist));
  kf=kf.concat(shift(setDownFromRack(),endOf(kf)+0.15));
  return both(kf);
}
function kbCleanPress(){
  // Lessons 12 and 14 together: swing clean to the rack, pause, press to lockout, back to the rack.
  const fist={freeL:add(shoulderOf(UP_KB,'L'),[54,-2,4]),eL:[0,-1,0]};
  let kf=cleanStart();
  kf.push([endOf(kf)+0.2,Object.assign({},RACK_R,fist)]);
  kf=kf.concat(pressRep(endOf(kf)+0.1,fist));
  kf=kf.concat(cleanRep(endOf(kf)+0.1));kf.push([endOf(kf)+0.2,Object.assign({},RACK_R,fist)]);
  kf=kf.concat(pressRep(endOf(kf)+0.1,fist));
  kf=kf.concat(cleanFinish(endOf(kf)));
  return both(kf);
}
function kbStartStop(){
  // Start and finish every set the same way: bell 12-18 inches ahead, reach in thumb down to the corner of
  // the handle nearest you, hike it back, stand up into the clean and catch soft in the rack; push it back
  // and set it down exactly where it started.
  const kf=[[0,standFree(FLOOR_AHEAD)],[0.35,{}],[1.1,reachFree(FLOOR_AHEAD)],[1.35,setOne(FLOOR_AHEAD)],[1.55,{}],
    [2.0,HIKE_R],[2.27,SWPASS_R],[2.48,FLOAT_R],[2.7,RACK_R],[3.2,{}],[3.5,PINNED_R],[3.8,HIKE_R],[4.25,setOne(FLOOR_AHEAD)],[4.45,{}],
    [4.65,reachFree(FLOOR_AHEAD)],[5.4,standFree(FLOOR_AHEAD)],[5.6,{}]];
  return both(kf);
}

/* goblet squats and the single kettlebell front squat (Chris's notes on Mark Wildman's "3 Types of Goblet Squats") */
// carry a hold written for standing tall (UP_KB) onto a pose whose torso has moved (squat depth, lean)
function carry(pose,src){
  const F=torsoFrame(pose.P,pose.pitch||0,pose.yaw||0,pose.roll||0,pose.twist||0);
  const pt=v=>add(add(add(pose.P,mul(F.l,v[0])),mul(F.u,v[1]-94)),mul(F.f,v[2]));
  const dir=v=>norm(add(add(mul(F.l,v[0]),mul(F.u,v[1])),mul(F.f,v[2])));
  const o=Object.assign({},src);
  for(const k of ['P','pitch','yaw','roll','twist','hipYaw','feet','turn','kneeOut','tL','tR','fyL','fyR'])if(k in pose)o[k]=pose[k];   // body from pose, hands from src
  o.G=pt(src.G);o.D=dir(src.D);o.W=dir(src.W);o.eL=dir(src.eL);o.eR=dir(src.eR);
  if(src.freeL)o.freeL=pt(src.freeL);if(src.freeR)o.freeR=pt(src.freeR);
  return o;
}
// goblet: hands under the ball, handle on top at eye level ("looking through the window"), elbows together
const GOBLET=Object.assign({},UP_KB,{G:[0,158,26],D:[0,-1,0],W:[1,0,0],hR:-5,hL:5,hD:24,offL:0,offR:0,eL:[-0.25,-1,-0.25],eR:[0.25,-1,-0.25]});
// bottoms-up: the halo start position, bell upside down by the horns, elbows on the ribs, forearms level
const BOTTOMS_UP=Object.assign({},UP_KB,{hR:-8,hL:8,hD:5,offL:0,offR:0},haloAt(0));
function kbSquatReps(top,bottom,reps){
  const kf=[[0,top],[0.4,{}]];let t=0.4;
  for(let i=0;i<reps;i++){kf.push([t+0.95,bottom],[t+1.2,{}],[t+2.0,top],[t+2.35,{}]);t+=2.35}
  return kf;
}
function kbGobletSquat(){
  // Squat all the way down, hips below the knees, leaning back away from the bell; drive straight up,
  // tuck the tailbone and squeeze at the top. Feet about shoulder width.
  const feet={L:[18,8,0],R:[-18,8,0]};
  const top=carry(Object.assign({},UP_KB,{feet,turn:6,kneeOut:0.45}),GOBLET);
  const bottom=carry(Object.assign({},UP_KB,{P:[0,47,-12],pitch:6,feet,turn:6,kneeOut:0.6}),GOBLET);
  return kbSquatReps(top,bottom,2);
}
function kbBottomsUpSquat(){
  // Wide stance. Squat with the points of the elbows inside the knees: push out with the elbows, squeeze in
  // with the knees, chest high. The bell stays upside down at chest height, off the body. Stand all the way up.
  const feet={L:[22,8,0],R:[-22,8,0]};
  const top=carry(Object.assign({},UP_KB,{feet,turn:10,kneeOut:0.5}),BOTTOMS_UP);
  const bottom=carry(Object.assign({},UP_KB,{P:[0,46,-12],pitch:12,feet,turn:10,kneeOut:0.75}),BOTTOMS_UP);
  return kbSquatReps(top,bottom,2);
}

/* horn hold, goblet hold and crush grip (Chris, 2026-11-27)
   horn hold: hands on the sides of the handle (the horns), bell reversed, above the hands
   goblet hold: hands on the horns, bell facing down
   crush grip: the ball of the bell squeezed between the palms */
const hornHands={hR:-6.5,hL:6.5,hD:2,offL:0,offR:0};
const GOBLET_HOLD=Object.assign({},UP_KB,hornHands,{G:[0,136,24],D:[0,-1,0],W:[1,0,0],eL:[-0.25,-1,-0.25],eR:[0.25,-1,-0.25]});
const crushAt=(c,extra)=>Object.assign({},UP_KB,{hR:-12,hL:12,hD:15,offL:0,offR:0,G:sub(c,[0,-15,0]),D:[0,-1,0],W:[1,0,0],eL:[1,-0.6,0],eR:[-1,-0.6,0]},extra||{});
const CRUSH_CHEST=crushAt([0,128,26]),CRUSH_TOP=crushAt([0,190,8],{eL:[1,0,0],eR:[-1,0,0]});
// horn hold through a curl: forearms pivot on elbows held at the ribs (theta 0 = hanging straight down)
function hornCurlAt(theta,pass){
  const a=theta*Math.PI/180,E=[0,110,2],hand=add(E,mul([0,-Math.cos(a),Math.sin(a)],27));
  const D=norm([0,1,0.35-0.55*theta/150]);
  return Object.assign({},UP_KB,hornHands,{G:sub(hand,mul(D,2)),D,W:[1,0,0],eL:[0.3,-1,-0.6],eR:[-0.3,-1,-0.6],pass:!!pass});
}
// horn hold over and behind the head: elbows at 90 degrees by the ears, bell hanging behind
const HORN_OVER=Object.assign({},UP_KB,hornHands,{G:[0,184,12],D:norm([0,0.6,-0.8]),W:[1,0,0],eL:[0.4,0.8,0.4],eR:[-0.4,0.8,0.4],pass:true});
const HORN_BEHIND=Object.assign({},UP_KB,hornHands,{G:[0,164,-8],D:norm([0,-0.85,-0.5]),W:[1,0,0],eL:[0.25,1,0.25],eR:[-0.25,1,0.25]});
const HORN_UP=Object.assign({},UP_KB,hornHands,{G:[0,194,-2],D:[0,1,0],W:[1,0,0],eL:[0.25,1,0.25],eR:[-0.25,1,0.25]});
function kbHornCurl(){
  // horn hold, bell in front on straight arms; elbows locked to the ribs, curl it to the chest, forearms
  // pivoting on the elbows; lower under control
  const kf=[[0,hornCurlAt(8)],[0.4,{}]];let t=0.4;
  for(let i=0;i<3;i++){kf.push([t+0.45,hornCurlAt(75,true)],[t+0.9,hornCurlAt(145)],[t+1.15,{}],[t+1.65,hornCurlAt(75,true)],[t+2.15,hornCurlAt(8)],[t+2.35,{}]);t+=2.35}
  return kf;
}
function kbPullover(){
  // horn hold at the chest: take the bell over the head and behind the back with the elbows at 90 degrees,
  // then bring it back over to the front
  const chest=hornCurlAt(145);
  const kf=[[0,chest],[0.4,{}]];let t=0.4;
  for(let i=0;i<2;i++){kf.push([t+0.5,HORN_OVER],[t+0.95,HORN_BEHIND],[t+1.2,{}],[t+1.65,Object.assign({},HORN_OVER)],[t+2.1,Object.assign({},chest)],[t+2.35,{}]);t+=2.35}
  return kf;
}
function kbTricepPress(){
  // the pullover, but once the bell is behind the back keep the biceps by the ears and straighten the arms
  // so the bell rotates up over the head, then lower it behind again (skull crushers); bring it back over
  const chest=hornCurlAt(145);
  const kf=[[0,chest],[0.4,{}],[0.9,HORN_OVER],[1.35,HORN_BEHIND],[1.55,{}]];let t=1.55;
  for(let i=0;i<3;i++){kf.push([t+0.55,HORN_UP],[t+0.8,{}],[t+1.35,Object.assign({},HORN_BEHIND)],[t+1.55,{}]);t+=1.55}
  kf.push([t+0.45,Object.assign({},HORN_OVER)],[t+0.9,Object.assign({},chest)],[t+1.15,{}]);
  return kf;
}
function kbCrushPress(){
  // crush grip: squeeze the ball of the bell between the palms, then press it overhead and lower
  const kf=[[0,CRUSH_CHEST],[0.4,{}]];let t=0.4;
  for(let i=0;i<3;i++){kf.push([t+0.8,CRUSH_TOP],[t+1.05,{}],[t+1.85,Object.assign({},CRUSH_CHEST)],[t+2.1,{}]);t+=2.1}
  return kf;
}
const KSQ={P:[0,47,-12],pitch:8,feet:{L:[18,8,0],R:[-18,8,0]},turn:6,kneeOut:0.6};
function kbThruster(){
  // a front squat holding the bell (crush grip here; horn or goblet hold work too), and the drive up
  // carries straight into a push press overhead; lower to the chest and go again
  const feet=KSQ.feet,top=Object.assign({},CRUSH_CHEST,{feet,turn:6,kneeOut:0.45});
  const bottom=carry(Object.assign({},UP_KB,KSQ),Object.assign({},CRUSH_CHEST));
  const rise=Object.assign(carry(Object.assign({},UP_KB,{P:[0,80,-5],pitch:4,feet,turn:6,kneeOut:0.5}),crushAt([0,140,22])),{pass:true});
  const press=Object.assign({},CRUSH_TOP,{feet,turn:6,kneeOut:0.45});
  const kf=[[0,top],[0.4,{}]];let t=0.4;
  for(let i=0;i<2;i++){kf.push([t+0.95,bottom],[t+1.15,{}],[t+1.5,rise],[t+1.8,press],[t+2.1,{}],[t+2.8,Object.assign({},top)],[t+3.0,{}]);t+=3.0}
  return kf;
}
function kbGobletHoldSquat(){
  // goblet hold: hands on the horns, bell facing down at the chest; squat all the way down and drive up
  const feet={L:[18,8,0],R:[-18,8,0]};
  const top=carry(Object.assign({},UP_KB,{feet,turn:6,kneeOut:0.45}),GOBLET_HOLD);
  const bottom=carry(Object.assign({},UP_KB,{P:[0,47,-12],pitch:8,feet,turn:6,kneeOut:0.6}),GOBLET_HOLD);
  return kbSquatReps(top,bottom,2);
}
function kbRackLunge(){
  // Pick the bell up to the rack in the lead (right) hand, free arm out to the side. Reverse lunge with the
  // lead side leg: the foot lifts, steps back and lands softly, then the body lowers with the front shin near
  // vertical; drive back up as the foot steps forward to the start. Twice, set it down, then the other side.
  const arm=Object.assign({},RACK_R,{freeL:add(shoulderOf(UP_KB,'L'),[54,-1,4]),eL:[0,-1,0]});
  const at=(f,pass)=>{const o=carry(lungeBody('R',f),arm);if(pass)o.pass=true;else delete o.pass;return o};
  const top=at(0);
  let kf=pickupToRack();
  kf.push([endOf(kf)+0.45,top],[endOf(kf)+0.75,{}]);
  for(let i=0;i<2;i++){const t=endOf(kf);
    kf.push([t+0.3,at(0.3,true)],[t+0.6,at(0.6,true)],[t+1.0,at(1)],[t+1.3,{}],[t+1.65,at(0.6,true)],[t+1.95,at(0.3,true)],[t+2.3,top],[t+2.6,{}])}
  kf=kf.concat(shift(setDownFromRack(),endOf(kf)+0.2));
  return both(kf);
}

/* kettlebell moves from Chris's descriptions (2026-11-27) */
// a right-hand kettlebell pose with the same bell mirrored into the left hand (double moves), body square
function dblBell(p){
  if(!Object.keys(p).length)return {};
  const m=mirror(p),o=Object.assign({},p,{offL:0,offR:0});
  if('yaw' in p||'P' in p){o.yaw=0;o.hipYaw=0;o.roll=0}
  if(p.P)o.P=[0,p.P[1],p.P[2]];
  if(p.G){o.G2=m.G;o.D2=m.D;o.W2=m.W}
  if(p.eR)o.eL=m.eL;
  return o;
}
// the bell on the floor beside the outside of the right (lead) foot, handle running front to back
const SUITCASE_FLOOR={G:[-27,25.5,4],D:[0,-1,0],W:[0,0,1]};
const SC_BOTTOM={P:[0,52,-28],pitch:53,feet:KFEET,kneeOut:0.5};
// standing tall with the bell hanging at the side on a straight arm, shoulders level
const suitcaseTop=b=>R1(Object.assign({},UP_KB,b||{},{G:add(shoulderOf(Object.assign({},UP_KB,b||{}),'R'),[-6,-54,2]),D:[0,-1,0],W:[0,0,1],eR:[-1,0,0]}));
function suitcaseKF(reps){
  // bell outside the lead foot; shoulders square, hips back, hinge down and take it with the lead hand;
  // stand up with the arm still straight down; lower the same way, tap and go again, then set it down
  const grip=R1(Object.assign({},UP_KB,SC_BOTTOM,SUITCASE_FLOOR,{eR:[-1,0,-0.3]}));
  const tap=Object.assign({},grip,{G:add(SUITCASE_FLOOR.G,[0,1,0])});
  const mid=Object.assign(suitcaseTop({P:[0,74,-17],pitch:27,feet:KFEET}),{pass:true});   // half way: arm still hanging straight
  const kf=[[0,standFree(SUITCASE_FLOOR)],[0.35,{}],[1.15,grip],[1.35,{}],[1.75,mid],[2.15,suitcaseTop()],[2.45,{}]];
  let t=2.45;for(let i=1;i<reps;i++){kf.push([t+0.4,Object.assign({},mid)],[t+0.75,tap],[t+0.85,{}],[t+1.2,Object.assign({},mid)],[t+1.6,suitcaseTop()],[t+1.9,{}]);t+=1.9}
  kf.mid=mid;
  return {kf,t,grip};
}
function kbSuitcaseDeadlift(){
  const {kf,t,grip}=suitcaseKF(2);
  kf.push([t+0.4,Object.assign({},kf.mid)],[t+0.75,grip],[t+0.95,{}],[t+1.15,free_(Object.assign({},UP_KB,SC_BOTTOM,SUITCASE_FLOOR))],[t+1.9,standFree(SUITCASE_FLOOR)],[t+2.15,{}]);
  return both(kf);
}
function kbFarmerCarry(){
  // suitcase deadlift to standing, then walk forward: body tall, shoulders even, the bell steady at the side
  const {kf,t}=suitcaseKF(1);
  let z=0,tt=t;const step=26,top=suitcaseTop();
  for(let i=0;i<4;i++){const s=i%2?'L':'R',o=s==='L'?'R':'L';
    const mid=moveZ(top,z+step/2),feetMid={};feetMid[s]=[top.feet[s][0],18,z+step];feetMid[o]=[top.feet[o][0],8,z];
    mid.feet=feetMid;mid.pass=true;
    const land=moveZ(top,z+step/2);land.feet={};land.feet[s]=[top.feet[s][0],8,z+step];land.feet[o]=[top.feet[o][0],8,z];
    kf.push([tt+0.3,mid],[tt+0.55,land]);tt+=0.55;
    // the back foot comes through on the next step
    const mid2=moveZ(top,z+step),f2={};f2[o]=[top.feet[o][0],18,z+step];f2[s]=[top.feet[s][0],8,z+step];mid2.feet=f2;mid2.pass=true;
    if(i===3){kf.push([tt+0.3,mid2],[tt+0.55,moveZ(top,z+step)]);tt+=0.55}
    z+=step;}
  kf.push([tt+0.4,{}]);
  const grip=moveZ(R1(Object.assign({},UP_KB,SC_BOTTOM,SUITCASE_FLOOR,{eR:[-1,0,-0.3]})),z);
  kf.push([tt+1.2,grip],[tt+1.4,{}],[tt+1.6,moveZ(free_(Object.assign({},UP_KB,SC_BOTTOM,SUITCASE_FLOOR)),z)],[tt+2.35,moveZ(standFree(SUITCASE_FLOOR),z)],[tt+2.6,{}]);
  return both(kf);
}
function kbPushPress(){
  // from the rack: a slight squat (dip), then drive up through the legs and carry that into the press,
  // more explosive than the strict press; ease the bell back down to the rack under control
  const fist={freeL:add(shoulderOf(UP_KB,'L'),[54,-2,4]),eL:[0,-1,0]};
  const rack=Object.assign({},RACK_R,fist);
  const dipB=Object.assign({},UP_KB,{P:[0,84,-5],pitch:6,feet:KFEET,kneeOut:0.5});
  const dip=Object.assign(carry(dipB,rack),{freeL:fist.freeL});
  const drive=Object.assign({},rack,{G:add(rack.G,[-2,10,-2]),pass:true});
  let kf=pickupToRack();kf.push([endOf(kf)+0.45,rack],[endOf(kf)+0.75,{}]);
  for(let i=0;i<2;i++){const t=endOf(kf);
    kf.push([t+0.45,dip],[t+0.6,{}],[t+0.78,drive],[t+0.92,Object.assign({},PRESS_MID_R,fist)],[t+1.08,Object.assign({},LOCK_R,fist)],[t+1.5,{}],
      [t+2.15,Object.assign({},PRESS_MID_R,fist)],[t+2.75,rack],[t+3.0,{}])}
  kf=kf.concat(shift(setDownFromRack(),endOf(kf)+0.15));
  return both(kf);
}
function kbDoubleFrontSquat(){
  // the front squat with a bell in each hand in the rack
  const rack=dblBell(Object.assign({},RACK_R,{feet:KFEET,turn:4,kneeOut:0.45}));
  const bottom=dblBell(carry(Object.assign({},UP_KB,{P:[0,48,-12],pitch:8,feet:KFEET,turn:4,kneeOut:0.6}),RACK_R));
  const kf=[[0,rack],[0.5,{}]];let t=0.5;
  for(let i=0;i<2;i++){kf.push([t+0.95,bottom],[t+1.2,{}],[t+2.0,rack],[t+2.3,{}]);t+=2.3}
  return kf;
}
function kbDoubleSwing(){
  // the one-arm swing with a bell in each hand, feet a little wider; the bells travel side by side between
  // the legs, apart enough that they never knock together
  const W2F={L:[24,8,0],R:[-24,8,0]};
  const B=x=>Object.assign({},UP_KB,x||{},{feet:W2F});
  const at=(b,dir)=>dblBell(R1(armR(B(b),dir)));
  const hang=at(null,[0.02,-1,0.12]),hike=Object.assign(at(HIKE_P,[0.06,-0.8,-0.55]),{eR:[-1,0,-0.5]});
  const pass=Object.assign(at(PASS_P,[0.04,-1,0.3]),{pass:true}),top=at(null,[-0.04,-0.7,0.7]);
  hike.eL=mx(hike.eR);
  const kf=[[0,hang],[0.4,{}],[0.9,hike]];let t=0.9;
  for(let i=0;i<3;i++){kf.push([t+0.27,pass],[t+0.55,top],[t+0.82,pass],[t+1.1,hike]);t+=1.1}
  kf.push([t+0.5,Object.assign({},pass,{pass:false})],[t+0.8,hang],[t+1.1,{}]);
  return kf;
}
// snatch: the bell driven up close to the body, and the arm on its way back down into the swing
const SN_PULL=Object.assign(R1(Object.assign({},UP_KB,{G:[-14,146,18],D:norm([0,-0.9,-0.2]),W:[1,0,0],eR:[-1,0.6,0]})),{pass:true});
const SN_OVER=Object.assign(R1(armR(Object.assign({},UP_KB),[0.1,0.35,0.93])),{pass:true});
function kbSnatch(){
  // one-arm swing, then in one explosive move drive the bell up close to the body and punch through so it
  // turns to sit behind the wrist (like the rack) with the arm straight up overhead, biceps by the ear,
  // bell high. Drop it back into the swing.
  const pull=SN_PULL,over=SN_OVER;
  let kf=[[0,standFree(FLOOR_AHEAD)],[0.35,{}],[1.1,reachFree(FLOOR_AHEAD)],[1.35,setOne(FLOOR_AHEAD)],[1.55,{}],[2.0,HIKE_R]];
  let t=2.0;
  for(let i=0;i<2;i++){kf.push([t+0.27,SWPASS_R],[t+0.48,pull],[t+0.7,LOCK_R],[t+1.15,{}],[t+1.45,over],[t+1.72,SWPASS_R],[t+2.0,HIKE_R]);t+=2.0}
  kf.push([t+0.45,setOne(FLOOR_AHEAD)],[t+0.65,{}],[t+0.85,reachFree(FLOOR_AHEAD)],[t+1.6,standFree(FLOOR_AHEAD)],[t+1.85,{}]);
  return both(kf);
}

// shift a pose (body, feet and anything in hand) along the floor so a body point lands over a target x/z
function overXZ(p,pt,target){const dx=target[0]-pt[0],dz=target[2]-pt[2],f=v=>v&&[v[0]+dx,v[1],v[2]+dz];
  const o=Object.assign({},p,{P:f(p.P)});if(p.feet)o.feet={L:f(p.feet.L),R:f(p.feet.R)};return o}
function kbSingleLegDeadlift(){
  // Single-leg (Romanian) deadlift (Chris): bell on the floor outside the lead (right) foot. Hinge at the
  // waist with the other leg straight in line with the body, lifting back as you tip forward. Low enough to
  // reach, take it like the suitcase deadlift and reverse the hinge, the free leg staying off the floor
  // while you repeat; then set the bell back down.
  const floor={G:[-22,25.5,16],D:[0,-1,0],W:[0,0,1]};
  const leg=(P,pitch,lift)=>{const F=torsoFrame(P,pitch,0,0),hipL=add(P,mul(F.l,9));
    return add(hipL,mul(F.u,-(lift?84:86)))};
  const body=(P,pitch,lift,extra)=>{const L=lift?leg(P,pitch,lift):[10,8,0];
    return Object.assign({},UP_KB,{P,pitch,feet:{L:[L[0],Math.max(8,L[1]),L[2]],R:[-10,8,0]},turn:4,kneeOut:0.2,tL:lift?1:0},extra||{})};
  const bottom=body([0,72,-6],82,true),mid=body([0,84,-3],40,true),up=body([0,93,0],6,true),stand=body([0,94,0],0,false);
  const grip=R1(Object.assign({},bottom,floor,{eR:[-1,0,-0.3]}));
  const tap=Object.assign({},grip,{G:add(floor.G,[0,1.5,0])});
  const hang=(b,pass)=>Object.assign(R1(Object.assign({},b,{G:add(shoulderOf(b,'R'),mul(norm([-0.05,-1,0.02]),54)),D:[0,-1,0],W:[0,0,1],eR:[-1,0,0]})),{pass:!!pass});
  const free=(b,pass)=>Object.assign(free_(Object.assign({},b,floor)),{pass:!!pass});
  const kf=[[0,free(stand)],[0.35,{}],[0.9,free(mid,true)],[1.4,Object.assign(free_(Object.assign({},bottom,floor)),{offR:0.6})],[1.55,grip],[1.75,{}],
    [2.25,hang(mid,true)],[2.75,hang(up)],[3.05,{}],[3.55,hang(mid,true)],[4.05,tap],[4.2,{}],[4.7,hang(mid,true)],[5.2,hang(up)],[5.5,{}],
    [6.0,hang(mid,true)],[6.5,grip],[6.7,{}],[6.9,free(bottom)],[7.45,free(mid,true)],[7.95,free(stand)],[8.2,{}]];
  return both(kf);
}
function kbBentOverRow(){
  // Bent-over row (Chris): bell on the floor between the legs. Pivot to one side and hinge forward with a
  // straight back, the free forearm resting on the front thigh. Reach down with the working (right) arm and
  // take the bell; keeping everything else still, row it up toward the chest, elbow to the hip pocket, and
  // lower it under control. both() pivots the other way for the left arm.
  const B=Object.assign({},UP_KB,{P:[0,62,-10],pitch:68,yaw:28,hipYaw:22,feet:{L:[16,8,22],R:[-18,8,-16]},turn:8,kneeOut:0.4,fyR:24,fyL:18});
  const bellAt=FLOOR_IN.G,sR=shoulderOf(B,'R');
  const body=overXZ(B,sR,bellAt);
  const F=torsoFrame(body.P,body.pitch,body.yaw,0),hipL=add(body.P,mul(F.l,9)),kneeL=vl(hipL,body.feet.L,0.45);
  const brace={freeL:add(kneeL,[0,6,0]),eL:[1,0.2,-0.4]};
  const grip=R1(Object.assign({},body,FLOOR_IN,{W:[0,0,1],eR:[-1,0,-0.3],scR:[0,2]},brace));
  const rowTop=R1(Object.assign({},body,{G:onBody(body,-15,24,-10),D:[0,-1,0],W:norm([0.4,0,0.9]),eR:[-0.6,1,-0.2],scR:[0,-3]},brace));
  const low=Object.assign({},grip,{G:add(FLOOR_IN.G,[0,6,0])});
  const st=standFree(FLOOR_IN),turned=Object.assign(free_(Object.assign({},body,FLOOR_IN)),brace,{offL:1});
  const kf=[[0,st],[0.35,{}],[1.2,turned],[1.45,grip],[1.65,{}]];let t=1.65;
  for(let i=0;i<2;i++){kf.push([t+0.55,rowTop],[t+0.8,{}],[t+1.5,low],[t+1.6,{}]);t+=1.6}
  kf.push([t+0.3,grip],[t+0.45,{}],[t+0.65,turned],[t+1.5,st],[t+1.75,{}]);
  return both(kf);
}
function kbGorillaRow(){
  // Gorilla row (Chris): two bells on the floor, a deep hinge forward with feet wide and no pivot, back
  // straight. Rest on one bell while the other rows to the chest like the bent-over row and comes back down
  // under control; set it down and row the other side.
  const W2F={L:[26,8,0],R:[-26,8,0]};
  const B=Object.assign({},UP_KB,{P:[0,64,-16],pitch:66,feet:W2F,turn:12,kneeOut:0.6});
  const sR=shoulderOf(B,'R'),sL=shoulderOf(B,'L');
  const bR={G:[sR[0]+2,25.5,sR[2]],D:[0,-1,0],W:[0,0,1]},bL={G:[sL[0]-2,25.5,sL[2]],D:[0,-1,0],W:[0,0,1]};
  const two=(b,r,l,extra)=>Object.assign({},b,{G:r.G,D:r.D,W:r.W,G2:l.G,D2:l.D,W2:l.W,hR:0,hL:0,hD:0,eR:[-1,0,-0.3],eL:[1,0,-0.3]},extra||{});
  const rowR={G:onBody(B,-15,24,-10),D:[0,-1,0],W:[0,0,1]},rowL={G:onBody(B,15,24,-10),D:[0,-1,0],W:[0,0,1]};
  const hold=two(B,bR,bL,{offL:0,offR:0,freeL:[20,86,2],freeR:[-20,86,2],sc:[0,1]});
  const standF=two(Object.assign({},UP_KB,{feet:W2F,turn:12}),bR,bL,{offL:1,offR:1,freeL:add(shoulderOf(UP_KB,'L'),[4,-52,6]),freeR:add(shoulderOf(UP_KB,'R'),[-4,-52,6])});
  const reach=two(B,bR,bL,{offL:1,offR:1,freeL:add(bL.G,[0,14,0]),freeR:add(bR.G,[0,14,0])});
  const upR=Object.assign({},hold,{G:rowR.G,eR:[-0.6,1,-0.2],scR:[0,-3]}),upL=Object.assign({},hold,{G2:rowL.G,eL:[0.6,1,-0.2],scL:[0,-3]});
  const kf=[[0,standF],[0.35,{}],[1.2,reach],[1.45,hold],[1.65,{}]];let t=1.65;
  for(const up of [upR,upR,upL,upL]){kf.push([t+0.55,up],[t+0.8,{}],[t+1.45,hold],[t+1.6,{}]);t+=1.6}
  kf.push([t+0.25,reach],[t+1.1,standF],[t+1.35,{}]);
  return kf;
}
function kbHighPull(){
  // High pull (Chris): a two-hand swing that brings the handle up under the chin with the elbows as high as
  // they go, then swings back down under control.
  const floorG=[0,23.6,32.8],floorD=norm([0,-0.876,0.482]);
  const standF=Object.assign({},KB,{G:floorG,D:floorD,offL:1,offR:1,freeL:[20,86,2],freeR:[-20,86,2],eL:[1,-0.4,-0.6],eR:[-1,-0.4,-0.6]});
  const setup=Object.assign({},KB,{P:[0,62,-32],pitch:74,G:floorG,D:floorD,eL:[1,0.3,-0.3],eR:[-1,0.3,-0.3]});
  const hike=kbArms(Object.assign({},KB,{P:[0,74,-20],pitch:48}),[0,-0.766,-0.643]);
  const pass=Object.assign(kbArms(Object.assign({},KB,{P:[0,88,-8],pitch:18}),[0,-1,0.35]),{pass:true});
  const rise=Object.assign(kbArms(Object.assign({},KB,{P:[0,94,0],pitch:0}),[0,-0.55,0.85]),{pass:true});
  const chin=Object.assign({},KB,{P:[0,94,0],pitch:0,G:[0,146,16],D:norm([0,-1,0.15]),W:[1,0,0],hR:-4,hL:4,eL:[1,0.7,-0.3],eR:[-1,0.7,-0.3]});
  const reach=Object.assign({},setup,{offL:1,offR:1,freeL:[16,46,16],freeR:[-16,46,16]});
  let kf=[[0,standF],[0.35,{}],[1.15,reach],[1.4,setup],[1.6,{}],[2.05,hike]];let t=2.05;
  for(let i=0;i<3;i++){kf.push([t+0.28,pass],[t+0.46,rise],[t+0.64,chin],[t+0.85,{}],[t+1.1,Object.assign({},rise)],[t+1.32,Object.assign({},pass)],[t+1.6,hike]);t+=1.6}
  kf.push([t+0.45,setup],[t+0.65,{}],[t+0.85,reach],[t+1.65,standF],[t+1.95,{}]);
  return kf;
}

// the bell held straight up over the lead (right) shoulder whatever the body is doing: arm vertical, bell
// resting behind the wrist (on the back of the forearm), as at the top of the snatch
function bellUp(pose,extra){
  const F=torsoFrame(pose.P,pose.pitch||0,pose.yaw||0,pose.roll||0,pose.twist||0),sR=shoulderOf(pose,'R');
  const D=norm(add(mul(F.f,-0.75),[0,-0.6,0]));
  return Object.assign({},pose,{kb:1,G:add(sR,[0,54,0]),D,W:perpTo(D,F.l),hR:0,hL:0,hD:0,offR:0,eR:[-1,0,0]},extra||{});
}
function kbWindmill(){return both(windmillKF(2))}
function windmillKF(reps){
  // Windmill (Chris): from the overhead hold, feet pivot 45 degrees toward the non-lead side. Hinge at the
  // waist with the weight on the lead leg, kept straight; the support hand glides down the inside of the
  // other leg. The bell stays straight up as the torso turns toward the lead side and hinges down, until the
  // support hand touches the floor (or as low as you can), then everything comes back up. At the bottom the
  // chest has turned on the spine so the bell, both shoulders and the support hand make one vertical line.
  const feet={L:[14,8,6],R:[-16,8,-6]};
  // twist turns the chest about the spine toward the lead side, so at the bottom the spine is level and the
  // shoulders stack one over the other: bell, both shoulders and the support hand on one vertical line
  const B=(P,pitch,yaw,roll,kneeL,twist)=>Object.assign({},UP_KB,{P,pitch,yaw,roll,twist,hipYaw:40,feet,turn:4,fyL:40,fyR:40,kneeOut:kneeL});
  const stand=Object.assign(B([0,94,0],0,40,0,0.3,0),{neck:-20,nturn:-15}),mid=Object.assign(B([-10,92,-2],48,46,0,0.4,45),{neck:-5,nturn:-45}),low=Object.assign(B([-21,88,-3],93,52,0,0.5,90),{nturn:-70});
  // the support hand slides down the inside of the other leg, as low as the arm reaches (to the floor if it can)
  const glide=(b,f)=>{const F=torsoFrame(b.P,b.pitch,b.yaw,b.roll,b.twist||0),target=add(vl(add(b.P,mul(F.l,9)),b.feet.L,f),[-5,f>0.9?-3:2,0]);
    const sL=shoulderOf(b,'L'),d=sub(target,sL),r=Math.hypot(...d);return add(sL,mul(d,Math.min(1,54/r)))};
  // at the bottom the support arm hangs straight down from its shoulder, fingertips to the floor
  const down=b=>{const sL=shoulderOf(b,'L');return [sL[0],Math.max(12,sL[1]-56),sL[2]]};
  const held=(b,f,pass)=>bellUp(b,{G:add(shoulderOf(b,'R'),[0,56,0]),offL:1,freeL:f===null?add(shoulderOf(b,'L'),[4,-52,6]):f==='down'?down(b):glide(b,f),eL:[1,-0.3,0.2],pass:!!pass});
  const start=held(Object.assign({},UP_KB,{feet:{L:[14,8,0],R:[-14,8,0]}}),null);
  const kf=[[0,start],[0.4,{}],[0.9,held(stand,null)],[1.15,{}]];let t=1.15;
  for(let i=0;i<reps;i++){kf.push([t+0.7,held(mid,0.55,true)],[t+1.4,held(low,'down')],[t+1.7,{}],[t+2.4,held(mid,0.55,true)],[t+3.1,held(stand,null)],[t+3.35,{}]);t+=3.35}
  kf.push([t+0.5,Object.assign({},start)],[t+0.75,{}]);
  return kf;
}
function kbTurkishGetUp(){
  // Turkish get-up (Chris): lying on the back, bell straight up over the lead (right) shoulder, lead knee
  // bent with the foot flat. The bell always stays straight up. Roll to the support (left) elbow, straighten
  // the support arm, push the hips up with both legs, sweep the support leg under to the support knee, then
  // stand up tall. Reverse to get down: to the support knee, leg back out straight, from the hand to the
  // elbow to the shoulder and all the way down. both() mirrors it.
  const LEGS_FLAT={L:[14,8,84],R:[-12,8,44]};
  const handF=[40,4,-14];
  const B=(P,pitch,roll,feet,extra)=>Object.assign({},UP_KB,{P,pitch,yaw:0,roll,hipYaw:0,feet,turn:10,kneeOut:0.3,tL:0,tR:0,fyL:0,fyR:0},extra||{});
  const lie=bellUp(B([0,11,0],-88,0,LEGS_FLAT,{kneeOut:0.2,nturn:-15}),{offL:1,freeL:[44,4,-22],eL:[1,-0.2,0]});
  const elbow=bellUp(B([0,13,0],-58,18,LEGS_FLAT,{neck:-15,nturn:-30}),{offL:1,freeL:[34,4,-18],eL:[0.4,-1,-0.3]});
  const hand=bellUp(B([2,16,2],-32,28,LEGS_FLAT,{neck:-25,nturn:-35}),{offL:1,freeL:handF,eL:[1,0,0]});
  const bridge=bellUp(B([0,40,8],-50,32,{L:[14,8,80],R:[-12,8,44]},{kneeOut:0.4,neck:-25,nturn:-30}),{offL:1,freeL:handF,eL:[1,0,0],pass:true});
  const knee=bellUp(B([4,48,8],-8,58,{L:[12,10,-26],R:[-12,8,44]},{kneeOut:0.3,tL:1,neck:-30,nturn:-20}),{offL:1,freeL:[36,4,4],eL:[1,0,0]});
  const tall=bellUp(B([0,58,10],0,0,{L:[12,10,-28],R:[-12,8,44]},{kneeOut:0.3,tL:1}),{offL:1,freeL:add([0,58,10],[24,4,6]),eL:[1,-0.5,0]});
  const up=bellUp(B([0,94,10],0,0,{L:[12,8,20],R:[-12,8,20]},{kneeOut:0.3}),{offL:1,freeL:[20,88,14],eL:[1,-0.5,0]});
  const seq=[lie,elbow,hand,bridge,knee,tall,up],dur=[0,1.0,0.9,0.9,1.0,0.9,1.2];
  const kf=[[0,lie],[0.6,{}]];let t=0.6;
  for(let i=1;i<seq.length;i++){t+=dur[i];kf.push([t,seq[i]],[t+0.25,{}]);t+=0.25}
  for(let i=seq.length-2;i>=0;i--){t+=dur[i+1];kf.push([t,Object.assign({},seq[i],{pass:false})],[t+0.25,{}]);t+=0.25}
  return both(kf);
}
function kbFrontSquat(){
  // Two-hand pickup to the rack, free arm straight out to the side, feet straight ahead. Squat with the
  // racked elbow inside the knee, leaning back against the bell, head up; roll the shoulder back and drive
  // all the way up. Set it down and do the other side.
  const arm=Object.assign({},RACK_R,{freeL:add(shoulderOf(UP_KB,'L'),[54,-1,4]),eL:[0,-1,0]});
  const top=Object.assign({},arm,{feet:KFEET,turn:4,kneeOut:0.45,roll:3});
  const bottom=carry(Object.assign({},UP_KB,{P:[1,48,-12],pitch:8,roll:5,feet:KFEET,turn:4,kneeOut:0.6}),arm);
  let kf=pickupToRack();
  kf.push([endOf(kf)+0.45,top],[endOf(kf)+0.75,{}]);
  for(let i=0;i<2;i++){const t=endOf(kf);kf.push([t+0.95,bottom],[t+1.2,{}],[t+2.0,top],[t+2.3,{}])}
  kf=kf.concat(shift(setDownFromRack(),endOf(kf)+0.2));
  return both(kf);
}

const MOVES={
  'kb:two-hand deadlift':{kf:kbDeadlift(),
    cue:'Feet shoulder-width, toes straight ahead, bell between your insteps. Push your hips back with your weight in your heels and knees behind your toes. Arms straight down the insides of your legs, both hands on the handle, head and tailbone in one line. Drive through your heels and stand all the way up: kneecaps up, tailbone under, ribs down. Sit back and touch the bell down.'},
  'kb:two-hand swing':{kf:kbSwing(),
    cue:'Bell a foot or so in front of you. Hinge, reach out with straight arms and tip it toward you, lats on. Hike it back high between your thighs, then snap your hips and stand all the way up so it floats to about chest height. Your arms are ropes; the hips do the work. On the last rep, track it out in front and set it down.'},
  'kb:around-the-world':{kf:kbAroundTheWorld(),
    cue:'Feet together, toes straight ahead, legs straight. Bell in front of your hips in both hands. Pass it around one hip, swap hands thumb to thumb behind your back, bring it around the other hip and swap in front. Arms long, shoulders down, eyes out ahead. Both directions.'},
  'kb:figure-8':{kf:kbFigure8(false),
    cue:'Feet about one and a half times shoulder width, toes straight. Hinge and pass the bell back between your legs under one leg; the other hand reaches behind that leg and takes it thumb to thumb. Stand all the way up and carry it round that hip to the front, then go under the other leg.'},
  'kb:figure-8 back to front':{kf:kbFigure8(true),
    cue:'Start with the bell behind you. Pass it from behind forward between your legs under one leg, arm straight; the front hand finds it. Stand all the way up and carry it round the other hip to the back, then go under the other leg. Heels flat, knees behind the toes.'},
  'kb:alternating halo':{kf:kbAltHalo(),
    cue:'The halo, changing direction every rep: right hand past the left ear, then left hand past the right ear. Elbows on your body at 90 degrees, head up and still. Say the lead out loud if it helps.'},
  'kb:rack pickup':{kf:kbRackPickup(),
    cue:'Pick up with two hands, the other hand cupped under. Rack: fingers to the sky, wrist flat, web of the hand deep in the corner of the handle, thumb at the collarbone, elbow by the hip, bell below the shoulder. Touch it to check. Then straighten the arm, thumb back, and lower it with one hand. Both sides.'},
  'kb:one-arm swing':{kf:kbOneArmSwing(),
    cue:'Bell a foot or so ahead, handle pointing away. Reach in thumb down, shoulder away from the ear. Hike it back, snap up and let the arm float to about 45 degrees below level, thumb turning up. At the bottom your forearm touches your inner thigh. Both hands.'},
  'kb:hand-to-hand swing':{kf:kbHandToHand(),
    cue:'Switch at the top, never the bottom. As the bell floats up, roll the thumb to the sky; the other hand takes the free side of the handle, thumb to thumb. Go down with the new hand, thumb back. Thumb up, grab, thumb down.'},
  'kb:push-back drill':{kf:kbPushBack(),
    cue:'Two hands to the rack. Elbow pinned to the hip, push the bell back, roll the thumb back and straighten the arm; sit back so your legs absorb it, forearm high on the inner thigh. Set it down out in front, stand, step up and repeat on the other side. Go slow.'},
  'kb:clean':{kf:kbClean(),
    cue:'Two hands to the rack. Pin the elbow, push back, thumb back, absorb with the hips. Snap the hips with the elbow pinned so the bell floats in close, and catch it soft in the rack: thumb at the collarbone, wrist flat, handle 45 degrees down. Pause and check. Not a biceps curl.'},
  'kb:clean with transitions':{kf:kbCleanTransitions(),
    cue:'Swing cleans that change hands without setting the bell down. Down into a swing, up and switch hands at the top, down with the new hand, up into the rack on the new side. Pause and check the rack every time. Say it out loud: down, up, down, up.'},
  'kb:overhead press':{kf:kbPress(),
    cue:'Your body is the bench: legs locked, glutes tight, belly in. From the rack, free arm out with a fist. Open the shoulder and press to lockout, biceps by the ear; squeeze the opposite glute. Pull it down and fold it in: elbow to hip, thumb to collarbone. Pause.'},
  'kb:clean & press':{kf:kbCleanPress(),
    cue:'Swing clean to the rack, pause and check, then press to lockout and fold it back to the rack. Elbow pinned on the way down and up; glutes on for the press.'},
  'kb:start-stop':{kf:kbStartStop(),
    cue:'Same start, same stop, every set. Bell a foot or so ahead. Reach in thumb down to the corner of the handle nearest you, hike it back, stand up into the clean and catch soft in the rack. Push it back and set it down right where it started.'},
  'kb:goblet squat':{kf:kbGobletHoldSquat(),label:'Goblet hold',alt:'kb:horn hold goblet squat',
    cue:'Goblet hold: hands on the horns, bell facing down at your chest, elbows in. Squat all the way down, chest up, and drive straight up. Squeeze at the top.'},
  'kb:horn hold goblet squat':{kf:kbBottomsUpSquat(),label:'Horn hold',alt:'kb:goblet squat',
    cue:'Horn hold: bell reversed, upside down by the horns, elbows on your ribs, bell off your chest. Squat with your elbows inside your knees: push out with the elbows, squeeze in with the knees, chest up. Stand all the way up.'},
  'kb:horn curl':{kf:kbHornCurl(),
    cue:'Horn hold: hands on the sides of the handle, bell reversed. Stand with the bell in front on straight arms. Keep the elbows locked to your ribs and curl the bell up to your chest, the forearms pivoting on the elbows. Lower it under control.'},
  'kb:pullover':{kf:kbPullover(),
    cue:'Horn hold at the chest. Take the bell over your head and down behind your back with the elbows at 90 degrees, then bring it back over to the front.'},
  'kb:tricep press':{kf:kbTricepPress(),
    cue:'Also called skull crushers. Like the pullover, but once the bell is behind your back keep the biceps by your ears and straighten the arms so the bell rotates up over your head, then lower it behind again. Bring it back over to the front to finish.'},
  'kb:crush press':{kf:kbCrushPress(),
    cue:'Crush grip: squeeze the ball of the bell between your palms, hands pressing together. Press it straight overhead and lower it to the chest under control.'},
  'kb:thrusters':{kf:kbThruster(),
    cue:'Hold the bell in a crush grip, horn hold or goblet hold at the chest. Front squat, and as you drive up carry the momentum straight into a push press overhead. Lower to the chest and go again.'},
  'kb:hands-under goblet squat':{kf:kbGobletSquat(),label:'Hands under the bell',
    cue:'The alternative hold: hands under the bell, handle on top, looking through the window. Elbows together. Squat all the way down, lean back away from the bell, and drive straight up. Tuck the tailbone and squeeze at the top.'},
  'kb:rack reverse lunge':{kf:kbRackLunge(),
    cue:'Bell in the rack in your lead hand, free arm out to the side. Step back with the same side leg, land softly on the ball of the foot, and lower until the back knee is just off the floor, front shin near vertical. Drive through the front foot and step back to the start. Both sides.'},
  'kb:suitcase deadlift':{kf:kbSuitcaseDeadlift(),
    cue:'Bell beside the outside of your lead foot. Shoulders square and level, push the hips back and hinge down to take the handle with the lead hand. Stand up with the arm still straight down holding the bell. Lower it the same way: tap it down for more reps, or set it down to finish. Both sides.'},
  'kb:farmer carry':{kf:kbFarmerCarry(),
    cue:'Suitcase deadlift the bell to standing, arm straight down at your side. Walk forward with short steps, body tall, shoulders even and the bell steady the whole time. Set it down with the same hinge. Both sides.'},
  'kb:push press':{kf:kbPushPress(),
    cue:'From the rack: a slight squat, then drive up through the legs and carry that power straight into the press, more explosive than the strict press. Finish locked out, biceps by the ear. Ease the bell back down to the rack under control. Both sides.'},
  'kb:double front squat':{kf:kbDoubleFrontSquat(),
    cue:'The front squat with a bell in each hand in the rack, wrists straight, elbows in. Sit down between your heels, chest up, and drive all the way up.'},
  'kb:double swing':{kf:kbDoubleSwing(),
    cue:'The one-arm swing with a bell in each hand, feet a little wider. Hike both back between the legs and snap the hips; the bells move together, side by side, without knocking into each other.'},
  'kb:snatch':{kf:kbSnatch(),
    cue:'From a one-arm swing, drive the bell up in one explosive move, close to the body, and punch through so it turns to sit behind the wrist (like the rack) with the arm straight up overhead, biceps by the ear and the bell high. Drop it back into the swing. Both sides.'},
  'kb:single-leg deadlift':{kf:kbSingleLegDeadlift(),
    cue:'Also called the single-leg RDL. Bell on the floor outside your lead foot. Hinge at the waist and let the other leg rise straight behind you, in line with your body. When you can reach the bell, take it like the suitcase deadlift and reverse the hinge. Keep the free leg off the floor while you repeat, or set the bell down to finish. Both sides.'},
  'kb:bent-over row':{kf:kbBentOverRow(),
    cue:'Bell on the floor between your legs. Pivot to one side and hinge forward with a straight back; rest or brace the free forearm on that leg. Reach down with the working arm and take the bell. Keeping everything else still, row it toward the chest, elbow to the hip pocket, then lower it under control. Pivot the other way to switch sides.'},
  'kb:gorilla row':{kf:kbGorillaRow(),
    cue:'Two bells on the floor, feet wide, a deep hinge forward with no pivot and a straight back. Rest on one bell and row the other to the chest like the bent-over row, then lower it under control. Set it down and row the other side.'},
  'kb:high pull':{kf:kbHighPull(),
    cue:'A two-hand swing that brings the handle up under the chin with the elbows as high as they go, then swings back down under control.'},
  'kb:overhead hold':{kf:both([[0,Object.assign({},LOCK_R)],[1.6,{}]]),
    cue:'Bell straight up overhead, arm locked, biceps by the ear, the bell resting behind the wrist. Hold it steady.'},
  'kb:windmill':{kf:kbWindmill(),
    cue:'From the overhead hold, bell straight up, pivot your feet 45 degrees toward the non-lead side. Hinge at the waist with the weight on the lead leg, kept straight, and glide the support hand down the inside of the other leg. Keep the bell straight up as your torso turns toward the lead side and hinges down: rotate your chest open so the bell, both shoulders and the support hand stay on one straight vertical line. Go until the support hand touches the floor, or as low as you can, then bring everything back up. Both sides.'},
  'kb:turkish get-up':{kf:kbTurkishGetUp(),
    cue:'Lie on your back, bell straight up over the lead shoulder, lead knee bent with the foot flat. Keep the bell straight up the whole time. Roll to the support elbow, straighten the support arm, push the hips up with both legs, sweep the support leg under you onto that knee, then stand up tall. Reverse to get down: to the support knee, the leg back out straight, then from the hand to the elbow to the shoulder and all the way down. Both sides.'},
  'kb:front squat':{kf:kbFrontSquat(),
    cue:'Bell in the rack, free arm straight out to the side, feet straight ahead. Squat with the racked elbow inside the knee, lean back against the bell, head up. Roll the shoulder back and drive all the way up. Both sides.'},
  'kb:halo':{kf:kbHalo(),
    cue:'Hold the bell by the horns, upside down in front of your chest: elbows on your body, forearms flat, bell pushed off your chest. Right hand goes past your left ear, around the back of your head (breathe in) and back to the front (breathe out). Pause. Move the bell, not your head. Then lead with the left hand.'},
  'mace:10-to-2':{kf:tenToTwo(),
    cue:'From the order position, swing first to the side your top hand points to, the opposite side (left hand on top goes over the right shoulder). Then behind your back, over the other shoulder, back again, and return to the order position. Keep your head centered.'},
  'mace:barbarian squat':{kf:barbarianSquat(),
    cue:'Pull the mace over your head so it hangs behind your back, then bring it back over the top all the way into the order position in front. Only then squat, and stand with it there.'},
  'mace:front squat':{kf:frontSquat(),
    cue:'Bring the mace up to the chest with the shaft vertical. Sit down between your hips with your chest tall, then stand.'},
  'mace:lateral lunge':{kf:lateralLunge(),
    cue:'From the order position, plant one foot and take a big step out with the other, all your weight onto the stepping leg; the other leg stretches out straight. The top hand slides to the head and punches it down low and parallel along the straight leg. Rise to center, prayer switch at the head, and punch down to the other side. To close, the hand at the head lifts the mace head above your head as that side\'s leg steps up into a high knee, standing tall; then slide that hand down to the base into the order position as the foot comes down. Next rep leads with the other side.'},
  'mace:front lunge':{kf:frontLunge(),
    cue:'Upright hold. Step forward into a lunge with the front shin near vertical, push back to standing. Both legs.'},
  'mace:360:left':{kf:threeSixty(),
    cue:'Left hand on top. Keep the elbows vertical and tight to your head. Press up just off to the right, pull over that shoulder, circle behind the back, come over the left shoulder and finish in a press just off to the left.'},
  'mace:360:right':{kf:mirrorKF(threeSixty()),
    cue:'Right hand on top. Keep the elbows vertical and tight to your head. Press up just off to the left, pull over that shoulder, circle behind the back, come over the right shoulder and finish in a press just off to the right.'},
  'mace:pendulum swing':{kf:pendulum(false),label:'Two hands',alt:'mace:one-arm pendulum swing',
    cue:'Choke up and let the head hang down in line with your arms. The mace moves with the arms: with two hands the shoulders and torso turn together to swing it side to side; arms long, no shrug.'},
  'mace:one-arm pendulum swing':{kf:pendulum(true),label:'One hand',alt:'mace:pendulum swing',
    cue:'One hand, choked up, head hanging in line with the arm. The shoulder is the pivot: swing the arm and mace together side to side. Both hands.'},
  'mace:gravedigger:left':{kf:gravedigger(),
    cue:'Left hand leads. Offset grip in high ready: base hand at the right hip, left hand along the shaft, head over the left shoulder. Turn toward the right and reach the right arm out straight so the left hand can bring the head down low, the mace mostly level with the head toward your left foot. Then turn back the other way and sweep both hands, arms long, in a huge arc up in front of the left side, the right hand travelling over to your left shoulder, like throwing a shovel of dirt over your shoulder, finishing with the mace level and high over the left shoulder, head behind you. Back to high ready.'},
  'mace:gravedigger:right':{kf:mirrorKF(gravedigger()),
    cue:'Right hand leads. Offset grip in high ready: base hand at the left hip, right hand along the shaft, head over the right shoulder. Turn toward the left and reach the left arm out straight so the right hand can bring the head down low, the mace mostly level with the head toward your right foot. Then turn back the other way and sweep both hands, arms long, in a huge arc up in front of the right side, the left hand travelling over to your right shoulder, like throwing a shovel of dirt over your shoulder, finishing with the mace level and high over the right shoulder, head behind you. Back to high ready.'},
  'mace:uppercut':{kf:uppercut(),
    cue:'Start in the row position: lead hand at the head, the mace level along that side with the head behind you and your chest turned toward it. Rotate through the torso and drive through a diagonal in front with the head low and finish level and high on the other side; back down the same way. Sword switch to change sides.'},
  'mace:paddle':{kf:paddle(),
    cue:'Start in the row position on the lead side. The lead hand pushes the head straight out to the front, level, as the support hand brings the shaft up to vertical. Draw the head down and back in a paddling arc while the support hand pushes the base down; finish with the lead hand bringing the head back up and the support hand settling it into the row position. Sword switch to the other side.'},
  'mace:sword switch':{kf:swordSwitchMove(),
    cue:'From the row position, the base hand lets go and the lead hand drives the mace forward like a sword thrust. The other hand takes it at the same spot and carries it down into the row position on the other side.'},
  'mace:prayer switch':{kf:handSwitches(),
    cue:'Wide grip, hands at the head and the base. The lead hand brings the head to the center while the base hand slides up to meet it in prayer, then the other hand carries the head out to the other side. Keep it fluid with the head at the same height.'},
  'mace:offset press':{kf:offsetPress(),
    cue:'Also called the mace overhead press. Offset hold: one hand on the base, the lead hand along the shaft (the closer to the head, the easier). Mace level with the head out to the lead side; press it from the rack straight overhead, keeping it level. Both sides.'},
  'mace:high ready':{kf:highReady(),
    cue:'Also called the seatbelt. Lead hand at the mace head, the other at the base. Hold the mace across the front of your body on a diagonal: head at the lead shoulder, base at the other hip. Both sides.'},
  'mace:archer hold':{kf:archerHold(),
    cue:'From high ready, take the mace out in line with the shoulders: the lead hand holds just below the head, arm straight out to the side; the other hand at the base by the chest. Hold, prayer switch, hold the other side, then back through high ready to order.'},
  'mace:shield press':{kf:shieldPress(),
    cue:'From high ready (lead hand at the head, the other at the base), bring the mace vertical at the chest. Press it straight out in front to full extension, keeping the shaft vertical, then bring it back. Both sides.'},
  'mace:ballistic curl 360':{kf:curl(false),
    cue:'From order to the curl: the curling hand holds the head, the other the base, head down. Curl and throw the mace into a 360 the other way from the curl (over the far shoulder first) as the curling hand slides down to the standard grip on top. Back at the front, let go with the bottom hand; let the mace fall to that side and catch it at the head with the same hand, ready to curl that side. Slide the new support hand down to the base as you curl.'},
  'mace:switch curl':{kf:curl(true),
    cue:'Wide grip with the curling hand on the head. Curl up, keep the mace arcing over the top, meet the hands at the head mid-arc and catch it with the other hand in the low curl position.'},
  'mace:offset bent-over row':{kf:offsetRow(),
    cue:'Offset grip: one hand on the base, the lead hand along the shaft. Hold the mace level and low in front of you with the head out to the lead side. Hinge with a flat back and row it to the ribs, keeping it level in front the whole time. Both sides.'},
  'mace:offset march':{kf:offsetMarch(),
    cue:'Offset hold: one hand on the base, the lead hand along the shaft. Hold the mace level at chest height with the head out to the lead side. March slowly without leaning. Both sides.'},
  'mace:shouldered reverse lunge':{kf:shoulderedLunge(),
    cue:'Mace resting on one shoulder. Reverse lunge on each leg and resist the lean. Switch shoulders halfway through your set.'},
  'mace:lunge to 360':{kf:lungeTo360(),
    cue:'Reverse lunge in the order position, stand, and drive straight into a 360. Then the other side.'},
  'mace:plank pull-through':{kf:plankPullThrough(),
    cue:'High plank with the mace on the floor beside you. Reach under your chest with the far hand and drag it across. Keep your hips level.'},
  'mace:reverse lunge:left':{kf:reverseLunge('L'),
    cue:'Left leg steps back. Front shin stays near vertical; the mace stays in the order position.'},
  'mace:reverse lunge:right':{kf:reverseLunge('R'),
    cue:'Right leg steps back. Front shin stays near vertical; the mace stays in the order position.'}
};
Object.assign(MOVES,{
  'club:side rocker':{kf:sideRocker(),
    cue:'Feet wide, knees soft, slight hinge, both hands on the handle with the club hanging in front of your shins. Rock it side to side like a pendulum and shift your weight onto the leg it moves toward.'},
  'club:lateral swing':{kf:both(lockSwing(lateralSwing(),'R')),
    cue:'One hand, wide hinge. Arm straight and elbow locked: the shoulder is the pivot. Swing the club across the front from outside one leg to outside the other, the torso turning with it and the free arm moving the other way.'},
  'club:side swing':{kf:both(lockSwing(sideSwingKF(false),'B')),label:'Two hands',alt:'club:single-arm side swing',
    cue:'Feet shoulder-width, toes forward. One hand on the pommel, the other over the top (the hand on the side the club swings up to goes on top). Elbows locked, shoulders packed, club pointing down. Cast it low to one side and hinge back at 45 degrees toward it, feeling your hamstrings load. Stay hinged until it crosses in front of your knees, then drive your hips forward so it rises across the front to shoulder height on the other side, chest and eyes on the club. Come back the same way. Your arms only hold on; the hips move the club. Swap hands each set.'},
  'club:single-arm side swing':{kf:both(lockSwing(sideSwingKF(true),'R')),label:'One hand',
    cue:'Same swing with one hand. Cast the club out to one side and hinge back at 45 degrees. Keep your hips back until the arm has passed the middle of your body, then snap them forward so the arm rises to shoulder height on the other side. Free arm out the other way for balance. Follow the same path back down. Both arms.'},
  'club:arm cast':{kf:both(armCast()),label:'One hand',alt:'club:two-hand arm cast',
    cue:'Also called a pullover. One hand, club in order at the shoulder. Arm cast up and over the shoulder with the elbow in and bent to 90 degrees, club hanging behind, then pull it back over the shoulder to order, keeping the bend. Both arms.'},
  'club:two-hand arm cast':{kf:both(twoArmCast()),label:'Two hands',alt:'club:arm cast',
    cue:'Also called a pullover. Two hands, club in order on the lead side. Arm cast up and over that shoulder: the lead elbow stays in at 90 degrees, and the supporting elbow goes up with the bicep by your ear and the forearm reaching over your head to the club. Pull the club back over the shoulder to order. Both sides.'},
  'club:reverse lunge arm cast':{kf:both(lungeArmCast(false)),label:'One hand',alt:'club:two-hand reverse lunge arm cast',
    cue:'One hand, club in order at the shoulder. Arm cast up and over the shoulder (elbow in, bent to 90 degrees) as you step back into a reverse lunge with the same side leg; the club hangs behind at the bottom. Pull it back over the shoulder to order as you stand and step back to your starting stance. Front shin near vertical. Both sides.'},
  'club:two-hand reverse lunge arm cast':{kf:both(lungeArmCast(true)),label:'Two hands',alt:'club:reverse lunge arm cast',
    cue:'Two hands, club in order on the lead side. Two-hand arm cast over that shoulder as you step back into a reverse lunge with the lead side leg; the club hangs behind at the bottom. Pull it back over the shoulder to order as you stand and step back to your starting stance. Front shin near vertical. Both sides.'},
  'club:forward lunge flag press':{kf:both(lungeFlagPress(false)),label:'One hand',alt:'club:two-hand forward lunge flag press',
    cue:'One hand, club in order at the shoulder. Step forward into a lunge with the same side leg as you press the club straight out in front at shoulder height, club upright. Come back to order as you step back to your starting stance. Front shin near vertical. Both sides.'},
  'club:two-hand forward lunge flag press':{kf:both(lungeFlagPress(true)),label:'Two hands',alt:'club:forward lunge flag press',
    cue:'Two hands, club in order on the lead side. Step forward into a lunge with the lead side leg as you press the club straight out in front at shoulder height, club upright. Come back to order as you step back to your starting stance. Front shin near vertical. Both sides.'},
  'club:clock squat':{kf:both(clockSquat(false)),label:'One hand',alt:'club:two-hand clock squat',
    cue:'One hand, from order. Cast out into an outside circle and bring the club to rest across the opposite shoulder, as close to horizontal as you can and behind your head so the weight is centred. Squat. As you stand, cast it out from that side into another circle and rest it across your lead shoulder, then squat again. Stand and return to order. Both sides.'},
  'club:two-hand clock squat':{kf:both(clockSquat(true)),label:'Two hands',alt:'club:clock squat',
    cue:'Two hands, from order on the lead side. Cast out into an outside circle and bring the club to rest across the opposite shoulder, as close to horizontal as you can and behind your head so the weight is centred. Squat. As you stand, cast it out from that side into another circle and rest it across your lead shoulder, then squat again. Stand and return to order. Both sides.'},
  'club:bullwhip':{kf:both(bullwhip()),label:'One hand',
    cue:'One hand only. From order, cast out into an outside circle and rotate your torso to the far side as you bring the club across. Turn the wrist so the hand comes up that far side with the club hanging down, bring it past the far-side ear and half mill it behind your head (the small circle), pull it over your lead shoulder and cast out into an inside circle. To repeat, let the circle swing the club out to a straight arm at shoulder height and swing straight back into the outside circle. Both arms.'},
  'club:h2h clean':{kf:both(lockSwing(h2hClean(),'B')),label:'Two hands',
    cue:'Two hands, from order on the lead side. Two-hand front swing: cast forward, down and back between the legs, then drive the hips. On the way back up let go with the bottom hand and let the club slide out until the top hand rests against the pommel. Take hold again with the loose hand above it: that hand is now on top and leads, and the club comes to order on its side. Each rep switches the lead.'},
  'club:double swipe':{kf:doubleSwipe(),label:'Two clubs',
    cue:'A club in each hand, in order at each shoulder. Both sides swipe at the same time: hinge and swing both clubs down past the outside of the knees, elbows tight to your body, back up into an arm cast over each shoulder, and back to order.'},
  'club:double mill':{kf:doubleMill(),label:'Two clubs',
    cue:'A club in each hand. Each hand does its own full mill over and over: the inside circle, then the half mill behind the head, then straight into the next inside circle. The hands stay half a cycle apart for balance: one does the inside circle while the other does the half mill, then they swap. Keep it smooth.'},
  'club:front lever hold':{kf:both(frontLever()),label:'One hand',
    cue:'One hand. A single flag press: press the club straight out in front at shoulder height, club upright, and pause there at full extension. Back to order. Both arms.'},
  'club:side lever hold':{kf:both(sideLever()),label:'One hand',
    cue:'One hand. A side press: press the club straight out to the side at shoulder height with a straight arm, club upright, and pause there at full extension. Back to order. Both arms.'},
  'club:one-arm shield cast':{kf:both(oneArmShield()),
    cue:'One hand, club in order at the shoulder. Cast it over the opposite ear, let it swing down behind your head and shoulders, then pull it over your lead shoulder back to the front and into order. Both arms.'},
  'club:two-hand clean':{kf:lockSwing(twoClean(),'B'),
    cue:'Hinge and let the club drop between your legs, then drive with your hips to float it up. Tighten to stop it in order, hands at the sternum. Power from the hips, not the arms.'},
  'club:gamma cast':{kf:both(gamma()),
    cue:'Two hands. Arm cast over your lead shoulder: lead elbow in at 90 degrees, supporting elbow up by the ear. With the club still hanging behind, carry your hands over the top of your head to the other shoulder, with no swing of the club, and pull it over that shoulder to order. Then back the other way.'},
  'club:swing squat':{kf:lockSwing(swingSquat(),'B'),
    cue:'From order, cast forward into a swing with your arms locked out. Catch the club back in order as you sit into a squat, then stand.'},
  'club:arm cast to flag press':{kf:both(castFlag()),
    cue:'Two hands, club in order on the lead side. Two-hand arm cast over that shoulder (lead elbow in at 90 degrees, supporting elbow up by the ear) and pull it back over, then press the club straight out in front at shoulder height, club upright, like the flag press. Back to order. Both sides.'},
  'club:clean to torch press':{kf:lockSwing(cleanPress(),'B'),
    cue:'Clean the club to order, then drive it forward and up to straight arms, still upright. Lower to order under control.'},
  'club:barbarian squat':{kf:both(clubBarbarian()),
    cue:'Start with a two-hand arm cast over the lead shoulder. As you pull the club back to the front, sink into the squat and lock the arms out, club upright. Arm cast again as you stand, and repeat. Then switch your top hand and do the same on the other side.'},
  'club:order squat':{kf:orderSquat(),
    cue:'Club upright in order, hands at the sternum, elbows by the ribs. Sit tall into the squat and stand.'},
  'club:side swipe':{kf:both(lockSwing(sideSwipe(),'R')),
    cue:'One hand, from order. A side swing: cast the club low to the far side, then let it swing back up your lead side and carry it on up and over the shoulder, opening the elbow out to the side, so it drops behind that shoulder in a side arm cast. Pull it back over the shoulder to order. Both arms.'},
  'club:swipe':{kf:both(swipe()),
    cue:'One hand, from order. Hinge and swing the club down past the outside of the same knee, elbow tight to your body. Swing it back up the same way and on into an arm cast over the shoulder, then pull it back to order. Keep it outside the legs. Both arms.'},
  'club:side clean':{kf:both(lockSwing(sideClean(),'B')),
    cue:'Club in order on one side. Turn your torso away from it, weight on the near leg and held by that glute, and cast the club out to the far side. Let it swing down in front and across to the near side as your weight shifts over, then swing it back up the same path and catch it in order. Both sides.'},
  'club:inside circle':{kf:both(insideCircle()),
    cue:'One hand, club in order with the elbow tight to your side. Turn your torso toward the inside to aim the club, then push it straight out, club upright. Let it drop in across your body, down and out to the side with the arm long, turning against its weight, and bring it back to a 90-degree elbow with the elbow at your side. Then order. The club never goes over your head. Both arms.'},
  'club:outside circle':{kf:both(outsideCircle()),
    cue:'One hand, club in order with the elbow tight to your side. Turn your torso toward your lead side to aim the club, then push it straight out, club upright. Let it drop out to the side, down, across the front and up the inside with the arm long, and bring it back to a 90-degree elbow with the elbow at your side. Then order. The club never goes over your head. Both arms.'},
  'club:flag press':{kf:both(flagPress()),label:'One hand',alt:'club:two-hand flag press',
    cue:'One hand, club in order on your lead side. Press it straight out in front at shoulder height, club upright, then bring it back to order. Both arms.'},
  'club:two-hand flag press':{kf:both(flagPressTwo()),label:'Two hands',
    cue:'Two hands, club in order on the lead side. Press it straight out in front at shoulder height, club upright, then back to order. Both sides.'},
  'club:mill':{kf:both(mill()),
    cue:'One hand. From order, elbow at your side, turn toward the inside and push the club straight out, club upright. Inside circle with the arm long; as it rises up your side, carry it straight on: cast it behind your head, let it swing down behind the shoulder and round, turning your body against the weight, and pull it back in front to order. Both arms.'},
  'club:reverse mill':{kf:both(reverseMill()),
    cue:'One hand. From order, elbow at your side, turn toward your lead side and push the club straight out, club upright. Outside circle with the arm long, then carry it straight on over your lead shoulder, down behind and round behind your head, and pull it back over the shoulder to order. Both arms.'},
  'club:rotational torch press':{kf:both(rotTorchPress()),
    cue:'One hand, cross-body only. From order, turn the torso a full 90 degrees in toward the other side, pivoting on the back foot, and press the club up to a forearm lock as you turn, club upright, free arm reaching forward. Turn back to the front and bring the club back in to order on the way. Both arms.'},
  'club:half reverse mill':{kf:both(halfRevMillFront()),cue:'From order, the small outside circle: over the lead shoulder, down behind and round behind the head. Let the club whip your body round to the other side, pivoting the feet.'},
  'club:half mill':{kf:halfMill(),cue:'From order, the small inside circle: elbow out to the side, cast behind the head, down behind the shoulder and round to the front. Let the momentum turn your hips back.'},
  'club:switch shield cast':{kf:both(switchShield()),
    cue:'One-arm shield cast that changes hands every rep. Cast over the opposite ear, swing down behind and pull it over your lead shoulder, then bring the club down toward the navel. The other hand catches it there and starts its own shield cast.'},
  'club:switch reverse mill':{kf:both(switchRevMill()),
    cue:'A reverse mill that changes hands every rep. Turn, push out, outside circle with the arm long, over the lead shoulder and round behind the head. Then an extra outside circle carries the club across to the other side, where the free hand catches it and reverse mills from there.'},
  'club:one-hand 180':{kf:both(lockSwing(oneHand180(),'R')),
    cue:'One hand, and it stays in that hand. Order with the elbow tucked. Rotate through the upper back, cast the club away with the arm locked, and let it swing down and across in a low U and up the other side into a cross-body order, club upright in front of the opposite chest. Cast it back out to reverse the circle, down and across, and up to order. Both arms.'},
  'club:switch 180':{kf:both(lockSwing(switch180(),'R')),
    cue:'One hand, order with the elbow tucked, shoulder packed and wrist straight. Rotate through the upper back, cast the club away with the arm locked, and let it swing down and across the front in a low U and up the other side. The free hand catches it upright there. Then the other way.'},
  'club:shield cast':{kf:both(topSwap(shieldCast())),
    cue:'Both hands, club upright and close in front of the chest. Drop it behind one shoulder and circle it round the head and shoulder, then back out over the same shoulder. Keep it close. Alternate sides.'},
  'club:torch press':{kf:both(torchPress()),label:'One hand',alt:'club:two-hand torch press',
    cue:'Club upright like a torch at the shoulder. Press it up and a little out in front of you, keeping it vertical, and lower under control. Both arms.'},
  'club:two-hand torch press':{kf:both(torchPressTwo()),label:'Two hands',
    cue:'Two hands, club upright in order on the lead side. Press it up and a little out in front of you, keeping it vertical, and lower under control. Both sides.'},
});
MOVES['mace:360']={kf:both(threeSixty()),cue:'One 360 each way. Elbows vertical and tight to the head: press just off one side, pull over, circle behind the back, finish in a press just off the other side.'};
MOVES['mace:gravedigger']={kf:both(gravedigger()),cue:'Shovel grip. Dig the head down and across to the floor by the opposite foot, pivoting the back foot. Both sides.'};
// numbered steps for the moves with the most to learn (Demos.open shows them; times before TEMPO; a fourth
// item lists the times the same step comes round again on later reps)
const MOVE_PHASES={
  'kb:turkish get-up':[[0,'Lie and press','On your back, bell straight up over the right shoulder, right knee bent, foot flat. Eyes on the bell.'],
    [0.6,'Roll to the elbow','Punch the bell to the ceiling and roll onto the left elbow. The bell stays straight up.'],
    [1.85,'Up to the hand','Push from the elbow up onto a straight left arm, hand flat on the floor.'],
    [3.0,'Bridge the hips','Push through the right foot and lift the hips off the floor.'],
    [4.15,'Sweep to the knee','Sweep the left leg back under you and rest on the left knee.'],
    [5.4,'Tall kneel','Lift the hand off the floor and kneel tall. The bell is still straight up.'],
    [6.55,'Stand up','Stand up as in a lunge, bell locked out overhead.'],
    [8.0,'Reverse to the floor','The same steps backwards: to the knee, hand down, leg out, elbow, shoulder, all the way down.'],
    [15.5,'Same on the left side','Bell in the left hand, left knee bent: the whole get-up again.']],
  'kb:windmill':[[0,'Overhead hold','Bell locked out straight up over the right shoulder. Eyes on the bell.'],
    [0.4,'Turn the feet','Turn both feet about 45° to the left. Weight on the right leg, kept straight.'],
    [1.15,'Hinge and slide down','Push the hips back to the right; the left hand slides down the inside of the left leg as the chest turns up.',[4.5]],
    [2.55,'Stack at the bottom','Bell, both shoulders and the left hand on one vertical line. Eyes on the bell.',[5.9]],
    [2.85,'Drive back up','Hips forward and stand tall, the bell still straight up.',[6.2]],
    [7.85,'Feet back to the front','Turn the feet back and lower the bell.'],
    [8.7,'Same on the left side','Bell in the left hand, feet turned to the right.']],
  'mace:10-to-2':[[0,'Order','Left hand on top, hands at the belly button, mace straight up.'],
    [0.25,'Over the right shoulder','Pull the mace over the right shoulder, the side your top hand points to.'],
    [0.9,'Behind the back','The head swings low behind your back while the hands pass over the head.'],
    [1.8,'Over the left shoulder','Bring it up over the left shoulder.'],
    [2.3,'Back behind','Swing it back behind your back the other way.'],
    [3.2,'Over the right shoulder again','Up over the right shoulder.'],
    [3.7,'Return to order','Pull it back in front, mace straight up.']],
  'mace:360':[[0,'Order','Left hand on top, mace straight up.'],
    [0.25,'Press off to the side','Press it up just off to the right, elbows vertical.'],
    [0.8,'Pull over the shoulder','Pull the head over the right shoulder, elbows tight to the head.'],
    [1.35,'Circle behind the back','The head circles low behind your back; hands stay over the head.'],
    [1.85,'Over the other shoulder','Bring it up over the left shoulder.'],
    [2.1,'Press and back to order','Finish in a vertical press off to the left, then back to order.'],
    [3.3,'The other way round','Right hand on top: the same 360 the other way.']],
  'mace:gravedigger':[[0,'Into high ready','From order, set the offset grip in high ready: lead hand along the shaft, base hand at the other hip.'],
    [0.9,'Dig down','Turn toward the support side; the straight support arm reaches out and the head drops low toward the lead foot.',[4.0]],
    [1.8,'Sweep up','Turn back toward the lead side for a big sweep up in front, arms long.',[4.9]],
    [2.55,'Throw over the shoulder','Finish with the mace level and high over the lead shoulder, head behind.',[5.65]],
    [3.2,'Back to high ready','Bring it back across into high ready.',[6.3]],
    [7.2,'Back to order','Return to order.'],
    [8.0,'Other lead hand','The other hand leads: the same on the other side.']],
  'club:swipe':[[0,'Order','Club upright in the right hand at the shoulder.'],
    [0.25,'Cast out in front','Push the club out in front to full extension, arm straight.'],
    [0.6,'Swing down and back','Arm straight; hinge as it passes outside the knee and behind you.'],
    [1.4,'Drive the hips','Snap the hips through to swing it back up to full extension in front.'],
    [2.1,'Cast behind the shoulder','Bring it in and let it drop behind the shoulder, elbow in at 90°.'],
    [2.85,'Pull back to order','Pull it back up in front to order.'],
    [3.85,'Same with the left hand','Left hand: the same swipe.']],
  'club:mill':[[0,'Order','Club upright in the right hand.'],
    [0.9,'Push out','Push the club out in front, arm long.'],
    [1.45,'Big circle','Let it drop in across the body, down and out, rising up the right side. Turn against the weight.'],
    [2.82,'Elbow out to the side','At the side, lift the elbow out with the club upright.'],
    [3.14,'Cast behind the head','Small circle: drop it behind the head and the right shoulder.'],
    [3.89,'Round and back to order','Pull it round and back in front to order.'],
    [5.19,'Same with the left hand','Left hand: the same mill.']]};
for(const k in MOVE_PHASES)if(MOVES[k])MOVES[k].phases=MOVE_PHASES[k];
MOVES['mace:reverse lunge']={kf:join([MOVES['mace:reverse lunge:left'],MOVES['mace:reverse lunge:right']]).kf.map(([t,p])=>[t/TEMPO,p]),
  cue:'Alternate legs. Front shin stays near vertical; the mace stays in the order position.'};

/* ---------- bodyweight ----------
   No implement (none:1): both hands are free (offL/offR 1) and placed with freeL/freeR. Props (bar, dip bars,
   bench, wall, door, straps) come from the pose's prop. kpL/kpR (or kp, mirrored for the left) point each knee,
   fdir points the feet, hf:1 hangs the hips on the torso (side lying). Built facing +z; floor work lies along z
   so the side view shows it best. Cues follow the move list in the Arc & Iron project (bodyweight-path.md). */
const BW0=Object.assign({},STAND,{none:1,offL:1,offR:1,freeL:[20,90,4],freeR:[-20,90,4],eL:[1,-0.8,-0.3],eR:[-1,-0.8,-0.3],kneeOut:0.3,turn:8});
const bw=(...o)=>Object.assign({},BW0,...o);
const HN=(l,r)=>({freeL:l,freeR:r||mx(l)});              // hands: the right mirrors the left unless given
const EL=(l,r)=>({eL:l,eR:r||mx(l)});                     // elbow directions
const FT=(l,r)=>({L:l,R:r||mx(l)});                       // ankles
const DEG=180/Math.PI;
const onHips=p=>({freeL:onBody(p,16,3,7),freeR:onBody(p,-16,3,7)});
// keep the hands on the hips through a whole move (after resolving what carries over)
const hipHands=kf=>resolve(kf).map(([t,p])=>[t,Object.assign({},p,onHips(p),{eL:[1,-0.2,-1],eR:[-1,-0.2,-1]})]);
// a straight body facing the floor: ankles at (za,ya), shoulders at height ys, head toward +z
function prone(za,ya,ys,w=10){const a=Math.asin(Math.max(-1,Math.min(1,(ys-ya)/133))),s=Math.sin(a),c=Math.cos(a);
  return {P:[0,ya+87*s,za+87*c],pitch:90-a*DEG,feet:FT([w,ya,za]),turn:0,tL:1,tR:1,kp:[0,-1,0.3],shz:za+133*c}}
// a straight body facing up (rows, leaning back): ankles at (za,ya), shoulders at height ys, head toward -z
function supine(za,ya,ys,w=10){const dy=ys-ya,dz=Math.sqrt(Math.max(0,133*133-dy*dy)),u=[0,dy/133,-dz/133];
  return {P:[0,ya+87*u[1],za+87*u[2]],pitch:Math.atan2(u[2],u[1])*DEG,feet:FT([w,ya,za]),turn:4,tL:0,tR:0,kp:[0,1,0.2],fdir:[0,0.9,0.4],shz:za-dz}}
const shOf=(p,s)=>shoulderOf(p,s);
const breathe=(p,d=[0,1.2,0],dur=2.4)=>[[0,p],[dur*0.5,{P:add(p.P,d)}],[dur,{P:p.P}],[dur+0.2,{}]];
// a hold: settle in, breathe twice
function holdKF(p,d,dur=1.6){return [[0,p],[0.3,{}],[0.3+dur*0.5,{P:add(p.P,d||[0,1.2,0])}],[0.3+dur,{P:p.P}],[0.3+dur*1.5,{P:add(p.P,d||[0,1.2,0])}],[0.3+dur*2,{P:p.P}],[0.5+dur*2,{}]]}

/* --- planks and push-ups --- */
const PU_Z=-70;
function pushBody(ys,o={}){const b=prone(o.fz??PU_Z,o.fy??10,ys,o.fw??10);return bw(b,{yaw:0,hipYaw:0})}
// hands where the shoulders sit at the top, so the arms are straight up and down there
function pushUp(o={}){
  const topY=o.topY??60,botY=o.botY??20,hy=o.hy??2,hw=o.hw??17,hz=o.hz;
  const top=pushBody(topY,o),hz0=hz??top.shz+(o.hzOff||0);
  const hands=HN([hw,hy,hz0]),el=EL(o.el||[1,0.1,-0.7]);
  // top: push the floor away (blades forward); bottom: blades squeezed together
  const t=Object.assign(top,hands,el,{sc:[0,3]},o.extra||{}),b=Object.assign(pushBody(botY,o),hands,el,{sc:[0,-3]},o.extra||{});
  const reps=o.reps||2,kf=[[0,t],[0.3,{}]];let tt=0.3;
  for(let i=0;i<reps;i++){kf.push([tt+0.9,Object.assign({},b)],[tt+1.15,{}],[tt+1.85,Object.assign({},t)],[tt+2.05,{}]);tt+=2.05}
  return kf;
}
const frontSupport=()=>{const t=Object.assign(pushBody(60),HN([17,2,pushBody(60).shz]),EL([1,0.1,-0.7]),{sc:[0,3]});return holdKF(t,[0,1,0])};
function forearmPlank(){const b=pushBody(32,{});const sh=b.shz;
  return holdKF(Object.assign(b,HN([11,3,sh+26]),EL([0.2,-1,-0.4]),{sc:[0,2]}),[0,1,0])}
// archer push-up: hands wide; lower toward one hand while the other arm stays long
function archerPushUp(){
  const top=Object.assign(pushBody(60),HN([42,2,pushBody(60).shz]),EL([1,0.2,-0.4]));
  const low=side=>{const b=Object.assign(pushBody(24),HN([42,2,top.shz]));b.P=add(b.P,[side*-22,0,0]);b.yaw=0;b.roll=side*8;
    return Object.assign(b,side>0?{eR:[-0.6,0.3,-0.8],eL:[1,0.6,0]}:{eL:[0.6,0.3,-0.8],eR:[-1,0.6,0]})};
  return [[0,top],[0.3,{}],[1.2,low(1)],[1.45,{}],[2.2,Object.assign({},top)],[2.4,{}],[3.3,low(-1)],[3.55,{}],[4.3,Object.assign({},top)],[4.5,{}]];
}
// pseudo-planche: hands by the waist, fingers out, shoulders leaning well past them
function pseudoPlanche(){const t=pushBody(62),hz=t.shz-26;
  return pushUp({topY:62,botY:24,hz,hw:20,el:[0.6,0.4,-1],extra:{tL:1,tR:1}})}
// strap and ring push-ups: hands on handles hanging low from an anchor overhead
function ringPushUp(){const k=pushUp({topY:66,botY:28,hy:12,hw:18});const sh=k[0][1].shz;
  return k.map(([t,p])=>[t,Object.assign({},p,{prop:{strap:{A:[0,250,sh+4],rings:true}}})])}

/* --- core on the floor --- */
const LIE=bw({P:[0,11,0],pitch:-90,yaw:0,hipYaw:0,feet:FT([10,10,87]),turn:0,tL:0,tR:0,kp:[0,1,0],fdir:[0.1,1,0.3]},HN([22,3,-12]),EL([1,0.3,0.5]));
function hollowHold(){
  const p=bw(LIE,{pitch:-76,P:[0,12,0],feet:FT([8,26,85]),neck:22},HN([13,34,-96]),EL([0.6,1,0]));
  return holdKF(p,[0,0.8,0])}
function archHold(){
  const low=bw({P:[0,10,0],pitch:88,yaw:0,hipYaw:0,feet:FT([10,9,-87]),turn:0,tL:0.6,tR:0.6,kp:[0,-1,0],fdir:[0,-0.3,-1]},HN([15,7,101]),EL([1,0.5,0]));
  const up=Object.assign({},low,{pitch:78,feet:FT([10,22,-86])},HN([15,28,99]));
  return [[0,low],[0.3,{}],[1.0,up],[2.6,{}],[3.3,Object.assign({},low)],[3.5,{}]]}
function deadBug(){
  const set=bw(LIE,{feet:FT([10,52,43]),kp:[0,1,-1]},HN([17,66,-46]),EL([1,0,0.3]));
  const rL=Object.assign({},set,{feet:FT([10,52,43],[-10,17,86]),kpR:[0,1,0],kpL:[0,1,-1],freeL:[17,16,-100]});
  const lL=Object.assign({},set,{feet:FT([10,17,86],[-10,52,43]),kpL:[0,1,0],kpR:[0,1,-1],freeR:[-17,16,-100]});
  return [[0,set],[0.3,{}],[1.2,rL],[1.5,{}],[2.4,Object.assign({},set)],[2.6,{}],[3.5,lL],[3.8,{}],[4.7,Object.assign({},set)],[4.9,{}]]}
function reverseCrunch(){
  const set=bw(LIE,{feet:FT([10,52,43]),kp:[0,1,-1]});
  const up=Object.assign({},set,{P:[0,19,-4],pitch:-112,feet:FT([10,62,6])});
  return [[0,set],[0.3,{}],[1.0,up],[1.3,{}],[2.2,Object.assign({},set)],[2.4,{}],[3.1,Object.assign({},up)],[3.4,{}],[4.3,Object.assign({},set)],[4.5,{}]]}
function lyingLegRaise(){
  const low=bw(LIE,{feet:FT([9,14,86]),kp:[0,1,0]},HN([24,3,-6]));
  const up=Object.assign({},low,{feet:FT([9,97,6])});
  return [[0,low],[0.3,{}],[1.3,up],[1.5,{}],[2.9,Object.assign({},low)],[3.1,{}]]}
function gluteBridge(one){
  const lie=bw(LIE,{P:[0,12,0],pitch:-92,feet:FT([12,8,40]),kp:[0,1,0.15],fdir:[0,-0.2,1],tL:0,tR:0},HN([22,3,-30]),EL([1,0.2,0.3]));
  const up=Object.assign({},lie,{P:[0,42,2],pitch:-128,neck:40});   // shoulders and head flat on the floor
  if(one){lie.feet=FT([12,8,40],[-10,40,82]);lie.kpR=[0,1,0];lie.kpL=[0,1,0.15];up.feet=FT([12,8,40],[-10,52,86]);up.kpR=[0,1,0];up.kpL=[0,1,0.15]}
  return [[0,lie],[0.3,{}],[1.0,up],[1.5,{}],[2.3,Object.assign({},lie)],[2.5,{}],[3.2,Object.assign({},up)],[3.7,{}],[4.5,Object.assign({},lie)],[4.7,{}]]}
function sidePlank(){
  // on the right forearm, body along x (the front view shows it), stacked feet, hips lifted
  const p=bw({P:[22,35,0],pitch:0,yaw:0,roll:-72,hf:1,hipYaw:0,feet:FT([106,14,-3],[106,7,4]),turn:0,tL:0,tR:0,kp:[0,0,1],fdir:[0,0,1]},
    {freeR:[-31,3,26],freeL:[24,52,8],eR:[0,-1,0],eL:[0,1,0.3]});
  const sag=Object.assign({},p,{P:[22,29,0],roll:-76,freeL:[24,46,8]});
  return [[0,sag],[0.4,{}],[1.1,p],[2.4,{}],[3.1,Object.assign({},sag)],[3.4,{}]]}

/* --- squats, lunges, pistols --- */
const BWS=bw({feet:FT([18,8,0]),turn:14,kneeOut:0.55},HN([16,96,10]),EL([1,-0.3,-0.8]));   // standing, hands relaxed in front of the hips
const armsFwd=(y=108,z=44,w=15)=>Object.assign(HN([w,y,z]),EL([1,-0.4,0]));
function squat(o={}){
  const top=bw(BWS,o.top||{},HN([17,95,8]));
  const bot=Object.assign({},BWS,{P:[0,52,-14],pitch:30,kneeOut:0.65},armsFwd(),o.bot||{});
  return [[0,top],[0.3,{}],[1.3,bot],[1.6,{}],[2.5,Object.assign({},top)],[2.7,{}],[3.7,Object.assign({},bot)],[4.0,{}],[4.9,Object.assign({},top)],[5.1,{}]];
}
function deepSquatHold(){const p=Object.assign({},BWS,{P:[0,42,-14],pitch:24,kneeOut:0.75,feet:FT([20,8,2]),turn:20},HN([5,92,33]),EL([1,-0.6,0.1]));return holdKF(p,[0,1.5,0])}
function assistedSquat(){
  const A=[0,225,95],pr={strap:{A}};
  const top=bw(BWS,armsFwd(108,40,17),{prop:pr});
  const bot=Object.assign({},BWS,{P:[0,48,-24],pitch:12,kneeOut:0.65,prop:pr},HN([17,96,38]),EL([1,-0.6,0]));
  return [[0,top],[0.3,{}],[1.4,bot],[1.7,{}],[2.7,Object.assign({},top)],[2.9,{}],[4.0,Object.assign({},bot)],[4.3,{}],[5.3,Object.assign({},top)],[5.5,{}]];
}
function splitSquat(){
  const feet=FT([10,8,36],[-10,13,-46]);
  const top=bw({feet,turn:4,tR:1,tL:0,P:[0,90,-4],kneeOut:0.2,kpR:[0,-0.2,1]});
  const bot=Object.assign({},top,{P:[0,52,-8],pitch:4});
  return hipHands([[0,top],[0.3,{}],[1.2,bot],[1.5,{}],[2.4,Object.assign({},top)],[2.6,{}],[3.5,Object.assign({},bot)],[3.8,{}],[4.7,Object.assign({},top)],[4.9,{}]]);
}
function bulgarian(){
  const feet=FT([10,8,32],[-10,52,-60]);
  const top=bw({feet,turn:4,tR:1,tL:0,P:[0,89,-6],kneeOut:0.2,kpR:[0,-0.3,1],fdir:null,prop:{box:{y:44,z0:-86,z1:-52,w:28}}});
  const bot=Object.assign({},top,{P:[0,52,-12],pitch:12});
  return hipHands([[0,top],[0.3,{}],[1.2,bot],[1.5,{}],[2.4,Object.assign({},top)],[2.6,{}],[3.5,Object.assign({},bot)],[3.8,{}],[4.7,Object.assign({},top)],[4.9,{}]]);
}
function suspendedLunge(){
  const A=[0,225,-70],pr={strap:{A,to:'R'}};
  const k=bulgarian().map(([t,p])=>[t,Object.assign({},p,{prop:pr,feet:FT([10,8,32],[-10,44,-62])})]);
  // only the back foot is in a strap: draw the strap to the right ankle
  return k.map(([t,p])=>[t,Object.assign({},p,{prop:{strap:{A,to:'footR'}}})]);
}
function lungeBW(){return hipHands(chain(reverseLunge('R'),reverseLunge('L')).map(([t,p])=>[t,Object.assign({},p,{none:1,offL:1,offR:1})]))}
// pistol on the left leg, the right leg held out in front
function pistol(o={}){
  const down=bw({feet:FT([10,8,0],[-10,8,0]),turn:6,kpR:[0,1,0.3],kpL:[0.2,0,1],P:[0,93,0]},armsFwd(108,42),o.top||{});
  const stand=Object.assign({},down,{feet:FT([10,8,0],[-12,48,74])});
  const bot=Object.assign({},stand,{P:[0,40,-22],pitch:40,feet:FT([10,8,0],[-12,30,78])},armsFwd(98,46),o.bot||{});
  const k=[[0,down],[0.2,{}],[0.8,stand],[1.0,{}],[2.2,bot],[2.5,{}],[3.7,Object.assign({},stand)],[3.9,{}],[4.4,Object.assign({},down)],[4.6,{}]];
  return o.both===false?k:chain(k,mirrorKF(k));
}
function strapPistol(assist){
  const A=[0,225,110],pr={strap:{A}};
  return pistol({top:Object.assign({prop:pr},assist?{}:{}),bot:Object.assign({prop:pr},assist?{P:[0,48,-28],pitch:28}:{})}).map(([t,p])=>[t,Object.assign({},p,{prop:pr})]);
}
// beginner shrimp: stand on the left leg, the right hand holds the right foot behind; lower the right knee to the floor
function shrimp(){
  const stand=bw({feet:FT([10,8,2],[-12,66,-36]),turn:6,P:[0,93,0],kpR:[0,-1,0.3],kpL:[0.2,0,1]},{freeL:[15,108,42],eL:[1,-0.4,0],freeR:[-13,70,-36],eR:[-0.5,-0.2,-1]});
  const bot=Object.assign({},stand,{P:[0,50,-6],pitch:28,feet:FT([10,8,2],[-12,36,-44])},{freeL:[15,98,44],freeR:[-13,40,-44]});
  const down=Object.assign({},stand,{feet:FT([10,8,2],[-10,8,2]),freeR:[-17,96,8],eR:[-1,-0.3,-0.8]});
  const k=[[0,down],[0.2,{}],[0.9,stand],[1.1,{}],[2.2,bot],[2.5,{}],[3.6,Object.assign({},stand)],[3.8,{}],[4.4,Object.assign({},down)],[4.6,{}]];
  return chain(k,mirrorKF(k));
}
// single-leg hip thrust: shoulders on a bench behind, left foot down, right leg out straight
function hipThrust(){
  const pr={box:{y:40,z0:-78,z1:-40,w:30}};
  const low=bw({P:[0,22,-2],pitch:-58,neck:8,feet:FT([12,8,44],[-10,30,82]),turn:4,tL:0,tR:0,kpL:[0,1,0.2],kpR:[0,1,0],fdir:[0,0.3,1],prop:pr},HN([30,44,-44]),EL([1,0.2,0.3]));
  const top=Object.assign({},low,{P:[0,44,4],pitch:-92,neck:18,feet:FT([12,8,44],[-10,50,90])});
  const k=[[0,low],[0.3,{}],[1.1,top],[1.6,{}],[2.4,Object.assign({},low)],[2.6,{}],[3.4,Object.assign({},top)],[3.9,{}],[4.7,Object.assign({},low)],[4.9,{}]];
  return chain(k,mirrorKF(k));
}
// Nordic curl: kneel tall, heels anchored, lower forward from the knees, catch, push back
function nordic(){
  const pr={strap:{A:[0,14,-95],to:'feet'}};
  const tall=bw({P:[0,49,0],pitch:0,feet:FT([10,8,-43]),turn:0,tL:0.4,tR:0.4,kp:[0,-1,0.9],fdir:[0,-0.2,-1],prop:pr},HN([16,52,7]),EL([1,-0.2,-1]));
  const at=(deg)=>{const r=deg/DEG;return {P:[0,5+44*Math.cos(r),44*Math.sin(r)],pitch:deg}};
  const low=Object.assign({},tall,at(62),HN([20,24,82]),EL([1,0,0.3]));
  const catch_=Object.assign({},tall,at(78),HN([20,3,92]),EL([1,0.3,0]));
  return [[0,tall],[0.3,{}],[2.4,low],[2.8,catch_],[3.1,{}],[3.8,Object.assign({},low)],[4.6,Object.assign({},tall)],[4.9,{}]];
}

/* --- hanging from a bar --- */
const BAR={bar:{y:215,z:0}};
const hangAt=(Py,o={})=>bw({P:[0,Py,o.z||0],pitch:o.pitch||0,feet:o.feet||FT([10,Py-85,4]),turn:4,tL:0.8,tR:0.8,kp:o.kp||[0,-0.2,1],prop:BAR,sc:o.sc||[-1,0],neck:o.neck||0},HN([o.hw||23,213,0]),EL(o.el||[1,-0.3,-0.2]));
// a passive dead hang: shoulders up by the ears, arms straight
const PASSIVE=()=>hangAt(107,{sc:[5,0]});
const HANG=()=>hangAt(112);
const TOP=(o={})=>hangAt(160,Object.assign({pitch:-6,z:-4,el:[1,-1,0.2],sc:[-3,-3],neck:-10},o));
function deadHang(){return holdKF(PASSIVE(),[0,0,1.5],1.8)}
// arms stay straight: pulling the shoulders down away from the ears lifts the body
function scapPull(){const a=PASSIVE(),b=hangAt(115,{sc:[-3,-2]});return [[0,a],[0.3,{}],[0.9,b],[1.4,{}],[2.0,Object.assign({},a)],[2.3,{}],[2.9,Object.assign({},b)],[3.4,{}],[4.0,Object.assign({},a)],[4.2,{}]]}
function archHang(){const a=PASSIVE(),b=hangAt(116,{pitch:-14,z:-6,sc:[-3,-4],neck:-8,el:[1,-0.4,-0.3]});return [[0,a],[0.3,{}],[1.0,b],[2.6,{}],[3.3,Object.assign({},a)],[3.5,{}]]}
function pullUp(o={}){const a=hangAt(112,o),b=TOP(o);
  return [[0,a],[0.3,{}],[1.2,b],[1.5,{}],[2.6,Object.assign({},a)],[2.9,{}],[3.8,Object.assign({},b)],[4.1,{}],[5.2,Object.assign({},a)],[5.4,{}]]}
function negPull(){const a=HANG(),b=TOP();return [[0,b],[0.5,{}],[3.6,a],[4.0,{}],[4.6,Object.assign({},b)],[4.9,{}]]}
function kneeRaise(){const a=HANG(),b=hangAt(112,{pitch:-8,z:-3,feet:FT([10,72,42]),kp:[0,1,1]});
  return [[0,a],[0.3,{}],[1.1,b],[1.4,{}],[2.3,Object.assign({},a)],[2.5,{}],[3.3,Object.assign({},b)],[3.6,{}],[4.5,Object.assign({},a)],[4.7,{}]]}
function legRaise(){const a=HANG(),b=hangAt(112,{pitch:-12,z:-8,feet:FT([10,112,80]),kp:[0,1,0]});
  return [[0,a],[0.3,{}],[1.3,b],[1.6,{}],[2.7,Object.assign({},a)],[2.9,{}],[3.9,Object.assign({},b)],[4.2,{}],[5.3,Object.assign({},a)],[5.5,{}]]}
function lsitPull(){const L=y=>({feet:FT([10,y+4,84]),kp:[0,1,0]});const a=hangAt(112,Object.assign({pitch:-8,z:-6},L(112))),b=TOP(Object.assign({pitch:-14,z:-10},L(160)));
  return [[0,HANG()],[0.3,{}],[1.0,a],[1.3,{}],[2.3,b],[2.6,{}],[3.7,Object.assign({},a)],[4.0,{}],[5.0,Object.assign({},b)],[5.3,{}],[6.4,Object.assign({},a)],[6.8,Object.assign({},HANG())],[7.0,{}]]}
function archerPull(){const W=44,a=hangAt(112,{hw:W,el:[1,-0.2,-0.2]});
  const top=s=>Object.assign(hangAt(158,{hw:W,pitch:-6,z:-4}),{P:[s*-24,158,-4]},s>0?{eR:[-0.6,-1,0.2],eL:[1,0,0]}:{eL:[0.6,-1,0.2],eR:[-1,0,0]});
  return [[0,a],[0.3,{}],[1.3,top(1)],[1.6,{}],[2.7,Object.assign({},a)],[2.9,{}],[3.9,top(-1)],[4.2,{}],[5.3,Object.assign({},a)],[5.5,{}]]}
function muscleUp(){const a=HANG(),high=hangAt(168,{pitch:-18,z:-14,el:[1,-1,0.4],feet:FT([10,86,14])});
  const over=bw(hangAt(196,{pitch:28,z:-2,neck:16,sc:[0,3],feet:FT([10,112,-14]),el:[0.6,-0.2,-1]}));
  const top=bw(hangAt(222,{pitch:6,z:-4,sc:[-3,0],feet:FT([10,137,-2]),el:[0.6,0.2,-1]}),HN([23,213,4]));
  return [[0,a],[0.3,{}],[1.0,high],[1.4,over],[2.0,top],[2.6,{}],[3.2,Object.assign({},over)],[3.6,Object.assign({},high)],[4.4,Object.assign({},a)],[4.7,{}]]}
// tuck front lever: straight arms, body level and face up under the bar, knees tucked
function tuckLever(adv){
  const lev=bw({sc:[-3,0],P:[0,157,40],pitch:-90,feet:adv?FT([10,150,76]):FT([10,170,24]),turn:0,tL:0.5,tR:0.5,kp:adv?[0,1,-0.3]:[0,1,-1],prop:BAR},HN([23,213,0]),EL([1,0.3,0]));
  return [[0,HANG()],[0.4,{}],[1.6,lev],[2.0,{}],[3.4,{}],[4.4,Object.assign({},HANG())],[4.7,{}]]}

/* --- dips and support --- */
const DIP={dip:{y:105,x:24}};
const DTOP=bw({sc:[-3,0],P:[0,117,-2],pitch:4,feet:FT([10,44,-28]),turn:0,tL:0.8,tR:0.8,kp:[0,-0.3,1],prop:DIP},HN([24,107,0]),EL([0.3,0,-1]));
const DBOT=Object.assign({},DTOP,{P:[0,86,-12],pitch:24,feet:FT([10,22,-40]),sc:[1,2]});
function supportHold(){return holdKF(DTOP,[0,1.2,0],1.8)}
function dip(rings){const pr=rings?{strap:{A:[0,250,0],rings:true}}:DIP,t=Object.assign({},DTOP,{prop:pr},rings?HN([22,107,2]):{}),b=Object.assign({},DBOT,{prop:pr},rings?HN([20,107,6]):{});
  return [[0,t],[0.3,{}],[1.2,b],[1.4,{}],[2.2,Object.assign({},t)],[2.4,{}],[3.3,Object.assign({},b)],[3.5,{}],[4.3,Object.assign({},t)],[4.5,{}]]}
function negDip(){return [[0,DTOP],[0.4,{}],[3.4,DBOT],[3.7,{}],[4.6,Object.assign({},DTOP)],[4.9,{}]]}
function benchDip(){const pr={box:{y:45,z0:-74,z1:-34,w:30}};
  const t=bw({P:[0,54,-22],pitch:0,feet:FT([12,8,48]),turn:6,tL:0,tR:0,kp:[0,1,0.4],fdir:[0,0.6,1],prop:pr},HN([18,47,-37]),EL([0.3,0,-1]));
  const b=Object.assign({},t,{P:[0,30,-20],pitch:8});
  return [[0,t],[0.3,{}],[1.2,b],[1.4,{}],[2.2,Object.assign({},t)],[2.4,{}],[3.3,Object.assign({},b)],[3.5,{}],[4.3,Object.assign({},t)],[4.5,{}]]}

/* --- L-sits and handstands --- */
// shoulders pressed down (blades depressed) is what lifts the body off the floor
const SIT=(o={})=>bw({sc:o.y>12||o.y==null?[-4,0]:[2,0],P:[0,o.y??18,0],pitch:-4,feet:o.feet||FT([9,18,85]),turn:0,tL:0.2,tR:0.2,kp:o.kp||[0,1,0],fdir:[0,0.2,1]},HN([22,3,3]),EL([0.3,-0.2,-1]));
function lSit(){const sit=SIT({y:9,feet:FT([9,8,86])});return [[0,sit],[0.3,{}],[0.9,SIT()],[1.2,{}],[2.0,SIT({y:19})],[2.8,SIT()],[3.4,{}],[4.0,Object.assign({},sit)],[4.3,{}]]}
function tuckLsit(){const sit=SIT({y:9,feet:FT([10,8,44]),kp:[0,1,0]}),up=SIT({y:18,feet:FT([10,24,30])});return [[0,sit],[0.3,{}],[0.9,up],[1.2,{}],[2.0,SIT({y:19,feet:FT([10,25,30])})],[2.8,Object.assign({},up)],[3.4,{}],[4.0,Object.assign({},sit)],[4.3,{}]]}
function footLsit(){const sit=SIT({y:9,feet:FT([12,8,62]),kp:[0,1,0]}),up=SIT({y:16,feet:FT([12,8,58]),kp:[0,1,0]});return [[0,sit],[0.3,{}],[0.9,up],[2.6,{}],[3.2,Object.assign({},sit)],[3.5,{}]]}
// handstand with the back to the wall: hands on the floor, heels on the wall
const HS=(sy=56,sc=[5,0])=>bw({sc,P:[0,sy+46+sc[0],4],pitch:178,yaw:0,feet:FT([10,sy+46+86,9]),turn:0,tL:0.8,tR:0.8,kp:[0,0,-1],fdir:[0,1,0.3],prop:{wall:16}},HN([17,2,0]),EL([0.5,0,1]));
function wallHandstand(){return holdKF(HS(),[0,1,0],1.8)}
function wallHSPU(){const t=HS(),b=Object.assign(HS(30,[0,0]),EL([0.7,0,0.7]));return [[0,t],[0.3,{}],[1.4,b],[1.6,{}],[2.6,Object.assign({},t)],[2.8,{}],[3.9,Object.assign({},b)],[4.1,{}],[5.1,Object.assign({},t)],[5.3,{}]]}
// pike push-ups: hips high in an upside-down V, head lowers toward the floor in front of the hands
function pikePush(elev){
  const pr=elev?{box:{y:44,z0:-96,z1:-60,w:30}}:null,fz=elev?-74:-46,fy=elev?48:8;
  const t=bw({P:[0,elev?100:86,elev?-8:-6],pitch:elev?160:140,feet:FT([10,fy,fz]),turn:0,tL:1,tR:1,kp:[0,1,0.2],prop:pr},HN([17,2,elev?24:34]),EL([0.7,0.2,0.7]));
  const b=Object.assign({},t,{P:[0,elev?82:74,elev?2:0],pitch:elev?164:150});
  return [[0,t],[0.3,{}],[1.2,b],[1.4,{}],[2.2,Object.assign({},t)],[2.4,{}],[3.3,Object.assign({},b)],[3.5,{}],[4.3,Object.assign({},t)],[4.5,{}]]}

/* --- rows, straps and the door --- */
// leaning back on straps (or a towel round a door handle): feet toward the anchor, body straight, face up
function leanRow(o){
  const fz=o.fz,A=o.A,ang=a=>{const b=supine(fz,10,10+133*Math.sin(a/DEG));return b};
  const lowB=ang(o.low),topB=ang(o.top);
  const shAt=b=>add(b.P,mul([0,Math.cos(b.pitch/DEG),Math.sin(b.pitch/DEG)],46));
  const reach=(b,w)=>{const sh=add(shAt(b),[w,0,0]),d=norm(sub(A,sh));return add(sh,mul(d,54))};
  const pr=o.prop;
  const hands=(b,top)=>{const w=o.hw??16;if(top){const sh=shAt(b);return HN([w,sh[1]+6,sh[2]+18])}return HN(reach(b,w),reach(b,-w))};
  const mk=(b,top)=>{const p=bw(b,hands(b,top),EL(top?[0.6,-0.6,0.6]:[1,-0.3,0.4]),{prop:pr,sc:top?[0,-4]:[0,3]});delete p.shz;
    if(o.one){p.freeL=top?add(A,[8,-30,-30]):reach(b,16);p.eL=[1,0,0.3];if(o.twist)p.twist=top?o.twist:-o.twist*0.6}return p};
  const lo=mk(lowB,false),hi=mk(topB,true);
  const k=[[0,lo],[0.3,{}],[1.1,hi],[1.5,{}],[2.4,Object.assign({},lo)],[2.6,{}],[3.4,Object.assign({},hi)],[3.8,{}],[4.7,Object.assign({},lo)],[4.9,{}]];
  return o.one?chain(k,mirrorKF(k)):k;
}
const STRAP_A=[0,232,64],DOOR={door:{z:66,h:100}};
const strapRow=(one,twist)=>leanRow({fz:44,A:STRAP_A,low:38,top:50,prop:{strap:{A:STRAP_A,to:one?'R':'hands'}},one,twist});
const doorRow=one=>leanRow({fz:48,A:[0,100,64],low:28,top:38,prop:Object.assign({strap:{A:[0,100,63],to:one?'R':'hands'}},DOOR),one});
// inverted row: under a low bar, heels down, body straight; pull the chest to the bar
function invertedRow(){const pr={bar:{y:95,z:-28,low:true}};
  const lo=bw(supine(84,8,40),HN([24,93,-28]),EL([1,-0.4,0.6]),{prop:pr,sc:[0,3]}),hi=bw(supine(84,8,80),HN([24,93,-28]),EL([0.6,-1,0.6]),{prop:pr,sc:[0,-4]});
  delete lo.shz;delete hi.shz;
  return [[0,lo],[0.3,{}],[1.1,hi],[1.5,{}],[2.4,Object.assign({},lo)],[2.6,{}],[3.4,Object.assign({},hi)],[3.8,{}],[4.7,Object.assign({},lo)],[4.9,{}]]}
// Y-T-I: leaning back on the straps, straight arms up into a Y, a T, then an I
function strapYTI(){const b=supine(44,10,10+133*Math.sin(52/DEG)),sh=add(b.P,mul([0,Math.cos(b.pitch/DEG),Math.sin(b.pitch/DEG)],46)),pr={strap:{A:STRAP_A}};
  const d=(x,y,z)=>add(sh,mul(norm([x,y,z]),54)),mk=(L,R)=>Object.assign(bw(b,{prop:pr},EL([1,0,0.3])),{freeL:L,freeR:R});delete b.shz;
  const lo=mk(d(0.3,0.5,1),d(-0.3,0.5,1)),Y=mk(d(0.7,0.9,0.6),d(-0.7,0.9,0.6)),T=mk(d(1,0.25,0.3),d(-1,0.25,0.3)),I=mk(d(0.1,1,0.35),d(-0.1,1,0.35));
  return [[0,lo],[0.3,{}],[1.0,Y],[1.4,{}],[2.0,Object.assign({},lo)],[2.7,T],[3.1,{}],[3.7,Object.assign({},lo)],[4.4,I],[4.8,{}],[5.4,Object.assign({},lo)],[5.6,{}]]}
function proneYTI(){const lie=bw({P:[0,10,0],pitch:88,feet:FT([10,9,-87]),turn:0,tL:0.6,tR:0.6,kp:[0,-1,0],fdir:[0,-0.3,-1]},EL([1,0.5,0]));
  const at=(L)=>Object.assign({},lie,HN(L));
  const at2=L=>Object.assign(at(L),{sc:[-1,-4]});const Y=at2([36,20,92]),T=at2([62,16,42]),I=at2([12,20,102]),rest=v=>Object.assign({},v,{sc:[0,1],freeL:[v.freeL[0],5,v.freeL[2]],freeR:[v.freeR[0],5,v.freeR[2]]});
  return [[0,rest(Y)],[0.3,{}],[0.9,Y],[1.6,{}],[2.1,rest(Y)],[2.6,rest(T)],[3.1,T],[3.8,{}],[4.3,rest(T)],[4.8,rest(I)],[5.3,I],[6.0,{}],[6.5,rest(I)],[6.7,{}]]}
// strap chest press: face away from the anchor, lean into the handles with straight arms, lower like a push-up
function strapPress(){const A=[0,265,-60],pr={strap:{A}};
  const t=bw(prone(-40,8,10+133*Math.sin(58/DEG)),{tL:1,tR:1,prop:pr});const sh=t.shz;
  const top=Object.assign(t,HN([17,10+133*Math.sin(58/DEG)-8,sh+50]),EL([1,0,-0.5]));
  const b=bw(prone(-40,8,10+133*Math.sin(46/DEG)),{tL:1,tR:1,prop:pr});const bot=Object.assign(b,HN([28,10+133*Math.sin(46/DEG)+4,b.shz+8]),EL([1,0.2,-0.6]));
  delete top.shz;delete bot.shz;
  return [[0,top],[0.3,{}],[1.2,bot],[1.4,{}],[2.2,Object.assign({},top)],[2.4,{}],[3.3,Object.assign({},bot)],[3.5,{}],[4.3,Object.assign({},top)],[4.5,{}]]}
// strap fallout: face away from the anchor, arms rise overhead as the body leans forward, then pull back
function strapFallout(slider){
  if(slider){ // kneeling rollout with the hands on a towel
    const kn=a=>{const r=a/DEG;return {P:[0,5+44*Math.sin(r),44*Math.cos(r)],pitch:90-a}};
    const base=bw({feet:FT([10,8,-43]),turn:0,tL:0.4,tR:0.4,kp:[0,-1,0.9],fdir:[0,-0.2,-1]},EL([1,0,0.4]));
    const st=Object.assign({},base,kn(62),{pitch:62},HN([15,3,40])),out=Object.assign({},base,kn(28),HN([15,4,112]));
    return [[0,st],[0.3,{}],[1.6,out],[1.9,{}],[3.0,Object.assign({},st)],[3.2,{}],[4.5,Object.assign({},out)],[4.8,{}],[5.9,Object.assign({},st)],[6.1,{}]]}
  const A=[0,265,-70],pr={strap:{A}};
  const mk=(deg,arm)=>{const y=10+133*Math.sin(deg/DEG),b=bw(prone(-40,8,y),{tL:1,tR:1,prop:pr}),sh=[0,y-4,b.shz],r=arm/DEG;
    const h=add(sh,mul([0,Math.sin(r),Math.cos(r)],54));delete b.shz;return Object.assign(b,HN([16,h[1],h[2]]),EL([1,-0.5,0]))};
  const st=mk(70,-15),out=mk(50,62);
  return [[0,st],[0.3,{}],[1.6,out],[1.9,{}],[3.0,Object.assign({},st)],[3.2,{}],[4.5,Object.assign({},out)],[4.8,{}],[5.9,Object.assign({},st)],[6.1,{}]]}
// feet in the straps (or on a towel): body saw, pike, atomic push-up
const footStrap=(fz)=>({strap:{A:[0,232,fz-6],to:'feet'}});
function bodySaw(slider){const fy=slider?9:40,fz=-72,pr=slider?null:footStrap(fz);
  const mk=dz=>{const b=pushBody(30,{fz:fz+dz,fy});const p=Object.assign(b,HN([11,3,pushBody(30,{fz,fy}).shz+26]),EL([0.2,-1,-0.4]),{prop:pr});delete p.shz;return p};
  const f=mk(0),bk=mk(-16),fw=mk(10);
  return [[0,f],[0.3,{}],[1.2,bk],[1.4,{}],[2.4,fw],[2.6,{}],[3.5,Object.assign({},bk)],[3.7,{}],[4.6,Object.assign({},f)],[4.8,{}]]}
function strapPike(slider){const fy=slider?9:42,fz=-72,pr=slider?null:footStrap(fz);
  const pl=Object.assign(pushBody(62,{fz,fy}),{prop:pr});const hz=pl.shz;delete pl.shz;Object.assign(pl,HN([17,2,hz]),EL([1,0.1,-0.7]));
  const pk=bw(pl,{P:[0,96,4],pitch:150,feet:FT([10,fy,-24]),kp:[0,1,0.3]});
  return [[0,pl],[0.3,{}],[1.3,pk],[1.6,{}],[2.6,Object.assign({},pl)],[2.8,{}],[3.8,Object.assign({},pk)],[4.1,{}],[5.1,Object.assign({},pl)],[5.3,{}]]}
function atomicPush(slider){const fy=slider?9:42,fz=-72,pr=slider?null:footStrap(fz);
  const top=Object.assign(pushBody(62,{fz,fy}),{prop:pr});const hz=top.shz;delete top.shz;Object.assign(top,HN([17,2,hz]),EL([1,0.1,-0.7]));
  const bot=Object.assign(pushBody(24,{fz,fy}),HN([17,2,hz]),EL([1,0.1,-0.7]),{prop:pr});delete bot.shz;
  const tuck=bw(top,{P:[0,58,-4],pitch:104,feet:FT([10,fy+6,-30]),kp:[0,-1,0.6]});
  return [[0,top],[0.3,{}],[1.1,bot],[1.3,{}],[2.0,Object.assign({},top)],[2.2,{}],[3.0,tuck],[3.3,{}],[4.1,Object.assign({},top)],[4.3,{}]]}
// hamstring curl: on your back, heels in the straps (or on a towel), hips up, pull the heels in
function hamCurl(slider){const fy=slider?9:44,pr=slider?null:{strap:{A:[0,232,96],to:'feet'}};
  const lie=bw(LIE,{P:[0,12,0],pitch:-92,feet:FT([10,fy,86]),kp:[0,1,0.2],fdir:[0,0.7,0.6],prop:pr},HN([24,3,-24]));
  const up=Object.assign({},lie,{P:[0,32,4],pitch:-104,feet:FT([10,fy,84])});
  const curl=Object.assign({},lie,{P:[0,40,2],pitch:-112,feet:FT([10,fy,38])});
  return [[0,lie],[0.3,{}],[0.9,up],[1.1,{}],[2.0,curl],[2.3,{}],[3.2,Object.assign({},up)],[3.4,{}],[4.3,Object.assign({},curl)],[4.6,{}],[5.5,Object.assign({},up)],[6.1,Object.assign({},lie)],[6.3,{}]]}
function strapLean(){const b=supine(44,10,10+133*Math.sin(60/DEG)),sh=add(b.P,mul([0,Math.cos(b.pitch/DEG),Math.sin(b.pitch/DEG)],46));delete b.shz;
  const d=add(sh,mul(norm(sub(STRAP_A,sh)),54));return holdKF(bw(b,HN([16,d[1],d[2]]),EL([1,-0.3,0.4]),{prop:{strap:{A:STRAP_A}}}),[0,0,0.8],1.8)}

/* --- ground flow: beast, crab, ape, underswitch --- */
// beast: on hands and toes, knees an inch off the floor, back flat
const BEAST=(dz=0)=>bw({sc:[0,2],P:[0,55,-10+dz],pitch:85,feet:FT([10,11,-53+dz]),turn:0,tL:1,tR:1,kp:[0,-1,0.35],fdir:[0,-1,-0.4]},HN([17,2,36+dz]),EL([0.4,0,-1]));
// crab: sitting, hands behind with fingers out, feet flat in front, hips lifted
const CRAB=(dz=0)=>bw({sc:[-2,-3],P:[0,26,dz],pitch:-40,feet:FT([15,8,45+dz]),turn:10,tL:0,tR:0,kp:[0.15,1,0.4],fdir:[0,-0.15,1]},HN([22,3,-33+dz]),EL([0.3,0,-1]));
function staticBeast(){const kneel=Object.assign({},BEAST(),{P:[0,49,-10],feet:FT([10,9,-52]),kp:[0,-1,0.1]});return [[0,kneel],[0.3,{}],[0.9,BEAST()]].concat(holdKF(BEAST(),[0,1,0]).slice(1).map(([t,p])=>[t+0.9,p]))}
function staticCrab(){const sit=Object.assign({},CRAB(),{P:[0,12,0],pitch:-30});return [[0,sit],[0.3,{}],[0.9,CRAB()]].concat(holdKF(CRAB(),[0,1,0]).slice(1).map(([t,p])=>[t+0.9,p]))}
// one crawl step moves a hand and the opposite foot 16 cm; the body follows half way
function crawl(base,dir,steps=2){
  const k=[[0,base(0)],[0.3,{}]];let t=0.3,z=0;
  for(let i=0;i<steps*2;i++){const s=i%2?-1:1,b=base(z+dir*8),lift=base(z+dir*8);
    // right hand with left foot, then left hand with right foot
    const hand=s>0?'freeR':'freeL',foot=s>0?'L':'R';
    lift[hand]=add(base(z)[hand],[0,10,dir*8]);lift.feet=Object.assign({},base(z).feet,{[foot]:add(base(z).feet[foot],[0,8,dir*8])});
    const land=base(z+dir*8);land[hand]=add(base(z)[hand],[0,0,dir*16]);land.feet=Object.assign({},base(z).feet,{[foot]:add(base(z).feet[foot],[0,0,dir*16])});
    if(i%2){land.freeL=base(z+dir*8).freeL;land.freeR=base(z+dir*8).freeR;land.feet=base(z+dir*8).feet}
    k.push([t+0.35,Object.assign(lift,{pass:true})],[t+0.7,land]);t+=0.7;z+=dir*8;}
  return k;
}
function travelBeast(){const k=crawl(BEAST,1,2),back=crawl(BEAST,-1,2).map(([t,p])=>[t,p]);const t0=k[k.length-1][0];
  const back2=crawl(dz=>BEAST(dz+32),-1,2).slice(1).map(([t,p])=>[t+t0,p]);return k.concat(back2,[[back2[back2.length-1][0]+0.3,{}]])}
function travelCrab(){const k=crawl(CRAB,1,2),t0=k[k.length-1][0];const back=crawl(dz=>CRAB(dz+32),-1,2).slice(1).map(([t,p])=>[t+t0,p]);return k.concat(back,[[back[back.length-1][0]+0.3,{}]])}
// ape: from a deep squat, hands down to one side, hop the feet over beside them; then the other way
function ape(){
  const sq=x=>bw({P:[x,46,-12],pitch:40,feet:FT([x+20,8,2],[x-20,8,2]),turn:20,kneeOut:0.7},HN([x+14,92,30],[x-14,92,30]),EL([1,-0.5,0.2]));
  const hands=(x,d)=>Object.assign(sq(x),{pitch:62,P:[x+d*14,42,-6]},HN([x+d*44,2,20],[x+d*16,2,24]),EL([1,0,-0.3]));
  const air=(x,d)=>Object.assign(hands(x,d),{P:[x+d*30,56,-6],feet:FT([x+d*30+20,24,2],[x+d*30-20,24,2])});
  const land=(x,d)=>Object.assign(sq(x+d*55),hands(x,d),{P:[x+d*50,44,-10],feet:FT([x+d*55+20,8,2],[x+d*55-20,8,2])});
  const k=[[0,sq(-27)],[0.3,{}],[0.9,hands(-27,1)],[1.25,air(-27,1)],[1.55,land(-27,1)],[2.1,sq(28)],[2.4,{}],[3.0,hands(28,-1)],[3.35,air(28,-1)],[3.65,land(28,-1)],[4.2,sq(-27)],[4.4,{}]];
  return k;
}
// underswitch: from beast, lift the right hand and left foot, thread the left leg under to the right and turn
// face up into crab, pivoting on the left hand; then back
/* underswitch (Animal Flow): from beast, lift the right hand and the left foot; pivot on the left hand and the right
   foot and thread the left leg under the body toward the right; the hips turn up and the right hand reaches back;
   land in crab. The planted left hand and right foot are the pivot, so the crab is turned about 140° from the
   beast (the line from the left hand to the right foot keeps its direction) and the body travels to the right. */
function crabTurn(p,turnTo){
  const H=BEAST(0).freeL,F=BEAST(0).feet.R,c0=CRAB(0);
  // turn so the crab's left hand → right foot line points like the beast's
  const v=sub(c0.feet.R,c0.freeL),t=sub(F,H),th=(Math.atan2(t[0],t[2])-Math.atan2(v[0],v[2]))*DEG;
  const R=x=>rotY(x,th),o=Object.assign({},p);
  for(const k of ['freeL','freeR','P','eL','eR'])if(p[k])o[k]=R(p[k]);o.feet={L:R(p.feet.L),R:R(p.feet.R)};
  o.yaw=(p.yaw||0)+th;o.hipYaw=(p.hipYaw||0)+th;delete o.fdir;delete o.kp;
  o.kpL=R([0.15,1,0.4]);o.kpR=R([-0.15,1,0.4]);
  const d=sub(H,R(c0.freeL)),mv=x=>add(x,[d[0],0,d[2]]);
  o.P=mv(o.P);o.freeL=mv(o.freeL);o.freeR=mv(o.freeR);o.feet={L:mv(o.feet.L),R:mv(o.feet.R)};return o}
const crabT=kf=>resolve(kf).map(([t,p])=>{const q=crabTurn(p);return [t,Object.assign(q,{yaw:q.yaw+180,pitch:-q.pitch,twist:180})]});
// the in-between moments, from beast toward crab. The body rolls over about the spine (twist 0 → 90 → 180) with
// only a small turn: the crab written as yaw+180°, pitch +40°, twist 180° is the same pose as crabTurn() gives,
// so the roll interpolates cleanly instead of spinning.
function underPoses(){
  const b=BEAST(0),c0=crabTurn(CRAB(0)),H=b.freeL,F=b.feet.R,th=c0.yaw,Y=th+180;
  const c=Object.assign({},c0,{yaw:Y,pitch:40,twist:180});
  const lift=Object.assign({},b,{P:[4,57,-12],freeR:[-22,26,24],feet:FT([12,28,-46],F),tL:0.4,eR:[-1,0.2,-0.4]});
  // sideways, low: left shoulder over the planted left hand, chest facing right, left leg through to the right,
  // right arm reaching up
  const thread=Object.assign({},b,{P:[-16,34,-14],yaw:Y*0.45,hipYaw:th*0.55,pitch:76,twist:90,sc:[0,0],freeL:H,
    feet:FT([-62,12,-6],F),tL:0,tR:0.9,kpL:[-0.2,1,0.3],kpR:[-0.4,0.8,0.4],eL:[0.4,0,-1],eR:[-0.3,0.2,1]});
  thread.freeR=add(shoulderOf(thread,'R'),[-6,48,4]);
  const turn=Object.assign({},c,{P:vl(thread.P,c.P,0.55).map((v,i)=>i===1?32:v),yaw:Y*0.75,hipYaw:th*0.85,pitch:56,twist:140,
    feet:{L:vl(thread.feet.L,c.feet.L,0.7),R:vl(F,c.feet.R,0.6)},kpL:c.kpL,kpR:c.kpR,eL:c.eL,eR:c.eR});
  turn.freeR=add(c.freeR,[0,26,0]);
  return {b,lift,thread,turn,c}}
const underTo=()=>{const u=underPoses();return [[0,u.b],[0.4,{}],[1.1,u.lift],[1.5,{}],[2.3,u.thread],[2.6,{}],[3.3,u.turn],[4.0,u.c],[4.4,{}]]};
const underBack=()=>{const u=underPoses();return [[0,u.c],[0.3,{}],[1.0,Object.assign({},u.turn)],[1.3,{}],[2.1,Object.assign({},u.thread)],[2.4,{}],[3.1,Object.assign({},u.lift)],[3.8,Object.assign({},u.b)],[4.1,{}]]};
function underswitch(){return chain(underTo(),underBack())}
const UNDER_PHASES=[[0,'Beast','Hands under the shoulders, knees an inch off the floor, back flat.'],
  [0.5,'Lift a hand and the opposite foot','Lift the right hand and the left foot. Your weight is on the left hand and the right foot.'],
  [1.6,'Thread the leg under','Swing the left leg under your body toward the right, pivoting on the ball of the right foot.'],
  [2.7,'Turn face up','Let the hips turn toward the ceiling and reach the right hand back behind you.'],
  [3.6,'Land in crab','The right hand and the left foot land: crab, hips up, chest open.'],
  [4.6,'Reverse back to beast','Lift the right hand and the left foot, thread the leg back under and return to beast.']];
// wrist prep: on hands and knees, rock forward and back over the hands
function wristPrep(){const q=dz=>bw({P:[0,49,-8+dz],pitch:80,feet:FT([10,9,-50]),turn:0,tL:0.2,tR:0.2,kp:[0,-1,0.9],fdir:[0,-0.2,-1]},HN([17,3,40]),EL([0.4,0,-1]));
  return [[0,q(0)],[0.3,{}],[1.0,q(9)],[1.3,{}],[2.0,q(-8)],[2.3,{}],[3.0,q(9)],[3.3,{}],[4.0,q(0)],[4.2,{}]]}

/* --- bodyweight flows: one continuous movement, with the getting-up and getting-down in between --- */
const PUTOP=()=>{const t=pushBody(60);const hz=t.shz;delete t.shz;return Object.assign(t,HN([17,2,hz]),EL([1,0.1,-0.7]))};
const STANDBW=()=>bw(BWS,HN([17,95,8]));
// from the top of a push-up, walk the feet in to the hands and stand up (and the reverse)
function plankToStand(){const t=PUTOP(),hz=t.freeL[2];
  const pike=bw(t,{P:[0,72,hz-30],pitch:120,feet:FT([12,8,hz-42]),tL:0.6,tR:0.6,kp:[0,1,0.4]});
  const sq=Object.assign({},BWS,{P:[0,50,hz-58],pitch:45,feet:FT([18,8,hz-44]),kneeOut:0.6},HN([17,4,hz-6]),EL([1,0,0.2]));
  const up=Object.assign(STANDBW(),{P:[0,94,hz-44],feet:FT([18,8,hz-44])});
  return [[0,t],[0.2,{}],[0.9,pike],[1.5,sq],[2.2,up],[2.4,{}]]}
function standToPlank(){const t=PUTOP(),hz=t.freeL[2];
  const st=Object.assign(STANDBW(),{P:[0,94,hz-44],feet:FT([18,8,hz-44])});
  const sq=Object.assign({},BWS,{P:[0,50,hz-58],pitch:45,feet:FT([18,8,hz-44]),kneeOut:0.6},HN([17,2,hz]),EL([1,0,0.2]));
  const half=bw(t,{P:[0,60,hz-50],pitch:100,feet:FT([12,8,hz-80]),tL:1,tR:1,kp:[0,1,0.3]});
  return [[0,st],[0.2,{}],[0.9,sq],[1.5,half],[2.1,t],[2.3,{}]]}
function standToLie(){const st=STANDBW(),sq=Object.assign({},BWS,{P:[0,48,-14],pitch:30,kneeOut:0.6},armsFwd(98,40));
  const sit=bw({P:[0,10,-14],pitch:-30,feet:FT([12,8,40]),turn:6,tL:0,tR:0,kp:[0,1,0.3],fdir:[0,-0.1,1]},HN([22,3,-40]),EL([0.3,0,-1]));
  const lie=Object.assign({},LIE,{feet:FT([9,14,86]),kp:[0,1,0]},HN([24,3,-6]));
  return [[0,st],[0.2,{}],[1.0,sq],[1.8,sit],[2.6,lie],[2.8,{}]]}
const offKF=(kf,t0)=>kf.map(([t,p])=>[t+t0,p]);
function flowJoin(parts,labels){              // parts: [kf, label]; one mark per part
  const out=[],marks=[];let end=0;
  parts.forEach(([kf,i])=>{const r=resolve(kf),off=out.length?end+0.15-r[0][0]:0;if(!marks.length||marks[marks.length-1].i!==i)marks.push({t:out.length?end:0,i});r.forEach(([t,p])=>out.push([t+off,p]));end=out[out.length-1][0]});
  const tl=join([{kf:out}]);tl.marks=marks.map(m=>({t:m.t*TEMPO,step:m.i,label:labels[m.i]}));return tl}
// a single rep of each move, so the flow keeps moving
const firstRep=(kf,end)=>kf.filter(([t])=>t<=end);
const BW_FLOWS={
  'bw:foundations ladder':()=>flowJoin([[firstRep(pushUp(),2.4),0],[plankToStand(),0],[firstRep(squat(),2.8),1],[firstRep(lungeBW(),5.0),2],[standToPlank(),2],[forearmPlank().map(([t,p])=>[t,p]),3]],
    ['Push-up','Squat','Reverse lunge','Plank']),
  'bw:floor press flow':()=>flowJoin([[firstRep(pushUp(),2.4),0],[plankToStand(),0],[firstRep(squat(),2.8),1],[standToLie(),2],[firstRep(lyingLegRaise(),3.2),2]],
    ['Push-up','Squat','Lying straight-leg raise']),
  'bw:pull & press flow':()=>{
    const hang=HANG(),under=Object.assign(STANDBW(),{prop:BAR},HN([22,150,4]));
    const toDip=[[0,Object.assign({},hang)],[0.6,Object.assign({},under,{P:[0,94,0]})],[1.0,Object.assign(STANDBW(),{prop:DIP},HN([24,107,0]))],[1.6,Object.assign({},DTOP)],[1.8,{}]];
    const toBar=[[0,Object.assign({},DTOP)],[0.6,Object.assign(STANDBW(),{prop:DIP},HN([24,107,0]))],[1.0,Object.assign({},under)],[1.6,Object.assign({},hang)],[1.8,{}]];
    return flowJoin([[firstRep(pullUp(),2.9),0],[toDip,1],[firstRep(dip(false),2.4),1],[toBar,2],[firstRep(kneeRaise(),2.5),2]],['Pull-up','Dip','Hanging knee raise'])},
  'bw:beast & crab flow':()=>flowJoin([[holdKF(BEAST(),[0,1,0],1.2),0],[travelBeast(),1],[underTo(),2],[crabT(holdKF(CRAB(),[0,1,0],1.2)),3],[crabT(travelCrab()),4],[underBack(),5]],
    ['Static beast','Traveling beast','Underswitch','Static crab','Traveling crab','Underswitch'])
};

const BWM={
  'front support':[frontSupport,'Hands under the shoulders, arms locked, body in one line from head to heels. Push the floor away and breathe.'],
  'plank':[forearmPlank,'Forearms down, elbows under the shoulders, body in one line. Squeeze the glutes, ribs down, breathe.'],
  'push-up':[()=>pushUp(),'Hands under the shoulders, body in one line. Lower until the chest nearly touches, elbows about 45°, press the floor away.'],
  'close push-up':[()=>pushUp({hw:8,el:[0.25,0,-1]}),'Hands close together under the chest. Elbows stay tight by the ribs on the way down.'],
  'incline push-up':[()=>{const k=pushUp({fy:10,topY:104,botY:60,hy:47,fz:-60});const z=k[0][1].freeL[2];return k.map(([t,p])=>[t,Object.assign({},p,{prop:{box:{y:45,z0:z-12,z1:z+22,w:30}}})])},
    'Hands on a bench, counter or wall, body in one line. Lower the chest to the edge, press away.'],
  'decline push-up':[()=>{const k=pushUp({fy:48,fz:-78,topY:60,botY:24});return k.map(([t,p])=>[t,Object.assign({},p,{prop:{box:{y:44,z0:-96,z1:-60,w:30}}})])},
    'Feet up on a bench or chair, hands on the floor. Body in one line, lower the chest, press away.'],
  'archer push-up':[archerPushUp,'Hands wide. Lower toward one hand while the other arm stays nearly straight, press back, then the other side.'],
  'pseudo-planche push-up':[pseudoPlanche,'Hands by the waist, fingers turned out, shoulders leaning well past the hands. Keep the lean as you lower and press.'],
  'ring push-up':[ringPushUp,'Rings low to the floor, body in one line. Lower with the rings by your ribs, press up.'],
  'hollow hold':[hollowHold,'Low back pressed into the floor, arms and legs reaching long and low. Bend the knees to make it easier.'],
  'arch hold':[archHold,'Face down. Lift chest, arms and legs a few inches, glutes tight, neck long. Small and controlled.'],
  'dead bug':[deadBug,'Arms up, knees over hips. Reach one arm and the opposite leg long while the low back stays down, then switch.'],
  'lying reverse crunch':[reverseCrunch,'Knees over hips. Curl the hips up off the floor toward the chest, lower slowly.'],
  'lying straight-leg raise':[lyingLegRaise,'Low back down. Lift straight legs to vertical and lower slowly without arching.'],
  'glute bridge':[()=>gluteBridge(false),'Knees bent, feet flat. Drive through the heels until knees, hips and shoulders line up; squeeze, lower slowly.'],
  'single-leg glute bridge':[()=>gluteBridge(true),'The glute bridge on one leg, the other held straight. Keep the hips level.'],
  'side plank':[sidePlank,'On one forearm, elbow under the shoulder. Lift the hips until the body is in one line, and hold. Both sides.'],
};
Object.assign(BWM,{
  'squat':[()=>squat(),'Feet about shoulder-width, sit between your heels as deep as you can with a long back, knees over the toes, stand tall.'],
  'deep squat hold':[deepSquatHold,'Sit into the bottom of a squat, heels down, long back. Hold a door frame if you need to.'],
  'assisted squat':[assistedSquat,'Hold the straps (or a door frame) and sit deep between your heels, using the arms only as much as you need.'],
  'split squat':[splitSquat,'Long stance, back heel up. Drop the back knee straight down toward the floor, drive up through the front foot.'],
  'reverse lunge':[lungeBW,'Step back, lower the back knee toward the floor, front shin near vertical; drive through the front foot to stand. Both legs.'],
  'bulgarian split squat':[bulgarian,'Back foot up on a bench, chair or couch. Drop the back knee toward the floor, drive up through the front foot.'],
  'strap suspended lunge':[suspendedLunge,'Back foot in a strap. Lower the back knee toward the floor, drive up through the front foot.'],
  'pistol squat':[()=>pistol(),'Stand on one leg, the other straight out in front. Sit down as deep as you can under control and stand back up. Both legs.'],
  'assisted pistol':[()=>strapPistol(true),'Hold the straps (or a door frame), one leg out in front. Sit down on the standing leg, use the arms only as needed, stand up.'],
  'strap pistol':[()=>strapPistol(false),'A full pistol with the straps held lightly, for balance only.'],
  'beginner shrimp squat':[shrimp,'Hold one foot behind you. Lower the back knee to a cushion or the floor, chest up, stand on the front leg. Both legs.'],
  'single-leg hip thrust':[hipThrust,'Shoulders on a bench, chair or couch, one foot down, the other leg straight. Drive the hips up until level, squeeze, lower.'],
  'nordic curl':[nordic,'Kneel with the heels anchored. Lower forward from the knees as slowly as you can, catch yourself, push back up.'],
});
Object.assign(BWM,{
  'dead hang':[deadHang,'Hang with straight arms, hands a little wider than the shoulders. Breathe. Let go any time.'],
  'scapular pull':[scapPull,'From a dead hang, arms straight, pull the shoulders down away from the ears so you rise an inch, then relax.'],
  'arch hang':[archHang,'From a dead hang, pull the shoulders down and back so the chest lifts a little, arms straight. Hold.'],
  'pull-up':[()=>pullUp(),'Hands a little wider than the shoulders, palms away. Pull until the chin clears the bar, lower all the way.'],
  'chin-up':[()=>pullUp({hw:15,el:[0.4,-1,0.6]}),'Palms toward you, hands shoulder-width. Pull the chest to the bar, elbows down, lower all the way.'],
  'negative pull-up':[negPull,'Start at the top, chin over the bar, then lower as slowly as you can to a straight-arm hang.'],
  'hanging knee raise':[kneeRaise,'Hang with the shoulders active. Curl the knees up toward the chest without swinging, lower slowly.'],
  'hanging leg raise':[legRaise,'Hang from the bar. Lift straight legs to hip height or higher with no swing; lower slowly.'],
  'l-sit pull-up':[lsitPull,'Hold the legs out straight in an L and do strict pull-ups without letting them drop.'],
  'archer pull-up':[archerPull,'Wide grip. Pull toward one hand while the other arm straightens along the bar; lower and switch.'],
  'muscle-up':[muscleUp,'A strong pull high to the chest, lean the chest over the bar, then press out to straight arms on top. Learn it with a band or a coach.'],
  'tuck front lever':[()=>tuckLever(false),'Hang, then pull with straight arms so the body tips back, knees tucked, back flat and level with the floor.'],
  'advanced tuck front lever':[()=>tuckLever(true),'The tuck front lever with the back flat and the knees moved away from the chest.'],
  'support hold':[supportHold,'Press up to locked arms on the bars (or two sturdy chairs), shoulders down, body tall. Hold.'],
  'dip':[()=>dip(false),'Arms locked on the bars. Lean forward a little and lower to about 90° at the elbows, press back up.'],
  'ring dip':[()=>dip(true),'On rings, arms locked. Lower to about 90° with the rings close to the body, press up.'],
  'negative dip':[negDip,'From the top of a dip, lower slowly with a slight forward lean to about 90°, then step back up.'],
  'bench dip':[benchDip,'Hands on the edge of a bench or chair behind you. Bend the elbows straight back to about 90°, press up.'],
  'l-sit':[lSit,'Hands by the hips. Press down and lift the body with straight legs held out level. Shoulders down.'],
  'tuck l-sit':[tuckLsit,'Hands by the hips. Press down and lift the whole body with the knees tucked to the chest.'],
  'foot-supported l-sit':[footLsit,'Hands by the hips. Press down to lift the hips while the feet stay on the floor.'],
  'wall handstand hold':[wallHandstand,'Back to the wall, arms locked, ribs in, push tall through the shoulders. Come down any time.'],
  'wall handstand push-up':[wallHSPU,'In a wall handstand, lower the head toward a cushion, press back to straight arms.'],
  'pike push-up':[()=>pikePush(false),'Hips high in an upside-down V. Lower the head toward the floor in front of the hands, press back up.'],
  'elevated pike push-up':[()=>pikePush(true),'Feet up on a bench or chair, hips high. Lower the head toward the floor, press back.'],
});
Object.assign(BWM,{
  'inverted row':[invertedRow,'Under a low bar (or rings or straps), body straight, heels down. Pull the chest up, squeeze the shoulder blades, lower slowly.'],
  'strap row':[()=>strapRow(false),'Lean back on the straps, body straight. Pull the chest to the hands, elbows by the ribs. Walk the feet in to make it harder.'],
  'strap single-arm row':[()=>strapRow(true),'Both handles in one hand, lean back with the body straight and the hips square. Row the chest to the hand. Both sides.'],
  'strap power pull':[()=>strapRow(true,-30),'One hand on the handles. Turn away and lower, then row and rotate up, reaching the free hand toward the anchor. Both sides.'],
  'door towel row':[()=>doorRow(false),'A towel round both handles of a door closed toward you, hinges on the far side. Feet by the door, lean back, row the chest to the hands.'],
  'single-arm door towel row':[()=>doorRow(true),'The door towel row with one hand, hips and shoulders square. Both sides.'],
  'strap y-t-i raise':[strapYTI,'Lean back on the straps with straight arms. Raise into a Y, then a T, then an I, squeezing the shoulder blades each time.'],
  'prone y-t-i raise':[proneYTI,'Face down, thumbs up. Lift the arms into a Y, then a T, then an I, squeezing the shoulder blades. Slow, no shrug.'],
  'strap chest press':[strapPress,'Face away from the anchor, lean into the straps with straight arms, body in one line. Lower like a push-up, press back.'],
  'strap fallout':[()=>strapFallout(false),'Face away from the anchor, body straight. Let the arms rise overhead as you lean forward, ribs down, then pull back.'],
  'slider fallout':[()=>strapFallout(true),'Kneel with the hands on a towel on a smooth floor. Slide the hands forward as far as you can control, ribs down, pull back.'],
  'strap body saw':[()=>bodySaw(false),'Feet in the straps, forearm plank. Rock the body back and forward from the shoulders, hips level.'],
  'slider body saw':[()=>bodySaw(true),'Feet on a towel on a smooth floor, forearm plank. Slide back and forward from the shoulders, hips level.'],
  'strap pike':[()=>strapPike(false),'Feet in the straps, high plank. Lift the hips into a pike with straight legs, lower to the plank.'],
  'slider pike':[()=>strapPike(true),'Feet on a towel, high plank. Slide the feet in and lift the hips into a pike, slide back.'],
  'strap atomic push-up':[()=>atomicPush(false),'Feet in the foot cradles. A push-up, then tuck the knees to the chest, extend and repeat.'],
  'slider push-up to tuck':[()=>atomicPush(true),'Feet on a towel on a smooth floor. A push-up, then slide the knees to the chest, slide back and repeat.'],
  'strap hamstring curl':[()=>hamCurl(false),'On your back, heels in the foot cradles. Lift the hips and pull the heels toward the glutes, straighten slowly with the hips up.'],
  'towel slider hamstring curl':[()=>hamCurl(true),'On your back, heels on a towel on a smooth floor. Lift the hips and slide the heels in, then slowly out with the hips up.'],
  'strap lean hold':[strapLean,'Hold the handles, walk the feet forward and lean back with straight arms and a straight body. Hold at an easy angle.'],
});
Object.assign(BWM,{
  'static beast':[staticBeast,'Hands under shoulders, knees under hips, then lift the knees an inch off the floor. Back flat, breathe.'],
  'static crab':[staticCrab,'Sit, hands behind you with the fingers turned out, feet flat, then lift the hips a few inches. Shoulders down, chest open.'],
  'traveling beast':[travelBeast,'From beast, crawl: opposite hand and foot together, back flat, knees low. Forward, then back.'],
  'traveling crab':[travelCrab,'From crab, walk forward and back, opposite hand and foot together, hips up.'],
  'traveling ape':[ape,'From a deep squat, place the hands to one side and hop the feet over beside them. Land softly, stay low. Both ways.'],
  'underswitch':[underswitch,'From beast, lift one hand and the opposite foot, thread the leg under your body and turn face up into crab; reverse back to beast.'],
  'wrist prep':[wristPrep,'On hands and knees, rock gently forward and back over the hands. Never into pain.'],
});

for(const n in BWM){const [f,cue]=BWM[n];MOVES['bw:'+n]={kf:f(),cue}}MOVES['bw:underswitch'].phases=UNDER_PHASES;

/* ---------- names ---------- */
const ALIAS={bw:{'wrist circles and rocks':'wrist prep','bodyweight squat pry':'deep squat hold'},kb:{'goblet hold squat pry':'goblet squat','one-arm swing ladder':'hand-to-hand swing','offset rack front squat':'front squat','bottoms-up press':'crush press','skull crushers':'tricep press','skull crusher':'tricep press','tricep press/skull crushers':'tricep press','thruster':'thrusters','horn hold squat':'horn hold goblet squat','goblet':'goblet squat','bottoms-up goblet squat':'goblet squat','bottoms-up goblet':'goblet squat','goblet squat by the horns':'goblet squat',
    'goblet squat, hands under the bell':'hands-under goblet squat','hands under goblet squat':'hands-under goblet squat',
    'single kettlebell front squat':'front squat','kettlebell front squat':'front squat','single front squat':'front squat','figure 8':'figure-8','figure 8 front to back':'figure-8','figure-8 front to back':'figure-8','figure 8s':'figure-8',
    'figure 8 back to front':'figure-8 back to front','alternating-direction halo':'alternating halo','alternating halos':'alternating halo',
    'two hands to rack':'rack pickup','rack pick-up':'rack pickup','single-arm swing':'one-arm swing','baby single-arm swing':'one-arm swing',
    'one arm swing':'one-arm swing','hand-to-hand swing switch':'hand-to-hand swing','hand-to-hand transition':'hand-to-hand swing','hand to hand swing':'hand-to-hand swing',
    'push back drill':'push-back drill','push-back drill from the rack':'push-back drill','swing clean':'clean','first swing clean':'clean',
    'swing clean with hand-to-hand transitions':'clean with transitions','clean transitions':'clean with transitions',
    'press':'overhead press','single-arm press':'overhead press','single-arm overhead press':'overhead press',
    'clean and press':'clean & press','start stop':'start-stop','two hand swing':'two-hand swing','2-hand swing':'two-hand swing','swing':'two-hand swing',
    'two hand deadlift':'two-hand deadlift','two-hand deadlift practice':'two-hand deadlift','2-hand deadlift':'two-hand deadlift','deadlift':'two-hand deadlift',
    'around the world':'around-the-world','halos':'halo','light halos':'halo','single-direction halo':'halo'},
  mace:{'slow 10-to-2 practice':'10-to-2','ballistic curl':'ballistic curl 360','ballistic curls':'ballistic curl 360','sword switches':'sword switch','seatbelt':'high ready','seatbelt hold':'high ready','high ready position':'high ready','high ready hold':'high ready','hand switch':'prayer switch','hand switches':'prayer switch','mace overhead press':'offset press','one-hand pendulum swing':'one-arm pendulum swing','single-arm pendulum swing':'one-arm pendulum swing','rotational uppercut':'uppercut','overhead press':'offset press',
  'squat':'front squat','bent-over row':'offset bent-over row','offset row':'offset bent-over row','pendulum swings':'pendulum swing'},
  club:{'switch mill':'mill','switch swipe':'swipe','switch shield casts':'switch shield cast','switch 180s':'switch 180',"switch 180's":'switch 180','switch reverse mills':'switch reverse mill','half mill rotational torch press':'rotational torch press','side swipes':'side swipe','one-hand swipe':'swipe','one-arm swipe':'swipe','inside and outside circles':'inside circle','inside circles':'inside circle','outside circles':'outside circle','mills':'mill','reverse mills':'reverse mill','pullover':'two-hand arm cast','pullovers':'two-hand arm cast','club pullover':'two-hand arm cast','two-hand pullover':'two-hand arm cast','two-handed pullover':'two-hand arm cast','one-hand pullover':'arm cast','one-handed pullover':'arm cast','one-arm pullover':'arm cast','arm casts':'arm cast','two-handed flag press':'two-hand flag press','one-hand flag press':'flag press','two-handed torch press':'two-hand torch press','one-hand torch press':'torch press','side cleans':'side clean','two-hand side clean':'side clean','two-hand side swing':'side swing','two-handed side swing':'side swing','two-hand side swings':'side swing','side swings':'side swing','steel club side swing':'side swing','single-arm side swing':'single-arm side swing','single side swing':'single-arm side swing','one-arm side swing':'single-arm side swing','one-hand side swing':'single-arm side swing','single-arm side swings':'single-arm side swing','two-handed side rocker':'side rocker','two-hand side rocker':'side rocker','cross-body swing':'lateral swing','cross-body swings':'lateral swing','side rock-it':'side rocker','side rocket':'side rocker',
    'swing':'lateral swing','swings':'lateral swing','one-arm arm cast':'arm cast','two-hand swipe':'swipe','swipes':'swipe',
    'two-hand shield cast':'shield cast','shield cast, one arm':'one-arm shield cast',
    'clean':'two-hand clean','two-handed clean':'two-hand clean','180':'one-hand 180','180s':'one-hand 180','one-arm 180':'one-hand 180','two-hand 180':'one-hand 180','two-handed 180':'one-hand 180',
    'two-handed swing squat':'swing squat','two-hand swing squat':'swing squat',
    'two-hand arm cast to flag press':'arm cast to flag press','two-handed arm cast to flag press':'arm cast to flag press',
    'two-hand clean to torch press':'clean to torch press','two-handed clean to torch press':'clean to torch press',
    'club barbarian squat':'barbarian squat','order-position squat':'order squat','two-handed arm cast':'two-hand arm cast'}};
function key(name,eq){
  let n=String(name).toLowerCase().replace(/\s*[×x]\s*\d.*$/,'').replace(/\(.*?\)/g,'').trim();
  let side='';
  const sh=n.match(/\s*\bover the (left|right) shoulder\b/);
  if(sh){side=sh[1]==='right'?'left':'right';n=n.replace(sh[0],'')} // over the right shoulder first = left hand on top
  else{const m=n.match(/,?\s*\b(left|right)\b.*$/);if(m){side=m[1];n=n.slice(0,m.index)}}
  n=n.replace(/,.*$/,'').replace(/^(mace|steel mace|club|steel club|kettlebell|kb)\s+/,'').replace(/[–—]/g,'-').replace(/\s+/g,' ').trim();
  n=(ALIAS[eq]&&ALIAS[eq][n])||n;
  if(side&&MOVES[eq+':'+n+':'+side])return eq+':'+n+':'+side;
  return MOVES[eq+':'+n]?eq+':'+n:null;
}
const PLAIN=/^(mirror|return|stand|switch hands|repeat|lower to rack)/i;
function flowKeys(flow){
  const ks=[];
  for(const s of flow.steps){if(PLAIN.test(s))continue;const k=key(s,flow.eq);if(!k)return null;ks.push([k,s])}
  return ks.length?ks:null;
}

/* ---------- timelines ---------- */

/* ---------- straight-arm swings ----------
   A pose with lock:'R' (right arm), 'L', 'B' (two hands on one club) or '2' (a club in each hand) has the
   swinging arm straight. Between two locked poses the hand travels on an arc around the shoulder (for two
   hands, around the middle of the shoulders) instead of a straight line, so the elbow never bends. */
function lockParts(p){            // [hand point, pivot, club key, grip offset] for each locked arm
  const sh=s=>shoulderOf(p,s),mid=()=>mul(add(sh('L'),sh('R')),0.5);
  if(p.lock==='R')return [[add(p.G,mul(p.D,p.gR||0)),sh('R'),'G','D',p.gR||0]];
  if(p.lock==='L')return [[add(p.G,mul(p.D,p.gL||0)),sh('L'),'G','D',p.gL||0]];
  if(p.lock==='B'){const g=((p.gR||0)+(p.gL||0))/2;return [[add(p.G,mul(p.D,g)),mid(),'G','D',g]]}
  if(p.lock==='2')return [[add(p.G,mul(p.D,p.gR||0)),sh('R'),'G','D',p.gR||0],[add(p.G2,mul(p.D2,p.gR||0)),sh('L'),'G2','D2',p.gR||0]];
  return [];
}
// two hands on one club: how far out along dir (from mid-shoulders) the hands go so the farther arm is straight
function reachB(p,piv,dir,g){
  const sL=shoulderOf(p,'L'),sR=shoulderOf(p,'R');
  const far=r=>{const h=add(piv,mul(dir,r));return Math.max(Math.hypot(...sub(add(h,mul(p.D,(p.gL||0)-g)),sL)),Math.hypot(...sub(add(h,mul(p.D,(p.gR||0)-g)),sR)))};
  let lo=20,hi=70;for(let i=0;i<24;i++){const m=(lo+hi)/2;if(far(m)>REACH1)hi=m;else lo=m}
  return lo;
}
function slerp(a,b,u){const d=Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])),w=Math.acos(d);
  if(w<1e-3)return norm(vl(a,b,u));const s=Math.sin(w);return add(mul(a,Math.sin((1-u)*w)/s),mul(b,Math.sin(u*w)/s))}
function armArc(a,b,o,u){
  const A=lockParts(a),B=lockParts(b),O=lockParts(Object.assign({},o,{lock:a.lock}));
  A.forEach(([ha,pa],i)=>{const [hb,pb]=B[i],[,po,gk,dk,g]=O[i];
    const da=sub(ha,pa),db=sub(hb,pb),la=Math.hypot(...da),lb=Math.hypot(...db);
    const dir=slerp(norm(da),norm(db),u),len=a.lock==='B'?reachB(o,po,dir,g):lerp(la,lb,u);
    const hand=add(po,mul(dir,len));
    o[gk]=sub(hand,mul(o[dk],g))});
  o.lock=a.lock;
}
// straighten the swinging arm(s) of a full pose: same direction from the shoulder, at locked-arm length
function straight(p,lock){
  const o=Object.assign({},p,{lock});
  lockParts(o).forEach(([h,piv,gk,dk,g])=>{const dir=norm(sub(h,piv)),r=lock==='B'?reachB(o,piv,dir,g):REACH1;o[gk]=sub(add(piv,mul(dir,r)),mul(o[dk],g))});
  return o;
}
// lock the arm straight wherever the hand hangs well below the shoulder (the swing), leaving order alone
function lockSwing(kf,lock,drop=28){
  return resolve(kf).map(([t,p])=>{const parts=lockParts(Object.assign({},p,{lock}));
    const low=parts.length&&parts.every(([h,piv])=>piv[1]-h[1]>drop);
    if(!low){const q=Object.assign({},p);delete q.lock;return [t,q]}
    return [t,straight(p,lock)]});
}
function resolve(kf){
  let cur=null;
  return kf.map(([t,p])=>{const hold=!Object.keys(p).length;cur=Object.assign({},cur||p,p);if(!('pass' in p))cur.pass=false;if(!hold&&!('lock' in p))delete cur.lock;return [t,cur]});
}
function join(moves,labels){              // chain moves with a short blend between them
  const out=[],marks=[];let t0=0;
  moves.forEach((mv,i)=>{
    const kf=resolve(mv.kf);const off=i?t0+0.4:0;
    marks.push({t:off,label:labels?labels[i]:'',cue:mv.cue});
    kf.forEach(([t,p])=>out.push([t*TEMPO+off,p]));
    t0=out[out.length-1][0];
  });
  return {kf:out,marks,dur:t0};
}
function ease(u,a,b){if(a&&b)return u*u*(3-2*u);if(a)return u*u;if(b)return 1-(1-u)*(1-u);return u}
function poseAt(kf,t){
  if(t<=kf[0][0])return kf[0][1];
  for(let i=1;i<kf.length;i++){
    const [tb,b]=kf[i];if(t>tb)continue;const [ta,a]=kf[i-1];
    if(tb===ta)return b;
    const u=ease((t-ta)/(tb-ta),!a.pass,!b.pass);
    const o={feet:{L:vl(a.feet.L,b.feet.L,u),R:vl(a.feet.R,b.feet.R,u)},D:norm(vl(a.D,b.D,u))};
    for(const k of ['P','G','eL','eR','freeL','freeR'])o[k]=vl(a[k],b[k],u);
    for(const k of ['pitch','yaw','roll','hipYaw','turn','fyL','fyR','tL','tR','gR','gL','choke','offL','offR','kneeOut','len','kb','hR','hL','hD'])o[k]=lerp(a[k],b[k],u);
    o.W=norm(vl(a.W,b.W,u));o.twist=lerp(a.twist||0,b.twist||0,u);
    // bodyweight: no implement, props, knee bend and foot direction overrides, hips on the torso frame
    o.none=b.none;o.prop=u<0.5?a.prop||b.prop:b.prop||a.prop;o.hf=b.hf;
    o.neck=lerp(a.neck||0,b.neck||0,u);o.nturn=lerp(a.nturn||0,b.nturn||0,u);
    for(const k of ['sc','scL','scR'])if(a[k]||b[k]){const x=a[k]||[0,0],y=b[k]||[0,0];o[k]=[lerp(x[0],y[0],u),lerp(x[1],y[1],u)]}
    for(const k of ['kp','kpL','kpR','fdir'])if(a[k]&&b[k])o[k]=norm(vl(a[k],b[k],u));else if(b[k]||a[k])o[k]=b[k]||a[k];
    if(a.G2&&b.G2){o.G2=vl(a.G2,b.G2,u);o.D2=norm(vl(a.D2,b.D2,u))}
    if(a.W2&&b.W2)o.W2=norm(vl(a.W2,b.W2,u));   // a club in the left hand too (two clubs)
    if(a.lock&&a.lock===b.lock)armArc(a,b,o,u);
    return o;
  }
  return kf[kf.length-1][1];
}

/* ---------- skeleton ---------- */
const BELL_R=10.5,BELL_C=15;            // bell radius; handle middle to bell centre
function bellOf(p){
  const C=add(p.G,mul(p.D,BELL_C));
  return {C,a:sub(p.G,mul(p.W,7.5)),b:add(p.G,mul(p.W,7.5)),
    ha:add(sub(C,mul(p.W,7)),mul(p.D,-5)),hb:add(add(C,mul(p.W,7)),mul(p.D,-5))};
}
function ik(A,T,a,b,pole){
  let d=sub(T,A),dl=len(d);const max=a+b-0.01;
  if(dl>max){T=add(A,mul(d,max/dl));d=sub(T,A);dl=max}
  const u=mul(d,1/dl),x=(a*a-b*b+dl*dl)/(2*dl),h=Math.sqrt(Math.max(0,a*a-x*x));
  let bend=sub(pole,mul(u,dot(pole,u)));if(len(bend)<1e-4)bend=Math.abs(u[1])<0.9?[0,1,0]:[0,0,1];
  return [add(add(A,mul(u,x)),mul(norm(bend),h)),T];
}
function skeleton(p){
  const {l,u,f,f0}=torsoFrame(p.P,p.pitch,p.yaw,p.roll,p.twist||0),lh=p.hf?l:rotY([1,0,0],p.hipYaw),fh=rotY([0,0,1],p.hipYaw);
  // neck: p.neck tips the head forward (positive, chin toward the chest) or back (negative), p.nturn turns it
  const nk=(p.neck||0)*Math.PI/180,nt=(p.nturn||0)*Math.PI/180;
  let hu=add(mul(u,Math.cos(nk)),mul(f,Math.sin(nk))),hf=sub(mul(f,Math.cos(nk)),mul(u,Math.sin(nk)));
  if(nt){const hl=norm([hu[1]*hf[2]-hu[2]*hf[1],hu[2]*hf[0]-hu[0]*hf[2],hu[0]*hf[1]-hu[1]*hf[0]]);hf=add(mul(hf,Math.cos(nt)),mul(hl,Math.sin(nt)))}
  const P=p.P,neck=add(P,mul(u,TORSO)),head=add(add(neck,mul(hu,15)),mul(hf,2));
  const sk={P,neck,head,u,f,l,f0,hu,hf};
  const bL=blade(p,'L'),bR=blade(p,'R');
  sk.sh={L:add(add(add(neck,mul(l,17)),mul(u,-4+bL[0])),mul(f,bL[1])),R:add(add(add(neck,mul(l,-17)),mul(u,-4+bR[0])),mul(f,bR[1]))};
  sk.hip={L:add(P,mul(lh,9)),R:add(P,mul(lh,-9))};
  const at=(h,lat,fw)=>add(add(add(P,mul(u,h)),mul(l,lat)),mul(f,fw));
  sk.torso=[sub(sk.sh.L,mul(l,3)),add(sk.sh.R,mul(l,3)),at(36,15,0),at(36,-15,0),at(36,0,10),at(38,0,-9),
    at(18,10.5,0),at(18,-10.5,0),at(18,0,8),at(18,0,-9),at(2,12.5,0),at(2,-12.5,0),at(2,0,8),at(4,0,-10),at(-3,0,0)];
  for(const s of ['L','R']){
    const sg=s==='L'?1:-1,toe=s==='L'?p.tL:p.tR;
    const kp=p['kp'+s]||(p.kp&&[sg*p.kp[0],p.kp[1],p.kp[2]]);
    const pole=kp?norm(kp):norm(add(fh,mul(lh,sg*p.kneeOut)));
    const [knee,ank]=ik(sk.hip[s],p.feet[s],THIGH,SHIN,pole);
    const h=rotY([sg*Math.sin(p.turn*Math.PI/180),0,Math.cos(p.turn*Math.PI/180)],p.hipYaw+(s==='L'?p.fyL:p.fyR));
    const fd=p.fdir?norm([sg*p.fdir[0],p.fdir[1],p.fdir[2]]):norm(add(mul(h,1-0.3*toe),[0,-0.3-0.6*toe,0]));
    sk['knee'+s]=knee;sk['ank'+s]=ank;sk['toe'+s]=add(ank,mul(fd,FOOT));
  }
  if(p.kb>0.5){const g=add(p.G,mul(p.D,p.hD));
    sk.hand={R:vl(add(g,mul(p.W,p.hR)),p.freeR,p.offR),L:vl(add(g,mul(p.W,p.hL)),p.freeL,p.offL)};}
  else sk.hand={R:vl(add(p.G,mul(p.D,p.gR)),p.freeR,p.offR),L:vl(add(p.G,mul(p.D,p.gL)),p.freeL,p.offL)};
  if(p.G2)sk.hand.L=p.kb>0.5?vl(add(p.G2,mul(p.D2,p.hD||0)),p.freeL,p.offL||0):add(p.G2,mul(p.D2,p.gR||0));
  for(const s of ['L','R']){const [elb,wr]=ik(sk.sh[s],sk.hand[s],UARM,FARM,norm(s==='L'?p.eL:p.eR));sk['elb'+s]=elb;sk['wr'+s]=wr}
  sk.len=p.len;sk.butt=sub(p.G,mul(p.D,p.choke));sk.tip=add(sk.butt,mul(p.D,p.len));
  sk.gripTop=add(sk.butt,mul(p.D,p.len<80?16:22));
  if(p.G2&&!(p.kb>0.5)){sk.butt2=sub(p.G2,mul(p.D2,p.choke));sk.tip2=add(sk.butt2,mul(p.D2,p.len));sk.gripTop2=add(sk.butt2,mul(p.D2,16))}
  if(p.kb>0.5){sk.kb=true;sk.bell=bellOf(p);sk.tip=sk.bell.C;if(p.G2)sk.bell2=bellOf({G:p.G2,D:p.D2,W:p.W2})}
  if(p.none){sk.none=true;sk.prop=p.prop||null}
  return sk;
}

/* ---------- drawing ---------- */
function hull(pts){
  pts=pts.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
  const lo=[],up=[];
  for(const p of pts){while(lo.length>=2&&cr(lo[lo.length-2],lo[lo.length-1],p)<=0)lo.pop();lo.push(p)}
  for(let i=pts.length-1;i>=0;i--){const p=pts[i];while(up.length>=2&&cr(up[up.length-2],up[up.length-1],p)<=0)up.pop();up.push(p)}
  return lo.slice(0,-1).concat(up.slice(0,-1));
}
const f1=n=>n.toFixed(1);
function scene(cam,sk,trail){
  const pr=p=>[cam.x(p),GY-p[1]*S],dz=cam.depth;
  const body=dz(add(sk.P,mul(sk.u,25)));
  const items=[];
  const seg=(a,b,w,cls)=>{const A=pr(a),B=pr(b),xy=`x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(B[0])}" y2="${f1(B[1])}"`;
    const halo=/dm-hid|dm-shaft/.test(cls)?'':`<line ${xy} stroke-width="${w+3.5}" class="dm-halo"/>`;
    items.push({z:(dz(a)+dz(b))/2,s:halo+`<line ${xy} stroke-width="${w}" class="${cls}"/>`})};
  const shade=(a,b)=>((dz(a)+dz(b))/2<body-5?'dm-f':'dm-n');
  // torso as one rounded shape
  const th=hull(sk.torso.map(pr));
  items.push({z:body,s:`<polygon points="${th.map(p=>f1(p[0])+','+f1(p[1])).join(' ')}" class="dm-torso"/>`});
  seg(sk.neck,add(sk.neck,mul(sk.hu||sk.u,8)),9,'dm-n');
  const H=pr(sk.head);items.push({z:dz(sk.head),s:`<circle cx="${f1(H[0])}" cy="${f1(H[1])}" r="11" class="dm-n dm-head dm-ring"/>`});
  for(const sg of [1,-1]){ // eyes, drawn only when they face this camera
    const e=add(add(add(sk.head,mul(sk.hf||sk.f,9.5)),mul(sk.l,sg*4)),mul(sk.hu||sk.u,2));
    if(dz(e)>dz(sk.head)+3){const E=pr(e);items.push({z:dz(e)+0.1,s:`<circle cx="${f1(E[0])}" cy="${f1(E[1])}" r="1.8" class="dm-eye"/>`})}
  }
  for(const s of ['L','R']){
    seg(sk.hip[s],sk['knee'+s],12,shade(sk.hip[s],sk['knee'+s]));
    seg(sk['knee'+s],sk['ank'+s],10,shade(sk['knee'+s],sk['ank'+s]));
    seg(sk['ank'+s],sk['toe'+s],7,shade(sk['ank'+s],sk['toe'+s]));
    seg(sk.sh[s],sk['elb'+s],9,shade(sk.sh[s],sk['elb'+s]));
    seg(sk['elb'+s],sk['wr'+s],8,shade(sk['elb'+s],sk['wr'+s]));
  }
  // mace, cut into pieces so each piece sorts in front of or behind the body on its own
  const hid=(a,b)=>((dz(a)+dz(b))/2<body-6?' dm-hid':'');
  if(sk.none){}            // bodyweight: no implement (props are drawn below)
  else if(sk.kb){
    // kettlebell: a handle with two horns over a round bell
    for(const B of [sk.bell,sk.bell2]){if(!B)continue;     // a second bell in the left hand for double moves
      seg(B.a,B.b,4,'dm-kbh'+hid(B.a,B.b));seg(B.a,B.ha,4,'dm-kbh'+hid(B.a,B.ha));seg(B.b,B.hb,4,'dm-kbh'+hid(B.b,B.hb));
      const C=pr(B.C);items.push({z:dz(B.C),s:`<circle cx="${f1(C[0])}" cy="${f1(C[1])}" r="${f1(BELL_R*S)}" class="dm-bell${hid(B.C,B.C)||' dm-ring'}"/>`});}
  }else if(sk.len<80){
    // club: knob, handle, then a body that swells toward a rounded end (two clubs: one in each hand)
    const club=(butt,neck,tip)=>{const N=7;
      seg(butt,neck,4.5,'dm-grip'+hid(butt,neck));
      const K=pr(butt);items.push({z:dz(butt),s:`<circle cx="${f1(K[0])}" cy="${f1(K[1])}" r="3.6" class="dm-ball${hid(butt,butt)}"/>`});
      for(let i=0;i<N;i++){const a=vl(neck,tip,i/N),b=vl(neck,tip,(i+1)/N),w=5+8*Math.sqrt((i+0.5)/N);
        seg(a,b,w,'dm-shaft'+hid(a,b))}
      const T=pr(tip);items.push({z:dz(tip),s:`<circle cx="${f1(T[0])}" cy="${f1(T[1])}" r="6.5" class="dm-ball${hid(tip,tip)||' dm-ring'}"/>`});};
    club(sk.butt,sk.gripTop,sk.tip);
    if(sk.tip2)club(sk.butt2,sk.gripTop2,sk.tip2);
  }else{
    const N=8;
    for(let i=0;i<N;i++){const a=vl(sk.butt,sk.tip,i/N),b=vl(sk.butt,sk.tip,(i+1)/N);
      seg(a,b,4,'dm-shaft'+hid(a,b))}
    seg(sk.butt,sk.gripTop,7,'dm-grip'+(dz(sk.butt)<body-6?' dm-hid':''));
    const T=pr(sk.tip);items.push({z:dz(sk.tip),s:`<circle cx="${f1(T[0])}" cy="${f1(T[1])}" r="8" class="dm-ball${dz(sk.tip)<body-6?' dm-hid':' dm-ring'}"/>`});
  }
  items.sort((a,b)=>a.z-b.z);
  // ground, shadow and the path the mace head just travelled
  const px=cam.x(sk.P);
  let out=`<line x1="10" y1="${GY+1}" x2="230" y2="${GY+1}" class="dm-ground"/><ellipse cx="${f1(px)}" cy="${GY+2}" rx="44" ry="4" class="dm-shadow"/>`;
  for(let i=1;i<trail.length;i++){const A=pr(trail[i-1]),B=pr(trail[i]);
    out+=`<line x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(B[0])}" y2="${f1(B[1])}" class="dm-trail" stroke-opacity="${(0.55*i/trail.length).toFixed(2)}"/>`}
  // in the side view the pull-up bar is a dot, drawn over the hands that hold it
  const barDot=sk.none&&sk.prop&&sk.prop.bar&&cam===CAM.side?(()=>{const B=pr([0,sk.prop.bar.y,sk.prop.bar.z]);return `<circle cx="${f1(B[0])}" cy="${f1(B[1])}" r="5" class="dm-prop dm-propf dm-ring"/>`})():'';
  return out+(sk.none?propsSVG(cam,sk,pr):'')+items.map(i=>i.s).join('')+(sk.none?strapsSVG(sk,pr):'')+barDot;
}
/* bodyweight props, drawn behind the figure: bar (a pull-up bar along x), dip (parallel bars along z), box
   (bench, box or chair: z range and height), wall (a plane at z), door (a door at z with its handle height).
   Straps, rings and the door towel are drawn over the figure, from an anchor to the hands or feet. */
function propsSVG(cam,sk,pr){const P=sk.prop;if(!P)return '';let o='';const side=cam===CAM.side;
  const ln=(a,b,c='dm-prop')=>{const A=pr(a),B=pr(b);return `<line x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(B[0])}" y2="${f1(B[1])}" class="${c}"/>`};
  const rect=(a,b)=>{const A=pr(a),B=pr(b),x=Math.min(A[0],B[0]),y=Math.min(A[1],B[1]);return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(Math.abs(A[0]-B[0]))}" height="${f1(Math.abs(A[1]-B[1]))}" rx="2" class="dm-prop"/>`};
  const dot=(p,r)=>{const A=pr(p);return `<circle cx="${f1(A[0])}" cy="${f1(A[1])}" r="${r}" class="dm-prop dm-propf"/>`};
  if(P.bar){const {y,z,w=48,low}=P.bar;o+=side?(low?ln([0,y,z],[0,0,z]):''):ln([-w,y,z],[w,y,z],'dm-prop dm-bar');
    if(!side)o+=low?ln([-w,y,z],[-w,0,z])+ln([w,y,z],[w,0,z]):ln([-w,y,z],[-w,y+60,z])+ln([w,y,z],[w,y+60,z])}
  if(P.dip){const {y,x=24,z0=-40,z1=40}=P.dip;
    o+=side?ln([0,y,z0],[0,y,z1],'dm-prop dm-bar')+ln([0,y,z0+8],[0,0,z0+8])+ln([0,y,z1-8],[0,0,z1-8]):dot([x,y,0],3.2)+dot([-x,y,0],3.2)+ln([x,y,0],[x,0,0])+ln([-x,y,0],[-x,0,0])}
  for(const b of [].concat(P.box||[])){const {y,z0,z1,w=26,x=0}=b;o+=side?rect([0,0,z0],[0,y,z1]):rect([x-w,0,0],[x+w,y,0])}
  if(P.wall!=null&&side)o+=ln([0,0,P.wall],[0,250,P.wall],'dm-prop dm-wall');
  if(P.door){const {z,h=100}=P.door;o+=side?ln([0,0,z],[0,205,z],'dm-prop dm-wall')+dot([0,h,z-2],2.5):rect([-42,0,0],[42,205,0])+dot([30,h,0],2.5)}
  return o;
}
function strapsSVG(sk,pr){const P=sk.prop;if(!P)return '';let o='';
  const ln=(a,b,c)=>{const A=pr(a),B=pr(b);return `<line x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(B[0])}" y2="${f1(B[1])}" class="${c}"/>`};
  for(const st of [].concat(P.strap||[])){const to=st.to||'hands',A=st.A;
    const ends=(to==='feet'?['ankL','ankR']:to==='L'?['wrL']:to==='R'?['wrR']:['wrL','wrR']).map(k=>sk[k]);
    ends.forEach(e=>{o+=ln(A,e,'dm-strap');if(st.rings){const E=pr(e);o+=`<circle cx="${f1(E[0])}" cy="${f1(E[1])}" r="4.5" class="dm-ringp"/>`}})}
  return o;
}

/* ---------- player ---------- */
function Player(views,tl,onMark){
  // views: {front: <svg>, side: <svg>}
  for(const k in views)views[k].setAttribute('viewBox','0 0 240 280');
  let t=0,last=0,raf=0,playing=false,speed=1,mark=-1;
  const reduce=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  function render(){
    const sk=skeleton(poseAt(tl.kf,t));
    const trail=[];if(!sk.none)for(let i=12;i>=1;i--){const tt=t-i*0.035;if(tt<0)continue;const q=poseAt(tl.kf,tt);
      trail.push(q.kb>0.5?add(q.G,mul(q.D,BELL_C)):add(sub(q.G,mul(q.D,q.choke)),mul(q.D,q.len)))}
    if(!sk.none)trail.push(sk.tip);
    for(const k in views)views[k].innerHTML=scene(CAM[k],sk,trail);
    let m=0;for(let i=0;i<tl.marks.length;i++)if(t>=tl.marks[i].t)m=i;
    if(m!==mark){mark=m;onMark&&onMark(m,tl.marks[m])}
    api.ontime&&api.ontime(t/tl.dur);
  }
  function frame(ts){
    if(!playing)return;const dt=last?Math.min((ts-last)/1000,0.1):0;last=ts;
    t+=dt*speed;if(t>tl.dur+0.6)t=0;render();raf=requestAnimationFrame(frame);
  }
  const api={
    play(){if(playing)return;playing=true;last=0;raf=requestAnimationFrame(frame);api.onstate&&api.onstate(true)},
    pause(){playing=false;cancelAnimationFrame(raf);api.onstate&&api.onstate(false)},
    toggle(){playing?api.pause():api.play()},
    get playing(){return playing},
    speed(s){speed=s},
    seek(s){t=Math.max(0,Math.min(s,tl.dur));render()},
    seekFrac(x){api.seek(x*tl.dur)},
    goto(i){let k=tl.marks.findIndex(m=>m.ph===i);if(k<0)k=i;api.pause();api.seek(tl.marks[k].t+0.01)},
    destroy(){api.pause();for(const k in views)views[k].textContent=''},
    autoplay:!reduce,onstate:null,ontime:null
  };
  render();
  return api;
}

/* ---------- pop-up ---------- */
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let dlg=null,player=null,ctxNow=null;   // ctxNow: what is open ({name,eq} or {flow}), for the muscles panel
function ensureDialog(){
  if(dlg)return dlg;
  dlg=document.createElement('dialog');dlg.className='dm-dialog';dlg.setAttribute('aria-labelledby','dmTitle');
  dlg.innerHTML=`<div class="dm-head"><div><div class="eyebrow" id="dmEye">Demo</div><h3 id="dmTitle"></h3></div>
    <button class="dm-x" type="button" aria-label="Close demo">✕</button></div>
    <div class="dm-views">
      <figure class="dm-pane"><svg class="dm-svg" id="dmFront" role="img" aria-label="Front view"></svg><figcaption>Front</figcaption></figure>
      <figure class="dm-pane"><svg class="dm-svg" id="dmSide" role="img" aria-label="Side view"></svg><figcaption>Side</figcaption></figure>
    </div>
    <div class="seg dm-alt" id="dmAlt" role="group" aria-label="Version" hidden></div>
    <input type="range" class="dm-scrub" id="dmScrub" min="0" max="1000" value="0" aria-label="Move through the demo">
    <ol class="dm-steps" id="dmSteps" hidden></ol>
    <div class="dm-mus" id="dmMus"></div>
    <p class="dm-cue" id="dmCue"></p>
    <div class="dm-ctl"><button type="button" class="btn small" id="dmPlay">❚❚ Pause</button>
      <div class="seg dm-speed" role="group" aria-label="Speed"><button type="button" data-sp="0.25" aria-pressed="false">¼×</button><button type="button" data-sp="0.5" aria-pressed="false">½×</button><button type="button" data-sp="1" aria-pressed="true">1×</button></div></div>
    <p class="hint">Lighter limbs are on the far side of the body. Anything faded and dashed is behind the body. The thin trail shows the path the end of the mace, club or bell just took.</p>`;
  document.body.appendChild(dlg);
  dlg.querySelector('.dm-x').onclick=()=>dlg.close();
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
  dlg.addEventListener('close',()=>{if(player){player.destroy();player=null}});
  dlg.querySelector('#dmPlay').onclick=()=>player&&player.toggle();
  dlg.querySelector('#dmScrub').addEventListener('input',e=>{if(!player)return;player.pause();player.seekFrac(+e.target.value/1000)});
  dlg.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{player&&player.speed(+b.dataset.sp);
    dlg.querySelectorAll('[data-sp]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
  dlg.querySelector('#dmSteps').addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b&&player)player.goto(+b.dataset.i)});
  return dlg;
}
function show(title,eye,tl,stepNames,variants){
  const d=ensureDialog();if(player)player.destroy();
  // versions of one move (e.g. goblet squat by the horns / hands under the bell): a switch above the slider
  const alt=d.querySelector('#dmAlt');
  if(variants&&variants.length>1){alt.hidden=false;
    alt.innerHTML=variants.map((v,i)=>`<button type="button" data-v="${i}" aria-pressed="${i===0}">${esc(v.label)}</button>`).join('');
    alt.onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;
      alt.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));start(variants[+b.dataset.v].tl)}}
  else{alt.hidden=true;alt.innerHTML='';alt.onclick=null}
  d.querySelector('#dmTitle').textContent=title;d.querySelector('#dmEye').textContent=eye;
  const steps=d.querySelector('#dmSteps');
  if(stepNames){steps.hidden=false;steps.innerHTML=stepNames.map((s,i)=>`<li><button type="button" data-i="${i}">${esc(s)}</button></li>`).join('')}
  else{steps.hidden=true;steps.innerHTML=''}
  {const mb=d.querySelector('#dmMus');if(window.DemoMuscles)try{DemoMuscles.open(mb,ctxNow)}catch(e){mb.innerHTML=''}else mb.innerHTML=''}
  const playBtn=d.querySelector('#dmPlay'),scrub=d.querySelector('#dmScrub');
  d.querySelectorAll('[data-sp]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.sp==='1'));
  function start(tl){
    if(player)player.destroy();
    player=Player({front:d.querySelector('#dmFront'),side:d.querySelector('#dmSide')},tl,(i,m)=>{
      d.querySelector('#dmCue').textContent=m.cue||'';
      const si=m.ph!=null?m.ph:i;
      if(window.DemoMuscles)try{DemoMuscles.step(si,m,stepNames&&stepNames[si])}catch(e){}
      steps.querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-current',j===si?'step':'false'));
    });
    const sp=d.querySelector('[data-sp][aria-pressed="true"]');if(sp)player.speed(+sp.dataset.sp);
    player.onstate=on=>{playBtn.textContent=on?'❚❚ Pause':'▶ Play'};
    player.ontime=x=>{scrub.value=Math.round(x*1000)};
    player.autoplay?player.play():player.onstate(false);
  }
  if(!d.open)d.showModal();
  start(tl);
}

/* ---------- flowing flow demos ----------
   A flow built here plays as one continuous movement: each move runs straight into the next with no stop
   at order and no blend pause, and the whole cycle repeats on the other lead side. Marks carry the step
   index (for highlighting the step list) and the lead side. */
function trimHold(kf){let e=kf.length;while(e>1&&!Object.keys(kf[e-1][1]).length)e--;return kf.slice(0,e)}
function flowChain(parts){               // parts: [kf, step index]; the first part keeps its start pose
  const out=[],marks=[];let end=0;
  parts.forEach(([kf,step],i)=>{
    let k=trimHold(kf);
    if(i){                                // run through the move's start pose without stopping: drop only its hold
      const hold=k.length>2&&!Object.keys(k[1][1]).length?k[1][0]-k[0][0]:0;
      k=[[k[0][0],Object.assign({},k[0][1],{pass:true})]].concat(k.slice(hold?2:1).map(([t,p])=>[t-hold,p]))}
    const off=i?end+0.3-k[0][0]:0;
    marks.push({t:i?end:0,step});
    k.forEach(([t,p])=>out.push([t+off,p]));
    end=out[out.length-1][0];
  });
  return {kf:out,marks,end};
}
function flowTL(sides,stepNames){       // sides: [[kf, step], ...] for the right lead; mirrored for the left
  const right=sides,left=sides.map(([kf,st])=>[mirrorKF(kf),st]);
  const c=flowChain(right.concat(left));
  c.kf.push([c.end+0.3,{}]);
  const tl=join([{kf:c.kf}]);
  tl.marks=c.marks.map((m,i)=>({t:m.t*TEMPO,step:m.step,side:i<right.length?'Right hand leads':'Left hand leads',
    label:stepNames[m.step]+(i<right.length?' (right hand)':' (left hand)')}));
  return tl;
}
const FLOW_TL={
  // Three-Club Mini Flow (Chris): arm cast, push straight into a mill, then a switch shield cast that hands
  // the club to the other hand; repeat with the new lead side.
  'club:three-club mini flow':()=>flowTL([[armCast(),0],[mill(),1],[switchShield(),2]],['Arm cast','Mill','Switch shield cast'])
};
const FLOW_TL2={
  // Club Foundations (Chris): one rep of each move on the same lead side, then the H2H clean switches the lead
  // and the whole sequence is mirrored. Built from a right lead (right hand on top, club on the right).
  'club:club foundations':()=>{
    const one=ssFlowRep(false);                                // one side swing rep
    const tp=mirrorKF(torchPressTwo()).slice(0,6);            // one torch press
    return flowTL([[one,0],[mirrorKF(twoArmCast()),1],[topSwap(shieldCast()),2],[tp,3],[lockSwing(h2hClean(),'B'),4]],
      ['Two-hand side swing','Two-hand arm cast','Two-hand shield cast','Two-hand torch press','H2H clean']);}
};
// one side swing rep for a flow, from order: lower the club in front, cast, low, up to the top, then to order
function ssFlowRep(one){
  const ss=lockSwing(sideSwingKF(one),one?'R':'B');
  const order=one?Object.assign({},C_ONE):Object.assign({},STAND,CB2,{gL:0,gR:7,G:[-7,124,22],D:[0,1,0],eL:[1,-1,-0.25],eR:[-1,-1,-0.25]});
  const dip=one?{G:[-12,108,32],D:norm([0,-0.25,1]),eR:[-1,-0.5,0],freeL:[21,87,3],pass:true}:{G:[-3,110,34],D:norm([0,-0.25,1]),eL:[1,-0.5,0],eR:[-1,-0.5,0],pass:true};
  const k=[[0,order],[0.25,{}],[0.6,dip],[0.95,Object.assign({},ss[0][1],{pass:true})]].concat(ss.slice(2,9).map(([t,p])=>[t+0.65,p]));
  const fin=one?Object.assign({},UPRIGHT,C_ORDER1,{pass:true}):Object.assign({},UPRIGHT,{G:[-7,124,22],D:[0,1,0],eL:[1,-1,-0.25],eR:[-1,-1,-0.25],pass:true});
  return k.concat([[2.95,fin],[3.15,{}]]);
}
Object.assign(FLOW_TL2,{
  // Single-Arm Foundations (Chris): the one-hand version of Club Foundations, one rep of each on the lead
  // (working) hand, then a switch 180 hands the club over and it is mirrored.
  'club:single-arm foundations':()=>flowTL([[ssFlowRep(true),0],[armCast(),1],[oneArmShield(),2],[torchPress(),3],[lockSwing(switch180(),'R'),4]],
    ['Single-arm side swing','Arm cast','One-arm shield cast','Torch press','Switch 180']),
  // Rotational Torch Press to Half Reverse Mill (Chris): lead side rotational torch press, half reverse mill,
  // then a switch 180 hands the club over; mirrored.
  // Lunge Cast & Flag (Chris): reverse lunge arm cast, forward lunge flag press, then a switch shield cast hands
  // the club over; mirrored. One hand.
  'club:lunge cast & flag':()=>flowTL([[lungeArmCast(false),0],[lungeFlagPress(false),1],[switchShield(),2]],
    ['Reverse lunge arm cast','Forward lunge flag press','Switch shield cast']),
  // Two-Hand Lunge Cast & Flag (Chris): the beginner, two-hand version; the H2H clean is the switch. Built
  // from a right lead (right hand on top, right leg steps).
  'club:two-hand lunge cast & flag':()=>flowTL([[mirrorKF(lungeArmCast(true)),0],[mirrorKF(lungeFlagPress(true)),1],[lockSwing(h2hClean(),'B'),2]],
    ['Two-hand reverse lunge arm cast','Two-hand forward lunge flag press','H2H clean']),
  'club:rotational torch press to half reverse mill':()=>flowTL([[rotTorchPress(),0],[halfRevMillFront(),1],[lockSwing(switch180(),'R'),2]],
    ['Rotational torch press','Half reverse mill','Switch 180'])
});
Object.assign(FLOW_TL,FLOW_TL2);

/* ---------- flowing kettlebell flows (Chris) ----------
   Parts are [kf, step, side]; side 'R' or 'L' labels the working hand, null for two-hand flows with no
   lead side. Each part starts where the one before it ended. */
function flowTLs(parts,stepNames,labels){
  const c=flowChain(parts.map(([kf,st])=>[kf,st]));
  c.kf.push([c.end+0.3,{}]);
  const tl=join([{kf:c.kf}]);
  const {side,swap}=labels||{side:{R:' (right hand)',L:' (left hand)'},swap:{R:' (right hand to left)',L:' (left hand to right)'}};
  tl.marks=c.marks.map((m,i)=>{const sd=parts[i][2],nm=stepNames[m.step];return {t:m.t*TEMPO,step:m.step,side:sd==='R'?(labels?'Right hand leads':'Right hand'):sd==='L'?(labels?'Left hand leads':'Left hand'):'',
    label:nm+((/switch/i.test(nm)?swap:side)[sd]||'')}});
  return tl;
}
// one-hand flows: the right-hand parts, then the same mirrored for the left. The intro (bell from the floor
// to the hike) leads into the first part and the outro (park it again) follows the last.
function kbSidedFlow(parts,names,intro,outro){
  const R=parts.map(([kf,st])=>[kf,st,'R']),L=parts.map(([kf,st])=>[mirrorKF(kf),st,'L']);
  const all=R.concat(L);
  if(intro){const k=all[0][0],d=endOf(intro);all[0]=[intro.concat(k.slice(1).map(([t,p])=>[t+d,p])),all[0][1],'R']}
  if(outro){const last=all[all.length-1],k=trimHold(last[0]),e=endOf(k);all[all.length-1]=[k.concat(outro.map(([t,p])=>[t+e,p])),last[1],'L']}
  return flowTLs(all,names);
}
// floor to hike, and hike back to the floor (bell parked 12-18 inches ahead)
const KB_INTRO=()=>[[0,standFree(FLOOR_AHEAD)],[0.35,{}],[1.1,reachFree(FLOOR_AHEAD)],[1.35,setOne(FLOOR_AHEAD)],[1.55,{}],[2.0,HIKE_R]];
const KB_OUTRO=()=>[[0.45,setOne(FLOOR_AHEAD)],[0.65,{}],[0.85,reachFree(FLOOR_AHEAD)],[1.6,standFree(FLOOR_AHEAD)],[1.85,{}]];
// pieces, all for the right hand
const kfSwing1=()=>[[0,HIKE_R],[0.27,SWPASS_R],[0.55,SWTOP_R],[0.82,SWPASS_R],[1.1,HIKE_R]];
const kfClean1=()=>[[0,HIKE_R]].concat(cleanUp(0));
const KB_FIST={freeL:add(shoulderOf(UP_KB,'L'),[54,-2,4]),eL:[0,-1,0]};
const kfPress1=()=>[[0,Object.assign({},RACK_R,KB_FIST)]].concat(pressRep(0.3,KB_FIST));
const kfFrontSquat1=()=>{const arm=Object.assign({},RACK_R,{freeL:add(shoulderOf(UP_KB,'L'),[54,-1,4]),eL:[0,-1,0]});
  const top=Object.assign({},arm,{feet:KFEET,turn:4,kneeOut:0.45,roll:3});
  const bottom=carry(Object.assign({},UP_KB,{P:[1,48,-12],pitch:8,roll:5,feet:KFEET,turn:4,kneeOut:0.6}),arm);
  return [[0,top],[0.95,bottom],[1.2,{}],[2.0,Object.assign({},top)]]};
// hand-to-hand swing switch: up with the right hand, change hands at the top, down with the left
const kfSwitchUp=t=>[[t+0.27,SWPASS_R],[t+0.55,SWTOP_R],[t+0.7,SWITCH_TOP],[t+0.98,mirror(SWPASS_R)],[t+1.25,mirror(HIKE_R)]];
// from the rack: drop into the swing, then the switch
const kfRackSwitch=()=>[[0,Object.assign({},RACK_R)],[0.3,PINNED_R],[0.6,HIKE_R]].concat(kfSwitchUp(0.6));
// from overhead: drop straight into the swing (as after a snatch), then the switch
const kfOverheadSwitch=()=>[[0,Object.assign({},LOCK_R)],[0.3,SN_OVER],[0.57,SWPASS_R],[0.85,HIKE_R]].concat(kfSwitchUp(0.85));
// from overhead: press back down to the rack, drop into the swing, then the switch
const kfPressDownSwitch=()=>[[0,Object.assign({},LOCK_R)],[0.45,Object.assign({},PRESS_MID_R)],[0.9,Object.assign({},RACK_R)],[1.15,{}],[1.45,PINNED_R],[1.75,HIKE_R]].concat(kfSwitchUp(1.75));
const kfSnatch1=()=>[[0,HIKE_R],[0.27,SWPASS_R],[0.48,SN_PULL],[0.7,Object.assign({},LOCK_R)]];
const kfCleanPress1=()=>kfClean1().concat([[1.35,Object.assign({},PRESS_MID_R)],[1.8,Object.assign({},LOCK_R)]]);
const kfOverheadHold=()=>[[0,Object.assign({},LOCK_R)],[1.0,Object.assign({},LOCK_R,{G:add(LOCK_R.G,[0,0.5,0])})]];

/* Halo flow (Chris): from the horn hold, alternating halos that finish each circle down at the hip opposite
   the side the bell came round to the front, pause, and reverse; a goblet squat, a thruster that finishes
   with the bell lowered behind the head, a skull crusher and a pullover back to the chest. */
const HF_FEET={feet:{L:[18,8,0],R:[-18,8,0]},turn:6};
const hfBody=p=>Object.assign({},p,HF_FEET,{kneeOut:p.kneeOut===undefined||p.kneeOut<0.45?0.45:p.kneeOut});
const hfHalo=deg=>hfBody(Object.assign({},UP_KB,{hR:-8,hL:8,hD:5,offL:0,offR:0},haloAt(deg)));
// bell at the hip, side +1 = left hip, -1 = right; still upside down by the horns, the chest turned toward it
const hfHip=sd=>hfBody(Object.assign({},UP_KB,{yaw:sd*22,hR:-8,hL:8,hD:5,offL:0,offR:0,G:[sd*20,92,20],D:norm([sd*0.25,1,0.15]),W:norm([1,-sd*0.25,0]),
  eL:[0.6,-0.6,-0.4],eR:[-0.6,-0.6,-0.4]}));
function hfHaloTo(dir,from){             // one halo in a direction (+1: right hand past the left ear), ending at the hip
  const k=[[0,from]];
  if(from.yaw)k.push([0.45,Object.assign(hfHalo(0),{pass:true})]);
  const t0=endOf(k);
  for(let i=1;i<=8;i++)k.push([t0+0.26*i,Object.assign(hfHalo(dir*45*i),{pass:true})]);
  const e=endOf(k);k.push([e+0.5,hfHip(dir)],[e+0.85,Object.assign({},hfHip(dir))]);
  return k;
}
function hfGobletSquat(){
  const top=carry(Object.assign({},UP_KB,HF_FEET,{kneeOut:0.45}),GOBLET_HOLD);
  const bottom=carry(Object.assign({},UP_KB,HF_FEET,{P:[0,47,-12],pitch:8,kneeOut:0.6}),GOBLET_HOLD);
  return [[0,hfHip(-1)],[0.5,Object.assign(hfHalo(0),{pass:true})],[0.85,top],[1.05,{}],[2.0,bottom],[2.25,{}]];
}
function hfThruster(){
  const bottom=carry(Object.assign({},UP_KB,HF_FEET,{P:[0,47,-12],pitch:8,kneeOut:0.6}),GOBLET_HOLD);
  const rise=Object.assign(carry(Object.assign({},UP_KB,HF_FEET,{P:[0,80,-5],pitch:4,kneeOut:0.5}),Object.assign({},GOBLET_HOLD,{G:[0,146,22]})),{pass:true});
  return [[0,bottom],[0.4,rise],[0.75,hfBody(HORN_UP)],[1.0,{}],[1.55,hfBody(HORN_BEHIND)],[1.75,{}]];
}
const hfSkull=()=>[[0,hfBody(HORN_BEHIND)],[0.55,hfBody(HORN_UP)],[0.8,{}],[1.35,hfBody(HORN_BEHIND)],[1.55,{}]];
const hfPullover=()=>[[0,hfBody(HORN_BEHIND)],[0.45,hfBody(HORN_OVER)],[0.9,hfBody(hornCurlAt(145))],[1.3,hfHalo(0)],[1.6,{}]];

Object.assign(FLOW_TL,{
  // Swing–Clean–Press–Squat (Chris): one rep of each with the right hand, a hand-to-hand swing switch, then
  // the same with the left; the bell never touches down
  'kb:swing–clean–press–squat':()=>kbSidedFlow([[kfSwing1(),0],[kfClean1(),1],[kfPress1(),2],[kfFrontSquat1(),3],[kfRackSwitch(),4]],
    ['One-arm swing','Clean','Press','Front squat','Hand-to-hand swing switch'],KB_INTRO(),KB_OUTRO()),
  'kb:halo flow':()=>flowTLs([[[[0,hfHalo(0)],[0.5,{}]].concat(hfHaloTo(1,hfHalo(0)).slice(1).map(([t,p])=>[t+0.5,p])),0,null],
    [hfHaloTo(-1,hfHip(1)),0,null],[hfGobletSquat(),1,null],[hfThruster(),2,null],[hfSkull(),3,null],[hfPullover(),4,null]],
    ['Alternating halo','Goblet squat','Thruster','Skull crusher','Pullover']),
  // Snatch–Windmill Chain (Chris): one rep of each into the next, a hand-to-hand swing switch, then the left
  'kb:snatch–windmill chain':()=>kbSidedFlow([[kfSnatch1(),0],[kfOverheadHold(),1],[windmillKF(1),2],[kfOverheadSwitch(),3]],
    ['Snatch','Overhead hold','Windmill','Hand-to-hand swing switch'],KB_INTRO(),KB_OUTRO()),
  // the easier chain: a clean and press gets the bell overhead instead of the snatch
  'kb:clean & press windmill chain':()=>kbSidedFlow([[kfCleanPress1(),0],[kfOverheadHold(),1],[windmillKF(1),2],[kfPressDownSwitch(),3]],
    ['Clean & press','Overhead hold','Windmill','Hand-to-hand swing switch'],KB_INTRO(),KB_OUTRO())
});

/* ---------- flowing mace flows (Chris) ----------
   Parts are built for one lead hand (the top hand) and mirrored for the other. A prayer switch in order
   changes the top hand; every move starts where the one before it ended. */
const MACE_LBL={side:{R:' (right lead)',L:' (left lead)'},swap:{R:' (right lead to left)',L:' (left lead to right)'}};
// first: 'L' or 'R', the lead of the parts as written; steps2: step indexes for the mirrored half (default same)
// A part changes the lead when its step is a switch, or when it is flagged (third element true); the labels
// follow the lead hand through the cycle.
function maceFlow(parts,names,first,steps2){
  const other=first==='L'?'R':'L';
  const A=parts.map(([kf,st,f])=>[kf,st,f]),B=parts.map(([kf,st,f],i)=>[mirrorKF(kf),steps2?steps2[i]:st,f]);
  let lead=first;const out=[],flip=[];
  for(const [kf,st,f] of A.concat(B)){const sw=f||/switch/i.test(names[st]);out.push([kf,st,lead]);flip.push(sw&&/switch/i.test(names[st]));if(sw)lead=lead==='L'?'R':'L'}
  void other;
  const tl=flowTLs(out,names,MACE_LBL);
  // a flagged part that is not itself a switch step is labelled with the lead it hands over to
  tl.marks.forEach((m,i)=>{const f=A.concat(B)[i][2];if(f&&!flip[i]){const nl=out[i][2]==='L'?'R':'L';m.label=names[m.step]+MACE_LBL.side[nl];m.side=nl==='R'?'Right hand leads':'Left hand leads'}});
  return tl;
}
// prayer switch between moves (Chris): from order the mace comes down to a horizontal hold, the lead hand
// shifting up to the head as it goes, head out to the lead side; prayer switch at the center to horizontal on
// the other side, then flow into the next move. Left lead to right lead here.
function prayerOrder(){
  const H=handSwitches('parts'),side=H.at(0,1);
  const into=Object.assign({},side,{G:add(side.G,[6,-6,2]),D:norm([0.7,0.7,0]),gL:40,pass:true});   // tipping over, hand sliding up
  const out=H.at(0,-1),rise=Object.assign({},out,{G:add(out.G,[-6,-6,2]),D:norm([-0.7,0.7,0]),gR:40,pass:true});
  return [[0,STAND],[0.35,into],[0.7,side],[0.85,{}]].concat(H.toCenter(1,0.85).slice(1),H.fromCenter(-1,1.45).slice(1),
    [[2.2,{}],[2.55,rise]]);
}
// from order (left on top): the bottom (right) hand lets go and takes a high overhand hold up near the head,
// then as the new lead it carries the head in a high arc over to the right and down behind into the row position
function highGrabToRow(){
  const up=wide([0,0,0],[0,1,0]);void up;
  const P=Object.assign({},STAND);
  const let_=Object.assign({},P,{offR:1,freeR:[-22,120,20]});
  const grab=Object.assign({},P,{offR:0,gR:70,eR:[-1,0.2,0.2]});
  const arc={G:[4,118,26],D:norm([-0.7,0.6,-0.35]),choke:6,gL:0,gR:70,eL:[1,-0.8,0],eR:[-0.6,0.6,0.3],pass:true};
  const arc2={G:[2,112,30],D:norm([-0.55,-0.1,-0.85]),choke:6,gL:0,gR:72,yaw:-10,twist:16,pass:true};
  const st=uppercut('parts').st;
  return [[0,P],[0.3,let_],[0.55,grab],[0.7,{}],[1.1,arc],[1.45,arc2],[1.8,st],[2.0,{}]];
}
// one uppercut from the row position (right lead) back to the row position
function uppercutRep(){const u=uppercut('parts');
  return [[0,u.st],[0.25,u.swing],[0.45,u.mid],[0.8,u.end],[1.0,{}],[1.35,u.back],[1.55,u.sw2],[1.75,Object.assign({},u.st)],[1.9,{}]]}
// one uppercut that comes back down in front, the lead (right) hand sliding down to the base on top as the
// mace comes back up into the order position, ready for a 360
function uppercutToFront(){const u=uppercut('parts');
  const down=Object.assign({},u.mid,{tR:0,fyR:0,twist:0,pass:true});
  return [[0,u.st],[0.25,u.swing],[0.45,u.mid],[0.8,u.end],[1.0,{}],[1.4,down],[1.85,Object.assign({},mirror(STAND),{twist:0})],[2.0,{}]]}
// archer: order -> high ready -> archer to the left -> prayer switch -> archer to the right (right hand leads)
function archerPair(){const A=archerHold('parts'),hr=HIGH_READY();
  const into=[[0,STAND],[0.6,hr],[0.9,{}],[1.9,A.at(0,1)],[2.9,{}]];
  const sw=[[0,A.at(0,1)]].concat(A.sw(0,1),A.back(0.6,-1),[[1.8,{}]]);
  return {into,sw,hold:[[0,A.at(0,-1)],[1.0,{}]]};
}
Object.assign(FLOW_TL,{
  // Foundation Flow (Chris): right lead first: 10-to-2 (one swing each way), one barbarian squat, reverse lunge
  // with the right leg, prayer switch; then the same with the left lead
  'mace:foundation flow':()=>maceFlow([[mirrorKF(tenToTwo()),0],[mirrorKF(barbarianSquat()),1],[mirrorKF(reverseLunge('L')),2],[mirrorKF(prayerOrder()),3]],
    ['10-to-2','Barbarian squat','Reverse lunge','Prayer switch'],'R'),
  // Gravedigger Flow (Chris): gravedigger left, prayer switch, gravedigger right, one front squat, one offset
  // press; then mirrored, starting with the gravedigger right as the hands have already switched
  'mace:gravedigger flow':()=>maceFlow([[gravedigger(1),0],[prayerOrder(),1],[mirrorKF(gravedigger(1)),2],[mirrorKF(frontSquat()),3],[mirrorKF(offsetPressKF(1)),4]],
    ['Gravedigger left','Prayer switch','Gravedigger right','Mace front squat','Offset press'],'L',[2,1,0,3,4]),
  // Squat · Lunge · 360 (Chris): barbarian squat, lead-leg reverse lunge, 360, prayer switch; then mirrored
  'mace:squat · lunge · 360':()=>maceFlow([[barbarianSquat(),0],[reverseLunge('L'),1],[threeSixty(),2],[prayerOrder(),3]],
    ['Barbarian squat','Reverse lunge','360','Prayer switch'],'L'),
  // 360 Uppercut Flow (Chris): 360 into a squat; the support hand lets go and takes a high overhand hold, and
  // as the new lead carries the head in a high arc into the row position; one uppercut, brought down in front
  // as the lead hand slides down and regrips for the 360 on the other side
  'mace:360 uppercut flow':()=>maceFlow([[threeSixty(),0],[frontSquat(),1],[highGrabToRow(),2],[uppercutToFront(),3]],
    ['360','Squat','Switch hands: high grab into the row position','Uppercut'],'L'),
  // Curl & Step Flow (Chris): a front lunge on each leg, two ballistic curl 360s, then the lateral lunge (one
  // to each side with the prayer switch); mirrored
  'mace:curl & step flow':()=>maceFlow([[frontLunge(),0],[curl(false),1],[lateralLungeKF(),2]],
    ['Front lunge','Ballistic curl 360','Lateral lunge (prayer switch)'],'L'),
  // Warrior Flow (Chris): reverse lunge on each leg, archer hold, prayer switch, archer hold on the other side,
  // 360, the high grab into the row position, uppercut, sword switch, uppercut, then the lead hand brings the
  // mace back up to order; mirrored
  'mace:warrior flow':()=>{const A=archerPair(),u=uppercut('parts');
    const toOrder=[[0,A.hold[0][1]],[0.6,mirror(HIGH_READY())],[0.9,{}],[1.5,Object.assign({},mirror(STAND))],[1.65,{}]];
    const upR=uppercutRep(),upL=mirrorKF(upR);
    const sword=swordSwitch(mirror(u.st));
    const home=[[0,Object.assign({},u.st)],[0.55,Object.assign({},mirror(STAND),{twist:0,yaw:0,hipYaw:0,pitch:0})],[0.75,{}]];
    return maceFlow([[reverseLunge('L'),0],[reverseLunge('R'),0],[A.into,1],[A.sw,2],[A.hold.concat(toOrder.slice(1).map(([t,p])=>[t+1.0,p])),1],
      [mirrorKF(threeSixty()),3],[mirrorKF(highGrabToRow()),4,true],[upL,4],[sword,5],[upR,4],[home,4]],
      ['Reverse lunge','Archer hold','Prayer switch','360','Uppercut','Sword switch'],'L');}
});
Object.assign(FLOW_TL,BW_FLOWS);     // bodyweight flows (bodyweight section)
const flowTLFor=flow=>{const f=FLOW_TL[(flow.eq||'club')+':'+String(flow.name).toLowerCase()];return f?f():null};

window.Demos={
  has:(name,eq)=>!!key(name,eq),
  hasFlow:flow=>!!(flowTLFor(flow)||flowKeys(flow)),
  open(name,eq){const k=key(name,eq);if(!k)return false;const mv=MOVES[k];ctxNow={name,eq};
    const vars=mv.alt?[{label:mv.label,tl:join([mv])},{label:MOVES[mv.alt].label,tl:join([MOVES[mv.alt]])}]:null;
    // a move with phases shows them as numbered steps that light up as the demo reaches each one
    // a phase can come round again (later reps): its fourth item lists the other times, which light up the same step
    if(mv.phases){const tl=join([mv]),mk=[];mv.phases.forEach(([t,label,cue,again],ph)=>[t].concat(again||[]).forEach(x=>mk.push({t:x*TEMPO,label,cue,ph})));
      tl.marks=mk.sort((a,b)=>a.t-b.t);
      show(String(name).replace(/\s*[×x]\s*\d.*$/,''),'Move demo',tl,mv.phases.map(p=>p[1]));return true}
    show(String(name).replace(/\s*[×x]\s*\d.*$/,''),'Move demo',join([mv]),null,vars);return true},
  openFlow(flow){ctxNow={flow};const ft=flowTLFor(flow);if(ft){show(flow.name,'Flow demo',ft,ft.marks.map(m=>m.label));return true}
    const ks=flowKeys(flow);if(!ks)return false;
    show(flow.name,'Flow demo',join(ks.map(k=>MOVES[k[0]]),ks.map(k=>k[1])),ks.map(k=>k[1]));return true},
  // for previews and tests
  _Player:Player,_join:join,_flowTL:flowTLFor,_MOVES:MOVES,_key:key,_poseAt:poseAt,_skeleton:skeleton,_onBody:onBody,_STAND:STAND,_shaft:shaft,_norm:norm,_scene:scene,_CAM:CAM,_mirror:mirror,_mirrorKF:mirrorKF,_chain:chain,_torsoFrame:torsoFrame,_RACK_R:RACK_R,_LOCK_R:LOCK_R,_PRESS_MID_R:PRESS_MID_R,_UP_KB:UP_KB
};
})();
