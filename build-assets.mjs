import { monsterSpriteKeys } from './map-monster-sheets.js';

export const assetFiles = [
  ['tree', './valley-trees.png'], ['house', './valley-houses.png'], ['rock', './valley-rocks.png'],
  ['bridge', './valley-bridge-wood.webp', 'webp'],
  ['ground', './valley-ground.webp', 'webp'],
  ['plant', './valley-plants.webp', 'webp'],
  ['world-ground', './world-ground.webp', 'webp'], ['world-props', './world-props.webp', 'webp'],
  ['world-houses', './world-houses.webp', 'webp'], ['town-center', './town-center.webp', 'webp'],
  ['capital-keep', './capital-keep.webp', 'webp'], ['capital-market', './capital-market.webp', 'webp'],
  ['town-npc', './town-npcs.webp', 'webp'],
  ['hero', './world-heroes.webp', 'webp'],
  ['pixel-battle', './world-pixel-battle.webp', 'webp'],
  ['summon', './world-summoned-jiangshi.webp', 'webp'],
  ['town-worker', './town-workers.webp', 'webp'],
  ['village-ground', './village-ground-art.webp', 'webp'],
  ['village-structures', './village-structures-art.webp', 'webp'],
  ['village-field', './village-field-art.webp', 'webp'],
  ['village-units', './village-units-art.webp', 'webp'],
  ['loot', './loot-icons-shop.webp', 'webp'],
  ['title', './title-crossed-greatswords.webp', 'webp'],
  ...monsterSpriteKeys.map(key => ['monster-' + key, './world-monster-' + key + '-32.webp', 'webp']),
];
