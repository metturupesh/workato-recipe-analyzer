'use strict';
const fs = require('node:fs');
const engine = require('./dist/analyzer.js');
const usage = 'node cli.cjs <recipe.json> [--format md|json] [--fail-on high|medium|low|none]';
function main(args) {
  if (args.length===1 && ['-h','--help'].includes(args[0])) {
    console.log(usage);
    return 0;
  }
  let format='md', threshold='none', filename;
  for (let i=0;i<args.length;i++) {
    if (args[i]==='--format') format=args[++i];
    else if (args[i]==='--fail-on') threshold=args[++i];
    else if (args[i].startsWith('-') || filename) throw new Error(usage);
    else filename=args[i];
  }
  if (!filename || !['md','json'].includes(format) || !['high','medium','low','none'].includes(threshold)) throw new Error(usage);
  let text;
  try {
    const entry = fs.statSync(filename);
    if (!entry.isFile() || entry.size>engine.MAX_BYTES) throw new Error();
    text = fs.readFileSync(filename,'utf8');
  } catch { throw new Error('Choose one readable local JSON file of up to 5 MiB.'); }
  const result=engine.analyze(text);
  process.stdout.write(format==='md' ? engine.markdown(result) : JSON.stringify(result,null,2)+'\n');
  const matched=threshold!=='none' && result.findings.some(f=>engine.weight[f.severity]>=engine.weight[threshold]);
  return matched ? 1 : 0;
}
try {process.exitCode = main(process.argv.slice(2));}
catch (err) {console.error(err.message); process.exitCode = 2;}
