import fs from 'node:fs';

const tauriConf = JSON.parse(fs.readFileSync('src-tauri/tauri.conf.json', 'utf8'));
const ver = tauriConf.version;

if (fs.existsSync('docs/index.html')) {
  let html = fs.readFileSync('docs/index.html', 'utf8');
  html = html
    .replace(/"softwareVersion":\s*"[^"]+"/g, `"softwareVersion": "${ver}"`)
    .replace(/Latest Release \(v[0-9.]+\)/g, `Latest Release (v${ver})`)
    .replace(/OpenNote v[0-9.]+/g, `OpenNote v${ver}`);
  fs.writeFileSync('docs/index.html', html, 'utf8');
}
