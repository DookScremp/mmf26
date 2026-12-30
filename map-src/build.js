// node build.js   ->  ../map.html (the map the app shows) and map-edit.html (drag things into place)
const fs = require('fs'), path = require('path'), esbuild = require('esbuild');

const here = (file) => path.join(__dirname, file);
const code = esbuild
  .buildSync({ entryPoints: [here('app.js')], bundle: true, minify: true, format: 'iife', write: false, logLevel: 'warning' })
  .outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const page = fs.readFileSync(here('page.html'), 'utf8').replace('/*__JS__*/', () => code);

fs.writeFileSync(here('../map.html'), page);
fs.writeFileSync(
  here('map-edit.html'),
  page.replace('<script>', '<script>window.EDIT=true</script><script>').replace('3D Site Map</title>', 'Map Editor</title>')
);
console.log('built map.html and map-edit.html');
