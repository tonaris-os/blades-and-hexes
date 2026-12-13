import { workerJobs } from './map-town-workers.js';
import { harborServices } from './map-npc-system.js';

const roles = [
  { id: 'guard', title: '城鎮守衛', home: [3, 0], names: ['米拉', '奧蕾', '艾雪', '塔芮', '凱雅', '西妲', '蕾恩', '羅菈', '薇格', '露夏', '瑪嵐', '雅岑'] },
  { id: 'merchant', title: '行商', home: [-3, 1], names: ['羅莎', '梅琳', '薇岑', '桑瑪', '緹洛', '蓮莎', '芮妲', '艾綺', '菲菈', '索琳', '芙奈', '米塔'] },
  { id: 'smith', title: '鐵匠', home: [-3, -1], names: ['巴倫', '埃德', '葛朗', '伊罕', '洛鐸', '貝克', '鐵洛', '達蒙', '岑伍', '奧羅', '克里', '貝林'] },
  { id: 'healer', title: '煉金與兌換商', home: [1, 3], names: ['芮雅', '蘇菈', '荷芙', '阿妲', '彌羅', '露芮', '艾莎', '諾琳', '瑪榛', '西蘭', '妮爾', '莉菲'] },
  { id: 'guide', title: '旅路嚮導', home: [0, -3], names: ['塔維', '洛森', '莫蘭', '拉傑', '伊恩', '坎托', '烏澤', '狄爾', '菲斯', '凱諾', '奧文', '席洛'] },
  { id: 'warehouse', title: '倉庫管理員', home: [-1, 4], names: ['瑟芮', '羅恩', '奧菈', '梅塔', '赫林', '瑪梧', '凱勒', '艾蓮', '伊森', '羅嵐', '奈薇', '塔洛'] },
];

const capitalHomes = { guard: [3, -2], merchant: [-6, 6], smith: [-2, -2], healer: [2, 6], guide: [2, 2], warehouse: [-4, 5], teleporter: [-4, 2] };
const buildings = {
  building: [43, 84], 'town-center': [87, 171], 'capital-keep': [130, 188],
};

export function placeTownPeople(region,cellAt,protectedRoad,{homes,reserved=[]}={}){
  const profiles=roles.map(role=>({id:role.id,title:role.title,name:role.names[(region.district??1)-1],
    home:region.capital?capitalHomes[role.id]:role.home,facing:16}));
  const npcs=homes?placeHarborPeople(region.spawn,homes,cellAt,reserved):
    placePeople(region.spawn,profiles,cellAt,protectedRoad,{minDistance:2,range:7,separation:2.3});
  const capital=Boolean(homes||region.capital);
  const jobs=workerJobs.map(job=>({id:job.id,title:job.title,name:job.title,
    home:capital?job.capitalHome:job.home,job}));
  const workers=placePeople(region.spawn,jobs,cellAt,protectedRoad,
    {minDistance:4,range:capital?23:13,separation:3.1,reserved:[...npcs,...reserved]});
  return {npcs,workers};
}

function placeHarborPeople(spawn,homes,cellAt,reserved){
  const posts=Object.entries(homes).map(([id,[dx,dy]])=>({
    id,...harborServices[id],x:spawn.x+dx,y:spawn.y+dy,harbor:true,facing:16,
  }));
  const used=[...posts,...reserved,...reserved.map(npc=>npc.approach)];
  for(const npc of posts){
    const {x,y}=npc;
    const stops=[{x,y:y+1},{x:x-1,y},{x:x+1,y},{x,y:y-1}]
      .filter(point=>!cellAt(point.x,point.y).blocked&&!used.some(p=>p.x===point.x&&p.y===point.y));
    if(cellAt(x,y).blocked||!stops.length)throw Error('Invalid harbor post for '+npc.id);
    npc.approach=stops[0];used.push(npc.approach);
  }
  return posts;
}

function placePeople(spawn, profiles, cellAt, protectedRoad, { minDistance, range, separation, reserved = [] }) {
  const key = (x, y) => x + ',' + y;
  const occupied = new Set(reserved.map(({ x, y }) => key(x, y)));
  const approaches = new Set(reserved.map(({ approach }) => key(approach.x, approach.y)));
  const silhouettes = [];
  const margin = range + 5;
  for (let dy = -margin; dy <= margin; dy++) for (let dx = -margin; dx <= margin; dx++) {
    const prop = cellAt(spawn.x + dx, spawn.y + dy).prop;
    const size = buildings[prop];
    if (size) silhouettes.push({ sx: (dx + dy) * 24, base: (dy - dx) * 12 + 12, width: size[0], height: size[1] });
  }
  const squares = [];
  for (let dy = -range; dy <= range; dy++) for (let dx = -range; dx <= range; dx++) {
    const distance = Math.hypot(dx, dy);
    if (distance <= minDistance || distance > range) continue;
    const x = spawn.x + dx, y = spawn.y + dy;
    const tile = cellAt(x, y);
    if (tile.blocked || tile.prop || occupied.has(key(x, y)) || protectedRoad(x, y)) continue;
    const sx = (dx + dy) * 24, sy = (dy - dx) * 12;
    const hidden = silhouettes.some(item => Math.abs(sx - item.sx) < item.width &&
      item.base > sy && item.base - item.height < sy - 12);
    squares.push({ x, y, dx, dy, hidden });
  }

  const people = [];
  for (const { home: [homeX, homeY], ...profile } of profiles) {
    const score = square => (square.dx - homeX) ** 2 + (square.dy - homeY) ** 2 + (square.hidden ? 25 : 0);
    const available = squares.filter(({ x, y }) => !approaches.has(key(x, y)) &&
      people.every(npc => Math.hypot(x - npc.x, y - npc.y) >= separation) &&
      reserved.every(npc => Math.hypot(x - npc.x, y - npc.y) >= 2.3));
    available.sort((a, b) => score(a) - score(b));
    for (const { x, y } of available) {
      const stops = [[x - 1, y], [x, y + 1], [x + 1, y], [x, y - 1]]
        .map(([x, y]) => ({ x, y })).filter(stop => !occupied.has(key(stop.x, stop.y)) &&
          !approaches.has(key(stop.x, stop.y)) && !cellAt(stop.x, stop.y).blocked);
      const distance = stop => Math.abs(stop.x - spawn.x) + Math.abs(stop.y - spawn.y);
      stops.sort((a, b) => distance(a) - distance(b));
      if (!stops.length) continue;
      const [approach] = stops;
      occupied.add(key(x, y));
      approaches.add(key(approach.x, approach.y));
      people.push({ ...profile, x, y, approach });
      break;
    }
  }
  return people;
}

export function townNpcDialogue(npc, region) {
  if(npc.reply)return npc.reply;
  switch (npc.id) {
    case 'guard': return region.capital ? '從廣場往外有四座城門。北門通往荒野，渡港門外有商街，沿路一直走就能到碼頭。' :
      '歡迎來到' + region.name + '。離開前可以先找嚮導問路。鎮外的道路和渡口都標在左下方。';
    case 'guild': return harborServices.guild.reply;
    case 'researcher': return harborServices.researcher.reply;
    case 'merchant': return '這裡有旅途需要的草包、藥水，還有從' + region.area + '收來的獸材。';
    case 'smith': return '把裝備和強化卷軸交給我。強化前可以查看成功率與失敗風險。';
    case 'healer': return '帶來強化粉末和怪物材料，就能換武防卷軸或煉金材料。';
    case 'warehouse': return '寄放的道具可到任一城鎮的倉庫管理員處領取。';
    default: return '我熟悉' + region.name + '附近的路。選一條路，我可以把方向指給你看。';
  }
}
