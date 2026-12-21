const fs = require('fs');
const raw = fs.readFileSync('JAV-MultiTag-V2/test/artifacts/v372/_t8_run_out.json', 'utf8');
const i = raw.indexOf('{');
if (i < 0) { console.log('NO JSON START; head=' + JSON.stringify(raw.slice(0, 120))); process.exit(1); }
const end = raw.lastIndexOf('}');
console.log('len=' + raw.length + ' i=' + i + ' end=' + end + ' tail=' + JSON.stringify(raw.slice(end, end + 40)));
const j = JSON.parse(raw.slice(i, end + 1));
j.results.filter((r) => !r.cfg.startsWith('probe')).forEach((r) => {
    const d = r.data;
    if (!d) { console.log(r.cfg + ' | ERR=' + r.err); return; }
    console.log([r.cfg, r.vp.join('x'), 'fits=' + d.fitsViewport, 'rect=[' + d.panelRect.join(',') + ']',
        'pos=' + d.panelComputed.position, 'maxH=' + d.panelComputed.maxHeight,
        'right=' + d.rightMargin, 'left=' + d.leftMargin,
        d.scrollSources.map((s) => s.cls + ':' + s.scrollH + '/' + s.clientH + ':scroll=' + s.hasScroll).join(' ')
    ].join(' | '));
});
console.log('GUARD: ' + raw.trim().split('\n').pop());
