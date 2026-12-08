// Builds dist/brio-chat-snippet.php: the PHP snippet with the CSS and JS inlined,
// ready to paste into Code Snippets (which takes code without the opening <?php tag).
// Usage: node chatbot/build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(here, 'src', f), 'utf8').replace(/\r\n/g, '\n');

const css = read('brio-chat.css').trim();
const js = read('brio-chat.js').trim();
for (const [name, code] of [['CSS', css], ['JS', js]]) {
  if (/<\?|\?>|<\/(script|style)/i.test(code)) {
    throw new Error(`${name} contains a sequence that would break the PHP template (<? ?> </script> </style>)`);
  }
}

let php = read('brio-chat.php');
php = php.replace('/*__BRIO_CHAT_CSS__*/', () => css).replace('/*__BRIO_CHAT_JS__*/', () => js);
if (php.includes('__BRIO_CHAT_')) throw new Error('A placeholder was not replaced');
php = php.replace(/^<\?php\s*\n/, '');

mkdirSync(join(here, 'dist'), { recursive: true });
writeFileSync(join(here, 'dist', 'brio-chat-snippet.php'), php);
console.log(`dist/brio-chat-snippet.php written (${php.length.toLocaleString()} chars)`);
