"use strict";
const CS=16,CH=80,SEA=30;
class World{
  constructor(seed,changes={}){this.seed=seed>>>0;this.changes=changes;this.chunks=new Map();}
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
    // trees and cacti (check a margin so they cross chunk borders)
    for(let z=z0-2;z<z0+CS+2;z++)for(let x=x0-2;x<x0+CS+2;x++){
      const r=this.hash(x,99,z),b=this.biome(x,z),h=this.height(x,z);
      if(h<=SEA+1)continue;
      if(b==="Desert"){if(r<.006)for(let k=1;k<=3;k++)set(x,h+k,z,CACTUS);continue;}
      if(r>=(b==="Forest"?.025:.003))continue;
      const th=4+(this.hash(x,98,z)*3|0);
      for(let dy=th-2;dy<=th+1;dy++){const rad=dy<th?2:1;
        for(let dz=-rad;dz<=rad;dz++)for(let dx=-rad;dx<=rad;dx++)
          if(!(Math.abs(dx)===rad&&Math.abs(dz)===rad&&(dy!==th-2)))set(x+dx,h+dy,z+dz,LEAVES,true);}
      for(let k=1;k<=th;k++)set(x,h+k,z,LOG);
    }
    for(const k in (this.changes[cx+","+cz]||{}))d[k]=this.changes[cx+","+cz][k];
    return d;
  }
  chunk(cx,cz){const k=cx+","+cz;let c=this.chunks.get(k);
    if(!c){c={cx,cz,data:this.generate(cx,cz),dirty:true,mesh:null};this.chunks.set(k,c);}return c;}
  get(x,y,z){if(y<0)return BEDROCK;if(y>=CH)return AIR;const cx=Math.floor(x/CS),cz=Math.floor(z/CS);
    return this.chunk(cx,cz).data[(y*CS+(z-cz*CS))*CS+(x-cx*CS)];}
  set(x,y,z,id){if(y<0||y>=CH)return;const cx=Math.floor(x/CS),cz=Math.floor(z/CS),lx=x-cx*CS,lz=z-cz*CS,i=(y*CS+lz)*CS+lx,k=cx+","+cz;
    this.chunk(cx,cz).data[i]=id;(this.changes[k]||(this.changes[k]={}))[i]=id;this.chunk(cx,cz).dirty=true;
    if(lx===0)this.chunk(cx-1,cz).dirty=true;if(lx===CS-1)this.chunk(cx+1,cz).dirty=true;
    if(lz===0)this.chunk(cx,cz-1).dirty=true;if(lz===CS-1)this.chunk(cx,cz+1).dirty=true;}
}
