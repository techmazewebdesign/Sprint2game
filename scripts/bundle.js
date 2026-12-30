/* Builds dist/pipeline-rescue.html: one self-contained page that runs the game in offline solo mode. */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const out = [
  '<title>Rescue Protocol — Engineering Adventure</title>',
  '<meta name="claude:search" content="An original rescue adventure: restore businesses, infrastructure and orbital systems, rescue stranded people and build engineering knowledge.">',
  '<meta name="claude:viewport-fit-sides" content="cover">',
  '<style>\n' + read('client/style.css') + '\n' + read('client/adventure.css') + '\n' + read('client/coop.css') + '\n' + read('client/rescue-mission.css') + '</style>',
  '<div id="app"></div>',
  '<script>\n' + read('engine/sim.js') + '</script>',
  '<script>\n' + read('data/missions.js') + '</script>',
  '<script>\n' + read('data/engineer.js') + '</script>',
  '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>',
  '<script>\n' + read('client/nav.js') + '</script>',
  '<script>\n' + read('client/world3d.js') + '</script>',
  '<script>\n' + read('data/adventure.js') + '</script>',
  '<script>\n' + read('data/rescue-music.js') + '</script>',
  '<script>\n' + read('client/adventure3d.js') + '</script>',
  '<script>\n' + read('client/adventure.js') + '</script>',
  '<script>\n' + read('client/coop.js') + '</script>',
  '<script>\n' + read('client/game.js') + '</script>',
  '<script>\n' + read('client/rescue-mission-core.js') + '</script>',
  '<script>\n' + read('client/rescue-service-scene.js') + '</script>',
  '<script>\n' + read('client/rescue-mission-scene.js') + '</script>',
  '<script>\n' + read('client/rescue-mission.js') + '</script>'
].join('\n');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/pipeline-rescue.html'), out);
console.log('Wrote dist/pipeline-rescue.html (' + out.length + ' bytes)');

/* docs/: the same game as a complete static site (GitHub Pages, or any web folder). No server needed. */
const page = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
  '<meta name="description" content="Rescue businesses, structures and stranded crew across six distinct locations, including a space station and satellite. Explore, fix systems and build an engineering knowledge vault.">\n' +
  out.split('\n').filter((l) => !l.startsWith('<meta name="claude:')).join('\n')
    .replace('<div id="app"></div>', '</head>\n<body>\n<div id="app"></div>')
    .replace('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'vendor/three.min.js') + '\n</body>\n</html>\n';
fs.mkdirSync(path.join(root, 'docs/vendor'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/index.html'), page);
fs.copyFileSync(path.join(root, 'client/vendor/three.min.js'), path.join(root, 'docs/vendor/three.min.js'));
fs.writeFileSync(path.join(root, 'docs/.nojekyll'), '');
console.log('Wrote docs/ (static site)');
