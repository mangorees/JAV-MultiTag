const fs = require('fs');
const raw = fs.readFileSync('JAV-MultiTag-V2/test/artifacts/v372/_t8_run_out.json', 'utf8');
const j = JSON.parse(raw.slice(0, raw.lastIndexOf('}')));
j.results.filter((r) => r.cfg.startsWith('probe')).slice(0, 6).forEach((r) => console.log(r.cfg + ' => ' + r.data));
const first = j.results.find((r) => r.cfg === 'v1280|right|baseline');
console.log('first err row detail present:', JSON.stringify(first).slice(0, 200));
