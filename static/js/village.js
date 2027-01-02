"use strict";
// Villages, villagers, trading and farming.
const REGION=128,VR=20;
World.prototype.villageAt=function(rx,rz){
  this.villages??=new Map();const key=rx+","+rz;
  if(!this.villages.has(key)){
    const x=rx*REGION+30+(this.hash(rx,501,rz)*68|0),z=rz*REGION+30+(this.hash(rx,502,rz)*68|0),b=this.biome(x,z),y=this.height(x,z);
    this.villages.set(key,(b==="Plains"||b==="Desert")&&y>SEA+1&&this.hash(rx,503,rz)<.75?{key,x,y,z,desert:b==="Desert",homes:[]}:null);
    const v=this.villages.get(key);if(v)v.blocks=villageBlocks(this,v);
  }
  return this.villages.get(key);
};
World.prototype.nearestVillage=function(x,z,range=2){
  const rx=Math.floor(x/REGION),rz=Math.floor(z/REGION);let best=null,bd=1e9;
  for(let a=-range;a<=range;a++)for(let c=-range;c<=range;c++){const v=this.villageAt(rx+a,rz+c);if(!v)continue;const d=Math.hypot(v.x-x,v.z-z);if(d<bd){bd=d;best=v;}}
  return best;
};
// Builds the whole village as a list of [x,y,z,id], relative to nothing (world coordinates).
function villageBlocks(world,v){
  const out=[],g=v.y,put=(x,y,z,id)=>out.push([v.x+x,g+y,v.z+z,id]);
  const ground=v.desert?SAND:GRASS,wall=v.desert?SAND:PLANKS,corner=v.desert?COBBLE:LOG,path=v.desert?PLANKS:COBBLE;
  for(let x=-VR;x<=VR;x++)for(let z=-VR;z<=VR;z++){
    for(let y=-5;y<0;y++)put(x,y,z,y<-2?STONE:v.desert?SAND:DIRT);
    put(x,0,z,Math.abs(x)<=1||Math.abs(z)<=1?path:ground);
    for(let y=1;y<=14;y++)put(x,y,z,AIR);
  }
  // well
  for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++){const edge=Math.abs(x)===2||Math.abs(z)===2;
    put(x,0,z,edge?COBBLE:WATER);put(x,-1,z,edge?COBBLE:WATER);if(edge)put(x,1,z,COBBLE);}
  for(const x of[-2,2])for(const z of[-2,2]){put(x,2,z,LOG);put(x,3,z,LOG);}
  for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++)put(x,4,z,COBBLE);
  const house=(cx,cz,door)=>{ // 7x7, door faces the road
    for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++){
      const ex=Math.abs(x)===3,ez=Math.abs(z)===3;put(cx+x,0,cz+z,COBBLE);
      for(let y=1;y<=3;y++)if(ex||ez){const window=y===2&&((ex&&Math.abs(z)<=1)||(ez&&Math.abs(x)<=1));put(cx+x,y,cz+z,ex&&ez?corner:window?GLASS:wall);}
      put(cx+x,4,cz+z,PLANKS);if(!ex&&!ez)put(cx+x,5,cz+z,Math.abs(x)<=1&&Math.abs(z)<=1?PLANKS:AIR);
    }
    put(cx,1,cz+door*3,AIR);put(cx,2,cz+door*3,AIR);
    v.homes.push([v.x+cx+.5,g+1.01,v.z+cz+.5]);
    return(x,y,z,id)=>put(cx+x,y,cz+z,id);
  };
  let h=house(-11,-9,1);h(-2,1,-2,BED);h(2,1,-2,TABLE);
  h=house(11,-9,1);h(-2,1,-2,FURNACE);h(2,1,-2,FURNACE);h(2,1,-1,TABLE);
  h=house(-11,9,-1);h(-2,1,2,BED);h(2,1,2,BED);
  h=house(0,-12,1);h(-2,1,-2,BED);h(2,1,-2,TABLE);
  // farms with an irrigation channel
  const farm=(x0,z0,w,d)=>{for(let x=0;x<w;x++)for(let z=0;z<d;z++){
    const edge=x===0||z===0||x===w-1||z===d-1,mid=x===(w>>1);
    put(x0+x,0,z0+z,edge?LOG:mid?WATER:FARMLAND);
    if(!edge&&!mid){const crop=z%3===0?CARROT0:z%3===1?WHEAT0:POTATO0;put(x0+x,1,z0+z,crop+(world.hash(x0+x,504,z0+z)*4|0));}}};
  farm(6,6,9,10);farm(-4,9,7,9);
  for(const[x,z]of[[-4,-4],[4,-4],[-4,4],[4,4],[-17,2],[17,-2]]){put(x,1,z,LOG);put(x,2,z,LOG);put(x,3,z,WOOL);}
  return out;
}
// Called from chunk generation, after trees and grass.
function placeVillages(world,cx,cz,set){
  const x0=cx*CS,z0=cz*CS;
  for(let a=-1;a<=1;a++)for(let c=-1;c<=1;c++){
    const v=world.villageAt(Math.floor(x0/REGION)+a,Math.floor(z0/REGION)+c);
    if(!v||v.x+VR<x0||v.x-VR>=x0+CS||v.z+VR<z0||v.z-VR>=z0+CS)continue;
    for(const[x,y,z,id]of v.blocks)if(x>=x0&&x<x0+CS&&z>=z0&&z<z0+CS)set(x,y,z,id);
  }
}
/* ---------- villagers ---------- */
const JOBS=[
  {name:"Farmer",color:[.5,.35,.18],hat:[.9,.78,.35],offers:[[[WHEAT,20],[EMERALD_GEM,1]],[[CARROT,18],[EMERALD_GEM,1]],[[POTATO,20],[EMERALD_GEM,1]],[[EMERALD_GEM,1],[BREAD,6]],[[EMERALD_GEM,8],[GOLDEN_APPLE,1]]]},
  {name:"Blacksmith",color:[.2,.2,.23],hat:[.12,.1,.1],offers:[[[COAL_ITEM,15],[EMERALD_GEM,1]],[[IRON_INGOT,4],[EMERALD_GEM,1]],[[EMERALD_GEM,7],[132,1]],[[EMERALD_GEM,9],[135,1]],[[EMERALD_GEM,14],[185,1]]]},
  {name:"Butcher",color:[.85,.85,.82],hat:[.7,.2,.2],offers:[[[RAW_CHICKEN,14],[EMERALD_GEM,1]],[[RAW_PORK,7],[EMERALD_GEM,1]],[[RAW_BEEF,10],[EMERALD_GEM,1]],[[EMERALD_GEM,1],[STEAK,5]],[[EMERALD_GEM,1],[COOKED_CHICKEN,8]]]},
  {name:"Fletcher",color:[.25,.45,.25],hat:[.35,.2,.1],offers:[[[STICK,32],[EMERALD_GEM,1]],[[STRING,14],[EMERALD_GEM,1]],[[EMERALD_GEM,1],[ARROW,16]],[[EMERALD_GEM,3],[BOW,1]]]}
];
let deadVillagers=[],villageTimer=0,trading=null;
function updateVillage(dt){
  if((villageTimer+=dt)<1)return;villageTimer=0;
  const v=world.nearestVillage(player.x,player.z,1);
  if(!v||Math.hypot(v.x-player.x,v.z-player.z)>60||!world.chunks.has(Math.floor(v.x/CS)+","+Math.floor(v.z/CS)))return;
  v.homes.forEach((home,i)=>{const id=v.key+":"+i;
    if(deadVillagers.includes(id)||mobs.some(m=>m.vid===id))return;
    if(!world.chunks.has(Math.floor(home[0]/CS)+","+Math.floor(home[2]/CS)))return;
    mobs.push({...makeMob("villager",...home),vid:id,job:i%JOBS.length,home});});
}
const countItem=id=>inv.reduce((a,s)=>a+(s&&s.id===id?s.n:0),0);
function canFit(id,n){return inv.reduce((a,s)=>a+(!s?maxStack(id):s.id===id?maxStack(id)-s.n:0),0)>=n;}
function trade([[give1,n],[get,m]]){
  if(countItem(give1)<n)return message("Not enough "+itemName(give1)+".");
  if(!canFit(get,m))return message("Your inventory is full.");
  let left=n;for(let i=0;i<inv.length&&left;i++)if(inv[i]?.id===give1){const k=Math.min(left,inv[i].n);inv[i].n-=k;left-=k;if(!inv[i].n)inv[i]=null;}
  give(get,m,ITEMS[get]?.dur);drawTrade();
}
function drawTrade(){
  const job=JOBS[trading.job],box=$("offers");$("tradetitle").textContent=job.name;box.textContent="";
  for(const offer of job.offers){const b=document.createElement("button"),[[a,n],[c,m]]=offer;
    const part=(id,k)=>{const img=document.createElement("img");img.src=icons[id];const s=document.createElement("span");s.textContent=k+" "+itemName(id);b.append(img,s);};
    part(a,n);b.append("\u2192 ");part(c,m);b.className="offer"+(countItem(a)<n?" no":"");b.onclick=()=>trade(offer);box.append(b);}
  $("emeralds").textContent="Your emeralds: "+countItem(EMERALD_GEM);
}
/* ---------- farming and breeding ---------- */
const CROPS=[[WHEAT0,SEEDS],[CARROT0,CARROT],[POTATO0,POTATO]];
const cropBase=id=>CROPS.find(([b])=>id>=b&&id<b+4)?.[0];
let cropTimer=0;
function growCrops(dt){
  if((cropTimer+=dt)<1)return;const step=cropTimer;cropTimer=0;
  for(const key of world.crops){const[x,y,z]=key.split(",").map(Number);
    if(!world.chunks.has(Math.floor(x/CS)+","+Math.floor(z/CS)))continue;
    const id=world.get(x,y,z),base=cropBase(id);
    if(base===undefined||id===base+3){world.crops.delete(key);continue;}
    if(Math.random()<step/35)world.set(x,y,z,id+1);}
}
function harvest(id){
  const base=cropBase(id),ripe=id===base+3,rand=(a,b)=>a+(Math.random()*(b-a+1)|0);
  if(base===WHEAT0){if(ripe)give(WHEAT);give(SEEDS,ripe?rand(1,3):1);}
  else give(base===CARROT0?CARROT:POTATO,ripe?rand(2,4):1);
}
function farmUse(hit){
  const s=inv[selected];if(!s||!hit)return false;const[x,y,z]=hit.pos;
  if(ITEMS[s.id]?.kind==="hoe"&&(hit.id===GRASS||hit.id===DIRT)&&!solid(world.get(x,y+1,z))){
    if(isPlant(world.get(x,y+1,z))){if(world.get(x,y+1,z)===TALL_GRASS&&Math.random()<.3)give(SEEDS);world.set(x,y+1,z,AIR);}
    world.set(x,y,z,FARMLAND);wear();return true;}
  const crop=CROPS.find(([,seed])=>seed===s.id);
  if(crop&&hit.id===FARMLAND&&world.get(x,y+1,z)===AIR){world.set(x,y+1,z,crop[0]);if(!--s.n)inv[selected]=null;drawSlots();return true;}
  return false;
}
const LOVES={cow:[WHEAT],sheep:[WHEAT],pig:[CARROT,POTATO],chicken:[SEEDS]};
function feed(m){
  const s=inv[selected];if(!s||!LOVES[m.type]?.includes(s.id)||m.baby>0||m.love>0||m.rest>0)return false;
  m.love=20;m.keep=true;if(!--s.n)inv[selected]=null;drawSlots();burst([Math.floor(m.x),Math.floor(m.y+1),Math.floor(m.z)],CHERRY_LEAVES,8);return true;
}
function breed(dt){
  for(const m of mobs){m.love=Math.max(0,(m.love||0)-dt);m.rest=Math.max(0,(m.rest||0)-dt);m.baby=Math.max(0,(m.baby||0)-dt);}
  for(const a of mobs)if(a.love>0){const b=mobs.find(b=>b!==a&&b.type===a.type&&b.love>0&&Math.hypot(a.x-b.x,a.z-b.z)<6);if(!b)continue;
    if(Math.hypot(a.x-b.x,a.z-b.z)>1.4){a.yaw=Math.atan2(-(b.x-a.x),-(b.z-a.z));a.move=1;a.think=.5;continue;}
    a.love=b.love=0;a.rest=b.rest=60;mobs.push({...makeMob(a.type,a.x,a.y,a.z),baby:90,keep:true});message("A baby "+MOB_TYPES[a.type].name.toLowerCase()+" was born!");}
}
