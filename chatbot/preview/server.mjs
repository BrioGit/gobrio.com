// Local preview of the chat widget with a mock backend (no Claude calls).
// Usage: node chatbot/preview/server.mjs  ->  http://localhost:5179
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = (f) => readFileSync(join(here, '..', 'src', f), 'utf8');

const replies = [
  'BRIO is a consulting and software company. We implement and support [Litify](https://www.gobrio.com/services/legal-tech/) and Salesforce, build custom software, and offer AI and data services and staff augmentation.',
  'Yes. Our team includes **former lawyers and paralegals**, and we have supported 150+ law firms on Litify:\n\n- Implementations and migrations\n- Integrations with accounting, phones, and documents\n- Ongoing support\n\nSee [Legal tech](https://www.gobrio.com/services/legal-tech/).',
  'Happy to connect you with the team. What are your first and last name, work email, and company?',
];
let n = 0;

createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/message') {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const j = JSON.parse(body || '{}');
      setTimeout(() => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          conversation_id: j.conversation_id || '0123456789abcdef0123456789abcdef',
          reply: replies[n++ % replies.length],
        }));
      }, 900);
    });
    return;
  }
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>BRIO chat preview</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700&family=Work+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>body{margin:0;font-family:"Work Sans",sans-serif;color:#1A1A1A}
header{background:#003B5C;color:#fff;padding:80px 48px}h1{font-family:Manrope;font-weight:900;font-size:48px;margin:0 0 12px}
main{padding:48px;max-width:760px;line-height:1.6}</style>
<style>${src('brio-chat.css')}</style></head><body>
<header><h1>Legal technology from people who've practiced law.</h1><p>Preview page with a mock chat backend.</p></header>
<main><p>This page stands in for gobrio.com so the chat bubble can be checked locally. Replies are canned.</p></main>
<script>window.BRIO_CHAT = { endpoint: '/api/message', contactUrl: 'https://www.gobrio.com/contact/' };</script>
<script>${src('brio-chat.js')}</script></body></html>`;
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}).listen(5179, () => console.log('Preview on http://localhost:5179'));
