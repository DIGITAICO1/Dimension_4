"use strict";
// Non-block items, recipes, mining rules and original 8x8 pixel icons.
const STICK=101,COAL_ITEM=102,RAW_COPPER=103,RAW_IRON=104,RAW_GOLD=105,COPPER_INGOT=106,IRON_INGOT=107,GOLD_INGOT=108,
  EMERALD_GEM=109,AMETHYST_GEM=110,REDSTONE_DUST=111,APPLE=112,GOLDEN_APPLE=113,BUCKET=114,WATER_BUCKET=115,RAW_BEEF=160,STEAK=161,RAW_PORK=162,COOKED_PORK=163,RAW_MUTTON=164,COOKED_MUTTON=165,
  RAW_CHICKEN=166,COOKED_CHICKEN=167,LEATHER=168,FEATHER=169,BONE=170,STRING=171,GUNPOWDER=172,ROTTEN_FLESH=173,ARROW=174,BOW=175,SEEDS=200,WHEAT=201,BREAD=202,CARROT=203,POTATO=204,BAKED_POTATO=205,NETHER_KEY=214;
const SHAPES={
  stick:["......##",".....##.","....##..","...##...","..##....",".##.....","##......","#......."],
  lump:["........","..###...",".#####..",".######.","########",".######.","..####..","........"],
  ingot:["........","........","...#####","..######",".######.","######..","#####...","........"],
  gem:["...##...","..####..",".######.","########",".######.","..####..","...##...","........"],
  dust:["........","...#....","..###.#.",".#####..","..####..",".######.","########","........"],
  apple:["....s...","...s....",".##.##..","#######.","#######.","#######.",".#####..","..#.#..."],
  pickaxe:["..####..",".#....##","#....s.#","....s..#","...s...#","..s.....",".s......","s......."],
  axe:["...##...","..####..",".#####..",".###s#..","...s##..","..s.....",".s......","s......."],
  shovel:[".....##.","....####","....####",".....##.","....s...","...s....","..s.....",".s......"],
  sword:["......##",".....###","....###.","...###..","#.###...",".##.....",".s#.....","s..#...."],
  bucket:["........","#......#","########","#wwwwww#",".#....#.",".#....#.","..####..","........"],
  feather:["......##",".....###","....###.","...###..","..###...",".s##....",".s......","s......."],
  bone:[".....##.",".....###","....###.","...##...","..##....",".###....","###.....",".##....."],
  string:["##......","..#.....","..#.....","...##...",".....#..",".....#..","......##","........"],
  arrow:[".....###","......##",".....s.#","....s...","...s....","#.s.....",".#......","..#....."],
  bow:["..ssss..",".s...#..","s...#...","s..#....","s.#.....","s#......",".#......","........"],
  helmet:["........","..####..",".######.",".##..##.",".#....#.","........","........","........"],
  chestplate:[".##..##.","###..###","########",".######.",".######.",".######.",".######.","........"],
  leggings:[".######.",".######.",".##..##.",".##..##.",".##..##.",".##..##.",".##..##.","........"],
  boots:["........","........",".##..##.",".##..##.",".##..##.","###..###","###..###","........"],
  hoe:[".#####..",".....##.",".....s#.","....s...","...s....","..s.....",".s......","s......."],
  seeds:["........",".##.....",".##..##.",".....##.","..##....","..##.##.",".....##.","........"],
  wheat:["..#...#.",".###.###","..###.#.","...###..","...s#...","..s.s...",".s...s..","s.....s."],
  bread:["........","....###.","..######",".######.","######..","#####...",".##.....","........"],
  carrot:[".....ss.","....sss.","...##s..","..####..",".####...",".###....","###.....","#......."],
  spear:["......##",".....###","....###.",".....#..","....s...","..ss....",".ss.....","ss......"],
  trident:["..#..#.#","...#..##","....#.#.",".....###","....s.#.","...s....",".ss.....","ss......"],
  heart:[".##.##..","#######.","#######.","#######.",".#####..","..###...","...#....","........"],
  meat:["....###.","...#####","..######","..#####.","...###..","..s.....","ss......",".s......"]
};
// 8x8 shapes are smoothed to 16x16 (Scale2x), then shaded and outlined.
const PIXELS=new Map(); // icon url -> canvas, reused for the 3D item in hand
function pixelIcon(shape,color,half){
  const src=SHAPES[shape],at=(x,y)=>src[y]?.[x]||".",big=Array.from({length:16},()=>Array(16).fill("."));
  for(let y=0;y<8;y++)for(let x=0;x<8;x++){const P=at(x,y),A=at(x,y-1),B=at(x+1,y),C=at(x-1,y),D=at(x,y+1);
    big[2*y][2*x]=C===A&&C!==D&&A!==B?A:P;big[2*y][2*x+1]=A===B&&A!==C&&B!==D?B:P;
    big[2*y+1][2*x]=D===C&&D!==B&&C!==A?C:P;big[2*y+1][2*x+1]=B===D&&B!==A&&D!==C?D:P;}
  const c=document.createElement("canvas");c.width=c.height=18;const g=c.getContext("2d");
  const full=(x,y)=>big[y]?.[x]&&big[y][x]!==".";
  for(let y=-1;y<17;y++)for(let x=-1;x<17;x++){
    if(!full(x,y)){if(full(x-1,y)||full(x+1,y)||full(x,y-1)||full(x,y+1)){g.fillStyle="#1b1414";g.fillRect(x+1,y+1,1,1);}continue;}
    const ch=big[y][x],base=ch==="s"?"#8a6236":ch==="w"?"#3f86e0":(half&&x>7?"#444444":color);
    const light=!full(x,y-1)||!full(x-1,y)?1.3:!full(x,y+1)||!full(x+1,y)?.68:1;
    g.fillStyle="rgb("+[1,3,5].map(k=>{const h=base.length===4?base[(k+1)/2]+base[(k+1)/2]:base.slice(k,k+2);return Math.min(255,parseInt(h,16)*light);}).join()+")";
    g.fillRect(x+1,y+1,1,1);
  }
  const url=c.toDataURL();PIXELS.set(url,c);return url;
}
const ITEMS={};
function item(id,name,shape,color,extra={}){ITEMS[id]={id,name,shape,color,...extra};}
item(STICK,"Stick","stick","#9a7040");
item(COAL_ITEM,"Coal","lump","#222");
item(RAW_COPPER,"Raw Copper","lump","#c06a44");
item(RAW_IRON,"Raw Iron","lump","#c9a892");
item(RAW_GOLD,"Raw Gold","lump","#d9a92c");
item(COPPER_INGOT,"Copper Ingot","ingot","#e0855a");
item(IRON_INGOT,"Iron Ingot","ingot","#e8e8ee");
item(GOLD_INGOT,"Gold Ingot","ingot","#ffd83c");
item(EMERALD_GEM,"Emerald","gem","#2ccd69");
item(AMETHYST_GEM,"Amethyst","gem","#a864dc");
item(REDSTONE_DUST,"Redstone","dust","#d72323");
item(APPLE,"Apple","apple","#d92f2f",{food:4});
item(GOLDEN_APPLE,"Golden Apple","apple","#ffd83c",{food:4,heal:8,always:true});

// Tools: tier 1 wood, 2 stone and copper, 3 iron
const MATERIALS=[["Wooden",PLANKS,1,2,60,"#b08a54"],["Stone",COBBLE,2,4,132,"#8d8d92"],
  ["Copper",COPPER_INGOT,2,5,190,"#e0855a"],["Iron",IRON_INGOT,3,6,250,"#e8e8ee"]];
const RECIPES=[];
function recipe(out,n,rows,key){
  const w=rows[0].length;RECIPES.push({out,n,w,h:rows.length,cells:rows.join("").split("").map(c=>c===" "?0:key[c])});
}
item(BUCKET,"Bucket","bucket","#d5d5dc",{stack:16});
item(WATER_BUCKET,"Water Bucket","bucket","#d5d5dc",{stack:1});
[[RAW_BEEF,"Raw Beef","#c8524c",2],[STEAK,"Steak","#7a4428",8],[RAW_PORK,"Raw Porkchop","#e89090",2],[COOKED_PORK,"Cooked Porkchop","#b87838",8],
 [RAW_MUTTON,"Raw Mutton","#c04858",2],[COOKED_MUTTON,"Cooked Mutton","#8a5030",6],[RAW_CHICKEN,"Raw Chicken","#e8c0a8",2],[COOKED_CHICKEN,"Cooked Chicken","#c88c48",6]]
 .forEach(([id,n,c,food])=>item(id,n,"meat",c,{food}));
item(ROTTEN_FLESH,"Rotten Flesh","meat","#7a8a3a",{food:3});
item(LEATHER,"Leather","ingot","#a8602c");item(FEATHER,"Feather","feather","#f4f4f4");item(BONE,"Bone","bone","#e6e2d2");
item(STRING,"String","string","#eeeeee");item(GUNPOWDER,"Gunpowder","dust","#777777");item(ARROW,"Arrow","arrow","#c8c8cc");
item(BOW,"Bow","bow","#eeeeee",{dur:384});
recipe(ARROW,4,["C","S","F"],{C:COBBLE,S:STICK,F:FEATHER});
recipe(BOW,1,[" SW","S W"," SW"],{S:STICK,W:STRING});
recipe(WOOL,1,["SS","SS"],{S:STRING});
recipe(BED,1,["WWW","PPP"],{W:WOOL,P:PLANKS});
// armor: ids 180+ ; slot 0 helmet, 1 chestplate, 2 leggings, 3 boots
[["Copper",COPPER_INGOT,"#e0855a",[1,4,3,2],130],["Iron",IRON_INGOT,"#e8e8ee",[2,6,5,2],220]].forEach(([label,mat,color,points,dur],m)=>{
  [["helmet","Helmet",["MMM","M M"]],["chestplate","Chestplate",["M M","MMM","MMM"]],["leggings","Leggings",["MMM","M M","M M"]],["boots","Boots",["M M","M M"]]]
  .forEach(([shape,word,rows],slot)=>{const id=180+m*4+slot;item(id,label+" "+word,shape,color,{armorSlot:slot,points:points[slot],dur});recipe(id,1,rows,{M:mat});});
});
recipe(BUCKET,1,["I I"," I "],{I:IRON_INGOT});
item(SEEDS,"Wheat Seeds","seeds","#6ab04a");item(WHEAT,"Wheat","wheat","#e4bc46");item(BREAD,"Bread","bread","#c88a34",{food:6});
item(CARROT,"Carrot","carrot","#f08420",{food:3});item(POTATO,"Potato","lump","#cba45c",{food:1});item(BAKED_POTATO,"Baked Potato","lump","#e8a838",{food:6});
recipe(BREAD,1,["WWW"],{W:WHEAT});
// diamond gear only comes from palaces
[["pickaxe","Pickaxe",1],["axe","Axe",5],["shovel","Shovel",3],["sword","Sword",8],["hoe","Hoe",1]].forEach(([kind,word,damage],k)=>
  item(136+k,"Diamond "+word,kind,"#5ce0dc",{kind,tier:4,speed:8,dur:1200,damage}));
[["helmet","Helmet",3],["chestplate","Chestplate",8],["leggings","Leggings",6],["boots","Boots",3]].forEach(([shape,word,points],slot)=>
  item(196+slot,"Diamond "+word,shape,"#5ce0dc",{armorSlot:slot,points,dur:700}));
[[210,"Storm Horn","#fbd654"],[211,"Stone Heart","#9a9aa8"],[212,"Tide Pearl","#6ad0ff"],[213,"Wild Root","#78b840"]]
  .forEach(([id,name,color])=>item(id,name,"gem",color,{stack:1,quest:true}));
item(NETHER_KEY,"Nether Key","gem","#ff5a28",{stack:1,quest:true});
item(220,"Spear","spear","#c8ccd8",{dur:500,damage:6,reach:4.8});
item(221,"Trident","trident","#40c8b8",{dur:400,damage:8});
recipe(NETHER_KEY,1,["AB","CD"],{A:210,B:211,C:212,D:213});
recipe(CHEST,1,["PPP","P P","PPP"],{P:PLANKS});
MATERIALS.forEach(([label,mat,tier,speed,dur,color],m)=>{item(190+m,label+" Hoe","hoe",color,{kind:"hoe",tier,speed,dur});recipe(190+m,1,["MM"," S"," S"],{M:mat,S:STICK});});
LOGS.forEach((log,k)=>recipe(PLANK_TYPES[k],4,["L"],{L:log}));
recipe(STICK,4,["P","P"],{P:PLANKS});
recipe(TABLE,1,["PP","PP"],{P:PLANKS});
recipe(FURNACE,1,["CCC","C C","CCC"],{C:COBBLE});
recipe(GOLDEN_APPLE,1,["GGG","GAG","GGG"],{G:GOLD_INGOT,A:APPLE});
MATERIALS.forEach(([label,mat,tier,speed,dur,color],m)=>{
  [["pickaxe","Pickaxe",["MMM"," S "," S "]],["axe","Axe",["MM","MS"," S"]],["shovel","Shovel",["M","S","S"]],["sword","Sword",["M","M","S"]]]
  .forEach(([kind,word,rows],k)=>{const id=120+m*4+k;item(id,label+" "+word,kind,color,{kind,tier,speed,dur,damage:{sword:3,axe:2,pickaxe:1,shovel:1}[kind]+[1,2,2,3][m]});recipe(id,1,rows,{M:mat,S:STICK});});
});

// Grid matching ignores where the shape sits in the grid; mirrored shapes also match.
// any kind of plank works wherever a recipe asks for planks
const generic=id=>PLANK_TYPES.includes(id)?PLANKS:id;
function findRecipe(ids,size){
  ids=ids.map(generic);
  const xs=[],ys=[];ids.forEach((id,i)=>{if(id){xs.push(i%size);ys.push(i/size|0);}});
  if(!xs.length)return null;
  const x0=Math.min(...xs),y0=Math.min(...ys),w=Math.max(...xs)-x0+1,h=Math.max(...ys)-y0+1;
  return RECIPES.find(r=>r.w===w&&r.h===h&&[false,true].some(flip=>
    r.cells.every((c,i)=>ids[(y0+(i/w|0))*size+x0+(flip?w-1-i%w:i%w)]===c)))||null;
}
const SMELT={[RAW_COPPER]:COPPER_INGOT,[RAW_IRON]:IRON_INGOT,[RAW_GOLD]:GOLD_INGOT,[COBBLE]:STONE,[SAND]:GLASS,[RAW_BEEF]:STEAK,[RAW_PORK]:COOKED_PORK,[RAW_MUTTON]:COOKED_MUTTON,[RAW_CHICKEN]:COOKED_CHICKEN,[POTATO]:BAKED_POTATO};
const FUEL={[COAL_ITEM]:8,[STICK]:.5,...Object.fromEntries([...LOGS,...PLANK_TYPES].map(id=>[id,1.5]))}; // items smelted per fuel
const SMELT_TIME=6;
const DROPS={[COAL]:COAL_ITEM,[COPPER]:RAW_COPPER,[IRON]:RAW_IRON,[GOLD]:RAW_GOLD,[EMERALD]:EMERALD_GEM,[AMETHYST]:AMETHYST_GEM,[REDSTONE]:REDSTONE_DUST};
// minimum pickaxe tier needed to get a drop
const NEEDS={[STONE]:1,[COBBLE]:1,[COAL]:1,[FURNACE]:1,[66]:2,[67]:1,[68]:1,[69]:1,[COPPER]:2,[IRON]:2,[GOLD]:3,[EMERALD]:3,[AMETHYST]:3,[REDSTONE]:3};
const TOOL_FOR={pickaxe:[STONE,COBBLE,COAL,COPPER,IRON,GOLD,EMERALD,AMETHYST,REDSTONE,FURNACE,66,67,68,69],axe:[...LOGS,...PLANK_TYPES,TABLE,CHEST],shovel:[GRASS,DIRT,SAND,SNOW,FARMLAND]};
function breakTime(block,held){
  const t=ITEMS[held],base=BLOCKS[block].time;
  if(t?.kind&&TOOL_FOR[t.kind]?.includes(block))return base/t.speed;
  return NEEDS[block]?base*2.5:base;
}
const maxStack=id=>ITEMS[id]?.dur?1:ITEMS[id]?.stack||64;
const itemName=id=>(BLOCKS[id]||ITEMS[id])?.name||"?";
function makeIcons(atlas){
  const out={};
  for(const b of BLOCKS)if(b){const c=document.createElement("canvas");c.width=c.height=TILE;
    c.getContext("2d").drawImage(atlas,(b.side%ATLAS_N)*TILE,Math.floor(b.side/ATLAS_N)*TILE,TILE,TILE,0,0,TILE,TILE);out[b.id]=c.toDataURL();}
  for(const i of Object.values(ITEMS))out[i.id]=pixelIcon(i.shape,i.color);
  SHAPES.empty=SHAPES.bucket.map(r=>r.replace(/w/g,"."));out[BUCKET]=pixelIcon("empty",ITEMS[BUCKET].color);
  return out;
}
const HUD={heart:pixelIcon("heart","#e32626"),heartHalf:pixelIcon("heart","#e32626",true),heartEmpty:pixelIcon("heart","#444"),
  meat:pixelIcon("meat","#b86a32"),meatHalf:pixelIcon("meat","#b86a32",true),meatEmpty:pixelIcon("meat","#444")};
