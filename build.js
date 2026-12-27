// node build.js : puts src/game.html and the libraries together into the single page index.html
const fs=require('fs'),path=require('path'),lib=f=>fs.readFileSync(path.join(__dirname,'src/lib',f),'utf8');
const three=lib('three.min.js'),parts={
  FNL:lib('FastNoiseLite.js').replace('//# sourceMappingURL=FastNoiseLite.js.map','').replace(/^export (default )?/gm,''),
  THREE:'!'+three.slice(three.indexOf('/**')),                      // without its deprecation notice
  CLIPS:lib('clips.json'),
  JOLT:lib('jolt-physics.wasm-compat.js').replace('export default Jolt;','')};
let s=fs.readFileSync(path.join(__dirname,'src/game.html'),'utf8');
for(const k in parts){if(parts[k].includes('</script'))throw Error(k+' would end its script early');s=s.replace(`/*${k}*/`,()=>parts[k])}
fs.writeFileSync(path.join(__dirname,'index.html'),s);
