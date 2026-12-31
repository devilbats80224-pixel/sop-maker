// Summarize the first confirmed failure, not the first N lines of successful work.
// The CI inputs are public isolated fixtures; still omit credential/PII-shaped lines.
const fs=require('node:fs');
const sensitive=/(?:authorization\s*[:=]|api[_ -]?key\s*[:=]|secret\s*[:=]|password\s*[:=]|bearer\s+[a-z0-9_.-]+|[a-z0-9_.+-]+@[a-z0-9.-]+\.[a-z]{2,}|data:image\/|-----BEGIN .*PRIVATE KEY-----)/i;
const failure=/(?:^\s*(?:not ok\b|✖|FAIL\b)|AssertionError|(?:TypeError|ReferenceError|SyntaxError|TimeoutError|Error):|first (?:actual )?failure)/i;
function summarize(log){
 const lines=String(log).split(/\r?\n/).map(l=>l.replace(/\x1b\[[0-9;]*m/g,''));
 const index=lines.findIndex(l=>failure.test(l)),start=index<0?Math.max(0,lines.length-18):Math.max(0,index-2),end=index<0?lines.length:Math.min(lines.length,index+19);
 const result=lines.slice(start,end).map(l=>sensitive.test(l)?'[sensitive-shaped line omitted]':l.slice(0,700)).filter(l=>l.trim()).join('\n');
 return (index<0?'No explicit failure marker; last available stage:\n':'First matching failure / surrounding case:\n')+(result||'(No diagnostic output)')+'\n';
}
if(require.main===module)process.stdout.write(summarize(fs.readFileSync(process.argv[2],'utf8')));
module.exports={summarize};
