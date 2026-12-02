// Ask Garage Reviews — Pages Function (POST /api/ask).
//
// RAG over the site's own verified content only. Retrieval runs against the
// bundled knowledge base (ask/kb.json: 484 chunks from the 27 live pages,
// embedded with @cf/baai/bge-base-en-v1.5) with in-memory cosine similarity.
// If a VECTORIZE binding is ever attached (index garage-reviews-kb, same
// model/dimensions), retrieval prefers it and falls back to the bundle.
// Answers are generated with Workers AI (@cf/meta/llama-3.3-70b-instruct-fp8-fast)
// under a strict grounding prompt: only the retrieved excerpts may be used,
// every answer cites its source pages, and anything unanswerable gets an
// explicit "I don't know" instead of an invented spec, price, or rating.
//
// Bindings required on the Pages project (both environments):
//   AI        — Workers AI binding (attached via API 2026-11-18)
//   VECTORIZE — optional, Vectorize index garage-reviews-kb (not yet created:
//               the API token available to agents lacks vectorize.write)
//
// Cost: Workers AI free tier is 10,000 neurons/day. One question costs
// roughly ~120 neurons (one embedding + one short chat), so ~80 questions a
// day fit inside the free allowance. No paid plan, no billing change.

const EMBED_MODEL = '@cf/baai/bge-base-en-v1.5';
const CHAT_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const KB_URL_PATH = '/ask/kb.json';
const TOP_K = 5;
const MIN_SCORE = 0.45; // below this, the KB does not answer the question
const IDK = "I don't know — our reviews don't cover that yet.";

const SYSTEM_PROMPT = [
  'You answer questions about Garage Reviews (garagereviews.us), a generator',
  'review site. Answer ONLY from the excerpts below, which come from the',
  "site's own published pages. Rules:",
  '1. Never invent a spec, price, rating, stock status, runtime, or feature.',
  '   If a figure is not in the excerpts, say so instead of guessing.',
  '2. Keep the answer short (2-5 sentences, or a short list when comparing).',
  '3. Cite every factual claim inline like [1], [2], matching the numbered',
  '   excerpt list. Do not cite anything that is not in the excerpts.',
  '4. Use only the price or availability check date explicitly stated alongside the fact in its source. If missing, say the check date is unavailable. Describe availability as of that check; never claim current inventory. Use separate numeric citations like [1] for every factual sentence.',
  "5. If the excerpts do not answer the question, reply with exactly:",
  `   "${IDK}"`,
  '6. Plain text only — no markdown headings, no links in the answer itself.',
].join('\n');

// ---- KB loading (cached across warm invocations) ----
let kbCache = null;
let kbCacheAt = 0;

async function loadKb(request, env) {
  if (kbCache && Date.now() - kbCacheAt < 10 * 60 * 1000) return kbCache;
  let res = null;
  if (env.ASSETS) {
    try {
      res = await env.ASSETS.fetch(new Request(new URL(KB_URL_PATH, request.url)));
    } catch {
      res = null;
    }
  }
  if (!res || !res.ok) {
    res = await fetch(new URL(KB_URL_PATH, request.url));
  }
  if (!res.ok) throw new Error('KB fetch failed: ' + res.status);
  const kb = await res.json();
  // Precompute unit norms once so per-query cosine is cheap.
  for (const c of kb.chunks) {
    let n = 0;
    for (const v of c.values) n += v * v;
    c._norm = Math.sqrt(n) || 1;
  }
  kbCache = kb;
  kbCacheAt = Date.now();
  return kb;
}

function cosine(a, aNorm, b, bNorm) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot / (aNorm * bNorm);
}

function topChunks(kb, qvec, k) {
  let qn = 0;
  for (const v of qvec) qn += v * v;
  qn = Math.sqrt(qn) || 1;
  const scored = kb.chunks.map((c) => ({
    chunk: c,
    score: cosine(qvec, qn, c.values, c._norm),
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k);
}

// ---- Retrieval: Vectorize first when bound, bundled KB otherwise ----
async function retrieve(request, env, qvec) {
  const kb = await loadKb(request, env);
  if (env.VECTORIZE) {
    try {
      const res = await env.VECTORIZE.query(qvec, { topK: TOP_K, returnMetadata: 'all' });
      const matches = (res.matches || []).filter((m) => m.score >= MIN_SCORE);
      if (matches.length) {
        const byId = new Map(kb.chunks.map((c) => [c.id, c]));
        return matches.map((m) => {
          const meta = m.metadata || {};
          const chunk = byId.get(meta.id || m.id) || {
            id: String(m.id),
            url: meta.url || '',
            title: meta.title || '',
            section: meta.section || '',
            text: meta.text || '',
          };
          return { chunk, score: m.score, via: 'vectorize' };
        });
      }
      // Bound index returned nothing useful — fall through to the bundle.
    } catch {
      // Vectorize unavailable at runtime — fall through to the bundle.
    }
  }
  return topChunks(kb, qvec, TOP_K)
    .filter((r) => r.score >= MIN_SCORE)
    .map((r) => ({ ...r, via: 'bundled-kb' }));
}

// ---- Light per-IP abuse guard (best effort, per isolate) ----
const seen = new Map();
function rateLimited(ip) {
  if (!ip) return false;
  const now = Date.now();
  const hits = (seen.get(ip) || []).filter((t) => now - t < 60_000);
  hits.push(now);
  seen.set(ip, hits);
  if (seen.size > 500) {
    const oldest = seen.keys().next().value;
    seen.delete(oldest);
  }
  return hits.length > 10; // 10 questions/minute per IP
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export async function onRequestGet() {
  return json({
    ok: true,
    usage: 'POST {"question": "Which generator is the quietest?"}',
    sources: 'Answers come only from garagereviews.us reviews, comparisons, and videos.',
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  try {
    if (!env.AI) {
      return json(
        { error: 'AI binding not configured on this deployment. Ask the site owner to attach the Workers AI binding (AI) to the garagereviews-site Pages project.' },
        503,
      );
    }
    const ip = request.headers.get('CF-Connecting-IP') || '';
    if (rateLimited(ip)) {
      return json({ error: 'Too many questions — please wait a minute and try again.' }, 429);
    }
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'Send JSON: {"question": "..."}' }, 400);
    }
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    if (question.length < 3 || question.length > 500) {
      return json({ error: 'Question must be between 3 and 500 characters.' }, 400);
    }

    let retrieved = await freshEvidence(env,question);
    if (!retrieved.length) {
    const emb = await env.AI.run(EMBED_MODEL, { text: [question] });
    const qvec = emb.data[0];
    retrieved = await retrieve(request, env, qvec);
    }

    retrieved=await readLive(retrieved,question);
    if (!retrieved.length) {
      return json({
        answer: IDK,
        idk: true,
        sources: [],
        retrieved: 0,
        model: CHAT_MODEL,
      });
    }

    const sources=[];
    const numbers=new Map();
    const excerpts=retrieved.map(({chunk})=>{
      if(!numbers.has(chunk.url)){
        sources.push({url:chunk.url,title:chunk.title});
        numbers.set(chunk.url,sources.length);
      }
      return '['+numbers.get(chunk.url)+'] '+chunk.title+' — '+chunk.section+'\n'+chunk.text;
    }).join('\n\n');
    const chat = await env.AI.run(CHAT_MODEL, {
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        {
          role: 'user',
          content: `Question: ${question}\n\nExcerpts:\n${excerpts}\n\nAnswer the question using only the excerpts above.`,
        },
      ],
    });
    let answer=(chat.response||'').trim()||IDK;
    answer=answer.replace(/\[(\d+(?:\s*,\s*\d+)+)\]/g,(_,list)=>list.split(',').map(n=>'['+n.trim()+']').join(' '));
    const refs=Array.from(answer.matchAll(/\[(\d+)\]/g),m=>Number(m[1]));
    if(!refs.length||refs.some(n=>n<1||n>sources.length)) answer=IDK;
    const used=answer===IDK?[]:[...new Set(refs)];
    answer=answer.replace(/\[(\d+)\]/g,(_,n)=>'['+(used.indexOf(Number(n))+1)+']');
    return json({
      answer,
      idk: answer === IDK,
      sources:used.map(n=>sources[n-1]),
      retrieved: retrieved.length,
      retrieval: retrieved[0].via,
      retrievalScore: retrieved[0].score,
      model: CHAT_MODEL,
    });
  } catch (err) {
    return json({ error: 'Ask failed: ' + (err && err.message ? err.message : 'unknown error') }, 500);
  }
}

async function freshEvidence(env,question) {
  const stop=new Set('a an and or the for was is of on in with what when how many does did my can you tell me at which list as garage reviews say said according to have it its do that latest checked check please'.split(' '));
  const words=[...new Set(question.toLowerCase().match(/[a-z0-9]+/g)||[])].filter(x=>x.length>1&&!stop.has(x)).slice(0,26);
  if(!words.length)return [];
  const models=words.filter(w=>/[a-z]/.test(w)&&/\d/.test(w));
  const term=words.map(w=>'"'+w+'"').join(' OR ');
  const sql='SELECT url,title,section,body FROM evidence WHERE evidence MATCH ? ORDER BY bm25(evidence,0,7,3,1) LIMIT 14';
  const {results}=await env.SOURCES.prepare(sql).bind(models.length?'('+models.map(m=>'"'+m+'"').join(' OR ')+') AND ('+term+')':term).all();
  return results.slice(0,9).map(r=>({chunk:{...r,text:r.body},via:'source-index',score:null}));
}

export default {async fetch(request,env){if(new URL(request.url).pathname==='/ask/'){const res=await fetch(request);return new HTMLRewriter().on('.answer-note',{element(e){e.setInnerContent('Prices and availability can change. Check the date in the cited source and confirm the current offer with the retailer.')}}).transform(res);} if(request.method==='POST')return onRequestPost({request,env});if(request.method==='GET')return onRequestGet();return new Response(null,{status:405});}};
const DROP_SECTION = /^(Additional Details|Product Offer|More from the roster|More video reviews coming)$/i;
const DROP_LINE = /^(Links on this page are paid links|As a Walmart Creator|← Back to Garage Reviews|Compare all generators|Best dual-fuel|Find your generator)/i;

function decodeEntities(s) {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘').replace(/&rdquo;/g, '”').replace(/&ldquo;/g, '“')
    .replace(/&middot;/g, '·').replace(/&hellip;/g, '…').replace(/&[a-z]+;/g, ' ');
}

function blocksFromMain(html) {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/);
  if (!main) throw new Error('no <main> found');
  let h = main[1];
  h = h.replace(/<script[\s\S]*?<\/script>/g, ' ');
  h = h.replace(/<style[\s\S]*?<\/style>/g, ' ');
  h = h.replace(/<iframe[^>]*title="([^"]*)"[^>]*>[\s\S]*?<\/iframe>/g, ' Video: $1. ');
  h = h.replace(/<iframe[^>]*>/g, ' ');
  h = h.replace(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g, '\n@@H@@$1\n');
  h = h.replace(/<\/tr>/g, '\n');
  h = h.replace(/<\/t[dh]>/g, ' | ');
  h = h.replace(/<\/p>|<\/li>|<\/div>|<br\s*\/?>/g, '\n');
  h = h.replace(/<[^>]+>/g, ' ');
  h = decodeEntities(h);
  const lines = h.split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean);
  const blocks = [];
  let current = { heading: '', lines: [] };
  for (const line of lines) {
    if (line.startsWith('@@H@@')) {
      if (current.lines.length) blocks.push(current);
      current = { heading: line.replace('@@H@@', '').trim(), lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  if (current.lines.length) blocks.push(current);
  return blocks;
}

function splitSentences(text) {
  const protectedText = text.replace(/(\d)\.(\d)/g, '$1<DEC>$2');
  const parts = protectedText.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g)?.map(s => s.trim()).filter(Boolean) || [];
  return parts.map(s => s.replace(/<DEC>/g, '.'));
}

function chunkPage(page, html) {
  const out = [];
  let n = 0;
  for (const b of blocksFromMain(html)) {
    if (DROP_SECTION.test(b.heading)) continue;
    const lines = b.lines.filter(l => !DROP_LINE.test(l) && !/^(\||—\s*$)/.test(l));
    if (!lines.length) continue;
    const body = lines.join(' ').replace(/\s*\|\s*/g, ', ').replace(/,\s*,/g, ',').trim();
    if (body.length < 40) continue;
    let buf = '';
    const flush = () => {
      if (!buf.trim()) return;
      n += 1;
      out.push({
        id: `${page.file.split('/')[0] === 'reviews' ? page.file.split('/')[1] : page.file.split('/')[0]}-${n}`,
        url: page.url,
        title: page.title,
        section: b.heading || page.title,
        text: `${page.title} — ${b.heading ? b.heading + ': ' : ''}${buf.trim()}`,
      });
      buf = '';
    };
    for (const s of splitSentences(body)) {
      if ((buf + ' ' + s).length > 1400 && buf) flush();
      buf += (buf ? ' ' : '') + s;
    }
    flush();
  }
  return out;
}

async function readLive(rows,question){
 const pages=[...new Map(rows.map(r=>[r.chunk.url,r.chunk])).values()].slice(0,4);
 const terms=[...new Set(question.toLowerCase().match(/[a-z0-9]+/g)||[])].filter(w=>w.length>2);
 const ranked=await Promise.all(pages.map(async(page,order)=>{
   if(!page.url.startsWith('https://garagereviews.us/'))return [];
   try{
     const res=await fetch(page.url,{redirect:'manual',signal:AbortSignal.timeout(8000)});
     if(!res.ok)return [];
     const html=await res.text();const parts=chunkPage({...page,file:new URL(page.url).pathname.slice(1)},html);
     return parts.map(chunk=>{
       const txt=chunk.text.toLowerCase();
       let score=terms.reduce((n,w)=>n+(txt.includes(w)?1:0),0);
       if(/price|stock|cost|availability|checked/i.test(question)&&/\b(?:checked|as of)\s+[A-Z][a-z]+\s+\d+/i.test(txt)&&/stock|price|\$/.test(txt))score+=4;
       if(rows.some(r=>r.chunk.url===page.url&&r.chunk.section===chunk.section))score+=1;
       return {chunk,score:score-order*.3,via:'live-page'};
     }).sort((a,b)=>b.score-a.score).slice(0,3);
   }catch{return []}
 }));
 return ranked.flat().sort((a,b)=>b.score-a.score).slice(0,7);
}
