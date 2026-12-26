// Site search for garagereviews.us — shared by the homepage and all review pages.
// Client-side product index built from the review pages' own JSON-LD
// (names, categories, verified prices; the index itself is from Nov 19–28,
// 2026 and changed prices are patched in place by the deal watcher, most
// recently Dec 19, 2026 — an out-of-stock unit shows no price at all). No prices are
// invented: a product with no verified price shows no price at all.
// As you type, a dropdown lists matching products — name (brand + model
// first), category, and price. Click a row (or arrow keys + Enter) to open
// that product's review page. Esc / click-outside / blur closes it.
(function () {
  "use strict";

  var INDEX = [
    { name: "Westinghouse iGen4500DF", url: "/reviews/westinghouse-igen4500df/", cat: "Generators", price: "$949" },
    { name: "Westinghouse WGen9500DF", url: "/reviews/westinghouse-wgen9500df/", cat: "Generators", price: "$999" },
    { name: "Westinghouse iGen4000DFc", url: "/reviews/westinghouse-igen4000dfc/", cat: "Generators", price: "$799" },
    { name: "Westinghouse WGen3600c", url: "/reviews/westinghouse-wgen3600c/", cat: "Generators", price: "$399" },
    { name: "Westinghouse iGen2500", url: "/reviews/westinghouse-igen2500/", cat: "Generators", price: "$450" },
    { name: "Pulsar G12KBN", url: "/reviews/pulsar-g12kbn/", cat: "Generators", price: "Out of stock" },
    { name: "Pulsar G1200SG", url: "/reviews/pulsar-g1200sg/", cat: "Generators", price: "$179" },
    { name: "EcoFlow DELTA 3 Classical 1000", url: "/reviews/ecoflow-delta-3-classical-1000/", cat: "Generators", price: "$529.00" },
    { name: "Jackery Explorer 1000 v2", url: "/reviews/jackery-explorer-1000-v2/", cat: "Generators", price: "$589" },
    { name: "A-iPower GXS4300i", url: "/reviews/a-ipower-gxs4300i/", cat: "Generators", price: "$599.99" },
    { name: "Aceup Energy AI4000S", url: "/reviews/aceup-energy-ai4000s/", cat: "Generators", price: "$364.99" },
    { name: "WEN 4750W Generator 56475", url: "/reviews/wen-4750w-56475/", cat: "Generators", price: "$525" },
    { name: "WEN DF472", url: "/reviews/wen-df472/", cat: "Generators", price: "$499.52" },
    { name: "Reliance Controls 310CRK", url: "/reviews/reliance-controls-310crk/", cat: "Tools", price: "$479.00" },
    { name: "HART 52-Inch 6-Drawer Tool Chest", url: "/reviews/hart-52-tool-chest/", cat: "Tools", price: "$448.81" },
    { name: "HART 72-Inch 15-Drawer Mobile Workbench", url: "/reviews/hart-72-tool-chest/", cat: "Tools", price: "$1,498" },
    { name: "WORKPRO 48\" x 20\" Garage Workbench", url: "/reviews/workpro-48-workbench/", cat: "Workbenches", price: "$112.99" },
    { name: "Barnett Demun Tri Strike", url: "/reviews/barnett-demun-tri-strike/", cat: "Hunting", price: "$103.13" },
    { name: "Moultrie Edge 3", url: "/reviews/moultrie-edge-3/", cat: "Hunting", price: "$126.28" },
    { name: "Walsunny 12x20 Steel-Roof Carport", url: "/reviews/walsunny-12x20-carport/", cat: "Yard Equipment", price: "$519.99" },
    { name: "Patiowell 10x10 Metal Shed", url: "/reviews/patiowell-10x10-shed/", cat: "Yard Equipment", price: "$389.99" },
    { name: "EasyHawk 14x12 Steel Shed", url: "/reviews/easyhawk-shed/", cat: "Yard Equipment", price: "$450" },
    { name: "Sweaty Yeti Sauna", url: "/reviews/sweaty-yeti-sauna/", cat: "Sauna", price: "$29,700" },
    { name: "Sweaty Yeti Sauna Models Compared", url: "/reviews/sweaty-yeti-sauna-models/", cat: "Sauna", price: "From $29,700" },
    { name: "Sweaty Yeti Sauna vs Cold Plunge", url: "/reviews/sweaty-yeti-sauna-vs-cold-plunge/", cat: "Sauna", price: "$51,700" },
    { name: "Champion 4000W Dual Fuel Inverter 201050", url: "/reviews/champion-4000w-dual-fuel-inverter-201050/", cat: "Generators", price: "$739" },
    { name: "PowerSmart 2500W Inverter Generator", url: "/reviews/powersmart-2500w-inverter-generator/", cat: "Generators", price: "$259.99" },
    { name: "Firman W01781", url: "/reviews/firman-w01781/", cat: "Generators", price: "$513.35" },
    { name: "Jackery HomePower 3000 v2", url: "/reviews/jackery-homepower-3000-v2/", cat: "Power Stations", price: "$1,199" },
    { name: "Pulsar GX400BN", url: "/reviews/pulsar-gx400bn/", cat: "Generators", price: "$419" },
    { name: "Champion 11000W Inverter Generator 201407", url: "/reviews/champion-11000w-inverter-201407/", cat: "Generators", price: "$1,949" },
    { name: "WEN 56235iX", url: "/reviews/wen-56235ix/", cat: "Generators", price: "$484" },
    { name: "Milwaukee M18 Compact Brushless 2-Tool Combo Kit 3693-22CX", url: "/reviews/milwaukee-m18-3693-22cx/", cat: "Tools", price: "$279.99" },
    { name: "Stealth Cam SOL-PAK", url: "/reviews/stealth-cam-sol-pak/", cat: "Hunting", price: "$54" },
    { name: "Hyindoor 57-inch Portable Foldable Bathtub", url: "/reviews/hyindoor-57-ice-bath-tub/", cat: "Cold Plunges", price: "$57.99" },
    { name: "PowerSmart 4400W Inverter Generator", url: "/reviews/powersmart-4400w-inverter-generator/", cat: "Generators", price: "$279.79" },
    { name: "Maxpeedingrods 4850W Inverter Generator", url: "/reviews/maxpeedingrods-4850w-inverter-generator/", cat: "Generators", price: "$299" },
    { name: "A-iPower GXS4300iD Dual Fuel Inverter Generator", url: "/reviews/a-ipower-gxs4300id/", cat: "Generators", price: "$549.99" },
    { name: "Efurden 4400W Inverter Generator", url: "/reviews/efurden-4400w-inverter-generator/", cat: "Generators", price: "$269.99" },
    { name: "PowerSmart 4300W Inverter Generator DB5041", url: "/reviews/powersmart-4300w-inverter-generator/", cat: "Generators", price: "$279.99" },
    { name: "Efurden 2500W Inverter Generator", url: "/reviews/efurden-2500w-inverter-generator/", cat: "Generators", price: "$299.59" },
    { name: "Aceup Energy 4000W Dual Fuel Inverter Generator", url: "/reviews/aceup-energy-4000w-dual-fuel-inverter/", cat: "Generators", price: "Out of stock" },
    { name: "Milwaukee M18 FUEL 2-Tool Combo Kit 3697-22", url: "/reviews/milwaukee-m18-3697-22/", cat: "Tools", price: "$329.70" },
    { name: "EASYHAWK 3-Person Infrared Sauna", url: "/reviews/easyhawk-3-person-sauna/", cat: "Saunas", price: "$1,584" },
    { name: "Stealth Cam Fusion Max 2.0", url: "/reviews/stealth-cam-fusion-max-2-0/", cat: "Hunting", price: "$71.99" },
    { name: "A-iPower GXS11300RT", url: "/reviews/a-ipower-gxs11300rt/", cat: "Generators", price: "$1,099.99" },
    { name: "Konner & Sohnen KS 6000iES CO", url: "/reviews/konner-sohnen-ks-6000ies-co/", cat: "Generators", price: "$849" },
    { name: "Westinghouse iGen5000c", url: "/reviews/westinghouse-igen5000c/", cat: "Generators", price: "$899" },
    { name: "Pulsar PGX5250BiXCO", url: "/reviews/pulsar-pgx5250bixco/", cat: "Generators", price: "$669" },
    { name: "Champion 5500W Dual Fuel RV Ready (201254)", url: "/reviews/champion-5500w-dual-fuel-rv-ready-201254/", cat: "Generators", price: "Out of stock" },
    { name: "DuroMax XP12000EH", url: "/reviews/duromax-xp12000eh/", cat: "Generators", price: "$1,298.90" },
    { name: "VTOMAN FlashSpeed 2400", url: "/reviews/vtoman-flashspeed-2400/", cat: "Power Stations", price: "$699.99" },
    { name: "Efurden 5000W Inverter Generator", url: "/reviews/efurden-5000w-inverter-generator/", cat: "Generators", price: "$479.99" },
    { name: "WEN DF525iX", url: "/reviews/wen-df525ix/", cat: "Generators", price: "$789.99" },
    { name: "Pulsar PG5000BiSRCO", url: "/reviews/pulsar-pg5000bisrco/", cat: "Generators", price: "$729" },
  ];

  var MAX_RESULTS = 7;

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function tokens(q) {
    return q.toLowerCase().split(/[^a-z0-9]+/).filter(function (t) { return t.length > 0; });
  }

  function search(q) {
    var toks = tokens(q);
    if (!toks.length) return [];
    var qLower = q.toLowerCase().trim();
    var scored = [];
    INDEX.forEach(function (p) {
      var hay = (p.name + " " + p.cat + " " + p.url).toLowerCase();
      var score = 0;
      var matched = true;
      toks.forEach(function (t) {
        if (hay.indexOf(t) === -1) { matched = false; return; }
        if (p.name.toLowerCase().indexOf(t) !== -1) score += 50;
        else if (p.cat.toLowerCase().indexOf(t) !== -1) score += 20;
        else score += 10;
      });
      if (!matched) return;
      if (p.name.toLowerCase().indexOf(qLower) === 0) score += 100;
      scored.push({ p: p, score: score });
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.slice(0, MAX_RESULTS).map(function (s) { return s.p; });
  }

  function init() {
    var input = document.querySelector(".site-search input[type='search']");
    var list = document.getElementById("site-search-list");
    if (!input || !list) return;
    var box = input.closest(".site-search");
    var results = [];
    var highlight = -1;
    var open = false;

    function close() {
      open = false;
      highlight = -1;
      list.hidden = true;
      list.innerHTML = "";
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    }

    function render() {
      var q = input.value.trim();
      if (q.length < 2) { close(); return; }
      results = search(q);
      if (!results.length) {
        list.innerHTML = '<div class="site-search-empty">No matching reviews — try &ldquo;generator&rdquo; or <a href="/#reviews">browse all reviews &rarr;</a></div>';
        list.hidden = false;
        open = true;
        highlight = -1;
        input.setAttribute("aria-expanded", "true");
        input.removeAttribute("aria-activedescendant");
        return;
      }
      var html = "";
      results.forEach(function (p, i) {
        html += '<a class="site-search-row" id="ssr-' + i + '" role="option" aria-selected="false" href="' + esc(p.url) + '">'
          + '<span class="ss-name">' + esc(p.name) + "</span>"
          + '<span class="ss-meta">' + esc(p.cat) + (p.price ? ' &middot; <span class="ss-price">' + esc(p.price) + "</span>" : "") + "</span>"
          + "</a>";
      });
      list.innerHTML = html;
      list.hidden = false;
      open = true;
      highlight = -1;
      input.setAttribute("aria-expanded", "true");
      input.removeAttribute("aria-activedescendant");
    }

    function setHighlight(i) {
      var rows = list.querySelectorAll(".site-search-row");
      rows.forEach(function (r) { r.setAttribute("aria-selected", "false"); r.classList.remove("highlight"); });
      highlight = i;
      if (i >= 0 && rows[i]) {
        rows[i].setAttribute("aria-selected", "true");
        rows[i].classList.add("highlight");
        input.setAttribute("aria-activedescendant", rows[i].id);
      } else {
        input.removeAttribute("aria-activedescendant");
      }
    }

    function go(i) {
      if (results[i]) window.location.href = results[i].url;
    }

    input.addEventListener("input", render);
    input.addEventListener("focus", render);

    input.addEventListener("keydown", function (e) {
      if (!open) {
        if (e.key === "ArrowDown" && input.value.trim().length >= 2) { render(); if (results.length) { e.preventDefault(); setHighlight(0); } }
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlight(highlight + 1 >= results.length ? 0 : highlight + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlight(highlight - 1 < 0 ? results.length - 1 : highlight - 1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        go(highlight >= 0 ? highlight : 0);
      } else if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    });

    // mousedown fires before blur, so a row click always lands.
    list.addEventListener("mousedown", function (e) {
      var row = e.target.closest(".site-search-row");
      if (row) { e.preventDefault(); window.location.href = row.getAttribute("href"); }
    });

    input.addEventListener("blur", function () {
      setTimeout(function () { if (document.activeElement !== input) close(); }, 150);
    });

    document.addEventListener("click", function (e) {
      if (box && !box.contains(e.target)) close();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
// Click + view tracking for garagereviews.us buy links.
// Standalone copy — the same code is appended to /site-search.js, which
// covers most review pages; this file is for pages without site-search.js.
// Guard prevents double-counting if both ever load on one page.
// Sends only: page path + link URL + retailer. No personal data, no cookies.
// Uses navigator.sendBeacon so navigation is never delayed.
(function () {
  'use strict';
  if (window.__grClickTrack) return;
  window.__grClickTrack = true;

  var EP = '/api/click';

  function retailerOf(href, a) {
    var h = href.toLowerCase();
    if (h.indexOf('walmrt.us') !== -1 || h.indexOf('walmart.com') !== -1) return 'Walmart';
    if (h.indexOf('amazon.com') !== -1 || h.indexOf('amzn.to') !== -1) return 'Amazon';
    if (h.indexOf('ebay.com') !== -1) return 'eBay';
    if (h.indexOf('sweatyyetisauna.com') !== -1) return 'Sweaty Yeti';
    if (h.indexOf('saunacloud.com') !== -1) return 'SaunaCloud';
    // Any other link sitting on a buy button counts, labelled by its domain.
    if (a && a.closest && a.closest('.buy-row, .buy-button, .sticky-buy, [data-buy]')) {
      try { return new URL(href).hostname.replace(/^www\./, ''); }
      catch (e) { return 'Other'; }
    }
    return null;
  }

  function send(payload) {
    try {
      var body = JSON.stringify(payload);
      if (navigator.sendBeacon) {
        navigator.sendBeacon(EP, new Blob([body], { type: 'application/json' }));
      } else {
        fetch(EP, { method: 'POST', body: body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(function () {});
      }
    } catch (e) { /* tracking must never break the page */ }
  }

  // One view event per page load — the CTR denominator.
  send({ t: 'v', p: location.pathname });

  // Delegated, capture phase: fires before navigation; sendBeacon survives it.
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    var a = null;
    try { a = t && t.closest ? t.closest('a[href]') : null; } catch (e) { a = null; }
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (!/^https?:\/\//i.test(href)) return;
    var r = retailerOf(href, a);
    if (!r) return; // not an affiliate/monetized link (e.g. social icons)
    send({ t: 'c', p: location.pathname, u: href, r: r });
  }, true);
})();
