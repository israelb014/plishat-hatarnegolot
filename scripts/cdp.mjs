// Evaluate JS in the Android WebView over the DevTools protocol (adb forward tcp:9333 first).
// usage: node scripts/cdp.mjs "<expression>" [screenshot.png]
import { writeFileSync } from 'fs';
const list = await (await fetch('http://127.0.0.1:9333/json')).json();
const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
let id = 0; const pend = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const call = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await new Promise((r) => { ws.onopen = r; });
const r = await call('Runtime.evaluate', { expression: process.argv[2], returnByValue: true, awaitPromise: true });
console.log(JSON.stringify(r.result?.result?.value ?? r.result));
if (process.argv[3]) { const s = await call('Page.captureScreenshot', { format: 'png' }); writeFileSync(process.argv[3], Buffer.from(s.result.data, 'base64')); }
ws.close();
