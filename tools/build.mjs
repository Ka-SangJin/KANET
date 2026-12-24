import {
  readFileSync,
  writeFileSync,
  mkdirSync
} from 'node:fs';

import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const read = path =>
  readFileSync(
    new URL('../' + path, import.meta.url),
    'utf8'
  );

const result = await build({
  entryPoints: [
    fileURLToPath(
      new URL('../src/ui.mjs', import.meta.url)
    )
  ],
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
  minify: false
});

const javascript = result.outputFiles[0].text;
const css = read('src/styles.css');

let html = read('lab.html');

html = html.replace(
  '<link rel="stylesheet" href="./src/styles.css">',
  () => '<style>\n' + css + '\n</style>'
);

html = html.replace(
  '<script type="module" src="./src/ui.mjs"></script>',
  () =>
    '<script type="module">\n' +
    javascript.replace(/<\/script/gi, '<\\/script') +
    '\n</script>'
);

mkdirSync(
  new URL('../dist/', import.meta.url),
  { recursive: true }
);

writeFileSync(
  new URL('../dist/KANET.html', import.meta.url),
  html
);

console.log('Built dist/KANET.html');