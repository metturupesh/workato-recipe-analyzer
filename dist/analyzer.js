/* RecipeLens. Pure local analysis engine shared by the browser and Node.js. */
(function (root, factory) {
  'use strict';
  const engine = factory();
  if (typeof module === 'object' && module.exports) module.exports = engine;
  else root.RecipeLens = engine;
})(globalThis, function () {
  'use strict';

  const MAX_BYTES = 5 * 1024 * 1024;
  const weight = Object.freeze({ high: 12, medium: 6, low: 2 });
  const dict = (entries) => Object.assign(Object.create(null), entries);
  const providers = dict({
    salesforce: 'Salesforce', slack: 'Slack', shopify: 'Shopify', rest: 'HTTP',
    http: 'HTTP', http_connector: 'HTTP', workato_http: 'HTTP', workato: 'Workato',
    workato_scheduler: 'Scheduler', scheduler: 'Scheduler', workato_api_platform: 'API Platform',
    workato_webhooks: 'Webhooks', workato_variable: 'Variables', workato_variables: 'Variables',
    workato_recipe_function: 'Recipe functions', workato_recipe_functions: 'Recipe functions',
    lookup_table: 'Lookup tables', workato_db: 'Data tables', workato_datatables: 'Data tables',
    netsuite: 'NetSuite', netsuite_soap: 'NetSuite', sftp: 'SFTP', gmail: 'Gmail', twilio: 'Twilio',
    google_sheets: 'Google Sheets', sql_server: 'SQL Server', mysql: 'MySQL', postgresql: 'PostgreSQL',
    jira: 'Jira', csv: 'CSV', workato_logger: 'Logger', logger: 'Logger', email: 'Email',
    workato_lookup_table: 'Lookup tables', workato_tools: 'Tools', amazon_s3: 'Amazon S3',
  });
  const flowNames = dict({
    try: 'Monitor actions', catch: 'Handle errors', foreach: 'Repeat for each',
    repeat: 'Repeat while', repeat_while: 'Repeat while', while_condition: 'Check loop condition',
    if: 'Check condition', else: 'Otherwise', elsif: 'Else if', stop: 'Stop job', while: 'While loop',
    call: 'Call recipe', switch: 'Switch', when: 'When', branch: 'Branch'
  });
  const loopKeywords = new Set(['repeat','repeat_while','foreach','while']);
  const localActions = new Set(['Variables','Workato','Logger','Tools','Lookup tables','CSV','Scheduler']);
  const isObject = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const isOff = s => s.skip === true || s.skip === 'true' || s.disabled === true || s.enabled === false;
  const keyOf = step => typeof step.keyword === 'string' ? step.keyword.toLowerCase().trim() : '';
  const title = str => str.replace(/[_-]+/g, ' ').trim().replace(/^./, letter => letter.toUpperCase());
  const safeLabel = (str, fallback) => {
    if (typeof str !== 'string' || str.length > 120 || !str.trim()) return fallback;
    if (/@|:\/{2}|[\u0000-\u001f\u202a-\u202e\u2066-\u2069<>]|(?:bearer|basic)\s+|[a-z0-9]{32}/i.test(str)) return fallback;
    return str.trim();
  };
  const parse = (text, what) => {
    try { return JSON.parse(text.replace(/^\uFEFF/, '')); }
    catch { throw new Error(`Invalid ${what}. Check the quotes, commas and brackets, then try again.`); }
  };

  function unpack(text) {
    if (typeof text !== 'string' || !text.trim()) throw new Error('Choose a recipe file or paste its JSON first.');
    if (new TextEncoder().encode(text).length > MAX_BYTES) throw new Error('This file exceeds the 5 MiB limit.');
    const source = parse(text, 'JSON');
    let data = source;
    if (isObject(data) && Array.isArray(data.recipes)) {
      if (data.recipes.length !== 1) throw new Error('Choose one recipe at a time from this list.');
      data = data.recipes[0];
    }
    if (isObject(data) && isObject(data.recipe)) data = data.recipe;
    const wrapped = isObject(data) && Object.hasOwn(data, 'code');
    const name = wrapped ? safeLabel(data.name, 'Imported recipe') : 'Imported recipe';
    let root = wrapped ? data.code : data;
    if (typeof root === 'string') root = parse(root, 'recipe code');
    if (Array.isArray(root) && root.length === 1) root = root[0];
    if (!isObject(root) || keyOf(root) !== 'trigger' || !Array.isArray(root.block)) {
      throw new Error('Expected one Workato trigger with a block array. Select a .recipe.json file or a recipe response that includes code.');
    }
    return { root, name, path: wrapped ? 'code' : 'trigger' };
  }

  // Keep field values out of every result, including errors and command-line output.
  const keyNorm = key => String(key).replace(/[^a-z0-9]/gi, '').toLowerCase();
  const secretKey = /^(?:password|passwd|apikey|xapikey|accesskey|clientsecret|secret|secretkey|apisecret|accesstoken|refreshtoken|token|authorization|authtoken|privatekey|xauthtoken|bearertoken|proxyauthorization|authpassword|userpassword|clientpassword|webhooksecret)$/;
  const routeKey = /^(?:url|uri|endpoint|baseurl|requesturl|requesturi|baseuri|webhookurl|host|hostname|serverurl|sftpserver|apiurl|endpointurl|targeturl)$/;
  const destinationKey = /^(?:to|recipient|recipients|emailto|toemail|cc|bcc|channel|channelid|phonenumber|tophone|sendto|fromemail|recipientemail|tophonenumber)$/;
  const idKey = /^(?:folderid|workspaceid|projectid|spreadsheetid|bucket|bucketname|tableid|databaseid|listid|campaignid|fileid|accountid|recordtypeid|lookuptableid)$/;
  const displayKeys = new Set(('headers header http_headers request_headers request parameters params input query query_params path payload body data credentials authentication auth config authorization Authorization password api_key client_secret access_token token x-api-key X-API-Key key value name URL url base_url endpoint method uri webhook_url host to from recipient recipients cc bcc channel channel_id phone_number phone folder_id project_id bucket file_id table_id campaign_id list_id spreadsheet_id account_id conditions lhs rhs fields query_parameters connection request_url email_to recipient_email').split(' '));
  const hasReference = value => /_dp\s*\(|#\{|\{\{|\$\{/.test(value);
  function inputLevel(key, value) {
    if (!['string','number'].includes(typeof value)) return null;
    const text = String(value).trim();
    if (!text || /^(?:null|none|\*{3,}|<redacted>|\[redacted\])$/i.test(text)) return null;
    const k = keyNorm(key);
    // A dynamic path does not make a fixed environment hostname portable.
    if (/^https?:\/\/[a-z0-9.-]+(?::\d+)?(?:[/?#]|$)/i.test(text) && (routeKey.test(k) || k === 'path')) {
      return 'endpoint';
    }
    // Literal formulas like ="fixed" are still literals. Other formulas are left alone.
    const quoted = text.startsWith('=') && text.length > 3 && /^=(?:"[^"]*"|'[^']*')$/.test(text);
    if (hasReference(text) || (text.startsWith('=') && !quoted)) return null;
    if (secretKey.test(k) || /^(?:Bearer|Basic)\s+\S+/i.test(text)) return 'credential';
    if (routeKey.test(k)) return 'endpoint';
    if (destinationKey.test(k) && (/@/.test(text) || k.includes('channel') || /^\+?[\d -]{7,22}$/.test(text))) return 'destination';
    if (idKey.test(k)) return 'identifier';
    return null;
  }
  function walkInput(input, emit, budget) {
    if (input == null) return;
    function visit(obj, path, depth, key) {
      if (depth > 32 || ++budget.fields > 100000) throw new Error('Inputs are too deeply nested or numerous. Reduce the recipe to one smaller example.');
      if (Array.isArray(obj)) {
        for (let i=0;i<obj.length;i++) visit(obj[i], `${path}[${i}]`, depth+1, key);
      } else if (isObject(obj)) {
        const header = obj.name ?? obj.key ?? obj.header;
        const namedSecret = typeof header === 'string' && secretKey.test(keyNorm(header));
        let n = 0;
        for (const [field, item] of Object.entries(obj)) {
          n++;
          const pretty = displayKeys.has(field) ? field : `field_${n}`;
          visit(item, path + '.' + pretty, depth + 1, namedSecret && keyNorm(field)==='value' ? 'authorization' : field);
        }
      } else {
        const found = inputLevel(key, obj);
        if (found) emit(found, path);
      }
    }
    visit(input, 'input', 0, '');
  }

  const rules = Object.freeze({
    credential: ['high', 'Possible hardcoded credential', 'A credential field contains a fixed value. Anyone with this recipe export could read it.', 'Move authentication into a managed connection or an approved secret store. Rotate the value if it was a real credential.'],
    endpoint: ['medium','Hardcoded endpoint', 'The destination is fixed. Promoting this recipe to another environment could send data to the wrong service.', 'Set the base URL in an environment property or connection, then map it into the request.'],
    destination: ['low','Fixed notification destination', 'A recipient or channel is set directly in this step.', 'If routing changes between environments, use a property for the test and production destinations.'],
    identifier: ['low','Fixed resource identifier','A resource such as a table, folder or campaign is selected by a fixed identifier.', 'Check that this identifier is valid in each workspace. Use a property or a lookup when it varies.'],
    unguarded: ['medium','Action outside error handling','This write or request has no enclosing monitored block with a recovery path. The job may stop on failure.', 'If a failed job needs recovery, wrap the action in Handle errors. Log a safe reference and retry only if repeating the request is safe.'],
    perItem: ['low','Connector call inside a loop','This action may run once per item or iteration, increasing calls and processing time.', 'Check typical list sizes and rate limits. Use a bulk action if available, or move lookups that do not change outside the loop.'],
    noCatch: ['medium','Missing error handler','This monitored block has no active final catch step.', 'Add a Handle errors branch as the final child of the monitor and test a simulated failure.'],
    emptyCatch: ['medium','Empty recovery path','No enabled recovery actions were found in this error branch.', 'Decide whether to log, notify, or stop the job with an error. Confirm that a retry alone is sufficient if configured.'],
    badCatch: ['medium','Unexpected error branch','The catch is outside a recognized monitor or is out of order.', 'Review the export. Keep a single error branch at the end of its monitor.'],
    loopEnd: ['medium','Missing loop condition','A repeat block lacks an active final while_condition step.', 'Set an exit condition at the end of Repeat while. Test the empty-input and final-page cases.'],
    duplicate: ['medium','Duplicate step identifier','More than one active step has this UUID.', 'Recreate the duplicated step in the editor and check the data mapped from it.'],
    unknown: ['low','Unrecognized step type','The analyzer can read this step but cannot determine its full behavior.', 'Inspect this step in the editor. The report only checks recognized structures.'],
    empty: ['medium','No active actions','No enabled action or stop step was found in this recipe.', 'Confirm this is the right export and enable or add the intended actions.']
  });

  function analyze(text) {
    const { root, name, path } = unpack(text);
    const steps = [], findings = [], providersSeen = new Set(), ids = new Set();
    const counts = {high:0, medium:0, low:0};
    const budget = {fields:0};
    const emit = (s,id,field='') => {
      if (findings.length >= 3000) throw new Error('Too many findings. Split the recipe into smaller sections.');
      const [severity, label, why, fix] = rules[id];
      findings.push({id, severity, step:s.number, title:label, field, why, fix});
      counts[severity]++;
      s.findings++;
      if (!s.worst || weight[severity] > weight[s.worst]) s.worst=severity;
    };
    function visit(node, loc, ctx) {
      if (steps.length >= 1000 || ctx.depth > 48) throw new Error('Recipe exceeds 1,000 steps or 48 nested levels.');
      if (!isObject(node) || !keyOf(node) || keyOf(node).length > 80) throw new Error('Every step in a block needs a keyword. Check ' + loc + '.');
      const type = keyOf(node);
      if (type==='trigger' && ctx.depth!==0) throw new Error('Found a second trigger. Load one complete recipe at a time.');
      const children = node.block ?? [];
      if (!Array.isArray(children)) throw new Error('Expected an array at ' + loc + '.block.');
      const off = ctx.disabled || isOff(node);
      const platform = safeLabel(node.provider, '').toLowerCase();
      const app = providers[platform] || (platform ? title(platform) : '');
      const stepName = flowNames[type] || title(safeLabel(node.name, type==='trigger'?'Trigger':'Action'));
      const normal = type==='trigger' || type==='action';
      const step = {
        number:steps.length + 1, type:normal || flowNames[type] ? type:'other',
        name:stepName, app, path:loc, depth:ctx.depth, disabled:off,
        inLoop:ctx.loop, monitored:ctx.monitored, inHandler:ctx.handler,
        findings:0, worst:null
      };
      steps.push(step);
      if (app && !off && normal) providersSeen.add(app);
      const last = children[children.length-1];
      const finalCatch = isObject(last) && keyOf(last) === 'catch' && !isOff(last) &&
        children.every((child,i) => i===children.length-1 || !isObject(child) || keyOf(child)!=='catch');
      const hasRecovery = !!(finalCatch && Array.isArray(last.block) && last.block.some(c=>isObject(c)&&!isOff(c)));
      if (!off) {
        if (!normal && !flowNames[type]) emit(step,'unknown');
        if (typeof node.uuid === 'string' && node.uuid) {
          if (ids.has(node.uuid)) emit(step,'duplicate');
          ids.add(node.uuid);
        }
        walkInput(node.input,(id,field)=>emit(step,id,field),budget);
        if (type==='try' && !finalCatch) emit(step,'noCatch');
        if (type==='catch') {
          if (!ctx.validCatch) emit(step,'badCatch');
          if (!children.some(c=>isObject(c)&&!isOff(c))) emit(step,'emptyCatch');
        }
        if (type==='repeat' && !(isObject(last) && keyOf(last)==='while_condition' && !isOff(last))) emit(step,'loopEnd');
        if (type==='action' && !localActions.has(app)) {
          const writes = /(?:^|[_ -])(?:create|update|insert|upsert|send|delete|remove|post|put|patch|write|add|upload|publish|replace|request|submit|execute|invoke|call|merge|push|sync)(?:[_ -]|$)/i.test(step.name);
          if ((writes || app==='HTTP') && !ctx.monitored && !ctx.handler) emit(step,'unguarded');
          if (ctx.loop && app) emit(step,'perItem');
        }
      }
      for (const [i,child] of children.entries()) {
        const isCatch = isObject(child) && keyOf(child) === 'catch';
        const validCatch = !!(type==='try' && isCatch && finalCatch && i===children.length-1);
        visit(child,`${loc}.block[${i}]`,{
          depth:ctx.depth+1, loop:ctx.loop || loopKeywords.has(type),
          // An invalid catch does not protect the try body. Its own actions are still recovery steps.
          handler:ctx.handler || isCatch,
          monitored:ctx.monitored || (type==='try' && hasRecovery && !isCatch),
          disabled:off, validCatch
        });
      }
    }
    visit(root,path,{depth:0,loop:false,handler:false,monitored:false,disabled:false,validCatch:false});
    if (!steps.some(s=>!s.disabled && ['action','call','stop'].includes(s.type))) emit(steps[0],'empty');
    findings.sort((a,b)=>weight[b.severity]-weight[a.severity] || a.step-b.step);
    const score = Math.max(0,100 - Object.keys(counts).reduce((n,key)=> n + counts[key]*weight[key],0));
    return {schemaVersion:1,name,score,counts,apps:[...providersSeen],steps,findings};
  }

  function context(s) {
    const bits = [s.type==='trigger'?'Trigger':s.type==='action'?'Action':'Flow control'];
    if (s.disabled) bits.push('Disabled');
    if (s.monitored) bits.push('Monitored');
    if (s.inHandler) bits.push('Error branch');
    if (s.inLoop) bits.push('In loop');
    return bits.join(' · ');
  }
  function markdown(report) {
    const esc = input => String(input).replace(/[\\`*_{}[\]<>|~!#&]/g, '\\$&');
    const {counts,score,steps,findings,apps} = report;
    const lines = ['# '+esc(report.name),'','Workato Recipe Analyzer','','## Review summary','',
      `Score **${score}/100** · ${counts.high} high · ${counts.medium} medium · ${counts.low} low`, '',
      `Apps used by active steps — ${apps.map(esc).join(', ')||'None identified'}`, '',
      '## Recipe outline','','| Step | Operation | App | Context | Location |','| --- | --- | --- | --- | --- |'];
    for (const s of steps) lines.push(`| ${s.number} | ${esc(s.name)} | ${esc(s.app||'—')} | ${context(s)} | \`${s.path}\` |`);
    lines.push('','## Findings','');
    if (!findings.length) lines.push('No matches for the current rules.','');
    for (const f of findings) lines.push(`### ${title(f.severity)} · ${f.title}`, '',
      `Step ${f.step} · ${esc(steps[f.step-1].name)}${f.field?' · `'+f.field+'`':''}`, '', f.why,'', `**Recommendation** — ${f.fix}`,'');
    lines.push('## Scope','', 'Static review only. Each high, medium and low finding deducts 12, 6 and 2 points respectively, down to zero. This score is a review aid. Test both successful and failing jobs before release.', '',
      'Input values are excluded. Review recipe and step names before sharing.', '');
    return lines.join('\n');
  }
  return Object.freeze({ analyze, markdown, context, weight, MAX_BYTES });
});
