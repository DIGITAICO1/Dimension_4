"use strict";
const $=id=>document.getElementById(id);
const SAVE="dimension4.save",OPTS="dimension4.options";
const store={get(k){try{return JSON.parse(localStorage.getItem(k));}catch{return null;}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true;}catch{return false;}}};
const DEFAULT_KEYS={forward:"KeyW",back:"KeyS",left:"KeyA",right:"KeyD",jump:"Space",sneak:"ShiftLeft",sprint:"ControlLeft",inventory:"KeyE",view:"F5"};
const KEY_LABELS={forward:"Walk Forward",back:"Walk Back",left:"Strafe Left",right:"Strafe Right",jump:"Jump",sneak:"Sneak",sprint:"Sprint",inventory:"Inventory",view:"Change View"};
const saved=store.get(OPTS)||{};
const opts={sens:saved.sens||5,dist:saved.dist||4,keys:{...DEFAULT_KEYS,...saved.keys}};

const atlas=makeAtlas(),R=new Renderer($("game"),atlas);
const icons=BLOCKS.map(b=>{if(!b)return"";const c=document.createElement("canvas");c.width=c.height=16;
  c.getContext("2d").drawImage(atlas,(b.side%ATLAS_N)*16,Math.floor(b.side/ATLAS_N)*16,16,16,0,0,16,16);return c.toDataURL();});

let world,player,inv,selected=0,held=null,state="menu",playing=false,view=0,walkTime=0,rebinding=null;
let breaking=null,mouse={left:false,right:false},placeTimer=0,lastForward=0,doubleSprint=false,saveTimer=0;
const down={};

/* ---------- world and saving ---------- */
function hashSeed(s){if(!s)return(Math.random()*4294967296)>>>0;let h=2166136261;for(const ch of s)h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;}
function startWorld(data){
  if(world)for(const c of world.chunks.values())R.free(c.mesh);
  world=new World(data.seed,data.changes||{});
  inv=data.inv||Array(36).fill(null);selected=data.selected||0;held=null;
  if(data.player)player=data.player;
  else{let x=0,z=0;while((world.height(x,z)<=SEA+1||!/Plains|Forest/.test(world.biome(x,z)))&&x<8000)x+=8;
    let y=CH-1;while(y>0&&!solid(world.get(x,y,z)))y--;
    player={x:x+.5,y:y+1.01,z:z+.5,vy:0,yaw:0,pitch:-.2};}
  playing=true;drawSlots();
}
function save(){if(!playing)return;
  const all=inv.map(s=>s&&{...s});
  if(held){const i=all.findIndex(s=>!s);if(i>=0)all[i]={...held};}
  store.set(SAVE,{seed:world.seed,changes:world.changes,player,inv:all,selected});}

/* ---------- screens ---------- */
let settingsFrom="menu";
function show(s){
  state=s;
  for(const id of["menu","pause","settings","inventory"])$(id).hidden=id!==s;
  $("hud").hidden=!playing||s==="menu"||s==="settings";
  $("cursor").hidden=s!=="inventory"||!held;
  if(s!=="play"){mouse.left=mouse.right=false;for(const k in down)delete down[k];doubleSprint=false;
    if(document.pointerLockElement)document.exitPointerLock();}
  $("continue").disabled=!store.get(SAVE);
}
function play(){show("play");try{const p=$("game").requestPointerLock();if(p)p.catch(()=>{});}catch{}}
$("new").onclick=()=>{if(store.get(SAVE)&&!confirm("This will replace your saved world. Continue?"))return;
  startWorld({seed:hashSeed($("seed").value.trim())});save();play();};
$("continue").onclick=()=>{const d=store.get(SAVE);if(d){startWorld(d);play();}};
$("resume").onclick=play;
$("quit").onclick=()=>{save();playing=false;show("menu");};
for(const b of document.querySelectorAll(".opensettings"))b.onclick=()=>{settingsFrom=state;drawKeys();show("settings");};
$("done").onclick=()=>{rebinding=null;store.set(OPTS,opts);show(settingsFrom);};
$("sens").value=opts.sens;$("dist").value=opts.dist;
$("sens").oninput=e=>opts.sens=+e.target.value;
$("dist").oninput=e=>opts.dist=+e.target.value;
$("resetkeys").onclick=()=>{opts.keys={...DEFAULT_KEYS};rebinding=null;drawKeys();};
function drawKeys(){
  const box=$("keys");box.textContent="";
  for(const a in KEY_LABELS){const l=document.createElement("span"),b=document.createElement("button");
    l.textContent=KEY_LABELS[a];b.textContent=rebinding===a?"Press a key...":opts.keys[a].replace(/^Key|^Digit/,"");
    b.onclick=()=>{rebinding=a;drawKeys();};box.append(l,b);}
}

/* ---------- inventory ---------- */
function give(id){
  for(const s of inv)if(s&&s.id===id&&s.n<64){s.n++;drawSlots();return true;}
  const i=inv.findIndex(s=>!s);if(i<0)return false;inv[i]={id,n:1};drawSlots();return true;
}
function fill(el,s){el.textContent="";if(!s)return;const img=document.createElement("img");img.src=icons[s.id];el.append(img);
  if(s.n>1){const n=document.createElement("span");n.textContent=s.n;el.append(n);}el.title=BLOCKS[s.id].name;}
const slotEls=[];
function makeSlot(parent,i,clickable){
  const el=document.createElement("div");el.className="slot";el.dataset.i=i;parent.append(el);
  if(clickable)el.onmousedown=e=>{e.preventDefault();clickSlot(i,e.button===2);};
  slotEls.push(el);
}
for(let i=0;i<9;i++)makeSlot($("hotbar"),i,false);
for(let i=9;i<36;i++)makeSlot($("invmain"),i,true);
for(let i=0;i<9;i++)makeSlot($("invbar"),i,true);
function drawSlots(){
  for(const el of slotEls){const i=+el.dataset.i;fill(el,inv[i]);if(!inv[i])el.title="";
    if(el.parentNode.id==="hotbar")el.classList.toggle("sel",i===selected);}
  fill($("cursor"),held);$("cursor").hidden=state!=="inventory"||!held;
  $("itemname").textContent=inv[selected]?BLOCKS[inv[selected].id].name:"";
}
function clickSlot(i,right){
  const s=inv[i];
  if(!held){if(!s)return;
    if(right){const half=Math.ceil(s.n/2);held={id:s.id,n:half};s.n-=half;if(!s.n)inv[i]=null;}
    else{held=s;inv[i]=null;}}
  else if(!s){if(right){inv[i]={id:held.id,n:1};if(!--held.n)held=null;}else{inv[i]=held;held=null;}}
  else if(s.id===held.id){const k=Math.min(right?1:held.n,64-s.n);s.n+=k;held.n-=k;if(!held.n)held=null;}
  else{inv[i]=held;held=s;}
  drawSlots();
}
function closeInventory(){
  if(held){ // return the carried stack without losing anything
    for(const s of inv)if(s&&held&&s.id===held.id){const k=Math.min(held.n,64-s.n);s.n+=k;held.n-=k;if(!held.n)held=null;}
    if(held){const i=inv.findIndex(s=>!s);if(i>=0){inv[i]=held;held=null;}}
  }
  drawSlots();play();
}

/* ---------- input ---------- */
addEventListener("keydown",e=>{
  if(rebinding){e.preventDefault();if(e.code!=="Escape")opts.keys[rebinding]=e.code;rebinding=null;drawKeys();return;}
  const K=opts.keys;
  if(state==="inventory"){if(e.code===K.inventory||e.code==="Escape"){e.preventDefault();closeInventory();}return;}
  if(state!=="play")return;
  e.preventDefault();
  if(e.code==="Escape"){show("pause");save();return;}
  if(e.code===K.inventory&&!e.repeat){show("inventory");drawSlots();return;}
  if(e.code===K.view&&!e.repeat)view=(view+1)%3;
  if(e.code===K.forward&&!e.repeat){const n=performance.now();if(n-lastForward<300)doubleSprint=true;lastForward=n;}
  const d=/^Digit([1-9])$/.exec(e.code);if(d){selected=d[1]-1;drawSlots();}
  down[e.code]=true;
});
addEventListener("keyup",e=>{delete down[e.code];if(e.code===opts.keys.forward)doubleSprint=false;});
addEventListener("blur",()=>{for(const k in down)delete down[k];mouse.left=mouse.right=false;});
addEventListener("mousemove",e=>{
  $("cursor").style.left=e.clientX+"px";$("cursor").style.top=e.clientY+"px";
  if(state!=="play"||!document.pointerLockElement)return;
  const s=opts.sens*.0005;player.yaw-=e.movementX*s;player.pitch=Math.max(-1.55,Math.min(1.55,player.pitch-e.movementY*s));
});
$("game").addEventListener("mousedown",e=>{
  if(state!=="play")return;
  if(!document.pointerLockElement){play();return;}
  if(e.button===0)mouse.left=true;if(e.button===2){mouse.right=true;placeTimer=0;}
});
addEventListener("mouseup",e=>{if(e.button===0)mouse.left=false;if(e.button===2)mouse.right=false;});
addEventListener("wheel",e=>{if(state==="play"){selected=(selected+(e.deltaY>0?1:8))%9;drawSlots();}});
addEventListener("contextmenu",e=>e.preventDefault());
document.addEventListener("pointerlockchange",()=>{if(!document.pointerLockElement&&state==="play"){show("pause");save();}});
addEventListener("beforeunload",e=>{save();if(state==="play"){e.preventDefault();e.returnValue="";}}); // guards Ctrl+W

/* ---------- physics ---------- */
const HW=.3;
function collides(x,y,z,h=1.8){
  for(let bx=Math.floor(x-HW);bx<=Math.floor(x+HW);bx++)for(let by=Math.floor(y);by<=Math.floor(y+h);by++)
  for(let bz=Math.floor(z-HW);bz<=Math.floor(z+HW);bz++)if(solid(world.get(bx,by,bz)))return true;
  return false;
}
const onGround=()=>collides(player.x,player.y-.05,player.z);
function update(dt){
  const K=opts.keys,p=player,sneak=!!down[K.sneak];
  const f=(down[K.forward]?1:0)-(down[K.back]?1:0),s=(down[K.right]?1:0)-(down[K.left]?1:0);
  const sprint=!sneak&&f>0&&(down[K.sprint]||doubleSprint);
  const inWater=world.get(Math.floor(p.x),Math.floor(p.y+.4),Math.floor(p.z))===WATER;
  let speed=sneak?1.4:sprint?5.8:4.3;if(inWater)speed*=.6;
  const len=Math.hypot(f,s)||1,sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
  const dx=(-sin*f+cos*s)/len*speed*dt,dz=(-cos*f-sin*s)/len*speed*dt;
  const grounded=onGround();
  // while sneaking, do not walk off edges
  const safe=(x,z)=>!sneak||!grounded||collides(x,p.y-.6,z);
  if(dx&&!collides(p.x+dx,p.y,p.z)&&safe(p.x+dx,p.z))p.x+=dx;
  if(dz&&!collides(p.x,p.y,p.z+dz)&&safe(p.x,p.z+dz))p.z+=dz;
  if(inWater){p.vy=Math.max(p.vy-10*dt,-3);if(down[K.jump])p.vy=4;}
  else{if(down[K.jump]&&grounded&&p.vy<=0)p.vy=8.4;p.vy=Math.max(p.vy-28*dt,-50);}
  const ny=p.y+p.vy*dt;
  if(!collides(p.x,ny,p.z))p.y=ny;
  else{if(p.vy<0)p.y=Math.floor(ny)+1+.001;p.vy=0;if(collides(p.x,p.y,p.z))p.y+=.05;}
  if(p.y<-20){p.y=CH;p.vy=0;}
  if(f||s)walkTime+=dt*speed*1.6;
  interact(dt);
}
function eyePos(){return[player.x,player.y+(down[opts.keys.sneak]?1.35:1.62),player.z];}
function lookDir(){const cp=Math.cos(player.pitch);return[-Math.sin(player.yaw)*cp,Math.sin(player.pitch),-Math.cos(player.yaw)*cp];}
function raycast(max=5){
  const o=eyePos(),d=lookDir();let prev=null;
  for(let t=0;t<max;t+=.02){
    const c=o.map((v,i)=>Math.floor(v+d[i]*t)),id=world.get(...c);
    if(id&&id!==WATER)return{pos:c,prev,id};
    prev=c;
  }
  return null;
}
function interact(dt){
  const hit=raycast();let frac=0;
  if(mouse.left&&hit&&BLOCKS[hit.id].time<Infinity){
    const key=hit.pos.join();if(!breaking||breaking.key!==key)breaking={key,t:0};
    breaking.t+=dt;frac=breaking.t/BLOCKS[hit.id].time;
    if(frac>=1){world.set(...hit.pos,AIR);give(BLOCKS[hit.id].drop);breaking=null;frac=0;}
  }else breaking=null;
  $("progress").style.display=frac?"block":"none";$("progress").firstChild.style.width=frac*100+"%";
  placeTimer-=dt;
  if(mouse.right&&placeTimer<=0&&hit&&hit.prev){
    placeTimer=.25;const s=inv[selected],[x,y,z]=hit.prev;
    if(s&&y>=0&&y<CH&&!solid(world.get(x,y,z))){
      const p=player,inside=x+1>p.x-HW&&x<p.x+HW&&z+1>p.z-HW&&z<p.z+HW&&y+1>p.y&&y<p.y+1.8;
      if(!inside){world.set(x,y,z,s.id);if(!--s.n)inv[selected]=null;drawSlots();}
    }
  }
}

/* ---------- character (third person) ---------- */
function character(out){
  const p=player,sin=Math.sin(p.yaw),cos=Math.cos(p.yaw),tile=T("snow"),swing=Math.sin(walkTime)*.6;
  const box=(x,y,z,w,h,d,color,pivot,ang=0)=>{for(const f of FACES){const v=[];pushFace(v,f,tile,x,y,z,w,h,d,color);
    for(let i=0;i<v.length;i+=8){let lx=v[i],ly=v[i+1],lz=v[i+2];
      if(ang){const ry=ly-pivot,c=Math.cos(ang),s=Math.sin(ang);ly=pivot+ry*c-lz*s;lz=ry*s+lz*c;}
      v[i]=p.x+lx*cos+lz*sin;v[i+1]=p.y+ly;v[i+2]=p.z-lx*sin+lz*cos;}
    out.push(...v);}};
  const skin=[.92,.72,.55],hair=[.35,.2,.45],shirt=[.45,.25,.65],pants=[.2,.22,.32];
  const leg=(x,a)=>box(x,0,-.125,.25,.72,.25,pants,.72,a);leg(-.25,swing);leg(0,-swing);
  box(-.25,.72,-.125,.5,.68,.25,shirt);
  box(-.45,.72,-.125,.2,.68,.25,skin,1.35,-swing);box(.25,.72,-.125,.2,.68,.25,skin,1.35,swing);
  box(-.22,1.4,-.22,.44,.34,.44,skin);box(-.23,1.74,-.23,.46,.1,.46,hair);box(-.225,1.45,.16,.45,.3,.07,hair);
  box(-.14,1.56,-.225,.08,.06,.02,[.1,.1,.2]);box(.06,1.56,-.225,.08,.06,.02,[.1,.1,.2]);
}

/* ---------- drawing ---------- */
function outline(pos){
  const v=[],[x,y,z]=pos,e=.004,w=.02,t=T("bedrock");
  for(let a=0;a<3;a++)for(const i of[0,1])for(const j of[0,1]){
    const o=[x-e,y-e,z-e],s=[w,w,w],b=(a+1)%3,c=(a+2)%3;s[a]=1+2*e;
    o[b]+=i*(1+2*e-w);o[c]+=j*(1+2*e-w);
    for(const f of FACES)pushFace(v,f,t,...o,...s,[0,0,0]);
  }
  return v;
}
function render(){
  const pc=[Math.floor(player.x/CS),Math.floor(player.z/CS)],D=opts.dist,list=[];
  for(let dx=-D;dx<=D;dx++)for(let dz=-D;dz<=D;dz++)if(dx*dx+dz*dz<=D*D+1)list.push([pc[0]+dx,pc[1]+dz,dx*dx+dz*dz]);
  list.sort((a,b)=>a[2]-b[2]);
  let budget=2;const visible=[];
  for(const[cx,cz]of list){const c=world.chunk(cx,cz);if(c.dirty&&budget>0){R.buildChunk(world,c);budget--;}if(c.mesh)visible.push(c);}
  for(const c of world.chunks.values())if(Math.abs(c.cx-pc[0])>D+2||Math.abs(c.cz-pc[1])>D+2){R.free(c.mesh);world.chunks.delete(c.cx+","+c.cz);}
  let eye=eyePos(),yaw=player.yaw,pitch=player.pitch;
  if(view){ // camera behind (1) or in front (2), stopped by walls
    if(view===2){yaw+=Math.PI;pitch=-pitch;}
    const cp=Math.cos(pitch),back=[Math.sin(yaw)*cp,-Math.sin(pitch),Math.cos(yaw)*cp];let t=0;
    while(t<4&&!solid(world.get(...eye.map((v,i)=>Math.floor(v+back[i]*(t+.3))))))t+=.1;
    eye=eye.map((v,i)=>v+back[i]*t);
  }
  R.begin(eye,yaw,pitch,D*CS);
  for(const c of visible)R.draw(c.mesh.solid);
  if(view){const v=[];character(v);R.gl.disable(R.gl.CULL_FACE);R.drawDynamic(v);R.gl.enable(R.gl.CULL_FACE);}
  if(state==="play"){const h=raycast();if(h){R.gl.disable(R.gl.CULL_FACE);R.drawDynamic(outline(h.pos));R.gl.enable(R.gl.CULL_FACE);}}
  R.blend(true);for(const c of visible)R.draw(c.mesh.water);R.blend(false);
  $("water").style.display=world.get(...eye.map(Math.floor))===WATER?"block":"none";
  $("info").textContent=`XYZ ${player.x.toFixed(1)} ${player.y.toFixed(1)} ${player.z.toFixed(1)}\n${world.biome(Math.floor(player.x),Math.floor(player.z))}`;
}
let last=performance.now();
function loop(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(playing){
    if(state==="play"){update(dt);if((saveTimer+=dt)>5){saveTimer=0;save();}}
    render();
  }
  requestAnimationFrame(loop);
}
// Menu background: a slowly rotating preview world.
world=new World(4444);player={x:8,y:world.height(8,8)+14,z:8,vy:0,yaw:0,pitch:-.35};
function menuSpin(){if(!playing){player.yaw+=.0015;render();}requestAnimationFrame(menuSpin);}
show("menu");requestAnimationFrame(loop);requestAnimationFrame(menuSpin);
