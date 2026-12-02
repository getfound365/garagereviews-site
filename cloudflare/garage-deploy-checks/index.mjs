const home = 'https://garagereviews.us/';
const title = 'Garage Reviews — Generator, Workbench & Tool Reviews';
const query = 'power my fridge and freezer plus lights during an outage';

async function check(kind, url) {
  try {
    const options = {redirect:'manual', signal:AbortSignal.timeout(25000)};
    if (kind === 'match') Object.assign(options, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({query})});
    const res = await fetch(url, options);
    const status = res.status;
    if (kind === 'redirect') {
      const location = res.headers.get('Location');
      return {url,status,location,pass:status === 301 && location === home};
    }
    if (kind === 'home') {
      const fields = {title:'',headline:'',openGraphTitle:'',twitterTitle:''};
      function capture(key) { return {text(chunk){fields[key] += chunk.text;}}; }
      function meta(key) { return {element(el){fields[key] = el.getAttribute('content') || '';}}; }
      await new HTMLRewriter()
        .on('head > title',capture('title')).on('h1',capture('headline'))
        .on('h1 br',{element(){fields.headline += ' ';}})
        .on('meta[property="og:title"]',meta('openGraphTitle'))
        .on('meta[name="twitter:title"]',meta('twitterTitle')).transform(res).text();
      for(const key of Object.keys(fields)) fields[key]=fields[key].replace(/&amp;/gi,'&').replace(/&mdash;|&#8212;|&#x2014;/gi,'—').replace(/\s+/g,' ').trim();
      return {url,status,...fields,expectedTitle:title,pass:status===200 && [fields.title,fields.openGraphTitle,fields.twitterTitle].every(v=>v===title) && fields.headline==='Honest Research. No Hype.'};
    }
    const pick = (await res.json()).picks?.[0];
    return {url,status,query,name:pick?.name,price:pick?.price,pass:status === 200 && /^Westinghouse iGen4500DF\b/i.test(pick?.name || '') && pick?.price === '$949'};
  } catch(e) { return {url,pass:false,error:String(e)}; }
}
async function checkAsk(){
  const url=home+'api/ask';
  const source=home+'reviews/wen-56477i/';
  try{
    const options={redirect:'manual',signal:AbortSignal.timeout(45000)};
    const [review,response]=await Promise.all([fetch(source,options),fetch(url,{...options,method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:'According to the WEN 56477i review, what was its Walmart stock status as of the price check? Include the check date and cite the review.'})})]);
    const html=await review.text();
    const note=html.match(/<p class="buy-note">([\s\S]*?)<\/p>/i)?.[1]||'';
    const date=note.match(/checked\s+([A-Za-z]+\s+\d{1,2},?\s+20\d{2})/i)?.[1];
    const stock=note.match(/\b(out of stock|in stock)\b/i)?.[0];
    const data=await response.json();
    const answer=data.answer||'';
    const cites=[...answer.matchAll(/\[(\d+)\]/g)].map(m=>data.sources?.[Number(m[1])-1]?.url);
    const dates=answer.match(/[A-Za-z]{3,9}\s+\d{1,2},?\s+20\d{2}/g)||[];
    const pass=review.status===200&&response.status===200&&!data.idk&&Boolean(date&&stock)&&Date.parse(date)>Date.parse('2026-11-20')&&dates.some(d=>Date.parse(d)===Date.parse(date))&&answer.toLowerCase().includes(stock.toLowerCase())&&cites.includes(source)&&cites.every(Boolean)&&!/\bcurrently\b/i.test(answer);
    return {url,status:response.status,source,date,stock,answer,pass};
  }catch(e){return {url,pass:false,error:String(e)}}
}

async function run(env,trigger) {
  const started = Date.now();
  const checks = await Promise.all([check('redirect','https://commercelabs.org/'),check('redirect','https://www.commercelabs.org/'),check('home',home),check('match',home+'api/match'),checkAsk()]);
  const id = String(9999999999999-started)+'-'+crypto.randomUUID();
  const report = {id,at:new Date(started).toISOString(),trigger,pass:checks.every(c=>c.pass),checks};
  await env.RUNS.put('run:'+id,JSON.stringify(report));
  return report;
}
export default {
  async fetch(req,env) {
    const path = new URL(req.url).pathname;
    if (path === '/deploy' && req.method === 'POST') {
      if(req.headers.get('cf-webhook-auth') !== env.HOOK_SECRET) return new Response('Forbidden',{status:403});
      return Response.json(await run(env,'pages'));
    }
    if(path !== '/' || req.method !== 'GET') return new Response('Not found',{status:404});
    const {keys} = await env.RUNS.list({prefix:'run:',limit:1});
    const report = keys.length ? await env.RUNS.get(keys[0].name,'json') : await run(env,'initial');
    if (!report?.checks?.some(c=>c.url===home+'api/ask')) return Response.json(await run(env,'monitor-update'));
    return Response.json(report,{headers:{'Cache-Control':'no-store'}});
  },
  async scheduled(event,env) { await run(env,'hourly'); }
};