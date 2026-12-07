# 《萬神紀元：刃與咒》2D 精靈圖修繕明細

## 本次替換

| 領域 | 已替換的繪製內容 | 主要檔案 |
| --- | --- | --- |
| 村莊與村民 | 換掉同一種人型剪影反覆套色的村莊襲擊者。現在分別使用斥候、火蜥及觸手怪圖格。村莊原有的城鎮中心、工房、城防、住民、全兵種、樹礦果叢與地表圖集繼續供正常遊戲使用。 | [map-village-rts-art.js](map-village-rts-art.js) |
| 世界人物 | 城鎮居民、NPC 與交通服務人員改用現存角色畫格。工作站換用品質一致的推車、礦石、田地、漿果叢、獵物、鷹架與箱件圖格。懸賞看板與領地路牌改用繪製好的招牌。 | [map-town-npc-art.js](map-town-npc-art.js)、[map-town-worker-art.js](map-town-worker-art.js)、[map-preview.js](map-preview.js) |
| 實體交通 | 馬車、雙馬、車篷木紋與車輪使用繪製圖格。五組車身畫格與鏡像覆蓋八方向，可見的側向車輪行駛時轉動。帆船、走私船、飛艇、碼頭、飛艇塔與停靠島也改接圖集。航行畫面加入帆索、欄杆、甲板紋理、海浪尾跡與雲山視差。 | [map-carriage-art.js](map-carriage-art.js)、[map-transport-art.js](map-transport-art.js) |
| 地表與文明地標 | 先用材質圖塊鋪設過渡地面，再換入已混合的地表快取。替換竹林、果叢、鳥居、巨石陣、金字塔、祭壇、沉船、羅馬柱、方尖碑、教堂、傳送拱門、驛站牌、燈籠、火盆與岩漿晶簇等場景繪製。 | [map-core-art.js](map-core-art.js)、[map-core-zones.js](map-core-zones.js)、[map-valley-ground.js](map-valley-ground.js)、[map-scene-sprites.js](map-scene-sprites.js) |
| 地面掉落 | 武器、副手、三類護甲、鞋帽與飾品改用 27 種圖示輪廓。技能書、卷軸、典籍殘頁及獎勵寶箱也已改用圖格，藥水、錢幣與怪物素材沿用現有掉落圖集。 | [map-gear-icons.js](map-gear-icons.js)、[map-loot-art.js](map-loot-art.js) |

新增場景圖集含 50 個 192×192 圖格，涵蓋場景物件、載具畫格及材質。道具圖集含 30 個 96×96 圖格，涵蓋 27 種裝備輪廓和 3 種書卷。地表與甲板以離屏快取重複使用材質，場景物件使用 2:1 貼地接觸陰影。

## 既有精靈圖覆蓋核對

- 200 張野外地圖合計 600 筆一般怪配置、264 筆精英配置、40 隻地圖首領、4 隻地區首領和 3 隻輪替世界首領。77 個美術鍵全部指向原始畫格或 128×128 怪物圖集。奧西里斯使用原始多方向圖集，八岐大蛇與太陽戰神使用既有手繪圖格。相關檔案為 [map-zone-spawn-registry.js](map-zone-spawn-registry.js)、[map-monster-art.js](map-monster-art.js) 與 [map-monster-raster.js](map-monster-raster.js)。
- 200 位古代英雄按職業定位共用原創 11 職畫格。村莊城鎮中心按時代使用對應外觀，同時透過既有建築層級細節呈現等級成長。
- 519 筆裝備模板皆有對應的圖集圖示。原有稀有掉落光柱、血條、接觸陰影、路徑標記和技能幾何屬於介面或特效。

正式版驗證包含圖集下載及解碼、圖格像素檢查、八向馬車繪製、怪物配置的圖格對應及裝備模板圖示覆蓋。實體手機效能未測。本版沒有更換原創玩家角色畫格。
