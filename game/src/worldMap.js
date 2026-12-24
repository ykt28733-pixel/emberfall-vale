// Emberfall Vale: one dense valley, eight named districts, a river with one bridge,
// and a lantern road that stitches every landmark into a single readable route.
export const WORLD = { w: 3400, h: 2500 };

export const LANDMARKS = [
  { id:'harbor',   name:'Lantern Harbor',  x:430,  y:2080, icon:'⚓', color:'#ffd166', lore:'Where every courier shift begins, beside the tide bells.' },
  { id:'market',   name:'Ember Market',    x:1180, y:1700, icon:'🏮', color:'#ff9f6e', lore:'Stalls, spice smoke, and the valley gossip exchange.' },
  { id:'mill',     name:'Old Bramble Mill',x:720,  y:920,  icon:'🌾', color:'#e9c46a', lore:'Its wheel turns even when the stream sleeps.' },
  { id:'lake',     name:'Crystal Lake',    x:1720, y:1080, icon:'💎', color:'#8ecae6', lore:'Fireflies gather here to trade light for stories.' },
  { id:'camp',     name:'Pinewood Camp',   x:1260, y:430,  icon:'🌲', color:'#95d5b2', lore:'Woodcutters leave soup on for passing couriers.' },
  { id:'tower',    name:'Watchtower',      x:2380, y:680,  icon:'🗼', color:'#cdb4db', lore:'From its top you can count every roof in the vale.' },
  { id:'chapel',   name:'Sunken Chapel',   x:2660, y:1560, icon:'🔔', color:'#a2d2ff', lore:'Half drowned, wholly stubborn, still ringing at dusk.' },
  { id:'shrine',   name:'Ember Shrine',    x:2920, y:360,  icon:'🔥', color:'#ff6b6b', lore:'The first lantern was lit here, and the last one is due tonight.' },
];
export const landmarkById = id => LANDMARKS.find(l => l.id === id);

// The lantern road: the route the whole game is built around.
export const ROAD = [
  [430,2080],[760,1960],[1180,1700],[980,1330],[720,920],[1080,640],[1260,430],
  [1560,760],[1720,1080],[1980,1400],[2280,1560],[2660,1560],[2620,1080],[2380,680],[2660,470],[2920,360]
];
// spur roads to the bridge and the chapel shore
export const SPURS = [
  [[1180,1700],[1560,1560],[1980,1400]],
  [[1720,1080],[1980,1400]],
  [[2380,680],[2520,1120],[2660,1560]],
];

// River: a smooth band down the east side; only the stone bridge crosses it.
export const riverX = y => 2050 + Math.sin(y / 420) * 170 + Math.sin(y / 137) * 40;
export const BRIDGE = { x: riverX(1400), y: 1400, w: 340, h: 92 };
export const inRiver = (x, y) =>
  Math.abs(x - riverX(y)) < 95 && !(Math.abs(x - BRIDGE.x) < BRIDGE.w / 2 && Math.abs(y - BRIDGE.y) < BRIDGE.h / 2);
export const inLake = (x, y) => ((x - 1720) / 330) ** 2 + ((y - 1080) / 210) ** 2 < 1;

// Deterministic scatter so every run (and every screenshot) shows the same vale.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const nearRoad = (x, y, d) => ROAD.concat(...SPURS).some(([rx, ry]) => (x - rx) ** 2 + (y - ry) ** 2 < d * d);

export function buildScenery() {
  const rnd = seededRandom(20261224);
  const trees = [], rocks = [], flowers = [], lamps = [], houses = [];
  for (let i = 0; i < 900 && trees.length < 340; i++) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 60 + rnd() * (WORLD.h - 120);
    if (inRiver(x, y) || inLake(x, y) || nearRoad(x, y, 95)) continue;
    if (LANDMARKS.some(l => (x - l.x) ** 2 + (y - l.y) ** 2 < 170 ** 2)) continue;
    trees.push({ x, y, r: 20 + rnd() * 22, hue: rnd(), pine: rnd() < 0.55 });
  }
  for (let i = 0; i < 130; i++) {
    const x = 60 + rnd() * (WORLD.w - 120), y = 60 + rnd() * (WORLD.h - 120);
    if (!inRiver(x, y) && !inLake(x, y)) rocks.push({ x, y, r: 8 + rnd() * 16, a: rnd() * 6.28 });
  }
  for (let i = 0; i < 700; i++) {
    const x = rnd() * WORLD.w, y = rnd() * WORLD.h;
    if (!inRiver(x, y) && !inLake(x, y)) flowers.push({ x, y, c: ['#ffd6e0','#fff3b0','#cdb4db','#ffffff'][i % 4] });
  }
  // houses cluster around the lived-in landmarks
  for (const l of LANDMARKS) {
    if (['lake','shrine'].includes(l.id)) continue;
    const n = l.id === 'market' ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.28 + rnd() * 0.5, d = 120 + rnd() * 130;
      const x = l.x + Math.cos(a) * d, y = l.y + Math.sin(a) * d * 0.75;
      if (inRiver(x, y) || inLake(x, y)) continue;
      houses.push({ x, y, w: 74 + rnd() * 40, h: 56 + rnd() * 30,
        wall: ['#f4e3c1','#eec9a3','#f7ead7','#e8b4a0'][i % 4],
        roof: ['#b5523c','#8c4a2f','#6d597a','#386641'][i % 4], stall: l.id === 'market' && i % 2 === 0 });
    }
  }
  // lantern posts along the road light the route at dusk
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [ax, ay] = ROAD[i], [bx, by] = ROAD[i + 1];
    const steps = Math.floor(Math.hypot(bx - ax, by - ay) / 190);
    for (let s = 0; s <= steps; s++) lamps.push({ x: ax + (bx - ax) * s / (steps || 1) + 34, y: ay + (by - ay) * s / (steps || 1) - 20 });
  }
  return { trees, rocks, flowers, lamps, houses };
}

export const NPCS = [
  { name:'Mabel',  home:'market', line:'Mind the wisps after dark, courier!' },
  { name:'Old Tam',home:'harbor', line:'Tide bells say a fine night for lanterns.' },
  { name:'Wren',   home:'mill',   line:'The wheel turned by itself again…' },
  { name:'Sable',  home:'lake',   line:'Fireflies follow a kind lantern.' },
  { name:'Bram',   home:'camp',   line:'Soup is on, if you have a minute.' },
  { name:'Ivo',    home:'tower',  line:'I can see the shrine from up here.' },
  { name:'Noor',   home:'chapel', line:'The bell rings for whoever is lost.' },
  { name:'Pip',    home:'market', line:'Your cart is faster than my pony!' },
];
