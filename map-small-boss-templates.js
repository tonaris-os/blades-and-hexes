// Each landscape supplies its own titles, palette and preferred silhouettes.
// The location and floor epithet make the title stable and unique without serial numbers.
const themes = {
  coast:    { titles:['潮鉗領主','鹽霧追獵者','礁甲守衛','沉帆祭司','浪脊飛龍'], colors:['#4f9f9b','#d78b69','#8ab6ad'], hue:185, families:['crab','warg','general','priest','drake'] },
  forest:   { titles:['古苔鉗王','藤影狼侯','橡盾衛長','螢枝祭者','森冠幼龍'], colors:['#67975d','#a3b85e','#7eaa87'], hue:105, families:['warg','priest','general','drake','crab'] },
  frost:    { titles:['冰稜甲王','霜牙獵首','雪鐵將軍','寒鐘巫祝','凜翼霜龍'], colors:['#91c6d4','#b5d9e3','#7c9fbd'], hue:200, families:['warg','drake','general','priest','crab'] },
  desert:   { titles:['赤砂螯王','逐日獵牙','黃銅戰將','星砂占祭','沙棘飛龍'], colors:['#d9a858','#c77e49','#e2c787'], hue:35, families:['crab','drake','general','priest','warg'] },
  mountain: { titles:['岩脊巨螯','雲崖狼王','玄石武將','山風祭師','嵐角飛龍'], colors:['#889b91','#b09b7a','#789ca8'], hue:160, families:['general','warg','drake','crab','priest'] },
  swamp:    { titles:['腐泥鉗王','幽沼獵獸','沉木甲將','苔碑巫祝','毒潭沼龍'], colors:['#79945a','#668c75','#aa9b57'], hue:90, families:['crab','priest','warg','drake','general'] },
  volcanic: { titles:['熔殼螯王','燼鬃凶牙','黑鐵焰將','赤脈火祭','熔翼炎龍'], colors:['#d76a43','#edaa51','#a45144'], hue:12, families:['drake','general','crab','warg','priest'] },
  ruins:    { titles:['斷碑甲王','荒墟獵首','殘銅古將','失文祭官','遺王骨龍'], colors:['#a89274','#b7a890','#7b8e8d'], hue:35, families:['general','priest','warg','crab','drake'] },
  autumn:   { titles:['落楓巨螯','朱葉狼侯','赤竹武將','暮鐘祭師','丹羽飛龍'], colors:['#c7754b','#d6a04c','#9b675b'], hue:25, families:['warg','general','priest','drake','crab'] },
  jungle:   { titles:['翠殼鉗王','雨林獵牙','藤鎧衛將','雷樹祭司','碧羽飛龍'], colors:['#58a67b','#9abf54','#4c9a94'], hue:135, families:['drake','warg','priest','crab','general'] },
  steppe:   { titles:['草丘鉗王','長風狼首','雲馬戰將','遙星祭者','疾風蒼龍'], colors:['#b2a65e','#8fa275','#c4b782'], hue:75, families:['warg','general','drake','priest','crab'] },
  marsh:    { titles:['蓮甲螯王','河影追獵者','碧水護將','渡月祭師','蘆波水龍'], colors:['#6aa9a0','#8aaf7c','#83b7c4'], hue:175, families:['crab','priest','drake','warg','general'] },
};
const floorEpithets=['門庭','迴廊','幽室','藏殿','深庭','斷層','秘域','淵心'];
export const smallVariantFamilies = ['crab', 'warg', 'general', 'priest', 'drake'];

function hash(value) {
  let result=2166136261;
  for (const character of value) result=Math.imul(result ^ character.codePointAt(0),16777619);
  return result >>> 0;
}

export function smallBossTemplate(region) {
  if(!region||region.core||region.kind==='settlement')return null;
  const theme=themes[region.theme];
  if (!theme || !region.id) return null;
  const seed=hash(region.id);
  const familyIndex=seed % theme.families.length;
  const familyKey=theme.families[familyIndex];
  // Titles are aligned to the five actual rig families.
  const title=theme.titles[smallVariantFamilies.indexOf(familyKey)];
  const floor=Math.max(1,Math.min(8,Number(region.floor)||1));
  const place=region.kind === 'dungeon'
    ? region.name.replace(/\s*\d+層$/, '')+'・'+floorEpithets[floor-1]
    : region.name;
  const parts=region.id.split('-');
  const index=region.kind==='field'?Number(parts.at(-1))-1:9+(Number(parts.at(-2))-1)*8+(floor-1);
  return {
    id:'small-boss-'+region.id,
    sigil:(region.district-1)*41+index,
    name:place+'的'+title,
    title,
    familyKey,
    alternateBody: Boolean((seed >>> 17) & 1),
    accent:theme.colors[(seed >>> 5) % theme.colors.length],
    adornment:(seed >>> 9) % 12,
    hue:(theme.hue + (seed >>> 14) % 31 - 15 + 360) % 360,
    echelon:region.kind === 'dungeon' ? Math.min(3,Math.floor((floor-1)/2)) : 0,
    skillVariant:(seed >>> 20) % 3,
  };
}
