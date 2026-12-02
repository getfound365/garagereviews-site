const FIT="function fitDetails(p,d) {\n  const load=Number(d.needs?.running_watts_needed);\n  if(!Number.isFinite(load)||load<=0)return '';\n  const fuel=String(d.needs?.fuel||'any').toLowerCase();\n  const ratings=[...String(p.specs||'').matchAll(/([\\d,]+)\\s+peak\\s*\\/\\s*([\\d,]+)\\s+running(?:\\s+watts)?\\s+on\\s+(gasoline|gas|propane)/gi)].map(m=>({fuel:m[3].startsWith('gas')?'gasoline':'propane',watts:Number(m[2].replaceAll(',',''))}));\n  const wanted=fuel==='gas'?'gasoline':fuel;\n  const applicable=ratings.filter(r=>['any','dual','dual fuel','dual-fuel'].includes(wanted)||wanted===r.fuel);\n  return '<p><strong>Estimated running load: '+load.toLocaleString('en-US')+' W</strong></p>'+applicable.map(r=>'<p>'+r.watts.toLocaleString('en-US')+' W running on '+r.fuel+' · '+Math.abs(r.watts-load).toLocaleString('en-US')+' W '+(r.watts>=load?'above':'below')+' the estimated load.</p>').join('')+(applicable.length?'':'<p>Confirm running capacity for your fuel in the model specifications.</p>');\n}", CLIENT="(() => {\n  const endpoint='/api/finder-insights';\n  const cards=new WeakMap();\n  function record(event) {\n    const body=new Blob([JSON.stringify(event)],{type:'application/json'});\n    if(!navigator.sendBeacon(endpoint,body)) fetch(endpoint,{method:'POST',body,keepalive:true}).catch(()=>{});\n  }\n  function modelId(card) {\n    const review=card.querySelector('a[href*=\"/reviews/\"]');\n    if(review) return new URL(review.href).pathname.split('/')[2];\n    const title=card.querySelector('h3,h4')?.textContent.replace(/^(Best match: |In-stock alternative: )/i,'').split(/ — | · /)[0];\n    return title?.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');\n  }\n  for(const id of ['result','matcher-result','power-plan-result']) {\n    const root=document.getElementById(id);\n    if(!root) continue;\n    let run;\n    ({result:document.querySelector('#quiz') || root.previousElementSibling?.closest('form'), 'matcher-result':document.querySelector('#matcher-form'),'power-plan-result':document.querySelector('#power-plan-form')})[id]?.addEventListener('submit',()=>{run=undefined},true);\n    new MutationObserver(()=>{\n      const visible=[...root.querySelectorAll('.option-card,.power-card')];\n      if(root.hidden || !visible.length) {run=undefined; return;}\n      run ||= crypto.randomUUID();\n      visible.forEach((card,i)=>{\n        if(cards.has(card)) return;\n        const model=modelId(card);\n        if(!model) return;\n        const info={run,model,position:i+1};\n        cards.set(card,info); record({...info,kind:'shown'});\n      });\n    }).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});\n  }\n  document.addEventListener('click',e=>{\n    const a=e.target.closest?.('a[href]');\n    if(!a) return;\n    const info=cards.get(a.closest('.option-card,.power-card'));\n    const host=new URL(a.href).hostname;\n    const retailer=/^(?:.+\\.)?(?:walmart\\.com|walmrt\\.us)$/.test(host)?'Walmart':/^(?:.+\\.)?(?:amazon\\.com|amzn\\.to)$/.test(host)?'Amazon':/^(?:.+\\.)?(?:ebay\\.com|ebay\\.us)$/.test(host)?'eBay':null;\n    if(info && retailer) record({...info,kind:'click',retailer});\n  },true);\n})();";
const home='https://garagereviews.us';
const paths=['/','/generator-finder/','/reviews/anker-solix-c1000x-gen-2/','/reviews/reliance-controls-310crk/'];
const metrics=['largest_contentful_paint','interaction_to_next_paint','cumulative_layout_shift'];
async function mobile(env) {
  async function query(scope) {
    if(!env.CRUX_API_KEY) return {status:'API key required'};
    const r=await fetch('https://chromeuxreport.googleapis.com/v1/records:queryRecord',{method:'POST',headers:{'content-type':'application/json','X-Goog-Api-Key':env.CRUX_API_KEY},body:JSON.stringify({...scope,formFactor:'PHONE',metrics})});
    if(!r.ok) return {status:r.status===404?'insufficient data':'Google API HTTP '+r.status};
    const record=(await r.json()).record;
    return {status:'available',period:record.collectionPeriod,p75:Object.fromEntries(Object.entries(record.metrics).map(([key,value])=>[key,value.percentiles?.p75]))};
  }
  const origin=await query({origin:home});
  const rows=await Promise.all(paths.map(async path=>{
    const record=await query({url:home+path});
    return {path,scope:record.status==='insufficient data'?'origin':'page',...(record.status==='insufficient data'?origin:record)};
  }));
  await env.DB.prepare('INSERT OR REPLACE INTO mobile VALUES(?,?)').bind(new Date().toISOString().slice(0,10),JSON.stringify(rows)).run();
}
async function report(env) {
  const {results}=await env.DB.prepare(`SELECT s.model, count(DISTINCT s.run) AS shown_runs, count(DISTINCT c.run) AS clicked_runs,
    count(DISTINCT CASE WHEN c.retailer='Walmart' THEN c.run END) AS walmart_runs,
    count(DISTINCT CASE WHEN c.retailer='Amazon' THEN c.run END) AS amazon_runs,
    count(DISTINCT CASE WHEN c.retailer='eBay' THEN c.run END) AS ebay_runs
    FROM events s LEFT JOIN events c ON s.model=c.model AND s.run=c.run AND c.kind='click'
    WHERE s.kind='shown' AND s.at>=unixepoch()-2592000 GROUP BY s.model ORDER BY shown_runs DESC`).all();
  const latest=await env.DB.prepare('SELECT * FROM mobile ORDER BY day DESC LIMIT 1').first();
  return {models:results,mobile:latest?{day:latest.day,rows:JSON.parse(latest.report)}:{status:env.CRUX_API_KEY?'Awaiting first sample':'CrUX API key required'}};
}
export default {
  async scheduled(event,env){await mobile(env);},
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname==='/api/finder-insights'){
      if(request.method==='GET')return Response.json(await report(env),{headers:{'cache-control':'no-store'}});
      if(request.method!=='POST'||request.headers.get('origin')!==home)return new Response(null,{status:403});
      const raw=await request.text(); if(raw.length>600)return new Response(null,{status:413});
      let v;try{v=JSON.parse(raw)}catch{return new Response(null,{status:400})}
      if(!v||!/^\w{8}-[\da-f-]{27}$/i.test(v.run)||typeof v.model!=='string'||!/^[a-z0-9-]{1,150}$/.test(v.model)||!Number.isInteger(v.position)||v.position<1||v.position>100||!(v.kind==='shown'||v.kind==='click'&&['Amazon','Walmart','eBay'].includes(v.retailer)))return new Response(null,{status:400});
      await env.DB.prepare('INSERT OR IGNORE INTO events(run,model,kind,retailer,position) VALUES(?,?,?,?,?)').bind(v.run,v.model,v.kind,v.kind==='shown'?'':v.retailer,v.position).run();return new Response(null,{status:204});
    }
    const response=await fetch(request);
    if(!response.ok||request.method!=='GET')return response;
    if(url.pathname==='/dashboard/clicks/'){
      const data=await report(env);
      const rows=data.models.map(m=>'<tr><td>'+m.model+'</td><td>'+m.shown_runs+'</td><td>'+m.clicked_runs+'</td><td>'+Math.round(100*m.clicked_runs/m.shown_runs)+'%</td><td>'+m.walmart_runs+'</td><td>'+m.amazon_runs+'</td><td>'+m.ebay_runs+'</td></tr>').join('');
      const mobileRows=data.mobile.rows?.map(r=>'<li>'+r.path+' · '+r.scope+' · '+(r.p75?metrics.map(k=>k+': '+(r.p75[k]??'—')).join(', '):r.status)+'</li>').join('');
      const section='<section><h2>Finder model performance</h2><p>Last 30 days · unique Finder runs per model</p>'+(rows?'<table><tr><th>Model</th><th>Shown</th><th>Clicked</th><th>Click rate</th><th>Walmart</th><th>Amazon</th><th>eBay</th></tr>'+rows+'</table>':'<p>Awaiting first model impression.</p>')+'<h2>Mobile Core Web Vitals</h2>'+(mobileRows?'<ul>'+mobileRows+'</ul>':'<p>'+data.mobile.status+'</p>')+'</section>';
      return new HTMLRewriter().on('main',{element(e){e.append(section,{html:true})}}).transform(response);
    }
    if(url.pathname==='/generator-finder/matcher.js'){
      let js=await response.text();
      js=js.replace('function pickCard(p) {','function pickCard(p, d) {').replace('html += pickCard(p);','html += pickCard(p,d);');
      js=js.replace('result.innerHTML = html;', 'result.innerHTML = html.replaceAll("Nov 18, 2026",esc(d.checked || "date unavailable"));');
      js=js.replace('if (p.link) {','html += fitDetails(p,d); if (p.link) {');
      return new Response(js+'\n'+FIT+'\n'+CLIENT,{headers:{'content-type':'application/javascript; charset=utf-8','cache-control':'no-cache'}});
    }
    return response;
  }
};