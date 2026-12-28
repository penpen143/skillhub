import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

const html = readFileSync('index.html', 'utf8');
const open = html.indexOf('<script>');
const close = html.indexOf('</script>', open + 8);
if (open < 0 || close < 0) throw new Error('Could not find the application script in index.html');
new Script(html.slice(open + 8, close), { filename: 'index.html inline script' });
console.log('Frontend JavaScript syntax: OK');
