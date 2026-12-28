// node build.js : puts src/game.html, the world's files and the libraries together into the single page index.html
const fs=require('fs'),path=require('path'),lib=f=>fs.readFileSync(path.join(__dirname,'src/lib',f),'utf8');
const three=lib('three.min.js'),parts={
  FNL:lib('FastNoiseLite.js').replace('//# sourceMappingURL=FastNoiseLite.js.map','').replace(/^export (default )?/gm,''),
  THREE:'!'+three.slice(three.indexOf('/**')),                      // without its deprecation notice
  CLIPS:lib('clips.json'),
  JOLT:lib('jolt-physics.wasm-compat.js').replace('export default Jolt;',''),
  ITEMS:fs.readFileSync(path.join(__dirname,'src/items.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/weapons.js'),'utf8'),LOOK:fs.readFileSync(path.join(__dirname,'src/look_page.js'),'utf8'),LAND:fs.readFileSync(path.join(__dirname,'src/wonders.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/caves.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/land.js'),'utf8'),REGIONS:fs.readFileSync(path.join(__dirname,'src/regions.js'),'utf8'),LIFE:['quests','life','gather'].map(f=>fs.readFileSync(path.join(__dirname,`src/${f}.js`),'utf8')).join(''),WORLD:fs.readFileSync(path.join(__dirname,'src/world_page.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/life_page.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/land_page.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/wonder_page.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/rock_page.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/beast_page.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/keys_page.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/weapon_page.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/craft_page.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/deeds_page.js'),'utf8')+fs.readFileSync(path.join(__dirname,'src/touch_page.js'),'utf8')};
let s=fs.readFileSync(path.join(__dirname,'src/game.html'),'utf8');
for(const k in parts){if(parts[k].includes('</script'))throw Error(k+' would end its script early');s=s.replace(`/*${k}*/`,()=>parts[k])}
fs.writeFileSync(path.join(__dirname,'index.html'),s);
