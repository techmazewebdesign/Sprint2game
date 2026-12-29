/* Builds dist/pipeline-rescue.html: one self-contained page that runs the game in offline solo mode. */
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const out = [
  '<title>AI Pipeline Rescue</title>',
  '<meta name="claude:search" content="AI Pipeline Rescue is a learning game built from Sprint 2 material on RAG. You follow a question as it flows through a painted pipe, find a leak and a leftover, pick a tool, repair the cause and open the deploy gate. A graffiti-styled puzzle and debugging game with a practice pipe and five playable Sprint 2 levels.">',
  '<meta name="claude:viewport-fit-sides" content="cover">',
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bangers&family=Permanent+Marker&family=Rubik:wght@400;500;600;700&family=Rubik+Wet+Paint&display=swap">',
  '<style>\n' + read('client/style.css') + '</style>',
  '<div id="app"></div>',
  '<script>\n' + read('engine/sim.js') + '</script>',
  '<script>\n' + read('data/missions.js') + '</script>',
  '<script>\n' + read('data/engineer.js') + '</script>',
  '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>',
  '<script>\n' + read('client/nav.js') + '</script>',
  '<script>\n' + read('client/world3d.js') + '</script>',
  '<script>\n' + read('client/game.js') + '</script>'
].join('\n');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/pipeline-rescue.html'), out);
console.log('Wrote dist/pipeline-rescue.html (' + out.length + ' bytes)');

/* docs/: the same game as a complete static site (GitHub Pages, or any web folder). No server needed. */
const page = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
  '<meta name="description" content="A 3D learning game built from Sprint 2 material: explore six distinct 3D environments, solve concept checkpoints, repair five AI pipeline levels and practice 90 training questions.">\n' +
  out.split('\n').filter((l) => !l.startsWith('<meta name="claude:')).join('\n')
    .replace('<div id="app"></div>', '</head>\n<body>\n<div id="app"></div>')
    .replace('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js', 'vendor/three.min.js') + '\n</body>\n</html>\n';
fs.mkdirSync(path.join(root, 'docs/vendor'), { recursive: true });
fs.writeFileSync(path.join(root, 'docs/index.html'), page);
fs.copyFileSync(path.join(root, 'client/vendor/three.min.js'), path.join(root, 'docs/vendor/three.min.js'));
fs.writeFileSync(path.join(root, 'docs/.nojekyll'), '');
console.log('Wrote docs/ (static site)');
