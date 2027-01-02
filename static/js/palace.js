"use strict";
// The overworld armor palaces and weapon sites, their loot chests and bosses.
const CELL=192,WCELL=320,SPEAR=220,TRIDENT=221;
const PALACES={
  sky:{name:"Sky Crown Temple",boss:"stormhorn",slot:0,key:210,R:34},
  stone:{name:"Stone Heart Fortress",boss:"grumrock",slot:1,key:211,R:26},
  sunken:{name:"Sunken Palace",boss:"tidemaw",slot:2,key:212,R:26},
  wild:{name:"Wild Root Sanctuary",boss:"thornmother",slot:3,key:213,R:16},
  arena:{name:"Hunter's Arena",boss:"ironhorn",weapon:SPEAR,R:14},
  drowned:{name:"Drowned Temple",boss:"abysswarden",weapon:TRIDENT,R:26}
};
// A repeating 2x2 pattern: every kind exists many times and is never far away.
World.prototype.palaceAt=function(cx,cz){
  this.palaces??=new Map();const k=cx+","+cz;
  if(!this.palaces.has(k)){
    const type=["sky","stone","sunken","wild"][((cx%2+2)%2)+((cz%2+2)%2)*2];
    let x=cx*CELL+76+(this.hash(cx,601,cz)*40|0),z=cz*CELL+76+(this.hash(cx,602,cz)*40|0);
    for(let t=0;t<4;t++){const v=this.nearestVillage(x,z,1);if(!v||Math.hypot(v.x-x,v.z-z)>VR+PALACES[type].R+4)break;x+=t%2?0:60;z+=t%2?60:0;}
    const h=this.height(x,z),floor={sky:Math.max(52,Math.min(62,h+18)),stone:9,sunken:17,wild:Math.max(SEA+2,h)}[type];
    const p={key:k,type,x,z,h,y:floor,chests:[]};
    p.chests=(type==="sky"?[[-7,-7],[7,-7]]:[[-7,-7],[7,7]]).map(([a,b])=>[x+a,floor+1,z+b]);
    this.palaces.set(k,p);
  }
  return this.palaces.get(k);
};
// Weapon sites sit on their own wider grid, away from palaces and villages.
World.prototype.weaponAt=function(cx,cz){
  this.weapons??=new Map();const k="w"+cx+","+cz;
  if(!this.weapons.has(k)){
    const type=((cx+cz)%2+2)%2?"drowned":"arena",R=PALACES[type].R;
    let x=cx*WCELL+110+(this.hash(cx,701,cz)*100|0),z=cz*WCELL+110+(this.hash(cx,702,cz)*100|0);
    const blocked=()=>{const v=this.nearestVillage(x,z,1);if(v&&Math.hypot(v.x-x,v.z-z)<VR+R+6)return true;
      const a=Math.floor(x/CELL),b=Math.floor(z/CELL);
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const p=this.palaceAt(a+i,b+j),m=PALACES[p.type].R+R+2;if(Math.abs(p.x-x)<m&&Math.abs(p.z-z)<m)return true;}
      return false;};
    for(let t=0;t<12&&blocked();t++){if(t%2)z+=47;else x+=53;}
    const floor=type==="drowned"?17:Math.max(SEA+2,this.height(x,z));
    const p={key:k,type,x,z,y:floor};p.chests=[[x-7,floor+1,z-7]];
    this.weapons.set(k,p);
  }
  return this.weapons.get(k);
};
World.prototype.palacesNear=function(x,z,range=2){
  const cx=Math.floor(x/CELL),cz=Math.floor(z/CELL),out=[];
  for(let a=-range;a<=range;a++)for(let b=-range;b<=range;b++)out.push(this.palaceAt(cx+a,cz+b));
  const wx=Math.floor(x/WCELL),wz=Math.floor(z/WCELL);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)out.push(this.weaponAt(wx+a,wz+b));
  return out.sort((m,n)=>Math.hypot(m.x-x,m.z-z)-Math.hypot(n.x-x,n.z-z));
};
// Block of palace p at offset (dx,y,dz), or undefined to keep the terrain.
function palaceBlock(p,dx,y,dz,ground){
  const ax=Math.abs(dx),az=Math.abs(dz),m=Math.max(ax,az),F=p.y,chest=p.chests.some(c=>c[0]===p.x+dx&&c[1]===y&&c[2]===p.z+dz);
  const pillar=ax===5&&az===5,rim=m===9;
  if(p.type==="sky"){ // climbable stepped mountain with an open temple on top
    const top=F-Math.max(0,m-10);
    if(m<=34&&y<=top&&y>ground)return y===top?(top>F-6?SNOW:STONE):STONE;
    if(m<=10){if(y===F)return rim?GOLD_TRIM:COBBLE;if(y>F){if(chest)return CHEST;
      if((ax===8&&az%4===0)||(az===8&&ax%4===0))return y<=F+6?SNOW_BRICK:y===F+7?GOLD_TRIM:AIR;
      return y===F+7&&m===8?SNOW_BRICK:AIR;}}
    else if(m<=34&&y>top&&y<=F+12)return AIR;
    return;
  }
  if(p.type==="stone"){ // hall deep underground, reached by a long staircase from the surface
    if(m<=10&&y>=F-1&&y<=F+8){
      if(y<=F-1)return COBBLE;if(y===F)return (ax+az)%4===0?COBBLE:STONE;
      if(chest)return CHEST;if(y===F+8)return COBBLE;
      if(m===10)return dx===10&&az<=1&&y<=F+3?AIR:COBBLE;
      if(pillar)return y===F+4?GOLD_TRIM:COBBLE;return AIR;}
    // stairs: one block up for every block east of the door
    const step=dx-10,sy=F+Math.max(0,step);
    if(step>0&&az<=2&&sy<=ground+1){if(az===2)return y>=sy&&y<=sy+4&&y<=ground+1?COBBLE:undefined;
      if(y===sy)return COBBLE;if(y>sy&&y<=sy+4)return AIR;}
    return;
  }
  if(p.type==="arena"){ // round sand arena ringed by stone seats
    const d=Math.hypot(dx,dz);if(d>14.4||y<F-3)return;if(y<F)return STONE;if(y===F)return d<=10?((ax+az)%7===0?STONE:SAND):COBBLE;
    if(chest)return CHEST;
    if(d>10.5){if(ax<=1&&dz>0)return AIR;const top=F+3+Math.min(3,d-10.5|0);return y<=top?(y===top&&(dx+dz&1)?GOLD_TRIM:COBBLE):AIR;}
    return AIR;
  }
  if(p.type==="drowned"){const id=palaceBlock({...p,type:"sunken"},dx,y,dz,ground);return id===PRISM?MOSSY:id;}
  if(p.type==="sunken"){ // glass-roofed hall on a lake bed, stairs lead down from the shore
    const step=dx-10,sy=F+Math.max(0,step);
    if(step>0&&az<=2&&sy<=SEA+1){if(y<sy)return COBBLE;if(y===sy)return COBBLE;if(y>sy&&y<=sy+3)return az===2?GLASS:AIR;if(y===sy+4)return GLASS;}
    if(m<=10&&y>=F-1&&y<=F+8){
      if(y<=F)return (ax+az)%5===0?GOLD_TRIM:PRISM;if(chest)return CHEST;if(y===F+8)return (ax%4===0||az%4===0)?PRISM:GLASS;
      if(m===10){if(dx===10&&az<=1&&y<=F+3)return AIR;return y<=F+2||ax%5===0&&az%5===0||ax===10&&az===10?PRISM:GLASS;}
      if(pillar)return y===F+4?GOLD_TRIM:PRISM;return AIR;}
    if(m<=20){if(m===20)return y<=SEA+1&&y>F-2?STONE:y>SEA+1?AIR:undefined;if(y<F-1)return;if(y===F-1)return SAND;return y<=SEA?WATER:AIR;}
    return;
  }
  if(m<=13){ // wild root sanctuary: a walled garden of giant roots
    if(y<F-3)return;if(y<F)return DIRT;if(y===F)return m<=8?((ax+az)%3===0?DIRT:GRASS):GRASS;
    if(chest)return CHEST;
    if(m===12){if(az<=1&&dx===12&&y<=F+3)return AIR;return y<=F+4+((dx+dz&3)===0?1:0)?((dx*7+dz*3&5)===0?LEAVES:LOG):AIR;}
    if(ax===9&&az===9&&y<=F+7)return LOG;
    if(y===F+7&&(ax===9||az===9)&&m===9)return LEAVES;
    if(y===F+1&&m<12&&(dx*31+dz*17&15)===0&&m>8)return POPPY;
    return AIR;
  }
}
function placePalaces(world,cx,cz,set){
  const x0=cx*CS,z0=cz*CS,px=Math.floor(x0/CELL),pz=Math.floor(z0/CELL);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
    buildSite(world,world.palaceAt(px+a,pz+b),x0,z0,set);
  }
  const wx=Math.floor(x0/WCELL),wz=Math.floor(z0/WCELL);
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)buildSite(world,world.weaponAt(wx+a,wz+b),x0,z0,set);
}
function buildSite(world,p,x0,z0,set){
    const R=PALACES[p.type].R;
    if(p.x+R<x0||p.x-R>=x0+CS||p.z+R<z0||p.z-R>=z0+CS)return;
    for(let x=Math.max(x0,p.x-R);x<=Math.min(x0+CS-1,p.x+R);x++)for(let z=Math.max(z0,p.z-R);z<=Math.min(z0+CS-1,p.z+R);z++){
      const ground=world.height(x,z);
      for(let y=1;y<CH;y++){const id=palaceBlock(p,x-p.x,y,z-p.z,ground);if(id!==undefined)set(x,y,z,id);}
    }
}
/* ---------- loot ---------- */
let chests={},beaten=[],openChest=null,boss=null,bossTimer=0,telegraph=null,rooted=0;
const rnd=(a,b)=>a+(Math.random()*(b-a+1)|0);
const gear=id=>({id,n:1,d:ITEMS[id].dur});
function randomLoot(slots,tool){
  const pool=[[IRON_INGOT,2,6],[GOLD_INGOT,1,4],[BREAD,2,5],[ARROW,4,12],[COAL_ITEM,3,8],[APPLE,1,4],[EMERALD_GEM,1,4],[STRING,2,5]];
  for(let k=0;k<5;k++){const[id,a,b]=pool[rnd(0,pool.length-1)];slots[rnd(0,26)]={id,n:rnd(a,b)};}
  if(Math.random()<tool){let i=rnd(0,26);while(slots[i])i=(i+1)%27;slots[i]=gear(136+rnd(0,4));} // rare diamond tool
  return slots;
}
function chestAt(pos){
  const key=pos.join();
  if(!chests[key]){const p=world.palacesNear(pos[0],pos[2],1)[0];
    const natural=p&&p.chests.some(c=>c.join()===key);
    chests[key]=natural?randomLoot(Array(27).fill(null),.12):Array(27).fill(null);}
  return chests[key];
}
function bossReward(p){
  const P=PALACES[p.type],slots=randomLoot(Array(27).fill(null),.25);
  if(P.weapon)slots[13]=gear(P.weapon);else{slots[12]=gear(196+P.slot);slots[14]={id:P.key,n:1};}
  const pos=[p.x,p.y+1,p.z];world.set(...pos,CHEST);chests[pos.join()]=slots;
}
/* ---------- bosses ---------- */
const insideArena=p=>Math.abs(player.x-p.x-.5)<9.5&&Math.abs(player.z-p.z-.5)<9.5&&player.y>p.y&&player.y<p.y+8;
function endFight(){if(boss){const i=mobs.indexOf(boss.mob);if(i>=0)mobs.splice(i,1);}boss=null;telegraph=null;rooted=0;$("bossbar").hidden=true;}
function onBossDeath(){
  const p=boss.palace;beaten.push(p.key);bossReward(p);burst([p.x,p.y+1,p.z],GOLD_TRIM,40);
  endFight();message(PALACES[p.type].name+" conquered! The reward chest is in the middle of the hall.");messageTime=6;save();
}
const bossPower=()=>[.5,.7,1,1.35][difficulty];
function updateBoss(dt){
  rooted=Math.max(0,rooted-dt);
  if(!boss){
    if((bossTimer+=dt)<.5||player.hp<=0)return;bossTimer=0;
    const p=world.palacesNear(player.x,player.z,1)[0];
    if(!p||beaten.includes(p.key)||!insideArena(p))return;
    const type=PALACES[p.type].boss,m={...makeMob(type,p.x+.5,p.y+1.01,p.z-5.5),boss:true};
    mobs.push(m);boss={mob:m,palace:p,cool:2.5,step:0,dash:0};$("bossbar").hidden=false;message(MOB_TYPES[type].name+" awakens!");
    return;
  }
  const{mob:m,palace:p}=boss,T=MOB_TYPES[m.type];
  if(player.hp<=0||Math.hypot(player.x-p.x,player.z-p.z)>20||Math.abs(player.y-p.y)>14)return endFight();
  $("bossname").textContent=T.name;$("bossfill").style.width=Math.max(0,m.hp/T.hp*100)+"%";
  const dx=player.x-m.x,dz=player.z-m.z,dist=Math.hypot(dx,dz)||1,rage=m.hp<T.hp/2?1.4:1;
  m.hurt-=dt;m.walk+=dt*5;boss.cool-=dt*rage;
  let vx=0,vz=0;
  if(boss.dash>0){boss.dash-=dt;vx=boss.dx*13;vz=boss.dz*13;}
  else{m.yaw=Math.atan2(-dx,-dz);if(dist>T.hw+1.1&&!telegraph){vx=dx/dist*T.speed*rage;vz=dz/dist*T.speed*rage;}}
  const limit=8.5-T.hw,nx=m.x+vx*dt,nz=m.z+vz*dt;
  if(Math.abs(nx-p.x-.5)<limit)m.x=nx;else boss.dash=0;if(Math.abs(nz-p.z-.5)<limit)m.z=nz;else boss.dash=0;
  m.y=p.y+1.01+(m.type==="tidemaw"?1+Math.sin(m.walk*.5)*.5:0);
  if(boss.pull>0){boss.pull-=dt;const s=2.6*dt/dist,px=player.x-dx*s,pz=player.z-dz*s;
    if(!collides(px,player.y,player.z))player.x=px;if(!collides(player.x,player.y,pz))player.z=pz;}
  // contact damage
  if(dist<T.hw+.8&&player.y<m.y+T.h&&player.y+1.8>m.y&&m.cool<=0){m.cool=1.4;attacked((boss.dash>0?9:6)*bossPower());player.vy=6;}
  m.cool-=dt;
  if(telegraph){
    telegraph.t-=dt;
    if(Math.random()<dt*30)burst([Math.floor(telegraph.x),Math.floor(p.y+1),Math.floor(telegraph.z)],telegraph.tile,1);
    if(telegraph.t<=0){const t=telegraph;telegraph=null;t.run();}
  }else if(boss.cool<=0){boss.cool=3.2;bossAttack(m,p,dx,dz,dist);}
}
function volley(m,dx,dz,count,spread,color,dmg,speed){
  const base=Math.atan2(dz,dx),d=Math.hypot(dx,dz),y=m.y+MOB_TYPES[m.type].h*.7;
  for(let k=0;k<count;k++){const a=base+(k-(count-1)/2)*spread;
    shoot(m.x,y,m.z,Math.cos(a)*d,player.y+1-y+d*d*4.5/(speed*speed),Math.sin(a)*d,speed,false,dmg*bossPower());arrows[arrows.length-1].color=color;}
}
function bossAttack(m,p,dx,dz,dist){
  const step=boss.step++%2,here={x:player.x,z:player.z};
  if(m.type==="stormhorn"){
    if(step===0)telegraph={t:.9,x:m.x,z:m.z,tile:WOOL,run(){boss.dash=.8;const d=Math.hypot(player.x-m.x,player.z-m.z)||1;boss.dx=(player.x-m.x)/d;boss.dz=(player.z-m.z)/d;}};
    else telegraph={t:1.1,...here,tile:GOLD_TRIM,run(){for(let y=0;y<7;y++)burst([Math.floor(here.x),p.y+1+y,Math.floor(here.z)],GOLD_TRIM,5);
      if(Math.hypot(player.x-here.x,player.z-here.z)<2)attacked(9*bossPower());}}; // lightning
  }else if(m.type==="grumrock"){
    if(step===0)telegraph={t:1.2,x:m.x,z:m.z,tile:COBBLE,run(){for(let a=0;a<12;a++)burst([Math.floor(m.x+Math.cos(a/2)*4),p.y+1,Math.floor(m.z+Math.sin(a/2)*4)],COBBLE,4);
      if(Math.hypot(player.x-m.x,player.z-m.z)<6.5&&onGround()){attacked(10*bossPower());player.vy=9;}}}; // jump to avoid the slam
    else volley(m,dx,dz,3,.18,[.5,.5,.55],6,14);
  }else if(m.type==="tidemaw"){
    if(step===0)volley(m,dx,dz,5,.2,[.3,.6,1],5,13);
    else telegraph={t:.8,x:m.x,z:m.z,tile:PRISM,run(){boss.dash=.7;const d=Math.hypot(player.x-m.x,player.z-m.z)||1;boss.dx=(player.x-m.x)/d;boss.dz=(player.z-m.z)/d;}};
  }else if(m.type==="ironhorn"){
    const charge=t=>({t,x:m.x,z:m.z,tile:SAND,run(){boss.dash=.75;const d=Math.hypot(player.x-m.x,player.z-m.z)||1;boss.dx=(player.x-m.x)/d;boss.dz=(player.z-m.z)/d;}});
    if(step===0)telegraph=charge(.7);
    else telegraph={t:.8,x:m.x,z:m.z,tile:COBBLE,run(){for(let a=0;a<16;a++)burst([Math.floor(m.x+Math.cos(a/2.5)*3),p.y+1,Math.floor(m.z+Math.sin(a/2.5)*3)],SAND,3);
      if(Math.hypot(player.x-m.x,player.z-m.z)<4.2)attacked(8*bossPower());}}; // wide spear sweep: step back
  }else if(m.type==="abysswarden"){
    if(step===0)volley(m,dx,dz,3,.22,[.2,.9,.8],6,18);
    else telegraph={t:.6,x:m.x,z:m.z,tile:MOSSY,run(){boss.pull=1.6;message("A whirlpool drags you in!");}};
  }else{
    if(step===0){volley(m,dx,dz,3,.14,[.3,.75,.2],5,16);
      if(mobs.filter(o=>o.type==="spider").length<2&&m.hp<MOB_TYPES.thornmother.hp*.75)mobs.push(makeMob("spider",p.x+.5+(Math.random()<.5?-6:6),p.y+1.01,p.z+.5));}
    else telegraph={t:1,...here,tile:LEAVES,run(){if(Math.hypot(player.x-here.x,player.z-here.z)<2.2){rooted=2.5;attacked(6*bossPower());message("Roots hold your feet!");}}};
  }
}
/* ---------- guidance ---------- */
function palaceHint(){
  if(!playing)return"";
  const have=new Set(inv.filter(Boolean).map(s=>s.id));
  if(have.has(NETHER_KEY))return"\nYou hold the Nether Key. The Nether opens in a coming update.";
  const near=world.palacesNear(player.x,player.z,1),line=(label,p)=>p?`\n${label}: ${PALACES[p.type].name}\n  X ${p.x} Y ${p.y} Z ${p.z} (${Math.round(Math.hypot(p.x-player.x,p.z-player.z))} m)`:"";
  return line("Palace",near.find(p=>PALACES[p.type].key&&!beaten.includes(p.key)&&!have.has(PALACES[p.type].key)))
    +line("Weapon",near.find(p=>PALACES[p.type].weapon&&!beaten.includes(p.key)&&!have.has(PALACES[p.type].weapon)));
}
