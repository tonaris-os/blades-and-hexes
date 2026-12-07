export const civilizations=Object.freeze({
  east:{group:'亞洲',name:'東亞妖怪與幽冥',lore:'群島的東方航路由水澤、山野和湘西傳說交會，百鬼會在古戰場中映出另一副身形。'},
  southeast:{group:'亞洲',name:'南洋蘭納與高棉',lore:'南洋使節在群島抄錄蘭納貝葉經。星門一道刻著高棉那伽的蛇影，與遠方的羽蛇圖案遙相呼應。'},
  steppe:{group:'亞洲',name:'歐亞草原驛路',lore:'草原車伕以換馬驛站串連海港和火山大道，傳遞各文明的書信。'},
  norse:{group:'歐洲',name:'北歐諸神黃昏',lore:'火巨人的鍛爐和霜巨人的斷橋在古戰場重疊，女武神的幻影巡視古戰場。'},
  greek:{group:'歐洲',name:'希臘神話',lore:'青銅巨人、塞壬和冥界守門獸的傳說，沿海路流入群島。'},
  celtic:{group:'歐洲',name:'凱爾特航海傳說',lore:'墓灣水手以班西的哭聲辨認幽靈船何時靠岸。'},
  medieval:{group:'歐洲',name:'中世紀與文藝復興',lore:'煉金術師的抄本、商會帳簿與地中海學院的藏書一同登陸港鎮。'},
  maya:{group:'美洲',name:'瑪雅太陽神殿',lore:'古戰場把日輪、羽蛇與玉石凝成神殿幻境。原本散落各地的晶材在這裡聚集。'},
  mexica:{group:'美洲',name:'阿茲特克黑曜石傳說',lore:'黑曜石映出羽蛇飛行與捷豹武士巡狩的身影，形成火山島獨有的生態。'},
  andes:{group:'美洲',name:'印加與安地斯山路',lore:'來自安地斯的旅人把太陽聖所、石階與高山驛路的故事留在萬國祭壇。'},
  atlantic:{group:'美洲',name:'加勒比海與大西洋',lore:'走私者、海盜和幽靈水手沿島鏈交錯。墓灣的巫毒男爵源自海地傳說的奇幻改寫。'},
  algonquian:{group:'美洲',name:'北美原民・阿爾岡昆語族',lore:'深淵魔取材於包括奧吉布瓦在內的阿爾岡昆語族口傳。群島故事把飢餓與寒冷化為海溝幻影。'},
  powhatan:{group:'美洲',name:'北美原民・波瓦坦',lore:'港口草藥貿易商借用波瓦坦歷史人物的名字，職務和冒險皆為遊戲原創。'},
  egypt:{group:'非洲',name:'古埃及冥界與秤心',lore:'萬國祭壇的秤心意象連接金字塔古戰場。瑪特掌理贖罪，深海冥王在另一端守候。'},
});

export const zoneCivilizations=Object.freeze({
  'core-harbor':{name:'萬國會港',cultures:['east','southeast','andes','medieval','powhatan','egypt']},
  'core-bamboo':{name:'百鬼與雨林水路',cultures:['east','southeast','andes','atlantic','egypt']},
  'core-crypt':{name:'幽冥與大西洋航路',cultures:['east','celtic','atlantic']},
  'core-lava':{name:'黑曜神話與火巨人鍛爐',cultures:['mexica','greek','norse','east']},
  'core-abyss':{name:'冥海諸神祭域',cultures:['east','greek','algonquian','egypt','norse']},
});
