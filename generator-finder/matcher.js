// Conversational matcher — plain-words mode for /generator-finder/.
// Separate file so the 3-question quiz script in index.html is untouched.
// Sends the visitor's words to POST /api/match and renders the picks with
// the same .option-card markup/classes the quiz uses, so results look native.
(function () {
  var form = document.getElementById("matcher-form");
  var input = document.getElementById("matcher-input");
  var button = document.getElementById("matcher-submit");
  var status = document.getElementById("matcher-status");
  var result = document.getElementById("matcher-result");
  if (!form || !input || !button || !status || !result) return;

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function pickCard(p, d) {
    var badge = p.status === "reviewed"
      ? '<span class="verdict reviewed">Reviewed</span>'
      : '<span class="verdict coming">Review coming — specs verified from the listing</span>';
    var cardClass = "option-card" + (p.best ? " best" : "") + (p.alternative ? " matcher-alt" : "");
    var heading = p.alternative ? "In-stock alternative: " : (p.best ? "Best match: " : "");
    var html = '<div class="' + cardClass + '">'
      + "<h3>" + heading + esc(p.name) + "</h3>"
      + "<p>" + badge + "</p>"
      + "<p><strong>" + esc(p.price) + "</strong> &middot; " + esc(p.rating) + "</p>"
      + '<p class="meta">' + (p.in_stock
          ? esc(p.stock) + " — checked Dec 21, 2026"
          : '<span class="oos">Out of stock</span> — checked Dec 21, 2026') + "</p>"
      + "<p>" + esc(p.specs) + ".</p>"
      + "<p>" + esc(p.fit) + "</p>"
      + '<ul class="matcher-reasons">'
      + p.reasons.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("")
      + "</ul>";
    if (!p.in_stock && !p.alt_link) {
      html += '<p class="meta">No buy button — out of stock right now. Check the review for the latest stock check.</p>';
    } else if (p.link && p.in_stock) {
      html += '<p><a class="btn" href="' + esc(p.link) + '">Shop the ' + esc(p.short) + ' — <span class="price">' + esc(p.price) + '</span><small>Prices checked Dec 21, 2026 and can change</small></a></p>';
    }
    if (p.alt_link) {
      html += '<p><a class="btn secondary" href="' + esc(p.alt_link) + '">Same ' + esc(p.short) + ' on eBay — <span class="price">' + esc(p.alt_price) + '</span><small>' + esc(p.alt_stock) + ' — eBay price checked live on the review page</small></a></p>';
    }
    if (p.video) {
      html += '<p><a class="watch-video" href="' + esc(p.video) + '">&#9654; Watch the full review</a></p>';
    }
    html += '<p class="meta"><a href="' + esc(p.review_url) + '">Read the full ' + esc(p.short) + ' review</a></p>';
    return html + "</div>";
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var query = input.value.trim();
    if (!query) {
      result.hidden = false;
      result.innerHTML = '<p class="matcher-error">Describe what you need first — for example, "backup for my sump pump, quiet, under $800".</p>';
      return;
    }
    button.disabled = true;
    status.textContent = "Reading your words and matching them against the roster…";
    result.hidden = true;
    result.innerHTML = "";

    fetch("/api/match", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: query }),
    })
      .then(function (res) { return res.json().then(function (data) { return { ok: res.ok, data: data }; }); })
      .then(function (out) {
        button.disabled = false;
        status.textContent = "";
        if (!out.ok || !out.data.picks) {
          result.hidden = false;
          result.innerHTML = '<p class="matcher-error">' + esc(out.data.error || "Something went wrong — please try the 3-question quiz above instead.") + "</p>";
          return;
        }
        var d = out.data;
        var html = "";
        if (d.needs && d.needs.summary) {
          html += '<p class="matcher-readback">We read that as: <strong>' + esc(d.needs.summary) + "</strong>"
            + (d.parsed_by === "keywords" ? " <span class=\"meta\">(matched from your words)</span>" : "") + "</p>";
        }
        if (d.note) {
          html += '<p class="matcher-note">' + esc(d.note) + "</p>";
        }
        if (!d.picks.length) {
          html += '<p class="matcher-note">Nothing in the roster fits that job yet — check back as we review more, one video a day.</p>';
        }
        d.picks.forEach(function (p) { html += pickCard(p,d); });
        // Feature 4 — printable outage plan for the best match. Additions
        // only; the matcher above is untouched. Passes the recommended
        // product plus the visitor's parsed needs and own words.
        if (d.picks.length && d.picks[0].best) {
          var planParams = "product=" + encodeURIComponent(d.picks[0].id)
            + "&use_case=" + encodeURIComponent(d.needs.use_case || "other")
            + "&fuel=" + encodeURIComponent(d.needs.fuel || "any");
          if (d.needs.budget_max) planParams += "&budget_max=" + encodeURIComponent(d.needs.budget_max);
          if (d.needs.running_watts_needed) planParams += "&watts=" + encodeURIComponent(d.needs.running_watts_needed);
          if (d.query) planParams += "&q=" + encodeURIComponent(d.query);
          html += '<p><a class="btn secondary" href="' + esc("/outage-plan/?" + planParams) + '">Get your printable outage plan — ' + esc(d.picks[0].short) + '<small>What to buy, what it runs, what it costs — one page, ready to print</small></a></p>';
        }
        html += '<p class="footnote">Out-of-stock flags are as of Dec 21, 2026. <a href="/compare/">Compare all 4 models side by side</a></p>';
        result.innerHTML = html.replaceAll("Nov 18, 2026",esc(d.checked || "date unavailable"));
        result.hidden = false;
        result.scrollIntoView({ behavior: "smooth", block: "start" });
      })
      .catch(function () {
        button.disabled = false;
        status.textContent = "";
        result.hidden = false;
        result.innerHTML = '<p class="matcher-error">Could not reach the matcher — check your connection and try again, or use the 3-question quiz above.</p>';
      });
  });

  // Example chips fill the box so visitors can see what plain words work.
  document.querySelectorAll(".matcher-chip").forEach(function (chip) {
    chip.addEventListener("click", function () {
      input.value = chip.getAttribute("data-query") || chip.textContent;
      input.focus();
    });
  });
})();

function fitDetails(p,d) {
  const load=Number(d.needs?.running_watts_needed);
  if(!Number.isFinite(load)||load<=0)return '';
  const fuel=String(d.needs?.fuel||'any').toLowerCase();
  const ratings=[...String(p.specs||'').matchAll(/([\d,]+)\s+peak\s*\/\s*([\d,]+)\s+running(?:\s+watts)?\s+on\s+(gasoline|gas|propane)/gi)].map(m=>({fuel:m[3].startsWith('gas')?'gasoline':'propane',watts:Number(m[2].replaceAll(',',''))}));
  const wanted=fuel==='gas'?'gasoline':fuel;
  const applicable=ratings.filter(r=>['any','dual','dual fuel','dual-fuel'].includes(wanted)||wanted===r.fuel);
  return '<p><strong>Estimated running load: '+load.toLocaleString('en-US')+' W</strong></p>'+applicable.map(r=>'<p>'+r.watts.toLocaleString('en-US')+' W running on '+r.fuel+' · '+Math.abs(r.watts-load).toLocaleString('en-US')+' W '+(r.watts>=load?'above':'below')+' the estimated load.</p>').join('')+(applicable.length?'':'<p>Confirm running capacity for your fuel in the model specifications.</p>');
}
(() => {
  const endpoint='/api/finder-insights';
  const cards=new WeakMap();
  function record(event) {
    const body=new Blob([JSON.stringify(event)],{type:'application/json'});
    if(!navigator.sendBeacon(endpoint,body)) fetch(endpoint,{method:'POST',body,keepalive:true}).catch(()=>{});
  }
  function modelId(card) {
    const review=card.querySelector('a[href*="/reviews/"]');
    if(review) return new URL(review.href).pathname.split('/')[2];
    const title=card.querySelector('h3,h4')?.textContent.replace(/^(Best match: |In-stock alternative: )/i,'').split(/ — | · /)[0];
    return title?.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
  }
  for(const id of ['result','matcher-result','power-plan-result']) {
    const root=document.getElementById(id);
    if(!root) continue;
    let run;
    ({result:document.querySelector('#quiz') || root.previousElementSibling?.closest('form'), 'matcher-result':document.querySelector('#matcher-form'),'power-plan-result':document.querySelector('#power-plan-form')})[id]?.addEventListener('submit',()=>{run=undefined},true);
    new MutationObserver(()=>{
      const visible=[...root.querySelectorAll('.option-card,.power-card')];
      if(root.hidden || !visible.length) {run=undefined; return;}
      run ||= crypto.randomUUID();
      visible.forEach((card,i)=>{
        if(cards.has(card)) return;
        const model=modelId(card);
        if(!model) return;
        const info={run,model,position:i+1};
        cards.set(card,info); record({...info,kind:'shown'});
      });
    }).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest?.('a[href]');
    if(!a) return;
    const info=cards.get(a.closest('.option-card,.power-card'));
    const host=new URL(a.href).hostname;
    const retailer=/^(?:.+\.)?(?:walmart\.com|walmrt\.us)$/.test(host)?'Walmart':/^(?:.+\.)?(?:amazon\.com|amzn\.to)$/.test(host)?'Amazon':/^(?:.+\.)?(?:ebay\.com|ebay\.us)$/.test(host)?'eBay':null;
    if(info && retailer) record({...info,kind:'click',retailer});
  },true);
})();
function fitDetails(p,d) {
  const load=Number(d.needs?.running_watts_needed);
  if(!Number.isFinite(load)||load<=0)return '';
  const fuel=String(d.needs?.fuel||'any').toLowerCase();
  const ratings=[...String(p.specs||'').matchAll(/([\d,]+)\s+peak\s*\/\s*([\d,]+)\s+running(?:\s+watts)?\s+on\s+(gasoline|gas|propane)/gi)].map(m=>({fuel:m[3].startsWith('gas')?'gasoline':'propane',watts:Number(m[2].replaceAll(',',''))}));
  const wanted=fuel==='gas'?'gasoline':fuel;
  const applicable=ratings.filter(r=>['any','dual','dual fuel','dual-fuel'].includes(wanted)||wanted===r.fuel);
  return '<p><strong>Estimated running load: '+load.toLocaleString('en-US')+' W</strong></p>'+applicable.map(r=>'<p>'+r.watts.toLocaleString('en-US')+' W running on '+r.fuel+' · '+Math.abs(r.watts-load).toLocaleString('en-US')+' W '+(r.watts>=load?'above':'below')+' the estimated load.</p>').join('')+(applicable.length?'':'<p>Confirm running capacity for your fuel in the model specifications.</p>');
}
(() => {
  const endpoint='/api/finder-insights';
  const cards=new WeakMap();
  function record(event) {
    const body=new Blob([JSON.stringify(event)],{type:'application/json'});
    if(!navigator.sendBeacon(endpoint,body)) fetch(endpoint,{method:'POST',body,keepalive:true}).catch(()=>{});
  }
  function modelId(card) {
    const review=card.querySelector('a[href*="/reviews/"]');
    if(review) return new URL(review.href).pathname.split('/')[2];
    const title=card.querySelector('h3,h4')?.textContent.replace(/^(Best match: |In-stock alternative: )/i,'').split(/ — | · /)[0];
    return title?.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
  }
  for(const id of ['result','matcher-result','power-plan-result']) {
    const root=document.getElementById(id);
    if(!root) continue;
    let run;
    ({result:document.querySelector('#quiz') || root.previousElementSibling?.closest('form'), 'matcher-result':document.querySelector('#matcher-form'),'power-plan-result':document.querySelector('#power-plan-form')})[id]?.addEventListener('submit',()=>{run=undefined},true);
    new MutationObserver(()=>{
      const visible=[...root.querySelectorAll('.option-card,.power-card')];
      if(root.hidden || !visible.length) {run=undefined; return;}
      run ||= crypto.randomUUID();
      visible.forEach((card,i)=>{
        if(cards.has(card)) return;
        const model=modelId(card);
        if(!model) return;
        const info={run,model,position:i+1};
        cards.set(card,info); record({...info,kind:'shown'});
      });
    }).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest?.('a[href]');
    if(!a) return;
    const info=cards.get(a.closest('.option-card,.power-card'));
    const host=new URL(a.href).hostname;
    const retailer=/^(?:.+\.)?(?:walmart\.com|walmrt\.us)$/.test(host)?'Walmart':/^(?:.+\.)?(?:amazon\.com|amzn\.to)$/.test(host)?'Amazon':/^(?:.+\.)?(?:ebay\.com|ebay\.us)$/.test(host)?'eBay':null;
    if(info && retailer) record({...info,kind:'click',retailer});
  },true);
})();
function fitDetails(p,d) {
  const load=Number(d.needs?.running_watts_needed);
  if(!Number.isFinite(load)||load<=0)return '';
  const fuel=String(d.needs?.fuel||'any').toLowerCase();
  const ratings=[...String(p.specs||'').matchAll(/([\d,]+)\s+peak\s*\/\s*([\d,]+)\s+running(?:\s+watts)?\s+on\s+(gasoline|gas|propane)/gi)].map(m=>({fuel:m[3].startsWith('gas')?'gasoline':'propane',watts:Number(m[2].replaceAll(',',''))}));
  const wanted=fuel==='gas'?'gasoline':fuel;
  const applicable=ratings.filter(r=>['any','dual','dual fuel','dual-fuel'].includes(wanted)||wanted===r.fuel);
  return '<p><strong>Estimated running load: '+load.toLocaleString('en-US')+' W</strong></p>'+applicable.map(r=>'<p>'+r.watts.toLocaleString('en-US')+' W running on '+r.fuel+' · '+Math.abs(r.watts-load).toLocaleString('en-US')+' W '+(r.watts>=load?'above':'below')+' the estimated load.</p>').join('')+(applicable.length?'':'<p>Confirm running capacity for your fuel in the model specifications.</p>');
}
(() => {
  const endpoint='/api/finder-insights';
  const cards=new WeakMap();
  function record(event) {
    const body=new Blob([JSON.stringify(event)],{type:'application/json'});
    if(!navigator.sendBeacon(endpoint,body)) fetch(endpoint,{method:'POST',body,keepalive:true}).catch(()=>{});
  }
  function modelId(card) {
    const review=card.querySelector('a[href*="/reviews/"]');
    if(review) return new URL(review.href).pathname.split('/')[2];
    const title=card.querySelector('h3,h4')?.textContent.replace(/^(Best match: |In-stock alternative: )/i,'').split(/ — | · /)[0];
    return title?.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
  }
  for(const id of ['result','matcher-result','power-plan-result']) {
    const root=document.getElementById(id);
    if(!root) continue;
    let run;
    ({result:document.querySelector('#quiz') || root.previousElementSibling?.closest('form'), 'matcher-result':document.querySelector('#matcher-form'),'power-plan-result':document.querySelector('#power-plan-form')})[id]?.addEventListener('submit',()=>{run=undefined},true);
    new MutationObserver(()=>{
      const visible=[...root.querySelectorAll('.option-card,.power-card')];
      if(root.hidden || !visible.length) {run=undefined; return;}
      run ||= crypto.randomUUID();
      visible.forEach((card,i)=>{
        if(cards.has(card)) return;
        const model=modelId(card);
        if(!model) return;
        const info={run,model,position:i+1};
        cards.set(card,info); record({...info,kind:'shown'});
      });
    }).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest?.('a[href]');
    if(!a) return;
    const info=cards.get(a.closest('.option-card,.power-card'));
    const host=new URL(a.href).hostname;
    const retailer=/^(?:.+\.)?(?:walmart\.com|walmrt\.us)$/.test(host)?'Walmart':/^(?:.+\.)?(?:amazon\.com|amzn\.to)$/.test(host)?'Amazon':/^(?:.+\.)?(?:ebay\.com|ebay\.us)$/.test(host)?'eBay':null;
    if(info && retailer) record({...info,kind:'click',retailer});
  },true);
})();
function fitDetails(p,d) {
  const load=Number(d.needs?.running_watts_needed);
  if(!Number.isFinite(load)||load<=0)return '';
  const fuel=String(d.needs?.fuel||'any').toLowerCase();
  const ratings=[...String(p.specs||'').matchAll(/([\d,]+)\s+peak\s*\/\s*([\d,]+)\s+running(?:\s+watts)?\s+on\s+(gasoline|gas|propane)/gi)].map(m=>({fuel:m[3].startsWith('gas')?'gasoline':'propane',watts:Number(m[2].replaceAll(',',''))}));
  const wanted=fuel==='gas'?'gasoline':fuel;
  const applicable=ratings.filter(r=>['any','dual','dual fuel','dual-fuel'].includes(wanted)||wanted===r.fuel);
  return '<p><strong>Estimated running load: '+load.toLocaleString('en-US')+' W</strong></p>'+applicable.map(r=>'<p>'+r.watts.toLocaleString('en-US')+' W running on '+r.fuel+' · '+Math.abs(r.watts-load).toLocaleString('en-US')+' W '+(r.watts>=load?'above':'below')+' the estimated load.</p>').join('')+(applicable.length?'':'<p>Confirm running capacity for your fuel in the model specifications.</p>');
}
(() => {
  const endpoint='/api/finder-insights';
  const cards=new WeakMap();
  function record(event) {
    const body=new Blob([JSON.stringify(event)],{type:'application/json'});
    if(!navigator.sendBeacon(endpoint,body)) fetch(endpoint,{method:'POST',body,keepalive:true}).catch(()=>{});
  }
  function modelId(card) {
    const review=card.querySelector('a[href*="/reviews/"]');
    if(review) return new URL(review.href).pathname.split('/')[2];
    const title=card.querySelector('h3,h4')?.textContent.replace(/^(Best match: |In-stock alternative: )/i,'').split(/ — | · /)[0];
    return title?.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
  }
  for(const id of ['result','matcher-result','power-plan-result']) {
    const root=document.getElementById(id);
    if(!root) continue;
    let run;
    ({result:document.querySelector('#quiz') || root.previousElementSibling?.closest('form'), 'matcher-result':document.querySelector('#matcher-form'),'power-plan-result':document.querySelector('#power-plan-form')})[id]?.addEventListener('submit',()=>{run=undefined},true);
    new MutationObserver(()=>{
      const visible=[...root.querySelectorAll('.option-card,.power-card')];
      if(root.hidden || !visible.length) {run=undefined; return;}
      run ||= crypto.randomUUID();
      visible.forEach((card,i)=>{
        if(cards.has(card)) return;
        const model=modelId(card);
        if(!model) return;
        const info={run,model,position:i+1};
        cards.set(card,info); record({...info,kind:'shown'});
      });
    }).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  }
  document.addEventListener('click',e=>{
    const a=e.target.closest?.('a[href]');
    if(!a) return;
    const info=cards.get(a.closest('.option-card,.power-card'));
    const host=new URL(a.href).hostname;
    const retailer=/^(?:.+\.)?(?:walmart\.com|walmrt\.us)$/.test(host)?'Walmart':/^(?:.+\.)?(?:amazon\.com|amzn\.to)$/.test(host)?'Amazon':/^(?:.+\.)?(?:ebay\.com|ebay\.us)$/.test(host)?'eBay':null;
    if(info && retailer) record({...info,kind:'click',retailer});
  },true);
})();