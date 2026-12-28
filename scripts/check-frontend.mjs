import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

const html = readFileSync('index.html', 'utf8');
const match = html.match(/<script>([\\s\\S]*?)<\\/script>/);
if (!match) throw new Error('Could not find the application script in index.html');
new Script(match[1], { filename: 'index.html inline script' });
console.log('Frontend JavaScript syntax: OK');
