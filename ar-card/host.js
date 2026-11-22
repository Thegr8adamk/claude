import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

/* ================= helpers ================= */
export function makeEnv(renderer){
  const pm=new THREE.PMREMGenerator(renderer);
  const tex=pm.fromScene(new RoomEnvironment(),0.04).texture;
  pm.dispose();
  return tex;
}
const LIGHT=new THREE.Color('#fbe6a6'), MID=new THREE.Color('#e4b957'), DARK=new THREE.Color('#a87a22');
function gradientColors(geo,fn){
  const p=geo.attributes.position, col=new Float32Array(p.count*3), c=new THREE.Color();
  for(let i=0;i<p.count;i++){
    const t=THREE.MathUtils.clamp(fn(p.getX(i),p.getY(i),p.getZ(i)),0,1);
    if(t<0.5) c.copy(LIGHT).lerp(MID,t*2); else c.copy(MID).lerp(DARK,(t-0.5)*2);
    col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b;
  }
  geo.setAttribute('color',new THREE.BufferAttribute(col,3));
  return geo;
}
function metal(color,rough=0.28,metalness=0.85,extra={}){
  return new THREE.MeshStandardMaterial(Object.assign({color,roughness:rough,metalness,envMapIntensity:1.15},extra));
}

/* faceted "pillow" star, like the logo: ridge down every arm, light left / dark right */
function starGeometry(){
  const R=1, zc=0.34, e=0.09, pts=[];
  for(let k=0;k<5;k++){
    const a=Math.PI/2+k*2*Math.PI/5, ai=a+Math.PI/5;
    // rounded tip: 3 points
    pts.push([0.9*R*Math.cos(a-0.085),0.9*R*Math.sin(a-0.085)]);
    pts.push([R*Math.cos(a),R*Math.sin(a)]);
    pts.push([0.9*R*Math.cos(a+0.085),0.9*R*Math.sin(a+0.085)]);
    pts.push([0.52*R*Math.cos(ai),0.52*R*Math.sin(ai)]);
  }
  const P=[]; const n=pts.length;
  const tri=(a,b,c)=>P.push(...a,...b,...c);
  for(let i=0;i<n;i++){
    const p=pts[i], q=pts[(i+1)%n];
    tri([0,0,zc],[p[0],p[1],e],[q[0],q[1],e]);                 // front
    tri([0,0,-zc],[q[0],q[1],-e],[p[0],p[1],-e]);              // back
    tri([p[0],p[1],e],[p[0],p[1],-e],[q[0],q[1],-e]);          // side
    tri([p[0],p[1],e],[q[0],q[1],-e],[q[0],q[1],e]);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
  g.computeVertexNormals();
  return gradientColors(g,(x,y)=>0.5+(x-0.35*y)*0.42);
}
function chamferRect(w,h,c){
  const s=new THREE.Shape(), x=w/2, y=h/2;
  s.moveTo(-x+c,-y); s.lineTo(x-c,-y); s.lineTo(x,-y+c); s.lineTo(x,y-c); s.lineTo(x-c,y); s.lineTo(-x+c,y); s.lineTo(-x,y-c); s.lineTo(-x,-y+c); s.closePath();
  return s;
}

/* ================= the host ================= */
export function buildHost(variant='a'){
  const root=new THREE.Group();
  const body=new THREE.Group(); root.add(body);
  const parts={root,body,variant};

  // star
  const star=new THREE.Mesh(starGeometry(),metal(0xffffff,0.3,0.8,{vertexColors:true,flatShading:true}));
  body.add(star); parts.star=star;

  // microphone (the "mouth")
  const mic=new THREE.Group(); mic.position.set(0,-0.04,0.27); mic.scale.setScalar(1.3); mic.userData.s=1.3; body.add(mic); parts.mic=mic;
  const micGold=metal('#d9a93f',0.32,0.85);
  const head=new THREE.Mesh(new THREE.CapsuleGeometry(0.2,0.2,12,32),micGold); mic.add(head); parts.head=head;
  const slotMat=new THREE.MeshStandardMaterial({color:'#3b2d1d',roughness:0.7,emissive:'#ff9a1a',emissiveIntensity:0});
  parts.slotMat=slotMat; parts.slots=[];
  for(const sx of [-1,1]) for(let k=0;k<4;k++){
    const d=new THREE.Mesh(new THREE.CapsuleGeometry(0.014,0.07,4,10),slotMat);
    d.rotation.z=Math.PI/2;
    const x=sx*0.085; d.position.set(x,0.17-k*0.095,Math.sqrt(0.2*0.2-x*x)-0.004);
    head.add(d); parts.slots.push(d);
  }
  const holder=new THREE.Mesh(new THREE.TorusGeometry(0.285,0.024,12,56,Math.PI),micGold);
  holder.rotation.z=Math.PI; holder.position.y=0.04; mic.add(holder);
  for(const sx of[-1,1]){ const cap=new THREE.Mesh(new THREE.SphereGeometry(0.03,16,12),micGold); cap.position.set(sx*0.285,0.04,0); mic.add(cap); }
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(0.03,0.03,0.4,16),micGold); stem.position.y=-0.41; mic.add(stem);
  const base=new THREE.Mesh(new THREE.SphereGeometry(1,28,16),micGold); base.scale.set(0.2,0.05,0.2); base.position.y=-0.63; mic.add(base);

  // headphones
  const phones=new THREE.Group(); phones.position.set(0,0.0,0.02); body.add(phones); parts.phones=phones;
  const bandGeo=gradientColors(new THREE.TorusGeometry(1.1,0.1,18,80,Math.PI),(x)=>0.5-x*0.45);
  const hpMat=metal(0xffffff,0.3,0.8,{vertexColors:true,emissive:'#ffb43a',emissiveIntensity:0});
  const band=new THREE.Mesh(bandGeo,hpMat); band.scale.set(1,1.2,1.8); phones.add(band);
  parts.hpMat=hpMat; parts.cups=[];
  for(const sx of[-1,1]){
    const g=new THREE.ExtrudeGeometry(chamferRect(0.3,0.78,0.1),{depth:0.34,bevelEnabled:true,bevelThickness:0.035,bevelSize:0.035,bevelSegments:3});
    g.translate(0,0,-0.17);
    const cupMat=metal(sx<0?'#f1d17c':'#c79a38',0.3,0.82,{emissive:'#ffb43a',emissiveIntensity:0});
    const cup=new THREE.Mesh(g,cupMat); cup.position.set(sx*1.1,-0.0,0.02); phones.add(cup); parts.cups.push(cup);
  }

  // version B: cartoon face, arms and shoes
  parts.arms=[]; parts.shoes=[]; parts.eyes=[]; parts.brows=[];
  if(variant==='b'){
    const white=new THREE.MeshStandardMaterial({color:'#ffffff',roughness:0.35});
    const black=new THREE.MeshStandardMaterial({color:'#15151b',roughness:0.4});
    for(const sx of[-1,1]){
      const eye=new THREE.Group(); eye.position.set(sx*0.105,0.6,0.2); body.add(eye);
      const ball=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),white); ball.scale.set(0.09,0.115,0.045); eye.add(ball);
      const pupil=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),black); pupil.scale.set(0.045,0.06,0.022); pupil.position.set(0,-0.012,0.04); eye.add(pupil);
      const hi=new THREE.Mesh(new THREE.SphereGeometry(1,8,8),white); hi.scale.setScalar(0.011); hi.position.set(0.014,0.018,0.062); eye.add(hi);
      parts.eyes.push(eye);
      const brow=new THREE.Mesh(new THREE.CapsuleGeometry(0.014,0.07,4,8),black); brow.rotation.z=Math.PI/2+sx*0.18; brow.position.set(sx*0.105,0.72,0.17); body.add(brow); parts.brows.push(brow);
    }
    const armMat=metal('#e4b957',0.32,0.8);
    for(const sx of[-1,1]){
      const pivot=new THREE.Group(); pivot.position.set(sx*0.42,-0.1,0.16); body.add(pivot);
      const L=0.5;
      const arm=new THREE.Mesh(new THREE.CapsuleGeometry(0.05,L,8,16),armMat); arm.rotation.z=-sx*Math.PI/2; arm.position.x=sx*L/2; pivot.add(arm);
      const hand=new THREE.Mesh(new THREE.SphereGeometry(0.1,22,16),white); hand.position.x=sx*(L+0.07); pivot.add(hand);
      parts.arms.push({pivot,sx});
    }
    const shoeMat=new THREE.MeshStandardMaterial({color:'#f6f6f6',roughness:0.45});
    const sole=new THREE.MeshStandardMaterial({color:'#2a2a33',roughness:0.6});
    for(const sx of[-1,1]){
      const g=new THREE.Group(); g.position.set(sx*0.57,-0.9,0.08); body.add(g);
      const sh=new THREE.Mesh(new THREE.SphereGeometry(1,20,14),shoeMat); sh.scale.set(0.15,0.075,0.2); sh.position.set(sx*0.02,0,0.06); g.add(sh);
      const so=new THREE.Mesh(new THREE.SphereGeometry(1,20,10),sole); so.scale.set(0.155,0.03,0.205); so.position.set(sx*0.02,-0.05,0.06); g.add(so);
      const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,0.14,12),metal('#e4b957',0.32,0.8)); leg.position.set(sx*0.57,-0.82,0.08); body.add(leg);
      parts.shoes.push({g,sx,y:-0.9});
    }
  }

  // lights stay with the scene, fireworks live in root
  parts.fx=new THREE.Group(); parts.fx.position.z=-1.0; root.add(parts.fx);
  return parts;
}

/* ====== Blender eyes + headphones (star_extras.glb) ====== */
export function attachExtras(h,url){
  return new Promise((res)=>{
    new GLTFLoader().load(url,(g)=>{
      const find=n=>{let f=null;g.scene.traverse(o=>{if(o.name===n)f=o;});return f;};
      const ph=find('Phones'), eL=find('EyeL'), eR=find('EyeR');
      if(ph){
        while(h.phones.children.length) h.phones.remove(h.phones.children[0]);
        h.phones.position.set(0,0,0.02); h.phones.add(ph); h.cups=[]; h.hpMat={emissiveIntensity:0};
        h.glow=[];
        ph.traverse(o=>{ if(o.isMesh&&o.material&&/HP_Gold/.test(o.material.name)){ o.material.emissive=new THREE.Color('#ffb43a'); o.material.envMapIntensity=1.2; h.glow.push(o.material);} });
      }
      h.eyes=[]; h.eyeBase=[];
      for(const e of [eL,eR]) if(e){ h.body.add(e); h.eyes.push(e); h.eyeBase.push(e.position.clone()); }
      res(h);
    },undefined,()=>res(h));
  });
}

/* ================= animation ================= */
// mode: 'idle' | 'talk' | 'celebrate'
export function animateHost(h,t,level,mode,phase=0){
  const talk=mode==='talk', cel=mode==='celebrate';
  const e=talk?1:(cel?1.4:0.3);
  const beat=t*(talk?5.2:(cel?6.5:1.8))+phase;
  h.body.position.y=Math.abs(Math.sin(beat))*0.11*e+Math.sin(t*1.5+phase)*0.035;
  h.body.rotation.z=Math.sin(beat)*0.13*e;
  h.body.rotation.y=Math.sin(t*(talk?2.6:1.6)+phase)*(talk||cel?0.28:0.12);
  h.body.rotation.x=Math.sin(beat*0.5)*0.04*e;
  h.phones.rotation.z=Math.sin(t*10+phase)*0.04*e*(talk?1:0.3);
  const L=level;
  h.mic.scale.setScalar(h.mic.userData.s*(1+L*0.22));
  h.head.scale.set(1+L*0.08,1+L*0.2,1+L*0.08);
  h.slotMat.emissiveIntensity=L*2.2;
  h.hpMat.emissiveIntensity=L*0.45;
  h.cups.forEach(c=>c.material.emissiveIntensity=L*0.5);
  h.slots.forEach((s,i)=>s.scale.x=1+L*0.9*Math.abs(Math.sin(t*22+i*1.3)));
  if(h.glow) h.glow.forEach(m=>m.emissiveIntensity=L*0.35);
  if(h.eyeBase){
    const blink=(Math.sin(t*0.9+phase)>0.985)?0.12:1;
    h.eyes.forEach((ey,i)=>{ ey.scale.set(1.25,1.25*blink,1.25); ey.position.x=h.eyeBase[i].x+Math.sin(t*1.3+phase)*0.012; ey.position.y=h.eyeBase[i].y+L*0.015; });
  }
  if(h.variant==='b'){
    h.arms.forEach(a=>{
      const act=talk||cel;
      const th=act?(0.65+Math.sin(beat+(a.sx>0?0:Math.PI))*0.55):(-0.35+Math.sin(t*1.6)*0.08);
      a.pivot.rotation.z=a.sx*th;
    });
    h.shoes.forEach((s,i)=>{ s.g.position.y=s.y+Math.max(0,Math.sin(beat+(i?Math.PI:0)))*0.1*e; });
    const blink=(Math.sin(t*0.9+phase)>0.985)?0.12:1;
    h.eyes.forEach(ey=>ey.scale.y=blink);
    h.brows.forEach((b,i)=>b.position.y=0.72+L*0.04);
  }
}

/* ================= fireworks ================= */
const COLORS=['#ffd34d','#ffffff','#ff5a5a','#5ac8ff','#b07bff','#6bff9d','#ff8fd0'];
export class Fireworks{
  constructor(group){this.group=group;this.list=[];this.on=false;this.t=0;this.total=0;this.dur=9;this.yBase=0.2;this.yRange=1.8;}
  start(dur=9){this.on=true;this.t=0;this.total=0;this.dur=dur;}
  stop(){this.on=false;}
  burst(spread=2.4){
    const n=150,g=new THREE.BufferGeometry(),p=new Float32Array(n*3),col=new Float32Array(n*3),v=[];
    const cx=(Math.random()*2-1)*spread,cy=this.yBase+Math.random()*this.yRange,cz=(Math.random()-0.5)*0.6;
    const a=new THREE.Color(COLORS[Math.floor(Math.random()*COLORS.length)]),b=new THREE.Color(COLORS[Math.floor(Math.random()*COLORS.length)]);
    for(let i=0;i<n;i++){
      const th=Math.random()*Math.PI*2,ph=Math.acos(2*Math.random()-1),sp=0.6+Math.random()*1.1;
      v.push(new THREE.Vector3(Math.sin(ph)*Math.cos(th),Math.sin(ph)*Math.sin(th),Math.cos(ph)*0.5).multiplyScalar(sp));
      p[i*3]=cx;p[i*3+1]=cy;p[i*3+2]=cz;
      const c=Math.random()<0.7?a:b;col[i*3]=c.r;col[i*3+1]=c.g;col[i*3+2]=c.b;
    }
    g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));
    const m=new THREE.PointsMaterial({size:0.1,vertexColors:true,transparent:true,opacity:1,blending:THREE.AdditiveBlending,depthWrite:false});
    const pts=new THREE.Points(g,m);pts.frustumCulled=false;this.group.add(pts);this.list.push({pts,v,age:0,life:1.9});
  }
  update(dt,spread){
    if(this.on){
      this.t-=dt;this.total+=dt;
      if(this.t<=0){this.burst(spread);if(Math.random()<0.55)this.burst(spread);this.t=0.26+Math.random()*0.3;}
      if(this.total>this.dur)this.on=false;
    }
    for(let i=this.list.length-1;i>=0;i--){
      const b=this.list[i];b.age+=dt;const pa=b.pts.geometry.attributes.position;
      for(let k=0;k<b.v.length;k++){
        b.v[k].y-=0.9*dt;b.v[k].multiplyScalar(1-0.9*dt);
        pa.array[k*3]+=b.v[k].x*dt;pa.array[k*3+1]+=b.v[k].y*dt;pa.array[k*3+2]+=b.v[k].z*dt;
      }
      pa.needsUpdate=true;b.pts.material.opacity=Math.max(0,1-b.age/b.life);
      if(b.age>=b.life){this.group.remove(b.pts);b.pts.geometry.dispose();b.pts.material.dispose();this.list.splice(i,1);}
    }
  }
}

/* ================= scene lights ================= */
export function addLights(scene){
  scene.add(new THREE.AmbientLight(0xffffff,0.5));
  const d=new THREE.DirectionalLight(0xfff2d0,2.4); d.position.set(-2,3,4); scene.add(d);
  const r=new THREE.DirectionalLight(0xaec8ff,0.9); r.position.set(3,0.5,-2); scene.add(r);
}

/* ================= captions ================= */
export const LINES=[
 "Heyyy, what's up, friend! Welcome to Starr Studio HQ!",
 "Every story is a star!",
 "We use AI to make big, bold entertainment!",
 "Games you can play on your phone!",
 "Audiobooks and audio plays with real voices!",
 "Vertical short series made for your screen!",
 "And AI books, comics, and card games!",
 "Need something for YOUR business? We can do that too!",
 "Custom games, voice-overs, story videos, and smart AI tools.",
 "We work fast, and we keep the price fair!",
 "This studio is run by two creators, Adam Kennedy and Jarrod Compton!",
 "Check out our portfolio with the link on this card!",
 "Then send Adam or Jarrod a message, and let's make something amazing!",
 "Starr Studio HQ. Every story, a star!"
];
const TOTAL=LINES.reduce((a,l)=>a+l.length,0);
export function captionAt(t,dur){
  if(!dur) return '';
  let acc=0;
  for(const l of LINES){ acc+=l.length/TOTAL*dur; if(t<=acc) return l; }
  return LINES[LINES.length-1];
}

/* ================= audio level ================= */
export class VoiceMeter{
  constructor(audioEl){this.el=audioEl;this.analyser=null;this.level=0;}
  setup(){
    if(this.analyser) return;
    try{
      const ctx=new (window.AudioContext||window.webkitAudioContext)();
      const src=ctx.createMediaElementSource(this.el);
      this.analyser=ctx.createAnalyser();this.analyser.fftSize=256;
      src.connect(this.analyser);this.analyser.connect(ctx.destination);
      this.ctx=ctx;this.data=new Uint8Array(this.analyser.frequencyBinCount);
    }catch(e){this.analyser=null;}
  }
  resume(){ if(this.ctx&&this.ctx.state==='suspended') this.ctx.resume(); }
  update(dt,speaking,t){
    let target=0;
    if(speaking){
      if(this.analyser){this.analyser.getByteFrequencyData(this.data);let s=0;for(let i=2;i<40;i++)s+=this.data[i];target=Math.min(1,s/(38*140));}
      else target=0.5+0.5*Math.sin(t*14);
    }
    this.level+=(target-this.level)*Math.min(1,dt*18);
    return this.level;
  }
}
