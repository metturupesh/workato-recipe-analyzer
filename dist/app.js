/* Browser UI. Input stays in this page's memory. */
'use strict';
const $ = id => document.getElementById(id);
const engine = window.RecipeLens;
const examples = window.RecipeExamples;
const levels = ['high','medium','low'];
const cap = str=>str.charAt(0).toUpperCase()+str.slice(1);
const esc = x=>String(x).replace(/[<>&"']/g, c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const paths = {
  book:'<path d="M12 6a8 8 0 0 0-10-1v14a9 9 0 0 1 10 1 9 9 0 0 1 10-1V5a8 8 0 0 0-10 1v14Z"/>',
  lock:'<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 4v3"/>',
  shield:'<path d="M12 2 3.5 5.8V11c0 6 4.5 9.3 8.5 11 4-1.7 8.5-5 8.5-11V5.8Z"/><path d="m8 12 3 3 5-6"/>',
  info:'<circle cx="12" cy="12" r="9.4"/><path d="M12 11v5m0-9v.4"/>',
  file:'<path d="M6 3H5a2 2 0 0 0-2 2v4l-2 3 2 3v4a2 2 0 0 0 2 2h1M18 3h1a2 2 0 0 1 2 2v4l2 3-2 3v4a2 2 0 0 1-2 2h-1M8 12h.01M12 12h.01M16 12h.01"/>',
  doc:'<path d="M5 2.5h9l5 5V20a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 20V4a1.5 1.5 0 0 1 1.5-1.5ZM13 3v5h5M8 12h7m-7 4h6"/>',
  upload:'<path d="M12 16V3m-5 5 5-5 5 5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
  download:'<path d="M12 3v13m-5-5 5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4"/>',
  list:'<path d="M10 5h11M10 12h11m-11 7h11M2 5l1.5 1.5L6 3.7M2 12l1.5 1.5L6 10m-4 9 1.5 1.5L6 17"/>',
  filter:'<path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.3"/><circle cx="15" cy="17" r="2.3"/>',
  x:'<path d="m6 6 12 12M6 18 18 6"/>',
  down:'<path d="m6.5 9 5.5 5.5L17.5 9"/>',
  globe:'<circle cx="12" cy="12" r="9.4"/><ellipse cx="12" cy="12" rx="4.2" ry="9.4"/><path d="M3 12h18"/>',
  logic:'<path d="M6 8v8m0-4h6a6 6 0 0 0 6-6"/><circle cx="6" cy="5" r="2.5"/><circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/>',
  loop:'<path d="M3 11V9a4 4 0 0 1 4-4h13l-3-3m0 6 3-3M21 13v2a4 4 0 0 1-4 4H4l3 3m0-6-3 3"/>',
  alert:'<path d="M10.2 4 2.6 18.1A2 2 0 0 0 4.4 21h15.2a2 2 0 0 0 1.8-2.9L13.8 4a2 2 0 0 0-3.6 0ZM12 9v4m0 4v.1"/>',
  tip:'<path d="M9 18h6m-5 3h4M9 15v-.6a7 7 0 1 1 6 0v.6"/>',
  check:'<path d="m7.7 12 2.8 2.8 5.9-6.2"/><circle cx="12" cy="12" r="9.4"/>'
};
const icon=(id,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[id]}</svg>`;
document.querySelectorAll('[data-icon]').forEach(el=>{
  el.innerHTML=icon(el.dataset.icon, ['info','filter','file','lock','down'].includes(el.dataset.icon)?16:18);
});
const marks={
  Shopify:`<path fill="#91bf3d" d="M9 10 25 5.6l5 3.7L33 33 8 29Z"/><path fill="#629631" d="m25 5.6 5 3.7L33 33l-9-1.7z"/><path fill="none" stroke="#79a832" stroke-width="1.7" d="M12 10C12 3 20-2 20 9m-5 0c1-7 7-10 8-2"/><path fill="#fff" d="M21.3 13.8c-2.5-1.1-4.3.1-3.9 1.6.4 1.8 4.4 2.3 4.3 6.4-.1 6.3-6.1 6.4-9.1 4.1l.7-3.5c3.9 2.8 6.3.2 3.4-2-5.5-3.3-1.7-11.9 5.6-10.2Z"/>`,
  Salesforce:`<path fill="#129de0" d="M7.2 26A7.4 7.4 0 0 1 5 12.6a8.6 8.6 0 0 1 14.2-4A7.8 7.8 0 0 1 32 12.3a8 8 0 0 1-3.7 14.9 7.1 7.1 0 0 1-8 1A8.5 8.5 0 0 1 7.2 26Z"/>`,
  Slack:`<g stroke-width="7" stroke-linecap="round"><path stroke="#2eb3dc" d="M5 14h9m0-9v0"/><path stroke="#22af82" d="M22 5v9m9 0h0"/><path stroke="#e8a82f" d="M31 22h-9m0 9v0"/><path stroke="#d5285a" d="M14 31v-9m-9 0v0"/></g>`
};
function appIcon(app, type) {
  const name = app || 'Flow control';
  let c='', svg;
  if (Object.hasOwn(marks,name)) svg=`<svg viewBox="0 0 36 36" width="${app==='Salesforce'?29:25}" height="26" aria-hidden="true">${marks[name]}</svg>`;
  else if (app==='HTTP' || app==='Webhooks') {c='blue';svg=icon('globe',21);}
  else if (!app || ['try','catch','if','foreach','repeat','while_condition'].includes(type)) {
    c='logic';svg=icon(type==='try'?'shield':type==='catch'?'alert':['foreach','repeat','while'].includes(type)?'loop':'logic',20);
  } else svg=esc(name.slice(0,2).toUpperCase());
  return `<span class="app ${c}" role="img" aria-label="${esc(name)}" title="${esc(name)}">${svg}</span>`;
}
const narrow=matchMedia('(max-width:760px)');
let report, raw, sample, mode='findings', level='all', selected=0;
const filenameFor=id=>id==='original'?'order-fulfillment.recipe.json':'order-fulfillment-revised.recipe.json';
function openExample(id) { loadRecipe(JSON.stringify(examples[id],null,2),filenameFor(id),id); }
function loadRecipe(data,filename,example=null) {
  const result=engine.analyze(data);
  raw=data; report=result; sample=example;level='all';mode='findings';selected=0;
  $('recipe-name').textContent=report.name;
  $('filename').textContent=filename;
  $('sample-label').hidden=!sample;
  $('alternate').textContent=sample==='original'?'Try the revised sample':sample?'View the original sample':'Clear recipe and load sample';
  $('step-count').textContent=report.steps.length+(report.steps.length===1?' step':' steps');
  $('findings-count').textContent=report.findings.length;
  $('issues').textContent=report.findings.length;
  $('issues-unit').textContent=report.findings.length===1?'finding':'findings';
  $('app-total').textContent=report.apps.length;
  $('app-unit').textContent=report.apps.length===1?'app':'apps';
  $('apps').innerHTML=(report.apps.slice(0,report.apps.length>4?3:4).map(x=>appIcon(x)).join('')+(report.apps.length>4?
    `<button class="textbtn" id="more-apps">+${report.apps.length-3}</button>`:'')) || '<span class="muted">Flow controls only</span>';
  if ($('more-apps')) $('more-apps').onclick=showApps;
  const {score,counts}=report;
  $('rating').textContent=counts.high?'Needs review':!report.findings.length?'No findings':score>=90?'Minor checks':'Needs review';
  $('ring').innerHTML=`<svg viewBox="0 0 88 88" aria-hidden="true">
    <circle cx="44" cy="44" r="39" stroke="#edecfb" stroke-width="7" fill="none"/>
    <circle cx="44" cy="44" r="39" stroke="${score===100?'#14916d':'currentColor'}" stroke-width="7" stroke-linecap="round" fill="none" transform="rotate(-90 44 44)" pathLength="100" stroke-dasharray="${score} 100" opacity="${score>0?1:0}"/></svg>
    <div class="digits"><strong>${score}</strong><small>/ 100</small></div>`;
  $('histogram').innerHTML=levels.filter(x=>counts[x]).map(x=>`<span class="${x}" style="flex:${counts[x]}"></span>`).join('')||
    '<span style="flex:1;background:#d5f4e7"></span>';
  $('legend').innerHTML=levels.map(x=>`<button class="${x}" data-level="${x}" aria-pressed="false"><span class="swatch"></span>${counts[x]} ${cap(x)}</button>`).join('');
  $('steps').innerHTML=report.steps.map(s=>`<li><button class="step" data-step="${s.number}" aria-pressed="false">
    <span class="id">${s.number}</span>${appIcon(s.app,s.type)}<span class="info"><strong>${esc(s.name)}</strong><small>${esc(s.app||'Flow control')}${s.disabled?' · Disabled':''}</small></span>
    ${s.findings?`<span class="step-count ${s.worst}" aria-label="${s.findings} ${s.findings===1?'finding':'findings'}">${s.findings}</span>`:''}
    </button></li>`).join('');
  expandFlow(!narrow.matches);
  $('steps').scrollTop=0;
  render();
  $('status').textContent=`Reviewed ${report.steps.length} steps with ${report.findings.length} findings.`;
}
function showApps() {modal('Apps in use',`<p>${report.apps.map(esc).join(' · ')}</p>`);}
function expandFlow(on) {
  $('toggle').setAttribute('aria-expanded',String(on));
  $('steps').hidden=!on;
}
narrow.addEventListener('change',()=>expandFlow(!narrow.matches));
$('toggle').onclick=()=>expandFlow($('steps').hidden);

function finding(f,i) {
  const s=report.steps[f.step-1];
  return `<details class="finding"${i===0?' open':''}>
    <summary><span class="severity ${f.severity}"><span class="swatch"></span>${cap(f.severity)}</span>
      <span class="label-wrap"><span class="label">${esc(f.title)}</span>
      <span class="meta">Step ${s.number} <span class="dot">·</span> ${esc(s.name)}</span></span>
      <span class="chevron">${icon('down',19)}</span></summary>
    <div class="detail">${f.field?`<code>${esc(f.field)}</code>`:''}
      <p>${esc(f.why)}</p>
      <div class="rec">${icon('tip',19)}<div><b>How to fix</b>${esc(f.fix)}</div></div>
    </div></details>`;
}
function showDocs() {
  const first=report.steps[0];
  const actions=report.steps.filter(s=>s.type==='action'&&!s.disabled).length;
  const monitored=report.steps.filter(s=>s.type==='action'&&s.monitored&&!s.disabled).length;
  const description=first.disabled?'The trigger is disabled.':`The recipe starts with <strong>${esc(first.name)}</strong>${first.app?' in '+esc(first.app):''}.`;
  return `<p class="docs-about">${description} ${monitored} of ${actions} enabled actions are inside a recognized monitor with an error branch. The outline follows the file order. Branches may run separately.</p>` +
    report.steps.map(s=>`<div class="doc-row"><h3>${s.number}. ${esc(s.name)}</h3><p>${s.app?esc(s.app)+' · ':''}${esc(engine.context(s))}</p><code>${esc(s.path)}</code></div>`).join('');
}
function render() {
  const show=mode==='findings';
  $('severity-wrap').hidden=!show;
  $('findingsTab').setAttribute('aria-pressed',String(show));
  $('docsTab').setAttribute('aria-pressed',String(!show));
  $('severity').value=level;
  document.querySelectorAll('[data-level]').forEach(b=>b.setAttribute('aria-pressed',String(show&&b.dataset.level===level)));
  document.querySelectorAll('[data-step]').forEach(b=>b.setAttribute('aria-pressed',String(show&&+b.dataset.step===selected)));
  const filter=$('step-filter');
  filter.hidden=!show||!selected;
  filter.innerHTML=filter.hidden?'':`<span>Step ${selected} · ${esc(report.steps[selected-1].name)}</span><button class="textbtn" data-clear>Clear filter</button>`;
  const shown=report.findings.filter(f=>(!selected||selected===f.step)&&(level==='all'||f.severity===level));
  const filtering=selected||level!=='all';
  const box=$('review');
  box.classList.toggle('large',show?shown.length>12:report.steps.length>12);
  box.innerHTML=!show?showDocs():shown.length?shown.map(finding).join(''):`<div class="empty">${icon('check',44)}
    <h2>${filtering?'No matching findings':'No findings in these checks'}</h2>
    <p>${filtering?'Try a different step or severity.':'Run test jobs in your workspace to verify behavior, including the error paths.'}</p>
    ${filtering?'<button class="btn" data-clear>Show all findings</button>':'<button class="btn" data-docs>View documentation</button>'}</div>`;
  box.scrollTop=0;
  $('status').textContent=show?`Showing ${shown.length} of ${report.findings.length} findings.`:'Showing the recipe documentation.';
}
function resetFilters() {mode='findings';level='all';selected=0;render();}
$('legend').onclick=e=>{
  const btn=e.target.closest('[data-level]'); if (!btn) return;
  level=mode==='findings'&&level===btn.dataset.level?'all':btn.dataset.level;
  selected=0;mode='findings';render();
};
$('steps').onclick=e=>{
  const btn=e.target.closest('[data-step]'); if (!btn) return;
  const n=Number(btn.dataset.step);
  selected=selected===n&&mode==='findings'?0:n;mode='findings';level='all';render();
  if (narrow.matches) {expandFlow(false);$('details-top').scrollIntoView({block:'start'});}
};
$('severity').onchange=e=>{level=e.target.value;render();};
$('findingsTab').onclick=()=>{mode='findings';render();};
$('docsTab').onclick=()=>{mode='docs';selected=0;level='all';render();};
$('step-filter').onclick=e=>{if(e.target.closest('[data-clear]')) resetFilters();};
$('review').onclick=e=>{
  if(e.target.closest('[data-clear]')) resetFilters();
  if(e.target.closest('[data-docs]')) $('docsTab').click();
};
function scrollToTop() {window.scrollTo(0,0);}
$('alternate').onclick=()=>{openExample(sample==='original'?'revised':'original');scrollToTop();};

const dialog=$('dialog');
function modal(title,html) {
  $('modal-title').textContent=title;
  $('modal-body').innerHTML=html;
  dialog.showModal();dialog.scrollTop=0;
}
$('close').onclick=()=>dialog.close();
dialog.onclose=()=>{if(!dialog.open) $('modal-body').replaceChildren();};
dialog.addEventListener('click',e=>{
  if(e.target!==dialog) return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dialog.close();
});
function download(text,mime,filename) {
  const link=document.createElement('a');
  const url=URL.createObjectURL(new Blob([text],{type:mime+';charset=utf-8'}));
  link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
function loadText(text,label) {
  try {loadRecipe(text,label); dialog.close();scrollToTop();}
  catch (err) { $('error').textContent=err.message; }
}
function inputModal(edit=false) {
  const intro=edit?'The full source may include private values. Changes here affect only this local copy.':'Choose one extracted Workato recipe file or paste a JSON response with a code field. Use a sanitized copy.';
  const picker=`<input id="picker" type="file" accept=".json,application/json" hidden>
    <button class="drop" id="drop">${icon('upload',28)}Choose a JSON file<span>or drop a .recipe.json file here · 5 MiB max</span></button>`;
  modal(edit?'View or edit JSON':'Import recipe',`<p>${intro}</p>${edit?'':picker}
    <label for="raw" class="section-label">${edit?'Recipe JSON':'Paste JSON'}</label>
    <textarea spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="off" id="raw" rows="${edit?13:5}" placeholder='{ "name": "My recipe", "code": { … } }'></textarea>
    <div id="error" role="alert" class="alert"></div><div class="small-note">Checks run here on your device. Reloading clears your changes.</div>
    ${edit?'':'<div class="sample-buttons"><button id="original" class="textbtn">Original sample</button><button id="revised" class="textbtn">Revised sample</button></div>'}
    <div class="row">${sample&&edit?`<button class="btn" id="download-sample">${icon('download')}Save sample</button>`:''}<button id="analyze" class="btn solid">Analyze recipe</button></div>`);
  const box=$('raw'),error=$('error'),btn=$('analyze');
  if (edit) box.value=raw;
  if ($('download-sample')) $('download-sample').onclick=()=>download(raw,'application/json',filenameFor(sample));
  btn.onclick=()=>loadText(box.value,'Local recipe.json');
  box.oninput=()=>error.textContent='';
  if (edit) return;
  for(const id of ['original','revised']) $(id).onclick=()=>{openExample(id);dialog.close();scrollToTop();};
  const pickerEl=$('picker'),drop=$('drop');
  let ticket=0;
  async function readFiles(files) {
    const mine=++ticket;
    btn.disabled=false;error.textContent='';
    if(!files.length) return;
    if(files.length!==1) {error.textContent='Choose one JSON file at a time.';return;}
    const f=files[0];
    if(!/\.json$/i.test(f.name)) {error.textContent='Extract the package first, then choose its .recipe.json file.';return;}
    if(f.size>engine.MAX_BYTES) {error.textContent='This file exceeds the 5 MiB limit.';return;}
    btn.disabled=true;
    try {
      const text=await f.text();
      if(mine===ticket && dialog.open && box.isConnected) loadText(text,f.name);
    } catch {error.textContent='Could not read the file. Paste the JSON instead.';}
    finally {if(mine===ticket) btn.disabled=false;}
  }
  drop.onclick=()=>pickerEl.click();
  pickerEl.onchange=()=>{readFiles([...pickerEl.files]);pickerEl.value='';};
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('over');};
  drop.ondragleave=()=>drop.classList.remove('over');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('over');readFiles(e.dataTransfer.files);};
}
$('import').onclick=()=>inputModal();
$('view').onclick=()=>inputModal(true);
$('export').onclick=()=>{
  modal('Export report', `<p>Download all ${report.findings.length} findings and the full outline, regardless of filters.</p>
    <label class="export-choice"><input name="fmt" type="radio" value="md" checked><span><b>Markdown (.md)</b><span class="small-note">Readable review notes for a pull request or handover</span></span></label>
    <label class="export-choice"><input name="fmt" type="radio" value="json"><span><b>JSON (.json)</b><span class="small-note">Structured results for tools and automation</span></span></label>
    <span class="small-note">Reports omit input values but include recipe, app and step names. Check those names before sharing.</span>
    <div class="row"><button class="btn solid" id="save">${icon('download')}Download report</button></div>`);
  $('save').onclick=()=>{
    const kind=document.querySelector('input[name="fmt"]:checked').value;
    if(kind==='md') download(engine.markdown(report),'text/markdown','recipe-review.md');
    else download(JSON.stringify(report,null,2)+'\n','application/json','recipe-review.json');
    dialog.close();
  };
};
$('guide').onclick=$('explain').onclick=()=>{
  modal('How RecipeLens works', `<h3>Review a Workato recipe</h3>
    <p>Use Import recipe to open one extracted JSON file or paste its contents. The sample uses fictional data. Neither sample is a deployable workflow.</p>
    <h3>Read the results</h3><p>Choose a step or severity to narrow the list. Open a finding for a suggested change. Documentation shows the step order and branch context. Step numbers start at 1 and count nested steps in file order.</p>
    <h3>Understand the score</h3><p>Start at 100. Each high finding subtracts 12 points, medium subtracts 6 and low subtracts 2, down to zero. A score of 100 means no rule matched. Test jobs separately in Workato.</p>
    <h3>What gets checked</h3><p>RecipeLens looks for common fixed secrets, endpoints and destinations, writes outside a monitor, calls in loops and some incomplete blocks. It can miss problems and flag intentional choices.</p>
    <h3>Privacy</h3><p>Files stay on this device. This tool neither calls Workato nor runs formulas. Private names may still appear in the report. Reload to reset.</p>
    <div class="sample-buttons"><button class="textbtn" id="sampleOne">Load original sample</button><button class="textbtn" id="sampleTwo">Load revised sample</button></div>`);
  $('sampleOne').onclick=()=>{openExample('original');dialog.close();scrollToTop();};
  $('sampleTwo').onclick=()=>{openExample('revised');dialog.close();scrollToTop();};
};
openExample('original');
