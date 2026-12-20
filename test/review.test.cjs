'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {createHash} = require('node:crypto');
const {analyze, markdown, MAX_BYTES} = require('../dist/analyzer.js');
const sample = require('../dist/samples.js');
const bundle = require('../scripts/standalone.cjs');
const run = obj => analyze(JSON.stringify(obj));
const action = (input={}, provider='salesforce', name='find_record')=>({keyword:'action',provider,name,input});
const root = (...block)=>({keyword:'trigger',provider:'scheduler',name:'daily',block});
const ids = (...steps)=> run(root(...steps)).findings.map(f=>f.id);
const req = action({},'rest','send_request');
const recovery = {keyword:'catch',block:[action({},'slack','send_message')]};
const monitor = (...block)=>({keyword:'try',block});
const loop = (...block)=>({keyword:'foreach',block});

test('the shipped examples stay in sync with the UI',()=>{
  for (const key of ['original','revised']) {
    const raw=readFileSync(join(__dirname,'..','examples',key+'.recipe.json'),'utf8');
    assert.deepEqual(JSON.parse(raw),sample[key]);
  }
});
test('original demo flags the correct steps and scores 72',()=>{
  const r=run(sample.original);
  assert.equal(r.score,72);
  assert.equal(r.steps.length,8);
  assert.deepEqual(r.counts,{high:1,medium:2,low:2});
  assert.deepEqual(r.findings.map(f=>f.step),[5,5,8,5,7]);
  assert.deepEqual(r.apps,['Shopify','Salesforce','HTTP','Slack']);
  assert.equal(r.steps[4].path,'code.block[1].block[0].block[0]');
  assert.equal(r.steps[4].worst,'high');
  assert.equal(r.steps[4].findings,3);
});
test('revised sample clears all rules',()=>{
  const r=run(sample.revised);
  assert.equal(r.score,100);assert.equal(r.findings.length,0);
  assert.match(markdown(r),/No matches/);
});
test('API responses can contain stringified code and a byte order mark',()=>{
  const {name,code}=sample.original;
  assert.deepEqual(analyze('\uFEFF'+JSON.stringify({name,code:JSON.stringify(code)})),run(sample.original));
  assert.deepEqual(run({recipe:{code:[code],name}}),run(sample.original));
  assert.deepEqual(run({recipes:[sample.original]}),run(sample.original));
  assert.equal(run(code).name,'Imported recipe');
});
test('bad JSON, generic data and multi-recipe files fail without reflecting private values',()=>{
  for(const x of ['','{private-001','null','{"code":"private-001"}','[]','{"block":[]}',JSON.stringify({recipes:[sample.original,sample.original]})]) {
    assert.throws(()=>analyze(x),err=>!!err.message&&!err.message.includes('private-001'));
  }
});
test('invalid nested steps cannot get a clean score',()=>{
  for (const step of [null,{}, {keyword:'action',block:'invalid'},root()]) assert.throws(()=>run(root(step)));
  assert.deepEqual(ids(),['empty']);
});
test('limits reject oversized, deeply nested and excessively long workflows',()=>{
  assert.throws(()=>analyze('z'.repeat(MAX_BYTES+1)),/5 MiB/);
  let s=action();
  for(let i=0;i<50;i++) s=loop(s);
  assert.throws(()=>ids(s),/nested/);
  assert.throws(()=>ids(...Array(1000).fill(action())),/1,000/);
  assert.throws(()=>ids(action({values:Array(100002).fill(0)})),/numerous/);
  assert.throws(()=>ids(action({to:Array(3001).fill('user@example.invalid')})),/many findings/);
});
test('input values, connection metadata and arbitrary input keys stay out of reports',()=>{
  const doc=sample.original;
  const r=run({...doc,config:[{api_key:'config-placeholder'}]});
  for (const out of [JSON.stringify(r),markdown(r)]) {
    for (const key of ['EXAMPLE_ONLY','warehouse.example.com','#sample-ops','config-placeholder','_dp(']) assert.ok(!out.includes(key));
    assert.match(out,/input.headers.Authorization/);
  }
  const masked=run(root(action({'private-key-name':{api_key:'hidden-literal'}})));
  assert.doesNotMatch(JSON.stringify(masked),/private-key-name|hidden-literal/);
});
test('recognizes credential headers in both map and name-value forms',()=>{
  const r=run(root(action({headers:[{key:'X-API-Key',value:'dummy-one'},{name:'Authorization',value:'dummy-two'}],client_secret:'dummy-three'})));
  assert.equal(r.counts.high,3);
  assert.equal(r.findings[0].field,'input.headers[0].value');
});
test('static host survives a dynamic path, dynamic values do not become secrets',()=>{
  assert.deepEqual(ids(action({api_key:"#{_dp('example')}",password:'***',token:'=some_formula',url:"https://unit.example.com/#{_dp('foo')}",channel:'${channel}'})),['endpoint']);
  assert.deepEqual(ids(action({password:'="example only"',access_token:'[redacted]'})),['credential']);
});
test('identifiers and destinations are hints, distinct from ordinary fields',()=>{
  assert.deepEqual(ids(action({email:'test@example.org',campaign_id:34,channel:'#ops',to:'user@example.org',amount:5})),['identifier','destination','destination']);
});
test('a recognized monitor covers only its own body',()=>{
  assert.deepEqual(ids(monitor(req,recovery)),[]);
  assert.deepEqual(ids(monitor(req,recovery),req),['unguarded']);
  assert.deepEqual(ids({keyword:'if',block:[monitor(req,recovery)]},req),['unguarded']);
  const result=run(root(monitor(req,recovery)));
  assert.equal(result.steps[2].monitored,true);assert.equal(result.steps[4].inHandler,true);
  assert.equal(result.steps[4].monitored,false);
});
test('missing, misplaced, inactive and empty catch blocks are not counted as recovery',()=>{
  assert.deepEqual(ids(monitor(req)),['noCatch','unguarded']);
  assert.deepEqual(ids(monitor(req,{keyword:'catch',block:[]})),['unguarded','emptyCatch']);
  assert.deepEqual(ids(monitor(req,{...recovery,skip:true})),['noCatch','unguarded']);
  assert.deepEqual(ids(monitor(recovery,req)),['noCatch','badCatch','unguarded']);
  assert.ok(ids(recovery).includes('badCatch'));
});
test('loops preserve context for nested calls and enforce the repeat end condition',()=>{
  assert.deepEqual(ids(loop(monitor(req,recovery))),['perItem','perItem']);
  assert.deepEqual(ids({keyword:'repeat',block:[action()]}),['loopEnd','perItem']);
  assert.deepEqual(ids({keyword:'repeat',block:[action(),{keyword:'while_condition'}]}),['perItem']);
  assert.deepEqual(ids(loop(action({},'workato_variable','update_variables'))),[]);
});
test('disabled blocks propagate to descendants, but keep step numbers',()=>{
  const r=run(root({...loop(req),skip:true},action()));
  assert.deepEqual(r.findings,[]);assert.equal(r.steps[2].disabled,true);
  assert.equal(r.steps[3].number,4);assert.ok(!r.apps.includes('HTTP'));
});
test('unknown steps warn and duplicate identifiers are detected',()=>{
  assert.deepEqual(ids({...action(),uuid:'a'},{...action(),uuid:'a'},{keyword:'other-kind'}),['duplicate','unknown']);
});
test('score has a floor',()=>assert.equal(run(root(...Array(12).fill(action({token:'EXAMPLE'})))).score,0));
test('invalid metadata and prototype-shaped keys are safe in reports',()=>{
  const data=JSON.parse('{"__proto__":{"polluted":"no"},"constructor":"value"}');
  const r=run({name:'<script>alert(1)</script>',code:root(action(data,'__proto__','a|b'))});
  assert.equal(r.name,'Imported recipe');
  assert.equal({}.polluted,undefined);
  assert.ok(markdown(r).includes('A\\|b'));
  assert.doesNotMatch(markdown(r),/<script>/);
});
test('offline build contains only the three expected scripts with matching integrity hashes',()=>{
  const html=bundle();
  for (const match of html.matchAll(/<script>([\s\S]*?)<\/script>/g))
    assert.ok(html.includes("'sha256-"+createHash('sha256').update(match[1]).digest('base64')+"'"));
  assert.equal((html.match(/<script>/g)||[]).length,3);
  assert.doesNotMatch(html,/<script[^>]*\ssrc|<link rel="stylesheet"|fetch\(|XMLHttpRequest|localStorage|sessionStorage/);
  assert.match(html,/connect-src 'none'/);
});
const cli = (...args) => spawnSync(process.execPath,['cli.cjs',...args],{cwd:join(__dirname,'..'),encoding:'utf8'});
test('CLI returns structured output and honors severity thresholds',()=>{
  const a=cli('examples/original.recipe.json','--format','json','--fail-on','high');
  assert.equal(a.status,1);assert.equal(JSON.parse(a.stdout).score,72);
  assert.equal(cli('examples/revised.recipe.json','--fail-on','low').status,0);
  const b=cli('examples/original.recipe.json');
  assert.equal(b.status,0);assert.match(b.stdout,/Review summary/);assert.doesNotMatch(b.stdout,/EXAMPLE_ONLY/);
});
test('CLI fails clearly for missing files, invalid inputs and invalid arguments',()=>{
  assert.equal(cli('missing.json').status,2);
  assert.equal(cli('package.json').status,2);
  assert.equal(cli('--format','bogus','examples/original.recipe.json').status,2);
  assert.equal(cli('--help').status,0);
});
