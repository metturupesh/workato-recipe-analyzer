'use strict';
// Build a portable, offline HTML file. Only source scripts with a matching hash may run.
const {readFileSync,writeFileSync} = require('node:fs');
const {join} = require('node:path');
const {createHash} = require('node:crypto');
const read=file=>readFileSync(join(__dirname,'..','dist',file),'utf8').replace(/\r\n?/g,'\n');
function bundle() {
  let html=read('index.html');
  const css=read('styles.css');
  html=html.replace('<link rel="stylesheet" href="styles.css">',()=>`<style>${css}</style>`);
  const hashes=[];
  const scripts=[];
  for (const file of ['analyzer.js','samples.js','app.js']) {
    const js=read(file);
    if (/<\/script/i.test(js)) throw new Error(`Cannot inline ${file}. Escape script terminators first.`);
    hashes.push(`'sha256-${createHash('sha256').update(js).digest('base64')}'`);
    scripts.push(`<script>${js}</script>`);
    html=html.replace(`<script defer src="${file}"></script>`,'');
  }
  return html.replace("script-src 'self'",'script-src '+hashes.join(' '))
    .replace('</body>',()=>scripts.join('\n')+'\n</body>');
}
module.exports=bundle;
if (require.main===module) {
  const output=process.argv[2]||'RecipeLens.html';
  writeFileSync(output,bundle());
  console.log('Wrote '+output);
}
