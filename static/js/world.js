"use strict";
const CS=16,CH=80,SEA=30;
class World{
  constructor(seed,changes={}){this.seed=seed>>>0;this.changes=changes;this.chunks=new Map();this.tops=new Map();this.flow=new Set();}
  hash(x,y,z){let h=this.seed^Math.imul(x|0,374761393)^Math.imul(y|0,1103515245)^Math.imul(z|0,668265263);
    h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967296;}
  noise(x,z,s,salt){x/=s;z/=s;const xi=Math.floor(x),zi=Math.floor(z),f=t=>t*t*(3-2*t),u=f(x-xi),v=f(z-zi),
    h=(a,b)=>this.hash(a,salt,b);
    return(h(xi,zi)*(1-u)+h(xi+1,zi)*u)*(1-v)+(h(xi,zi+1)*(1-u)+h(xi+1,zi+1)*u)*v;}
  biome(x,z){const t=this.noise(x,z,170,7),m=this.noise(x,z,140,8);
    if(t>.62)return"Desert";if(t<.34)return"Snowy Peaks";return m>.52?"Forest":"Plains";}
  height(x,z){const t=this.noise(x,z,170,7);
    const hill=Math.max(0,Math.min(1,(.42-t)*5));
    let h=24+this.noise(x,z,64,1)*16+this.noise(x,z,20,2)*5+hill*this.noise(x,z,40,3)*22;
    return Math.min(CH-12,Math.floor(h));}
  generate(cx,cz){
    const d=new Uint8Array(CS*CS*CH),x0=cx*CS,z0=cz*CS;
    const set=(x,y,z,id,onlyAir)=>{x-=x0;z-=z0;if(x<0||z<0||x>=CS||z>=CS||y<0||y>=CH)return;const i=(y*CS+z)*CS+x;if(!onlyAir||!d[i])d[i]=id;};
    const ores=[[COAL,.018,60],[COPPER,.012,50],[IRON,.009,36],[REDSTONE,.006,18],[GOLD,.004,18],[AMETHYST,.003,16],[EMERALD,.002,24]];
    for(let z=z0;z<z0+CS;z++)for(let x=x0;x<x0+CS;x++){
      const h=this.height(x,z),b=this.biome(x,z),beach=h<=SEA+1||b==="Desert";
      for(let y=0;y<=Math.max(h,SEA);y++){
        let id=AIR;
        if(y===0)id=BEDROCK;
        else if(y<h-3){id=STONE;let r=this.hash(x>>1,y>>1,z>>1),acc=0;
          for(const[o,p,max]of ores){acc+=p;if(r<acc){if(y<max)id=o;break;}}}
        else if(y<h)id=beach?SAND:DIRT;
        else if(y===h)id=beach?SAND:(b==="Snowy Peaks"?SNOW:GRASS);
        else if(y<=SEA)id=WATER;
        set(x,y,z,id);
      }
    }
    // grass and flowers
    for(let z=z0;z<z0+CS;z++)for(let x=x0;x<x0+CS;x++){
      const h=this.height(x,z),b=this.biome(x,z);if(h<=SEA+1||(b!=="Plains"&&b!=="Forest"))continue;
      const r=this.hash(x,77,z),patch=this.noise(x,z,14,11);
      if(r<(patch>.55?.3:.06))set(x,h+1,z,TALL_GRASS,true);
      else if(r>.985||(patch<.25&&r>.9))set(x,h+1,z,[DANDELION,POPPY,CORNFLOWER,DAISY,TULIP][this.noise(x,z,9,12)*5|0],true);
    }
    // trees and cacti (check a margin so they cross chunk borders)
    for(let z=z0-2;z<z0+CS+2;z++)for(let x=x0-2;x<x0+CS+2;x++){
      const r=this.hash(x,99,z),b=this.biome(x,z),h=this.height(x,z);
      if(h<=SEA+1)continue;
      if(b==="Desert"){if(r<.006)for(let k=1;k<=3;k++)set(x,h+k,z,CACTUS);continue;}
      if(r>=(b==="Forest"?.025:b==="Snowy Peaks"?.008:.004))continue;
      const pick=this.hash(x,97,z);
      const kind=b==="Snowy Peaks"?"spruce":b==="Forest"?(pick<.4?"birch":pick<.47?"spruce":"oak"):(pick<.2?"cherry":pick<.35?"birch":"oak");
      const[log,leaf]={oak:[LOG,LEAVES],birch:[BIRCH_LOG,BIRCH_LEAVES],spruce:[SPRUCE_LOG,SPRUCE_LEAVES],cherry:[CHERRY_LOG,CHERRY_LEAVES]}[kind];
      const th=(kind==="spruce"?6:kind==="birch"?5:4)+(this.hash(x,98,z)*3|0);
      const disc=(dy,rad)=>{for(let dz=-rad;dz<=rad;dz++)for(let dx=-rad;dx<=rad;dx++)
        if(!(rad>0&&Math.abs(dx)===rad&&Math.abs(dz)===rad))set(x+dx,h+dy,z+dz,leaf,true);};
      if(kind==="spruce"){disc(th+2,0);disc(th+1,1);for(let dy=th,k=0;dy>2;dy--,k++)disc(dy,k%2?2:1);}
      else for(let dy=th-2;dy<=th+1;dy++)disc(dy,dy<th?2:1);
      for(let k=1;k<=th;k++)set(x,h+k,z,log);
    }
    for(const k in (this.changes[cx+","+cz]||{}))d[k]=this.changes[cx+","+cz][k];
    return d;
  }
  chunk(cx,cz){const k=cx+","+cz;let c=this.chunks.get(k);
    if(!c){c={cx,cz,data:this.generate(cx,cz),dirty:true,mesh:null};this.chunks.set(k,c);}return c;}
  get(x,y,z){if(y<0)return BEDROCK;if(y>=CH)return AIR;const cx=Math.floor(x/CS),cz=Math.floor(z/CS);
    return this.chunk(cx,cz).data[(y*CS+(z-cz*CS))*CS+(x-cx*CS)];}
  set(x,y,z,id){if(y<0||y>=CH)return;const cx=Math.floor(x/CS),cz=Math.floor(z/CS),lx=x-cx*CS,lz=z-cz*CS,i=(y*CS+lz)*CS+lx,k=cx+","+cz;
    this.chunk(cx,cz).data[i]=id;(this.changes[k]||(this.changes[k]={}))[i]=id;this.tops.delete(x+","+z);
    if(!solid(id)&&isPlant(this.get(x,y+1,z)))this.set(x,y+1,z,AIR); // plants need ground
    // neighbours too, because shading reaches across chunk borders
    for(const dx of[0,lx===0?-1:lx===CS-1?1:0])for(const dz of[0,lz===0?-1:lz===CS-1?1:0])this.chunk(cx+dx,cz+dz).dirty=true;
    for(const[a,b,c]of[[0,0,0],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])this.flow.add((x+a)+","+(y+b)+","+(z+c));}
  // highest block that casts a shadow in this column
  top(x,z){const k=x+","+z;let t=this.tops.get(k);if(t===undefined){t=CH-1;while(t>0){const id=this.get(x,t,z);if(opaque(id)||isLeaves(id))break;t--;}this.tops.set(k,t);}return t;}
  // Minecraft-like water: falls first, spreads 7 blocks, two sources make a new source.
  flowStep(){
    const todo=[...this.flow].slice(0,600),changes=[];
    for(const key of todo){this.flow.delete(key);
      const[x,y,z]=key.split(",").map(Number),id=this.get(x,y,z);
      if(id===WATER||(id!==AIR&&!isWater(id)&&!isPlant(id))||y<1||y>=CH)continue;
      let next=AIR,sources=0,best=8;
      const above=isWater(this.get(x,y+1,z));
      for(const[a,c]of[[1,0],[-1,0],[0,1],[0,-1]]){const n=this.get(x+a,y,z+c);if(!isWater(n))continue;
        if(n===WATER)sources++;
        const under=this.get(x+a,y-1,z+c);
        if(n===WATER||solid(under)||under===WATER)best=Math.min(best,n===WATER||n===FALLING?0:n-29);}
      const under=this.get(x,y-1,z);
      if(sources>=2&&(solid(under)||under===WATER))next=WATER;
      else if(above)next=FALLING;
      else if(best<7)next=30+best;
      if(next!==id&&!(next===AIR&&isPlant(id)))changes.push([x,y,z,next]);
    }
    for(const c of changes)this.set(...c);
  }
}
