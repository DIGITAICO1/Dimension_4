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
const icons=makeIcons(atlas);
let world,player,inv,selected=0,held=null,state="menu",playing=false,view=0,walkTime=0,rebinding=null;
let mode="survival",difficulty=2,furnaces={},clock=0,eating=0,exhaustion=0,regen=0,air=10,hurt=0,fallTop=null,grid=[],openFurnace=null,armor=[],messageTime=0;
let waterTimer=0,breaking=null,mouse={left:false,right:false},placeTimer=0,lastForward=0,doubleSprint=false,saveTimer=0;
const down={};

/* ---------- world and saving ---------- */
function hashSeed(s){if(!s)return(Math.random()*4294967296)>>>0;let h=2166136261;for(const ch of s)h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;}
function startWorld(data){
  anim.particles.length=0;anim.crack=null;
  if(world)for(const c of world.chunks.values())R.free(c.mesh);
  world=new World(data.seed,data.changes||{});
  inv=data.inv||Array(36).fill(null);selected=data.selected||0;held=null;
  if(data.player)player=data.player;
  else{let x=0,z=0;while((world.height(x,z)<=SEA+1||!/Plains|Forest/.test(world.biome(x,z)))&&x<8000)x+=8;
    // start on the ground, never in a tree top
    let y=world.height(x,z);while(y<CH-2&&(solid(world.get(x,y+1,z))||solid(world.get(x,y+2,z))))y++;
    player={x:x+.5,y:y+1.01,z:z+.5,vy:0,yaw:0,pitch:-.2};}
  player.hp??=20;player.food??=20;player.spawn??=[player.x,player.y,player.z];
  mode=data.mode||"survival";difficulty=data.difficulty??2;furnaces=data.furnaces||{};clock=data.clock||0;
  grid=Array(9).fill(null);armor=data.armor||Array(4).fill(null);arrows=[];mobs=(data.kept||[]).map(m=>({...m}));deadVillagers=data.deadVillagers||[];trading=null;chests=data.chests||{};beaten=data.beaten||[];boss=null;telegraph=null;rooted=0;dropped=(data.dropped||[]).map(t=>({...t}));$("bossbar").hidden=true;air=10;fallTop=null;breaking=null;
  // a brand-new world starts at the edge of the nearest village
  if(!data.player){const v=world.nearestVillage(player.x,player.z,4);if(v){Object.assign(player,{x:v.x+.5,y:v.y+1.01,z:v.z+18.5,yaw:0,pitch:-.1});player.spawn=[player.x,player.y,player.z];}}
  playing=true;drawSlots();drawStats();
}
function save(){if(!playing)return;
  const all=inv.map(s=>s&&{...s});
  for(const s of[held,...grid])if(s){const i=all.findIndex(v=>!v);if(i>=0)all[i]={...s};}
  if(player.hp<=0&&mode==="hardcore")return;
  store.set(SAVE,{seed:world.seed,changes:world.changes,player,inv:all,selected,mode,difficulty,furnaces,clock,armor,deadVillagers,kept:mobs.filter(m=>m.keep),chests,beaten,dropped:dropped.concat(arrows.filter(a=>a.trident))});}

/* ---------- screens ---------- */
let settingsFrom="menu";
function show(s){
  state=s;
  for(const id of["menu","pause","settings","inventory","trade","dead"])$(id).hidden=id!==s;
  $("hud").hidden=!playing||s==="menu"||s==="settings";
  $("cursor").hidden=s!=="inventory"||!held;
  if(s!=="play"){mouse.left=mouse.right=false;for(const k in down)delete down[k];doubleSprint=false;
    if(document.pointerLockElement)document.exitPointerLock();}
  $("continue").disabled=!store.get(SAVE);
}
function play(){show("play");try{const p=$("game").requestPointerLock();if(p)p.catch(()=>{});}catch{}}
$("new").onclick=()=>{if(store.get(SAVE)&&!confirm("This will replace your saved world. Continue?"))return;
  startWorld({seed:hashSeed($("seed").value.trim()),mode:$("mode").value,difficulty:+$("difficulty").value});save();play();};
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

/* ---------- inventory, crafting, furnace ---------- */
function give(id,n=1,d){
  while(n>0){
    let s=inv.find(s=>s&&s.id===id&&s.n<maxStack(id));
    if(!s){const i=inv.findIndex(v=>!v);if(i<0)break;s=inv[i]={id,n:0};if(d!==undefined)s.d=d;}
    s.n++;n--;
  }
  drawSlots();return n===0;
}
function fill(el,s){el.textContent="";el.title="";if(!s)return;const img=document.createElement("img");img.src=icons[s.id];el.append(img);
  if(s.n>1){const n=document.createElement("span");n.textContent=s.n;el.append(n);}
  if(s.d!==undefined&&s.d<ITEMS[s.id].dur){const w=document.createElement("i");w.className="wear";w.style.width=(s.d/ITEMS[s.id].dur*40)+"px";el.append(w);}
  el.title=itemName(s.id);}
const slotEls=[];
// A slot reads and writes through get/set so inventory, grid and furnace share the click logic.
function makeSlot(parent,get,set,kind){
  const el=document.createElement("div");el.className="slot";parent.append(el);
  if(kind!=="view")el.onmousedown=e=>{e.preventDefault();kind==="out"?takeCraft():clickSlot(get,set,e.button===2,kind==="take");};
  slotEls.push({el,get});return el;
}
const invSlot=(parent,i,kind)=>makeSlot(parent,()=>inv[i],v=>inv[i]=v,kind);
const hotEls=[];
for(let i=0;i<9;i++)hotEls.push(invSlot($("hotbar"),i,"view"));
for(let i=9;i<36;i++)invSlot($("invmain"),i);
for(let i=0;i<9;i++)invSlot($("invbar"),i);
const gridEls=[];
for(let i=0;i<9;i++)gridEls.push(makeSlot($("craftgrid"),()=>grid[i],v=>grid[i]=v));
const gridSize=()=>$("craftgrid").className.includes("three")?3:2;
const gridIds=()=>gridSize()===3?grid.map(s=>s?s.id:0):[0,1,3,4].map(i=>grid[i]?grid[i].id:0);
const craftResult=()=>{const r=findRecipe(gridIds(),gridSize());return r&&{id:r.out,n:r.n,...(ITEMS[r.out]?.dur?{d:ITEMS[r.out].dur}:{})};};
makeSlot($("craftout"),()=>grid.length?craftResult():null,null,"out");
const F=()=>openFurnace&&furnaces[openFurnace];
for(let i=0;i<27;i++){ // quest items can never be locked away in a chest
  const el=makeSlot($("chestarea"),()=>openChest&&chests[openChest]?.[i],v=>{if(openChest)chests[openChest][i]=v;});
  const click=el.onmousedown;el.onmousedown=e=>{e.preventDefault();if(held&&ITEMS[held.id]?.quest)return message("Quest items cannot be stored.");click(e);};
}
["Head","Body","Legs","Feet"].forEach((hint,i)=>{
  const el=makeSlot($("armorslots"),()=>armor[i],v=>{armor[i]=v;drawStats();});el.dataset.hint=hint;
  const click=el.onmousedown;el.onmousedown=e=>{e.preventDefault();if(held&&ITEMS[held.id]?.armorSlot!==i)return;click(e);};
});
for(const[id,key,kind]of[["fin","in"],["ffuel","fuel"],["fout","out","take"]])
  makeSlot($(id),()=>F()?.[key],v=>{if(F())F()[key]=v;},kind);
function drawSlots(){
  if(!openChest)$("chestarea").hidden=true;
  if(!inv)return;
  for(const{el,get}of slotEls)fill(el,get());
  hotEls.forEach((el,i)=>el.classList.toggle("sel",i===selected));
  fill($("cursor"),held);$("cursor").hidden=state!=="inventory"||!held;
  $("itemname").textContent=inv[selected]?itemName(inv[selected].id):"";
  if(state==="inventory"){drawFurnace();if(!$("book").hidden)drawBook();}
}
function clickSlot(get,set,right,takeOnly){
  const s=get();
  if(takeOnly){ // furnace output
    if(s&&(!held||(held.id===s.id&&held.n+s.n<=maxStack(s.id)))){held=held?{...held,n:held.n+s.n}:s;set(null);}
  }else if(!held){if(!s)return;
    if(right&&s.n>1){const half=Math.ceil(s.n/2);held={...s,n:half};s.n-=half;}
    else{held=s;set(null);}}
  else if(!s){if(right){set({...held,n:1});if(!--held.n)held=null;}else{set(held);held=null;}}
  else if(s.id===held.id&&maxStack(s.id)>1){const k=Math.min(right?1:held.n,maxStack(s.id)-s.n);s.n+=k;held.n-=k;if(!held.n)held=null;}
  else{set(held);held=s;}
  drawSlots();
}
function takeCraft(){
  const r=craftResult();if(!r)return;
  if(held&&(held.id!==r.id||held.n+r.n>maxStack(r.id)))return;
  held=held?{...held,n:held.n+r.n}:r;
  grid.forEach((s,i)=>{if(s&&!--s.n)grid[i]=null;});
  drawSlots();
}
function count(id){return inv.concat(grid).reduce((a,s)=>a+(s&&generic(s.id)===id?s.n:0),0);}
function emptyGrid(){grid.forEach((s,i)=>{if(s){give(s.id,s.n,s.d);grid[i]=null;}});}
function canMake(r){const need={};for(const id of r.cells)if(id)need[id]=(need[id]||0)+1;
  return Object.entries(need).every(([id,n])=>count(+id)>=n);}
function drawBook(){
  const box=$("book");box.textContent="";
  const list=RECIPES.filter(r=>r.w<=gridSize()&&r.h<=gridSize()).sort((a,b)=>canMake(b)-canMake(a));
  for(const r of list){const el=document.createElement("div");el.className="slot"+(canMake(r)?"":" no");box.append(el);fill(el,{id:r.out,n:r.n});
    const need={};for(const id of r.cells)if(id)need[id]=(need[id]||0)+1;
    el.title=itemName(r.out)+"\nNeeds: "+Object.entries(need).map(([id,n])=>n+" "+itemName(+id)).join(", ");
    el.onmousedown=e=>{e.preventDefault();autoFill(r);};}
}
function autoFill(r){
  emptyGrid();if(!canMake(r))return drawSlots();
  r.cells.forEach((id,i)=>{if(!id)return;const x=i%r.w,y=i/r.w|0,at=y*3+x;
    const j=inv.findIndex(s=>s&&generic(s.id)===id);grid[at]={id:inv[j].id,n:1};if(!--inv[j].n)inv[j]=null;});
  drawSlots();
}
function openScreen(kind,key){
  openFurnace=kind==="furnace"?key:null;openChest=kind==="chest"?key:null;
  if(openFurnace)furnaces[key]??={in:null,fuel:null,out:null,burn:0,cook:0};
  $("invtitle").textContent=kind==="chest"?"Chest":kind==="table"?"Crafting Table":kind==="furnace"?"Furnace":"Inventory";
  $("craftgrid").className="grid "+(kind==="table"?"three":"two");
  gridEls.forEach((el,i)=>el.hidden=kind!=="table"&&![0,1,3,4].includes(i));
  $("armorslots").hidden=kind!=="inventory";$("craftarea").hidden=kind==="furnace"||kind==="chest";$("chestarea").hidden=kind!=="chest";$("furnacearea").hidden=kind!=="furnace";$("book").hidden=true;
  show("inventory");drawSlots();
}
function closeTrade(){trading=null;play();}
$("tradeclose").onclick=closeTrade;
$("bookbtn").onclick=()=>{$("book").hidden=!$("book").hidden;drawSlots();};
function closeInventory(){
  emptyGrid();
  if(held&&give(held.id,held.n,held.d))held=null;
  openFurnace=openChest=null;drawSlots();play();
}
function drawFurnace(){
  const f=F();if(!f)return;
  $("fflame").textContent=f.burn>0?"FIRE":"fuel \u2193";
  $("farrow").textContent=f.cook>0?Math.round(f.cook/SMELT_TIME*100)+"%":"\u279e";
}
function tickFurnaces(dt){
  let changed=false;
  for(const f of Object.values(furnaces)){
    const out=f.in&&SMELT[f.in.id];
    const can=out&&(!f.out||(f.out.id===out&&f.out.n<64));
    if(f.burn>0)f.burn-=dt;
    if(can&&f.burn<=0&&f.fuel&&FUEL[f.fuel.id]){f.burn=FUEL[f.fuel.id]*SMELT_TIME;if(!--f.fuel.n)f.fuel=null;changed=true;}
    if(can&&f.burn>0){f.cook+=dt;if(f.cook>=SMELT_TIME){f.cook=0;f.out=f.out||{id:out,n:0};f.out.n++;if(!--f.in.n)f.in=null;changed=true;}}
    else f.cook=0;
  }
  if(state==="inventory"&&openFurnace){if(changed)drawSlots();else drawFurnace();}
}

/* ---------- health and hunger ---------- */
function drawStats(){
  const pts=armor.reduce((a,s)=>a+(s?ITEMS[s.id].points:0),0);$("armorbar").textContent=pts?"Armor "+pts:"";
  for(const[id,value,full,half,empty]of[["health",player.hp,"heart","heartHalf","heartEmpty"],["food",player.food,"meat","meatHalf","meatEmpty"]]){
    const box=$(id);box.textContent="";
    for(let i=0;i<10;i++){const img=document.createElement("img");img.src=HUD[value>=i*2+2?full:value>=i*2+1?half:empty];box.append(img);}
  }
}
function damage(n){
  if(player.hp<=0||n<=0)return;player.hp=Math.max(0,player.hp-n);hurt=.3;drawStats();
  if(player.hp<=0)die();
}
// damage from monsters and explosions is reduced by armor, which wears out
function attacked(n){
  if(player.hp<=0||n<=0||player.invuln>0)return;
  const pts=armor.reduce((a,s)=>a+(s?ITEMS[s.id].points:0),0);
  armor.forEach((s,i)=>{if(s&&--s.d<=0)armor[i]=null;});
  player.invuln=.5;damage(n*(1-Math.min(.8,pts*.04)));
}
function message(text){$("message").textContent=text;messageTime=3;}
function die(){
  held=null;openFurnace=openChest=null;endFight();
  const quest=inv.concat(grid,held?[held]:[]).filter(s=>s&&ITEMS[s.id]?.quest);
  inv.fill(null);grid.fill(null);armor.fill(null);held=null;if(mode!=="hardcore")quest.forEach((s,i)=>inv[i]=s);drawSlots();
  const hard=mode==="hardcore";
  $("deadtitle").textContent=hard?"Game Over":"You Died!";
  $("deadtext").textContent=hard?"Hardcore: this world is gone.":"Your items were lost.";
  $("respawn").hidden=hard;
  if(hard){try{localStorage.removeItem(SAVE);}catch{}}else save();
  show("dead");
}
$("respawn").onclick=()=>{const p=player;[p.x,p.y,p.z]=p.spawn;p.hp=20;p.food=20;p.vy=0;air=10;fallTop=null;exhaustion=0;
  while(collides(p.x,p.y,p.z)&&p.y<CH)p.y++;drawStats();save();play();};
$("deadquit").onclick=()=>{if(mode!=="hardcore"){$("respawn").onclick();}playing=false;show("menu");};
function survive(dt,sprinting){
  const p=player,before=p.hp+":"+p.food;
  p.invuln=Math.max(0,(p.invuln||0)-dt);
  if((messageTime-=dt)<=0)$("message").textContent="";
  if(difficulty===0){exhaustion=0;if((regen+=dt)>1){regen=0;p.hp=Math.min(20,p.hp+1);p.food=Math.min(20,p.food+1);}}
  else{
    exhaustion+=dt*(sprinting?.25:.012);
    if(exhaustion>=1){exhaustion-=1;p.food=Math.max(0,p.food-1);}
    if((regen+=dt)>4){regen=0;
      if(p.food>=18&&p.hp<20){p.hp++;exhaustion+=.6;}
      else if(p.food===0&&p.hp>[0,10,1,0][difficulty])damage(1);}
  }
  const head=world.get(Math.floor(p.x),Math.floor(p.y+1.6),Math.floor(p.z));
  if(isWater(head)){air-=inv[selected]?.id===TRIDENT?dt*.35:dt;if(air<=0){air=1;damage(2);}}else air=10;
  $("air").textContent=air<10?"Air "+Math.ceil(air):"";
  if((hurt-=dt)<=-.5&&touches(CACTUS)){hurt=0;damage(1);}
  if(p.hp+":"+p.food!==before)drawStats();
}

/* ---------- input ---------- */
addEventListener("keydown",e=>{
  if(rebinding){e.preventDefault();if(e.code!=="Escape")opts.keys[rebinding]=e.code;rebinding=null;drawKeys();return;}
  const K=opts.keys;
  if(state==="inventory"){if(e.code===K.inventory||e.code==="Escape"){e.preventDefault();closeInventory();}return;}
  if(state==="trade"){if(e.code===K.inventory||e.code==="Escape"){e.preventDefault();closeTrade();}return;}
  if(state!=="play")return;
  e.preventDefault();
  if(e.code==="Escape"){show("pause");save();return;}
  if(e.code===K.inventory&&!e.repeat){openScreen("inventory");return;}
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
  if(e.button===0){mouse.left=true;swing();attack();}if(e.button===2){mouse.right=true;placeTimer=0;use();}
});
addEventListener("mouseup",e=>{if(e.button===0)mouse.left=false;if(e.button===2){mouse.right=false;releaseBow();}});
addEventListener("wheel",e=>{if(state==="play"){selected=(selected+(e.deltaY>0?1:8))%9;drawSlots();}});
addEventListener("contextmenu",e=>e.preventDefault());
document.addEventListener("pointerlockchange",()=>{if(!document.pointerLockElement&&state==="play"){show("pause");save();}});
addEventListener("beforeunload",e=>{save();if(state==="play"){e.preventDefault();e.returnValue="";}}); // guards Ctrl+W

/* ---------- physics ---------- */
const HW=.3;
function collides(x,y,z,h=1.8){
  for(let bx=Math.floor(x-HW);bx<=Math.floor(x+HW);bx++)for(let by=Math.floor(y);by<=Math.floor(y+h);by++)
  for(let bz=Math.floor(z-HW);bz<=Math.floor(z+HW);bz++){const id=world.get(bx,by,bz);if(solid(id)&&(id!==BED||y<by+.56))return true;}
  return false;
}
function touches(id){const p=player,r=HW+.05;
  for(let x=Math.floor(p.x-r);x<=Math.floor(p.x+r);x++)for(let y=Math.floor(p.y-.05);y<=Math.floor(p.y+1.8);y++)
  for(let z=Math.floor(p.z-r);z<=Math.floor(p.z+r);z++)if(world.get(x,y,z)===id)return true;
  return false;}
// flowing water pushes the player towards lower levels
function current(){
  const x=Math.floor(player.x),y=Math.floor(player.y+.4),z=Math.floor(player.z),lv=id=>id===WATER?0:id===FALLING?0:id-29,me=world.get(x,y,z);
  if(!isWater(me)||me===WATER)return[0,0];
  let fx=0,fz=0;
  for(const[a,c]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=world.get(x+a,y,z+c);if(!isWater(n)&&n!==AIR)continue;const d=(n===AIR?8:lv(n))-lv(me);fx+=a*d;fz+=c*d;}
  const m=Math.hypot(fx,fz)||1;return[fx/m*1.4,fz/m*1.4];
}
const onGround=()=>collides(player.x,player.y-.05,player.z);
function update(dt){
  const K=opts.keys,p=player,sneak=!!down[K.sneak];
  const f=(down[K.forward]?1:0)-(down[K.back]?1:0),s=(down[K.right]?1:0)-(down[K.left]?1:0);
  const sprint=!sneak&&f>0&&(down[K.sprint]||doubleSprint)&&(p.food>6||difficulty===0);
  const inWater=isWater(world.get(Math.floor(p.x),Math.floor(p.y+.4),Math.floor(p.z)));
  let speed=sneak?1.4:sprint?5.8:4.3;p.speed=f||s?speed:0;if(rooted>0)speed*=.15;if(inWater)speed*=inv[selected]?.id===TRIDENT?1.25:.6; // the trident lets you swim fast
  const len=Math.hypot(f,s)||1,sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
  const dx=(-sin*f+cos*s)/len*speed*dt,dz=(-cos*f-sin*s)/len*speed*dt;
  const grounded=onGround();
  // while sneaking, do not walk off edges
  const safe=(x,z)=>!sneak||!grounded||collides(x,p.y-.6,z);
  if(dx&&!collides(p.x+dx,p.y,p.z)&&safe(p.x+dx,p.z))p.x+=dx;
  if(dz&&!collides(p.x,p.y,p.z+dz)&&safe(p.x,p.z+dz))p.z+=dz;
  if(inWater){
    const target=down[K.jump]?3.6:sneak?-3.6:-1.6;p.vy+=(target-p.vy)*Math.min(1,dt*6);
    // hop out when swimming against a bank
    if(down[K.jump]&&(f||s)&&(collides(p.x+dx*4,p.y,p.z+dz*4))&&!collides(p.x+dx*4,p.y+1.1,p.z+dz*4))p.vy=7;
    const[cx,cz]=current();
    if(cx&&!collides(p.x+cx*dt,p.y,p.z))p.x+=cx*dt;if(cz&&!collides(p.x,p.y,p.z+cz*dt))p.z+=cz*dt;}
  else{if(down[K.jump]&&grounded&&p.vy<=0){p.vy=8.4;exhaustion+=sprint?.2:.05;}p.vy=Math.max(p.vy-28*dt,-50);}
  const ny=p.y+p.vy*dt;
  if(!collides(p.x,ny,p.z))p.y=ny;
  else{if(p.vy<0)p.y=Math.floor(ny)+(world.get(Math.floor(p.x),Math.floor(ny),Math.floor(p.z))===BED?.561:1.001);p.vy=0;if(collides(p.x,p.y,p.z))p.y+=.05;}
  if(p.y<-20){p.y=CH;p.vy=0;}
  // fall damage: measured from the highest point reached while airborne
  if(inWater)fallTop=null;
  else if(onGround()){if(fallTop!==null)damage(Math.floor(fallTop-p.y-3));fallTop=null;}
  else fallTop=Math.max(fallTop??p.y,p.y);
  if(p.hp>0)survive(dt,sprint&&(f||s));
  if(f||s)walkTime+=dt*speed*1.6;
  if(p.hp>0&&state==="play")interact(dt);
}
function eyePos(){return[player.x,player.y+(down[opts.keys.sneak]?1.35:1.62),player.z];}
function lookDir(){const cp=Math.cos(player.pitch);return[-Math.sin(player.yaw)*cp,Math.sin(player.pitch),-Math.cos(player.yaw)*cp];}
function raycast(max=5,fluids=false){
  const o=eyePos(),d=lookDir();let prev=null;
  for(let t=0;t<max;t+=.02){
    const c=o.map((v,i)=>Math.floor(v+d[i]*t)),id=world.get(...c);
    if(id&&(!isWater(id)||(fluids&&id===WATER)))return{pos:c,prev,id};
    prev=c;
  }
  return null;
}
function wear(){const s=inv[selected];if(s&&s.d!==undefined&&--s.d<=0)inv[selected]=null;if(s&&s.d!==undefined)drawSlots();}
function useBucket(){
  const s=inv[selected],full=s?.id===WATER_BUCKET;if(s?.id!==BUCKET&&!full)return false;
  const hit=raycast(5,!full);if(!hit)return false;
  if(full){const[x,y,z]=hit.prev||hit.pos;if(solid(world.get(x,y,z)))return false;world.set(x,y,z,WATER);inv[selected]={id:BUCKET,n:1};}
  else{if(hit.id!==WATER)return false;world.set(...hit.pos,AIR);
    if(s.n===1)inv[selected]={id:WATER_BUCKET,n:1};else{s.n--;give(WATER_BUCKET);}}
  drawSlots();return true;
}
function sleep(hit){
  player.spawn=[hit.pos[0]+.5,hit.pos[1]+1,hit.pos[2]+.5];
  if(!isNight())return message("Spawn point set. You can only sleep at night.");
  if(mobs.some(m=>MOB_TYPES[m.type].hostile&&Math.hypot(m.x-player.x,m.z-player.z)<8))return message("You may not rest now, there are monsters nearby.");
  const turn=Math.PI*2;clock=(Math.ceil((clock/600*turn+.55)/turn)*turn+.25-.55)/turn*600;
  message("Good morning! Spawn point set.");save();
}
function releaseBow(){
  const held=inv[selected];
  if(held?.id===TRIDENT){if(bowCharge>.35&&state==="play"){const[x,y,z]=eyePos(),d=lookDir();
      shoot(x+d[0]*.4,y-.1+d[1]*.4,z+d[2]*.4,...d,14+bowCharge*16,true,9);Object.assign(arrows[arrows.length-1],{trident:true,d:held.d-1});
      inv[selected]=null;swing();drawSlots();}bowCharge=0;return;}
  const i=inv.findIndex(v=>v?.id===ARROW);
  if(bowCharge>.2&&i>=0&&inv[selected]?.id===BOW&&state==="play"){
    const[x,y,z]=eyePos(),d=lookDir();shoot(x+d[0]*.4,y-.1+d[1]*.4,z+d[2]*.4,...d,12+bowCharge*24,true,2+bowCharge*7);
    if(!--inv[i].n)inv[i]=null;wear();swing();drawSlots();}
  bowCharge=0;
}
function use(){ // use the held bucket or open a block the player is looking at
  const hit=raycast();
  const mob=mobInSight(4);
  if(mob?.type==="villager"){mouse.right=false;trading=mob;show("trade");drawTrade();return;}
  if(mob&&feed(mob)){mouse.right=false;swing();return;}
  if(farmUse(hit)){mouse.right=false;swing();return;}
  if(hit?.id===BED&&!down[opts.keys.sneak]){mouse.right=false;swing();return sleep(hit);}
  if(!(hit&&(hit.id===TABLE||hit.id===FURNACE||hit.id===CHEST)&&!down[opts.keys.sneak])){if(useBucket()){swing();mouse.right=false;}return;}
  swing();
  if(hit.id===TABLE){mouse.right=false;openScreen("table");}
  else if(hit.id===CHEST){mouse.right=false;chestAt(hit.pos);openScreen("chest",hit.pos.join());}
  else if(hit.id===FURNACE){mouse.right=false;openScreen("furnace",hit.pos.join());}
}
function breakBlock(hit){
  const tool=ITEMS[inv[selected]?.id],id=hit.id;
  world.set(...hit.pos,AIR);exhaustion+=.025;burst(hit.pos,id,18);
  if(id===FURNACE){const k=hit.pos.join(),f=furnaces[k];if(f){for(const s of[f.in,f.fuel,f.out])if(s)give(s.id,s.n,s.d);delete furnaces[k];}}
  if(id===CHEST){for(const s of chestAt(hit.pos))if(s)give(s.id,s.n,s.d);delete chests[hit.pos.join()];}
  const need=NEEDS[id]||0;
  if(!need||(tool?.kind==="pickaxe"&&tool.tier>=need)){
    if(isLeaves(id)){if(id===LEAVES&&Math.random()<.07)give(APPLE);}
    else if(id===TALL_GRASS){if(Math.random()<.3)give(SEEDS);}
    else if(cropBase(id)!==undefined)harvest(id);
    else give(DROPS[id]??BLOCKS[id].drop);
  }
  if(tool?.dur&&BLOCKS[id].time>.3)wear();
}
function interact(dt){
  const fighting=mouse.left&&attack();
  const hit=raycast();let frac=0;
  if(!fighting&&mouse.left&&hit&&BLOCKS[hit.id].time<Infinity){
    const key=hit.pos.join()+":"+inv[selected]?.id;if(!breaking||breaking.key!==key)breaking={key,t:0};
    breaking.t+=dt;frac=breaking.t/breakTime(hit.id,inv[selected]?.id);
    anim.mining=true;
    if(Math.random()<dt*9)burst(hit.pos,hit.id,1);
    if(frac>=1){breakBlock(hit);breaking=null;frac=0;}
  }else breaking=null;
  anim.crack=breaking?{pos:hit.pos,stage:Math.min(3,frac*4|0)}:null;
  $("progress").style.display=frac?"block":"none";$("progress").firstChild.style.width=frac*100+"%";
  placeTimer-=dt;
  const s=inv[selected],item=s&&ITEMS[s.id];
  if(mouse.right&&(s?.id===BOW||s?.id===TRIDENT)){if(s.id===TRIDENT||inv.some(v=>v?.id===ARROW)){bowCharge=Math.min(1,bowCharge+dt);$("progress").style.display="block";$("progress").firstChild.style.width=bowCharge*100+"%";}}
  else bowCharge=0;
  if(mouse.right&&item?.food&&(player.food<20||item.always)){
    anim.eating=true;
    if((eating+=dt)>1.2){eating=0;player.food=Math.min(20,player.food+item.food);if(item.heal)player.hp=Math.min(20,player.hp+item.heal);
      if(!--s.n)inv[selected]=null;drawSlots();drawStats();}
  }else eating=0;
  if(mouse.right&&placeTimer<=0&&hit&&hit.prev&&s&&BLOCKS[s.id]){
    placeTimer=.25;const[x,y,z]=isPlant(hit.id)?hit.pos:hit.prev;
    if(y>=0&&y<CH&&!solid(world.get(x,y,z))&&(!isPlant(s.id)||[GRASS,DIRT,SNOW].includes(world.get(x,y-1,z)))){
      const p=player,inside=x+1>p.x-HW&&x<p.x+HW&&z+1>p.z-HW&&z<p.z+HW&&y+1>p.y&&y<p.y+1.8;
      if((!inside&&!mobs.some(m=>Math.abs(m.x-x-.5)<.5+MOB_TYPES[m.type].hw&&Math.abs(m.z-z-.5)<.5+MOB_TYPES[m.type].hw&&m.y<y+1&&m.y+MOB_TYPES[m.type].h>y))||isPlant(s.id)){swing();world.set(x,y,z,s.id);if(!--s.n)inv[selected]=null;drawSlots();}
    }
  }
}

/* ---------- character (third person) ---------- */
function character(out){
  const p=player,sin=Math.sin(p.yaw),cos=Math.cos(p.yaw),tile=T("snow"),swing=Math.sin(walkTime)*.6;
  const box=(x,y,z,w,h,d,color,pivot,ang=0)=>{for(const f of FACES){const v=[];pushFace(v,f,tile,x,y,z,w,h,d,color);
    for(let i=0;i<v.length;i+=STRIDE){let lx=v[i],ly=v[i+1],lz=v[i+2];
      if(ang){const ry=ly-pivot,c=Math.cos(ang),s=Math.sin(ang);ly=pivot+ry*c-lz*s;lz=ry*s+lz*c;}
      v[i]=p.x+lx*cos+lz*sin;v[i+1]=p.y+ly;v[i+2]=p.z-lx*sin+lz*cos;}
    out.push(...v);}};
  const skin=[.92,.72,.55],hair=[.35,.2,.45],shirt=[.45,.25,.65],pants=[.2,.22,.32];
  const arm=swingAngle();
  const leg=(x,a)=>box(x,0,-.125,.25,.72,.25,pants,.72,a);leg(-.25,swing);leg(0,-swing);
  box(-.25,.72,-.125,.5,.68,.25,shirt);
  box(-.45,.72,-.125,.2,.68,.25,skin,1.35,-swing);box(.25,.72,-.125,.2,.68,.25,skin,1.35,swing+arm);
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
  let budget=3;const visible=[];
  for(const[cx,cz]of list){const c=world.chunk(cx,cz);if(c.dirty&&budget>0){R.buildChunk(world,c);budget--;}if(c.mesh)visible.push(c);}
  for(const c of world.chunks.values())if(Math.abs(c.cx-pc[0])>D+2||Math.abs(c.cz-pc[1])>D+2){R.free(c.mesh);world.chunks.delete(c.cx+","+c.cz);}
  let eye=eyePos(),yaw=player.yaw,pitch=player.pitch;
  if(view){ // camera behind (1) or in front (2), stopped by walls
    if(view===2){yaw+=Math.PI;pitch=-pitch;}
    const cp=Math.cos(pitch),back=[Math.sin(yaw)*cp,-Math.sin(pitch),Math.cos(yaw)*cp];let t=0;
    while(t<4&&!solid(world.get(...eye.map((v,i)=>Math.floor(v+back[i]*(t+.3))))))t+=.1;
    eye=eye.map((v,i)=>v+back[i]*t);
  }
  // 10 minute day
  const ang=playing?clock/600*Math.PI*2+.55:1;
  R.environment(ang,performance.now()/1000,isWater(world.get(...eye.map(Math.floor))));
  if(!view&&playing)eye=[eye[0],eye[1]+Math.abs(Math.sin(walkTime))*.055*anim.moving,eye[2]];
  R.begin(eye,yaw,pitch,D*CS);
  for(const c of visible)R.draw(c.mesh.solid);
  if(view){const v=[];character(v);R.gl.disable(R.gl.CULL_FACE);R.drawDynamic(v);R.gl.enable(R.gl.CULL_FACE);}
  if(state==="play"){const h=raycast();if(h){R.gl.disable(R.gl.CULL_FACE);R.drawDynamic(outline(h.pos));R.gl.enable(R.gl.CULL_FACE);}}
  drawMobs();drawEffects();
  R.blend(true);for(const c of visible)R.draw(c.mesh.water);R.blend(false);
  if(playing&&!view&&player.hp>0)drawHand(eye,yaw,pitch);
  $("water").style.display=isWater(world.get(...eye.map(Math.floor)))?"block":"none";
  $("info").textContent=`XYZ ${player.x.toFixed(1)} ${player.y.toFixed(1)} ${player.z.toFixed(1)}\n${world.biome(Math.floor(player.x),Math.floor(player.z))}${villageHint()}${palaceHint()}`;
}
function villageHint(){const v=playing&&world.nearestVillage(player.x,player.z);return v?`\nVillage: X ${v.x} Z ${v.z} (${Math.round(Math.hypot(v.x-player.x,v.z-player.z))} m)`:"";}
let last=performance.now();
function loop(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(playing){
    if(state==="play"||state==="inventory"||state==="trade"){clock+=dt;anim.mining=anim.eating=false;if(state!=="play")anim.crack=null;
      update(dt);updateMobs(dt);updateVillage(dt);updateBoss(dt);breed(dt);growCrops(dt);animate(dt);tickFurnaces(dt);if((waterTimer+=dt)>.25){waterTimer=0;world.flowStep();}if((saveTimer+=dt)>5){saveTimer=0;save();}}
    render();
  }
  requestAnimationFrame(loop);
}
// Menu background: a slowly rotating preview world.
world=new World(4444);player={x:8,y:world.height(8,8)+14,z:8,vy:0,yaw:0,pitch:-.35};
function menuSpin(){if(!playing){player.yaw+=.0015;render();}requestAnimationFrame(menuSpin);}
show("menu");requestAnimationFrame(loop);requestAnimationFrame(menuSpin);
