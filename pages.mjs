import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

function read(file, encoding = 'utf8') {
  return readFileSync(new URL(file, import.meta.url), encoding);
}

// Keep a single runtime for the editor, the shared viewer and standalone exports.
// The browser applies these same studio markers when exporting an HTML card.
const modules = ['setup', 'sky', 'galaxy', 'render', 'editor', 'interaction', 'media', 'gestures', 'opening'];
const studio = modules.map(name => read('src/client/' + name + '.js')).join('');
const player = studio
  .replace(/^\/\/ studio-begin\r?\n[\s\S]*?^\/\/ studio-end\s*$/gm, '')
  .replace("const seed = parse($('card-data').textContent);", 'const seed=letterData;')
  .replace('let color=rgb(config.color);', () => read('src/client/apply-card.js') + 'let color=rgb(config.color);');
if (!player.includes('const seed=letterData;') || !player.includes(read('src/client/apply-card.js')) ||
    player.includes('// studio-') || player.includes('/api/cards')) {
  throw Error('Check player initialization and editor-only sections');
}
const reader = read('src/client/receive.js').replace('{{player}}', () => player);

function page(name, runtime) {
  new Script(runtime, { filename: name + '.js' });
  function expand(template) {
    return template.replace(/\{\{([\w./-]+)\}\}/g, (_, file) => {
      if (file === 'runtime') return runtime;
      if (file.startsWith('assets/')) return read(file, 'base64');
      if (file.startsWith('vendor/')) return read(file);
      if (file.startsWith('src/') && file.endsWith('.css')) return expand(read(file));
      throw Error('Unknown template slot ' + file);
    });
  }
  return expand(read('src/' + name + '.html'));
}

export const studioPage = page('studio', studio);
export const readerPage = page('card', reader);
