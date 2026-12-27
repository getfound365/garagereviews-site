// Printable outage plan — /outage-plan/
// Client-side only. Reads the recommendation from URL query params
// (see the contract at the bottom of this file) and renders the plan
// from the VERIFIED roster below. No specs, prices, or ratings are
// invented here: every figure matches the live review pages and the
// Nov 18, 2026 roster check. Unknown / missing product -> empty state,
// never a plan for a made-up product.
(function () {
  "use strict";

  // Roster verified Nov 18, 2026. Keep in sync with the quiz roster in
  // generator-finder/index.html and functions/api/match.js.
  // Fields left null are UNVERIFIED — never guess them (e.g. WGen9500DF
  // noise, iGen4000DFc propane watts). The renderer omits nulls.
  // Nov 19, 2026: +10 models from the day's verified review pages
  // (wgen3600c, igen2500, g12kbn, delta3classical1000, gxs4300i, ai4000s,
  // wen4750w, reliance310crk, g1200sg, wendf472). Prices/stock as of
  // Nov 19, 2026. reliance310crk is a manual transfer switch kit, not a
  // generator — it renders through the transfer-switch branch below.
  // Nov 20, 2026: +10 models from the day's verified review pages
  // (wgen9500dfc, champion201319, river2pro, jackery300v2, jackery300lifepo4,
  // igen12000dfc, igen2800dfc, igen5000c, xp13000hx, igen5000). Prices/stock
  // as of Nov 20, 2026. Also reconciled to the live site: wen4750w +
  // wendf472 flipped to out of stock, g1200sg back in stock, 310CRK
  // $491.71 -> $479.00 (all verified on the live site Nov 20, 2026).
  // Nov 21, 2026: 310CRK $479.00 -> $479 (Walmart), eBay listing sold out;
  // river2pro out of stock (verified live Nov 21, 2026).
  // Nov 21, 2026: +5 models from the day's verified review pages
  // (anker-solix-c1000x-gen2, wen-df680ix, wen-df480ix, wen-56360i,
  // jackery1000plus-restored). Prices/stock as of Nov 21, 2026. Also
  // reconciled: delta3classical1000 $462 -> $479.00 (already fixed in
  // match.js + finder Nov 20, 2026).
  // Nov 22, 2026: +1 model from the day's verified review pages
  // (river3plus). Price/stock as of Nov 22, 2026. RIVER 3 Plus is OUT OF
  // STOCK (no buy button on the page); capacity CONTESTED (286Wh maker
  // vs 268Wh bundle name); surge_w null (1,200W X-Boost is per the bundle
  // variant name only); noiseDba null ("under 30 dB" per the maker).
  // Nov 23, 2026: +1 model from the day's verified review pages
  // (bluetti-ac70). Price/stock as of Nov 25, 2026. AC70 is the 7,680 mAh
  // $549.00 option on a shared Elite 100 Mini / AC70 listing, OUT OF STOCK;
  // the $429.00 in-stock option is the Elite 100 Mini (1,004.8Wh), a different
  // station — corrected Nov 25, 2026 after a variant-by-variant live read;
  // noiseDba null (45 dB is the Silent charging mode only, not a verified
  // operating-noise figure).
  // Nov 24, 2026: +3 models from the day's verified review pages
  // (wgen7500dfc, jackery2000v2, pecron-f1000lfp). Prices/stock as of
  // Nov 25, 2026. Jackery 2000 v2 is BACK IN STOCK (Nov 25; "only 4 left" wording gone Nov 26) —
  // rating reads "4.5 stars from 300 ratings", inStock true.
  // Battery 2,042Wh per Jackery (bundle name says 2,036Wh — rounding
  // difference, stated in the specs). noiseDba null for the Jackery
  // ("<30 dB" per the maker, 45 dB at full load — no single figure);
  // Pecron noiseDba is the verified 25 dB operating figure.
  // Nov 25, 2026: +6 models from the day's verified review pages
  // (bluetti-elite-30-v2, oukitel-p2001-plus, greenworks-60v-2000w-inverter,
  // bluetti-elite-10, bailibatt-2000w, jackery-homepower-1000-v2). Prices/stock
  // as of Nov 25, 2026. Elite 30 V2 is OUT OF STOCK ($259 was $289.99).
  // HomePower 1000 v2 has NO ratings yet (0 ratings on the PDP). Greenworks is
  // an inverter ONLY — BATTERIES NOT INCLUDED, no built-in battery
  // (batteryWh null; up to 1,728Wh with the owner's own 60V batteries).
  // Bailibatt Wh capacity is NOT stated on the listing (batteryWh null).
  // noiseDba null for all six new stations (no verified operating figure);
  // weightLb null where the listing states none (Greenworks, Bailibatt,
  // HomePower).
  // Nov 26, 2026: +7 models from the day's verified review pages
  // (champion-6500w-rv-ready-inverter, jackery-explorer-2000-v2-solar-bundle,
  // pulsar-pg12000b, pulsar-pgx60bisrco, wen-df451i,
  // champion-7250w-open-frame-inverter, pulsar-gd10kbn). Prices/stock as of
  // Nov 26, 2026. WEN DF451i is OUT OF STOCK ($879.99). The Jackery bundle
  // is a DISTINCT SKU from the standalone Explorer 2000 v2 ($879) and has
  // NO ratings yet; surgeW null (not stated on the Jackery page) and
  // noiseDba null ("<30 dB" per the maker — no single figure). PG12000B
  // propane watts equal the gas watts per Pulsar's own spec table, and it
  // has NO CO auto-shutoff (CARB conflict flagged in the review page).
  // GD10KBN rating is the PDP family figure (4.3/602); noiseDba is the
  // 68 dB spec-block figure. Champion 6500W weightLb null (NOT verified).
  // Nov 27, 2026: +1 model from the day's verified review pages
  // (firman-w01781). Price/stock as of Nov 27, 2026. The other 6 Nov 27
  // backup-power pages are NOT in this roster: running watts are not stated
  // on their listings (Champion 4000W, PowerSmart 2500W, Pulsar GX400BN,
  // Champion 11000W, WEN 56235iX), and the Jackery HomePower 3000 v2 states
  // no single continuous-watts figure — a null running-watts entry would
  // break this page's watts-fit render (fmt(null) throws), so they stay out
  // until running watts are verified live. They ARE in the matcher and the
  // quiz roster with gasRunningW/continuousW null. WEN 56235iX is OUT OF
  // STOCK with no ratings yet. The other 3 Nov 27 pages (Milwaukee tool kit,
  // Stealth Cam SOL-PAK, Hyindoor ice bath tub) are not backup-power gear.
  // Nov 28, 2026: +5 models from the day's verified review pages
  // (powersmart-4400w, a-ipower-gxs4300id, powersmart-4300w, efurden-2500w,
  // aceup-4000w). Prices/stock as of Nov 28, 2026. PowerSmart 4400W noise
  // CONTESTED (69 dB spec block vs 76 dB feature text) — noiseDba is 69 dB
  // with the conflict noted. Efurden 2500W rating is THIN (4.3/12) and may be
  // family-shared. PowerSmart 4300W rating is THIN (4.2/5); seller AMERISUN.
  // Propane watts NOT stated for the two dual-fuel units — propaneRunningW/
  // propanePeakW null. The other 2 Nov 28 backup-power pages
  // (maxpeedingrods-4850w, efurden-4400w) stay out for the same null-running-
  // watts reason as the Nov 27 five; the other 3 Nov 28 pages (Milwaukee
  // tool kit, EASYHAWK sauna, Stealth Cam Fusion Max 2.0) are not
  // backup-power gear.
  // Nov 28, 2026 flips: jackery300v2 BACK IN STOCK at Walmart ($198, only 1
  // left) — inStock true here; GD10KBN all variants out of stock (already
  // inStock false here); 310CRK $491.71; BLUETTI AC70 ratings 115 -> 116.
  // Dec 1, 2026: +9 models (wen-56477i OOS, pulsar-pgd40isco, wen-56480ix OOS,
  // powersmart-3800w, genmax-gm10500xit, wen-gn400ix OOS, generac-gp3300i,
  // vtoman-jump-600x, jackery-300d-solar-bundle) — all verified from the live
  // review pages that day. OOS models carry inStock false; Genmax tri-fuel
  // contested (manual vs listing Dual Fuel); VTOMAN 299Wh vs 268.8Wh contested;
  // Jackery 280Wh (Walmart) vs 288Wh (Jackery).
  // Dec 2, 2026: +3 models (delta-3-plus, duromax-xp5500hx,
  // dyna-glo-bfss30lpt-4p) — all verified from the live review pages that
  // day. DELTA 3 Plus has NO buyer ratings published; DuroMax propane watts
  // per DuroMax's spec sheet (Walmart listing disagrees with itself).
  // Dec 3, 2026: +3 models (jackery-explorer-2000-v2-12v-cable-bundle,
  // pulsar-pg5250bco, maxpeedingrods-mxr2350) — all verified from the live
  // review pages that day. Jackery bundle is a PREORDER (released Dec 5,
  // arrives Dec 11) — stock "Preorder", inStock false, never shown as in
  // stock. Pulsar weight NOT published on the listing (null).
  // Dyna-Glo is a HEATER (type "heater") — backup heat with no electricity
  // needed, not a generator: it renders through the heater branch below,
  // never through the watts fit check.
  // Dec 4, 2026: +6 models (champion-201169-tri-fuel-generator,
  // ecoflow-delta-3-ultra, be-power-4700w-dual-fuel-inverter-generator,
  // all-power-g10000egl-dual-fuel-generator,
  // a-ipower-2300w-inverter-generator, mr-heater-mhvfrd30ngt) — all
  // verified from the live review pages that day. Mr. Heater is a HEATER
  // (type "heater") — backup heat with no electricity needed, not a
  // generator: it renders through the heater branch below, never through
  // the watts fit check. DELTA 3 Ultra has NO buyer ratings published and
  // no published surge watts (null). BE Power runtime/noise/weight/outlets
  // NOT published (nulls). All Power propane running watts + noise +
  // weight NOT published (nulls).
  // Dec 5, 2026: +2 models (firman-p03613, mr-heater-mhvbf30ngt) — both
  // verified from the live review pages that day. Firman is gas-only
  // (propane fields null); runtime, noise and weight NOT published
  // (nulls). Mr. Heater blue flame is a HEATER (type "heater") — backup
  // heat with no electricity needed, not a generator: it renders through
  // the heater branch below, never through the watts fit check. Its 4.4
  // stars from 1,060 ratings is a variant-family figure (natural gas +
  // propane), stated as such on the review page.
  // Dec 6, 2026: +3 models (firman-p06701, mr-heater-mhvbf20ngt, vevor-8kw-diesel-air-heater)
  // Dec 8, 2026: +3 models (champion-201324, dyna-glo-30000-btu-propane-infrared-wall-heater, comfort-glow-cgp150) — verified from the live review pages that day. Champion is a gas-only inverter (4,500/3,500W, 61 dBA). Both heaters are type "heater" — backup heat with no electricity needed. — verified from the live review pages that day. Firman is gas-only; 12h runtime at 50% load, 74 dBA; tank/weight conflict on listing. Mr. Heater 20K is a HEATER (type "heater") — backup heat with no electricity needed. VEVOR diesel heater is a HEATER (type "heater") — needs 12V power and exhaust routing indoors, stated in its specs.
  // Dec 9, 2026: +7 models (a-ipower-gxs7600ird, westinghouse-wgen7500c, westinghouse-igen2550dfc, jackery-e300new, ecoflow-river-2, procom-mn180hpa-b, audew-8kw-diesel-air-heater) — verified from the live review pages that day. Roster now 100 models. Both heaters are type "heater" — backup heat with no electricity needed (Audew needs 12V power + exhaust routing indoors). RIVER 2 continuous watts not stated on the listing (surge 600W only). Prices/stock as of Dec 9, 2026.
  // Dec 10, 2026: +7 models (genmax-gm6000ied, genmax-gm7250iedc, westinghouse-ecogen10000, firman-p03628, champion-201223, abok-ark2000, solarplay-q2501-2-pack) — verified from the live review pages that day. Roster now 107 models. GM6000iED and GM7250iEDC have zero buyer reviews; ABOK and SolarPlay ratings are PDP family aggregates; GM7250iEDC runtime not verified; P03628 and Champion 201223 noise not published. Prices/stock as of Dec 10, 2026.
  // Dec 8, 2026: deal-watcher updates — WGen9500DF OUT OF STOCK; Jackery
  // 1000 v2 PREORDER (releases Jan 4, 2027, arrives Jan 12; eBay $529.99
  // still the buyable option); Jackery 2000 v2 12V bundle BACK IN STOCK;
  // GP3300i $719 -> $899.90 (Max Warehouse); DELTA 3 $599 -> $629;
  // DELTA 3 Ultra $1,369 -> $1,499 (still preorder); Greenworks 60V
  // $699.99 -> $748.00; Jackery 1000 Plus (Restored) $449 -> $559 (HK JEST,
  // low stock); MHVFBF30LPT $249.99 -> $208.00; ratings: HomePower 1000 v2
  // 3.5/11, 2000 v2 solar bundle 4.6/10, GM10500XiT 5.0/1. Prices/stock
  // as of Dec 8, 2026.
  // Dec 10, 2026: deal-watcher updates — 310CRK $479.00 -> $453.99
  // (Northern Tool + Equipment; eBay restocked at $453.99, qty 2);
  // GP3300i $909.48 -> $934.26 (Supply the Home); OUKITEL P2001 Plus
  // $659.99 -> $699.00; A-iPower 2300W $575 -> $500 (fg.com); Firman
  // P03613 $682.19 -> $688.87 (SIM Supply Inc); MHVFRD30NGT $219.99 ->
  // $229.99 (Northern Tool + Equipment); MHVFBF30LPT $208.00 -> $249.99
  // (Acme Tools); MHVFBF20LPT $179.99 -> $219.94 (The Factory Depot);
  // DuroMax XP5500HX OUT OF STOCK; WGen9500TFc OUT OF STOCK (both keep
  // last live price). Prices/stock as of Dec 10, 2026.
  // Dec 11, 2026: deal-watcher updates — 310CRK $453.99 -> $491.71
  // (Champion Values; eBay second option sold out again — this entry has
  // no alt fields, so nothing to flip here); Pulsar G12KBN OUT OF STOCK
  // at $999.99 (seller ChiChat; eBay still sold out); GD10KBN seller now
  // Skytech (still out of stock; no seller field in this roster);
  // OUKITEL P2001 Plus $699.00 -> $689.99; Firman P03613 $688.87 ->
  // $682.19 (FIRMAN Power Equipment, Inc.); Anker SOLIX C800X $708.88 ->
  // $638.00; MHVFBF30NGT $208.00 -> $259.99 (Acme Tools, was-price gone);
  // MHVFBF20LPT $219.94 -> $179.99 (Walmart.com); Dyna-Glo 30K LP
  // infrared $240.00 -> $247.99; Comfort Glow CGP150 $130.00 -> $138.00.
  // Prices/stock as of Dec 11, 2026.
  // Dec 12, 2026: +6 models (duromax-xp11000ih, aivolt-8000w-dual-fuel-inverter,
  // generac-gp2500i, jackery-homepower-3600-plus, ecoflow-titan-5000-classic,
  // dji-power-2000) — verified Dec 12. Roster now 120 models.
  // Dec 13, 2026: +6 models (westinghouse-wgen20000c,
  // champion-201281-7500w-dual-fuel, durostar-ds13000mx, pulsar-gl760bn,
  // champion-8000w-wireless-remote-start, westinghouse-igen4000-remote-start)
  // — verified Dec 13. Roster now 126 models. Unverified fields null.
  // Dec 14, 2026: +6 models (firman-p08008, jackery-e2000ac,
  // powersmart-4800w-inverter-generator, champion-2500w-dual-fuel-inverter,
  // generac-gp2200i, kingchii-4500w-inverter-generator) — verified Dec 14.
  // Roster now 132 models. Unverified fields null.
  // Dec 15, 2026: +2 models (duromax-xp16000iht, pulsar-gs95tisco) —
  // verified Dec 15. Roster now 134 models. Unverified fields null
  // (DuroMax running watts/noise/weight/runtime; Pulsar propane/NG watts).
  // Dec 16, 2026: +3 models (tmg-gdi105, nexpow-2250w-inverter-generator,
  // reliance-510c) — verified Dec 16. Roster now 137 models. Reliance is a
  // transfer switch (type "transfer-switch", 310CRK precedent), outage only.
  // VEVOR sump backup has no roster type/branch — KB + deal watcher only.
  // Dec 17, 2026: +3 models (champion-201438-tri-fuel, champion-201494,
  // efurden-5800w-inverter-generator) — verified Dec 17. Roster now 140
  // models. VEVOR 50A transfer switch HELD OUT on purpose: its UL/ETL
  // listing is unconfirmed (review verdict is a hold), and the
  // transfer-switch renderer below hardcodes 30A/7,500W, which would
  // misstate a 50A switch as safely connecting. Heat Hog 9K and ProCom
  // 18K also held out (Dec 16 precedent; heater renderer hardcodes
  // 30,000 BTU / 1,000 sq ft). All three are KB + deal watcher only.
  // Dec 20, 2026 (Batch 33): +5 models (wgen10500tfc, wgen10500dfc,
  // sportsman-gen4000tri, pulsar-gx230n, champion-201193-transfer-switch).
  // Champion is type transfer-switch (10 circuits, matching the generic
  // renderer; Reliance precedent) and lives here only. TFc specs lead with
  // 8,500W on natural gas; Sportsman propane fields null (derating
  // arithmetic only); GX230N caution copy in specs. Heaters held out
  // (heater renderer hardcodes 30,000 BTU blue flame — Sengoku is kerosene,
  // Pleasant Hearth is a stove).
  // Dec 21, 2026 (Batch 34): +4 models (champion-201509, champion-201299,
  // powerhorse-6075716, oupes-mega-1-lite), same honest fields as the
  // matcher — 201509 specs carry the unverified neutral/240V GFCI and 30A
  // ceiling (cord backup, not a hookup recommendation), Powerhorse
  // propane/weight null and 95 dB published, OUPES at the listing 1,800W.
  // Heater held out (renderer hardcodes 30,000 BTU; CTN-110 is 10,000 BTU
  // kerosene), sump/snow/saunas/cabinets KB + deal watcher only.
  // Dec 22, 2026: +2 models (champion-201286, a-ipower-gxs11300r), same
  // honest fields as the matcher — Champion 120V only, recoil only, not
  // CARB, weight null (not stated on Champion's page); A-iPower maker-PDF
  // gasoline-only / brushed-AVR / bonded-neutral configuration, Northern
  // Tool's conflicting dual-fuel/inverter copy not used, $49.97 freight
  // on top of $992.74, thin 18-rating base stated.
  // Dec 12, 2026: deal-watcher updates — 310CRK $491.71 -> $503.79
  // (Champion Values; eBay second option still sold out — no alt fields
  // on this entry); Jackery Explorer 2000 v2 solar bundle OUT OF STOCK
  // at $999 (Walmart.com); Genmax GM5500iHD RELISTED IN STOCK $799.99
  // (ProGen Outdoor Power); PowerSmart 3800W $389.99 -> $369.99 (was
  // $559.99, DOBEST; inStock corrected false -> true); Generac GP3300i
  // $934.26 -> $934.09 (The Factory Depot); Comfort Glow CGP150 $138.00
  // -> $148.00; G12KBN seller ChiChat -> Skytech and GD10KBN seller
  // Skytech -> Explorer Bear (both still out of stock; no seller field
  // in this roster). Prices/stock as of Dec 12, 2026.
  // Dec 13, 2026: deal-watcher updates — BLUETTI Elite 200 mini OUT OF
  // STOCK at $899.00 (Bluetti Official); Elite 100 Mini main 314.01Ah
  // variant OUT OF STOCK at $429.00 (314Ah variant still in stock on same
  // listing; inStock false); Firman P03613 $682.19 -> $688.87 (SIM Supply
  // Inc.); G12KBN seller Skytech -> ChiChat and GD10KBN seller Explorer
  // Bear -> Skytech (both still out of stock; no seller field in this
  // roster). Prices/stock as of Dec 13, 2026.
  // Dec 15, 2026: deal-watcher updates — WGen9500DFc BACK IN STOCK
  // $1,049; WGen9500TFc BACK IN STOCK $1,149; BLUETTI Elite 10 OUT OF
  // STOCK $139.99 (inStock false); WGen7500c OUT OF STOCK $849
  // (inStock false); RIVER 2 Pro $349 -> $369 (was $549); Generac
  // GP3300i $934.09 -> $934.14 (Supply the Home); Mr. Heater
  // MHVFRD30NGT $229.99 -> $228.99 (Acme Tools, was-price no longer
  // shown); Comfort Glow CGP150 $148.00 -> $138.00; SolarPlay Q2501
  // 2-Pack $724.63 -> $918.97 (was $1,578.99, +$135 shipping =
  // $1,053.97 delivered); Champion 201323 $599.00 -> $736.06 (SIM
  // Supply Inc, shipping not verified); G12KBN/GD10KBN sellers flipped
  // back to ChiChat/Skytech (both still out of stock; no seller field
  // in this roster). Prices/stock as of Dec 15, 2026.
  // Dec 20, 2026: deal-watcher — Jackery Explorer 2000 v2 + 12V Cable
  // Bundle OUT OF STOCK $999.00 (was $1,199.00); inStock false AND
  // link: null (the renderer already hides the button for a plain
  // out-of-stock unit, and now also falls back to the review URL rather
  // than writing a null href). GP3300i $933.90, Champion 201323 $684.92,
  // Reliance 510C seller DuroMax Power (still out at $529), G12KBN seller
  // Skytech (no seller field here; still out, GD10KBN unchanged at $999).
  // Jackery Explorer 1000 v2 stays preorder. Prices/stock as of Dec 20, 2026.
  // Dec 20, 2026: deal-watcher — Jackery Explorer 2000 v2 + 12V Cable
  // Bundle OUT OF STOCK $999.00 (was $1,199.00); inStock false AND
  // link: null (the renderer already hides the button for a plain
  // out-of-stock unit, and now also falls back to the review URL rather
  // than writing a null href). GP3300i $933.90, Champion 201323 $684.92,
  // Reliance 510C seller DuroMax Power (still out at $529), G12KBN seller
  // Skytech (no seller field here; still out, GD10KBN unchanged at $999).
  // Jackery Explorer 1000 v2 stays preorder. Prices/stock as of Dec 20, 2026.
  // Dec 20, 2026: deal-watcher — Jackery Explorer 2000 v2 + 12V Cable
  // Bundle OUT OF STOCK $999.00 (was $1,199.00); inStock false AND
  // link: null (the renderer already hides the button for a plain
  // out-of-stock unit, and now also falls back to the review URL rather
  // than writing a null href). GP3300i $933.90, Champion 201323 $684.92,
  // Reliance 510C seller DuroMax Power (still out at $529), G12KBN seller
  // Skytech (no seller field here; still out, GD10KBN unchanged at $999).
  // Jackery Explorer 1000 v2 stays preorder. Prices/stock as of Dec 20, 2026.
  // Dec 21, 2026: deal-watcher — A-iPower 2300W and EcoFlow Smart Generator 3000 OUT OF STOCK (links removed, link: null; the A-iPower's $389.99 listing price is dead, last buyable $575); Jackery 2000 v2 12V bundle back IN STOCK at $999.00 with its own tracked link restored (it flips: out Dec 6, back Dec 8, out Dec 20, back today). GXS7600iRD $1,499.99, GX230N $299.99, Champion 201323 $684.80, BLUETTI dead-listing figures moved (Elite 30 V2 $299.99, Elite 200 mini $849, Elite 10 $149.99, Elite 100 Mini $399; AC70 itself still $549 OOS), DELTA 3 Max was-price gone, G12KBN seller ChiChat. VEVOR 50A out of stock again; UL/ETL hold stands, still held out. Jackery 1000 v2 stays PREORDER.
  // Dec 23, 2026: +2 models (duromax-xp15000hx, champion-201297), same
  // honest fields as the matcher — Champion 120V only, wireless remote,
  // PDP rating 4.69/13 thin base (BV 5.0/12 not used), weight per secondary
  // records; DuroMax THD conflict (<5% vs 12-20%) — no single THD figure
  // rostered, conventional non-inverter, EPA only / NOT CARB.
  var ROSTER = {
    igen4500df: {
      name: "Westinghouse iGen4500DF — Dual Fuel Inverter Generator",
      short: "iGen4500DF",
      price: 949, priceDisplay: "$949",
      rating: "4.7 stars from 8,821 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 3700, gasPeakW: 4500,
      propaneRunningW: 3330, propanePeakW: 4050,
      runtime: "up to 18 hours on gas at 25% load, 14 hours on propane",
      noiseDba: 52, weightLb: 98,
      specs: "4,500 peak / 3,700 running watts on gas · 4,050 peak / 3,330 running on propane · up to 18 hours at 25% load · 52 dBA · remote start included · 98 lb",
      link: "https://walmrt.us/4t4whs1",
      reviewUrl: "/reviews/westinghouse-igen4500df/"
    },
    wgen9500df: {
      name: "Westinghouse WGen9500DF — Dual Fuel Portable Generator",
      short: "WGen9500DF",
      price: 999, priceDisplay: "$999",
      rating: "4.8 stars from 26,408 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 9500, gasPeakW: 12500,
      propaneRunningW: 8500, propanePeakW: 11200,
      runtime: "up to 12 hours",
      noiseDba: null, weightLb: 211,
      specs: "12,500 peak / 9,500 running watts on gas · 11,200 peak / 8,500 running on propane · up to 12 hours · 211 lb · 120/240V with transfer-switch outlet",
      link: "https://walmrt.us/4kiUs3z",
      reviewUrl: "/reviews/westinghouse-wgen9500df/"
    },
    igen4000dfc: {
      name: "Westinghouse iGen4000DFc — Dual Fuel Inverter Generator",
      short: "iGen4000DFc",
      price: 799, priceDisplay: "$799",
      rating: "4.8 stars from 1,170 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 3300, gasPeakW: 4000,
      propaneRunningW: null, propanePeakW: null,
      runtime: "up to 7 hours on a 1.69-gal tank",
      noiseDba: null, weightLb: null,
      specs: "4,000 peak / 3,300 running watts · dual fuel · CO sensor · remote start · TT-30R RV outlet · up to 7 hours on a 1.69-gal tank",
      link: "https://walmrt.us/4zq3W0w",
      reviewUrl: "/reviews/westinghouse-igen4000dfc/"
    },
    jackery1000v2: {
      name: "Jackery Explorer 1000 v2 — Portable Power Station",
      short: "Jackery Explorer 1000 v2",
      price: 589, priceDisplay: "$589",
      rating: "4.9 stars from 299 ratings",
      stock: "Preorder — releases Jan 4, 2027", inStock: false,
      continuousW: 1500, surgeW: 3000, batteryWh: 1060,
      runtime: null,
      noiseDba: 0, weightLb: 23.8,
      specs: "1,060 Wh LiFePO4 battery · 1,500W continuous / 3,000W surge · 400W solar input · 23.8 lb · charges from the wall or sun",
      link: "https://walmrt.us/4zsmKfO",
      altLink: "https://www.ebay.com/itm/840084662851",
      altPriceDisplay: "$529.99", altStock: "In stock on eBay",
      reviewUrl: "/reviews/jackery-explorer-1000-v2/"
    },
    wgen3600c: {
      name: "Westinghouse WGen3600c — Portable Generator",
      short: "WGen3600c",
      price: 399, priceDisplay: "$399",
      rating: "4.8 stars from 4,859 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 3600, gasPeakW: 4650,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "4,650 peak / 3,600 running watts · gas-only open-frame · 4-gal tank · TT-30R + L5-30R RV outlets · CO sensor",
      link: "https://walmrt.us/4kqHwsn",
      reviewUrl: "/reviews/westinghouse-wgen3600c/"
    },
    igen2500: {
      name: "Westinghouse iGen2500 — Inverter Generator",
      short: "iGen2500",
      price: 450, priceDisplay: "$450",
      rating: "4.7 stars from 6,300 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 2200, gasPeakW: 2500,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: 52, weightLb: 47.4,
      specs: "2,500 peak / 2,200 running watts · gas inverter · 52 dBA · 47.4 lb · parallel-ready · CO shutdown · clean power (≤3% THD)",
      link: "https://walmrt.us/4zuNPz0",
      reviewUrl: "/reviews/westinghouse-igen2500/"
    },
    g12kbn: {
      name: "Pulsar G12KBN — Dual Fuel Portable Generator",
      short: "G12KBN",
      price: 999.99, priceDisplay: "$999.99",
      rating: "4.3 stars from 650 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 9500, gasPeakW: 12000,
      propaneRunningW: 8550, propanePeakW: 10800,
      runtime: null,
      noiseDba: 74, weightLb: 209, // compare table: 209–214 lb, sources disagree
      specs: "12,000 peak / 9,500 running watts on gas · 10,800 peak / 8,550 running on propane · 50-amp outlet · 74 dB · 209–214 lb",
      link: "https://walmrt.us/4kpDiRS",
      reviewUrl: "/reviews/pulsar-g12kbn/"
    },
    delta3classical1000: {
      name: "EcoFlow DELTA 3 Classical 1000 — Portable Power Station",
      short: "DELTA 3 Classical 1000",
      price: 529.00, priceDisplay: "$529.00",
      rating: "4.4 stars from 2,409 ratings",
      stock: "In stock", inStock: true,
      continuousW: 1800, surgeW: 3600, batteryWh: 1024,
      runtime: null,
      noiseDba: 0, weightLb: 26.7,
      specs: "1,024 Wh LiFePO4 battery · 1,800W continuous / 3,600W surge · 500W solar input · 26.7 lb · 0–80% charge in about 45 minutes",
      link: "https://walmrt.us/4Cahpwj",
      reviewUrl: "/reviews/ecoflow-delta-3-classical-1000/"
    },
    gxs4300i: {
      name: "A-iPower GXS4300i — Inverter Generator",
      short: "GXS4300i",
      price: 599.99, priceDisplay: "$599.99",
      rating: "4.8 stars from 72 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3450, gasPeakW: 4300,
      propaneRunningW: null, propanePeakW: null,
      runtime: "up to 9.5 hours at 25% load",
      noiseDba: null, // DISPUTED: 62 dB per A-iPower spec sheet vs 52 dBA advertised on Walmart
      weightLb: 48.9,
      specs: "4,300 peak / 3,450 running watts · gas inverter · CO sensor · electric start · 48.9 lb · up to 9.5 hours at 25% load",
      link: "https://walmrt.us/3VG15CZ",
      reviewUrl: "/reviews/a-ipower-gxs4300i/"
    },
    ai4000s: {
      name: "Aceup Energy AI4000S — Inverter Generator",
      short: "AI4000S",
      price: 364.99, priceDisplay: "$364.99",
      rating: "4.2 stars from 180 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3200, gasPeakW: 4000, // listing states 3,200 running watts; manual states 3,400
      propaneRunningW: null, propanePeakW: null,
      runtime: "up to 8.5 hours at 25% load",
      noiseDba: null, weightLb: 50.7,
      specs: "4,000 peak / 3,200 running watts (manual states 3,400) · gas inverter · CO sensor · 50.7 lb · up to 8.5 hours at 25% load",
      link: "https://walmrt.us/3WL1Lr2",
      reviewUrl: "/reviews/aceup-energy-ai4000s/"
    },
    wen4750w: {
      name: "WEN 4750W Generator 56475 — Portable Generator",
      short: "4750W 56475",
      price: 525, priceDisplay: "$525",
      rating: "4.3 stars from 137 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 3750, gasPeakW: 4750,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "4,750 peak / 3,750 running watts · gas open-frame · electric start · RV-ready",
      link: "https://walmrt.us/4ADV3l0",
      reviewUrl: "/reviews/wen-4750w-56475/"
    },
    reliance310crk: {
      name: "Reliance Controls 310CRK — Manual Transfer Switch Kit",
      short: "310CRK",
      type: "transfer-switch",
      price: 453.99, priceDisplay: "$453.99 (Dec 24, 2026, Northern Tool + Equipment — down from $491.71 on Dec 21)",
      rating: "4.8 stars from 132 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "10-circuit manual transfer switch kit · 30-amp · 7,500W max · connects a portable generator to home circuits",
      link: "https://walmrt.us/4AFHn9e",
      reviewUrl: "/reviews/reliance-controls-310crk/"
    },
    g1200sg: {
      name: "Pulsar G1200SG — Portable Generator",
      short: "G1200SG",
      price: 179, priceDisplay: "$179",
      rating: "4.0 stars from 326 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 900, gasPeakW: 1200,
      propaneRunningW: null, propanePeakW: null,
      runtime: null, // runtime conflicts across sources (5 vs 8.5 hours)
      noiseDba: null, // noise conflicts across sources (65 vs 78 dB for sibling models)
      weightLb: 40, // ~40 lb per the manual
      specs: "1,200 peak / 900 running watts · 2-stroke gas — 40:1 gas/oil mix · ~40 lb · 1-gal tank · recoil start",
      link: "https://walmrt.us/3V5eJz8",
      reviewUrl: "/reviews/pulsar-g1200sg/"
    },
    wendf472: {
      name: "WEN DF472 — Dual Fuel Portable Generator",
      short: "DF472",
      price: 499.52, priceDisplay: "$499.52",
      rating: "4.3 stars from 9 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 3800, gasPeakW: 4750,
      propaneRunningW: 3500, propanePeakW: 4350,
      runtime: "~11 hours on gasoline at 50% load",
      noiseDba: null, weightLb: 103.2,
      specs: "4,750 peak / 3,800 running watts on gas · 4,350 peak / 3,500 running on propane · 120/240V · 103.2 lb · recoil start only · no CO sensor listed",
      link: "https://walmrt.us/4tadlYD",
      reviewUrl: "/reviews/wen-df472/"
    },
    wgen9500dfc: {
      name: "Westinghouse WGen9500DFc — Dual Fuel Portable Generator",
      short: "WGen9500DFc",
      price: 1049, priceDisplay: "$1,049",
      rating: "4.82 stars from 24,633 ratings", // BV product-specific count; PDP count (~48,176) is family-wide
      stock: "Out of stock", inStock: false,
      gasRunningW: 9500, gasPeakW: 12500,
      propaneRunningW: 8500, propanePeakW: 11200,
      runtime: "up to 12 hours on gas at 25% load",
      noiseDba: 74, weightLb: 212,
      specs: "12,500 peak / 9,500 running watts on gas · 11,200 peak / 8,500 running on propane · up to 12 hours at 25% load · 74 dBA · CO sensor · transfer-switch ready · 212 lb",
      link: "https://www.walmart.com/ip/205592694",
      reviewUrl: "/reviews/westinghouse-wgen9500dfc/"
    },
    champion201319: {
      name: "Champion 201319 4500W Dual Fuel Inverter — Portable Inverter Generator",
      short: "Champion 201319",
      price: 999, priceDisplay: "$999",
      rating: "4.8 stars from 200 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3500, gasPeakW: 4500,
      propaneRunningW: 3150, propanePeakW: 4500,
      runtime: "up to 14 hours on gas at 25% load, 21 hours on propane",
      noiseDba: 61, weightLb: null, // weight not published on the sources checked
      specs: "4,500 peak / 3,500 running watts on gas · 4,500 peak / 3,150 running on propane · up to 14 hours on gas at 25% load · 61 dBA · CO Shield · TT-30R RV outlet · <3% THD",
      link: "https://walmrt.us/4fRZAIF",
      reviewUrl: "/reviews/champion-201319-4500w-dual-fuel-inverter/"
    },
    river2pro: {
      name: "EcoFlow RIVER 2 Pro — Portable Power Station",
      short: "RIVER 2 Pro",
      price: 369, priceDisplay: "$369",
      rating: "4.5 stars from 853 ratings",
      stock: "In stock", inStock: true,
      continuousW: 800, surgeW: 1600, batteryWh: 716, // Walmart RIVER 2 Pro 700 variant; standard version is 768Wh
      runtime: null,
      noiseDba: 0, weightLb: 18.2,
      specs: "716Wh LiFePO4 battery (Walmart RIVER 2 Pro 700 variant; standard version is 768Wh) · 800W continuous / 1,600W surge · 18.2 lb · 0–100% in about 70 minutes",
      link: "https://walmrt.us/4jCTSN2",
      reviewUrl: "/reviews/ecoflow-river-2-pro/"
    },
    jackery300v2: {
      name: "Jackery Explorer 300 v2 Auto Kit — Portable Power Station",
      short: "Jackery Explorer 300 v2",
      price: 198, priceDisplay: "$198",
      rating: "4.4 stars from 304 ratings",
      stock: "In stock", inStock: true,
      continuousW: 300, surgeW: 600, batteryWh: 288,
      runtime: null,
      noiseDba: 0, weightLb: 8.1,
      specs: "288Wh LiFePO4 battery · 300W continuous / 600W surge · 8.1 lb · includes 12V auto-charging cable · charges from the wall, car, or sun",
      link: "https://walmrt.us/4ATl5kn",
      reviewUrl: "/reviews/jackery-explorer-300-v2-auto-kit/"
    },
    jackery300lifepo4: {
      name: "Jackery Explorer 300 LiFePO4 — Portable Power Station",
      short: "Jackery Explorer 300 LiFePO4",
      price: 309, priceDisplay: "$309",
      rating: "4.6 stars from 110 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 300, surgeW: null, batteryWh: 292, // surge watts not verified; Walmart titles it "E300New 290Wh" (rounding)
      runtime: null,
      noiseDba: 0, weightLb: 7.5,
      specs: "292Wh LiFePO4 battery · 300W continuous · 7.5 lb · 4,000+ cycles to 70% · 100W USB-C PD · 5-year warranty",
      link: "https://walmrt.us/4jdAqoK",
      reviewUrl: "/reviews/jackery-explorer-300-lifepo4/"
    },
    igen12000dfc: {
      name: "Westinghouse iGen12000DFc — Dual Fuel Inverter Generator",
      short: "iGen12000DFc",
      price: 1899, priceDisplay: "$1,899",
      rating: "4.8 stars from 2,293 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 9000, gasPeakW: 12000,
      propaneRunningW: 8100, propanePeakW: 11000,
      runtime: "up to 19 hours on gas at 25% load, 9 hours on propane",
      noiseDba: 64, weightLb: 189,
      specs: "12,000 peak / 9,000 running watts on gas · 11,000 peak / 8,100 running on propane · up to 19 hours at 25% load · 64 dBA · remote start · CO sensor · 50A outlet · 189 lb",
      link: "https://walmrt.us/48LFyMa",
      reviewUrl: "/reviews/westinghouse-igen12000dfc/"
    },
    igen2800dfc: {
      name: "Westinghouse iGen2800DFc — Dual Fuel Inverter Generator",
      short: "iGen2800DFc",
      price: 549, priceDisplay: "$549",
      rating: "4.7 stars from 5,346 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 2200, gasPeakW: 2800,
      propaneRunningW: 1980, propanePeakW: 2520,
      runtime: "up to 12 hours on gas at 25% load",
      noiseDba: null, // CONTESTED: 52 dBA marketing vs 62 dBA at 25% load in one spec table
      weightLb: 45.4,
      specs: "2,800 peak / 2,200 running watts on gas · 2,520 peak / 1,980 running on propane · up to 12 hours at 25% load · CO sensor · TT-30R RV outlet · 45.4 lb · recoil start only",
      link: "https://walmrt.us/4AOGWtf",
      reviewUrl: "/reviews/westinghouse-igen2800dfc/"
    },
    igen5000c: {
      name: "Westinghouse iGen5000c — Gas Inverter Generator",
      short: "iGen5000c",
      price: 899, priceDisplay: "$899",
      rating: "4.7 stars from 7,533 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3900, gasPeakW: 5000,
      propaneRunningW: null, propanePeakW: null,
      runtime: "up to 18 hours at 25% load, 15 hours at 50% load",
      noiseDba: 52, weightLb: 105.8,
      specs: "5,000 peak / 3,900 running watts · gas inverter · CO sensor · up to 18 hours at 25% load · 52 dBA · 105.8 lb · TT-30R RV outlet",
      link: "https://walmrt.us/3WWAgLe",
      reviewUrl: "/reviews/westinghouse-igen5000c/"
    },
    xp13000hx: {
      name: "DuroMax XP13000HX — Dual Fuel Portable Generator",
      short: "XP13000HX",
      price: 1399, priceDisplay: "$1,399",
      rating: "4.8 stars from 1,463 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 10500, gasPeakW: 13000,
      propaneRunningW: 10000, propanePeakW: 12500,
      runtime: "up to 17 hours on gas at 25% load, 13 hours on propane",
      noiseDba: 74, weightLb: 240,
      specs: "13,000 peak / 10,500 running watts on gas · 12,500 peak / 10,000 running on propane · up to 17 hours at 25% load · 74 dB · CO Alert · 240 lb",
      link: "https://walmrt.us/4AcLWYU",
      reviewUrl: "/reviews/duromax-xp13000hx/"
    },
    igen5000: {
      name: "Westinghouse iGen5000 — Gas Inverter Generator",
      short: "iGen5000",
      price: 849, priceDisplay: "$849",
      rating: "4.7 stars from 16,250 ratings", // PDP count is a variant-family aggregate; BV is 7,819
      stock: "In stock", inStock: true,
      gasRunningW: 3900, gasPeakW: 5000,
      propaneRunningW: null, propanePeakW: null,
      runtime: "up to 18 hours at 25% load, 15 hours at 50% load",
      noiseDba: 52, weightLb: 104.7,
      specs: "5,000 peak / 3,900 running watts · gas inverter · up to 18 hours at 25% load · 52 dBA · 104.7 lb · TT-30R RV outlet · no CO sensor",
      link: "https://walmrt.us/4Ciz84R",
      reviewUrl: "/reviews/westinghouse-igen5000/"
    },
    "anker-solix-c1000x-gen2": {
      name: "Anker SOLIX C1000X Gen 2 — Portable Power Station",
      short: "SOLIX C1000X Gen 2",
      price: 569.99, priceDisplay: "$569.99",
      rating: "4.5 stars from 62 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 2000, surgeW: null, batteryWh: 1024, // surge CONTESTED: 2,400W marketing vs 3,000W spec table — never pick one
      runtime: null,
      noiseDba: 0, weightLb: 27.12,
      specs: "1,024Wh LiFePO4 battery · 2,000W continuous · 49-minute recharge · 4,000+ cycles · 27.12 lb · charges from the wall or sun",
      link: "https://walmrt.us/4zHAtQ2",
      reviewUrl: "/reviews/anker-solix-c1000x-gen-2/"
    },
    "wen-df680ix": {
      name: "WEN DF680iX — Dual Fuel Inverter Generator",
      short: "DF680iX",
      price: 798, priceDisplay: "$798",
      rating: "4.1 stars from 55 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 5100, gasPeakW: 6800,
      propaneRunningW: 4500, propanePeakW: 6000,
      runtime: "up to 6.1 hours at half load on gas, 9 hours on propane",
      noiseDba: 64, weightLb: 94.8, // spec table also lists 99.2 lb in one place
      specs: "6,800 peak / 5,100 running watts on gas · 6,000 peak / 4,500 running on propane · 224cc · 64 dB · 94.8 lb · electric start with recoil backup · up to 6.1 hours at half load",
      link: "https://walmrt.us/4ClqnGW",
      reviewUrl: "/reviews/wen-df680ix/"
    },
    "wen-df480ix": {
      name: "WEN DF480iX — Dual Fuel Inverter Generator",
      short: "DF480iX",
      price: 647, priceDisplay: "$647",
      rating: "4.5 stars from 57 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 4000, gasPeakW: 4800,
      propaneRunningW: 3600, propanePeakW: 4320,
      runtime: "up to 7 hours at half load on gas, 12 hours on propane",
      noiseDba: 62, weightLb: 78.5, // weight contested across sources (78.5 lb vs 91 lb)
      specs: "4,800 peak / 4,000 running watts on gas · 4,320 peak / 3,600 running on propane · 224cc · 62 dB · 78.5 lb · push-button start · up to 7 hours at half load",
      link: "https://walmrt.us/4zHfPzu",
      reviewUrl: "/reviews/wen-df480ix/"
    },
    "wen-56360i": {
      name: "WEN 56360i — Inverter Generator",
      short: "56360i",
      price: 498, priceDisplay: "$498",
      rating: "4.7 stars from 55 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 2900, gasPeakW: 3600,
      propaneRunningW: null, propanePeakW: null,
      runtime: null, // CONTESTED: 3 hours spec table vs "up to 5 hours at half load" description
      noiseDba: 65, weightLb: 46,
      specs: "3,600 peak / 2,900 running watts · gas inverter · 149cc · 65 dB · 46 lb · pull-cord start · TT-30R RV outlet",
      link: "https://walmrt.us/4zJXi5B",
      reviewUrl: "/reviews/wen-56360i/"
    },
    "jackery1000plus-restored": {
      name: "Jackery Explorer 1000 Plus (Restored) + 100W Mini Panel — Portable Power Station",
      short: "Explorer 1000 Plus (Restored)",
      price: 559, priceDisplay: "Last $559.00 (Dec 8, 2026) — the listing returns nothing as of Dec 19, 2026",
      rating: "5.0 stars from 5 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 2000, surgeW: 4000, batteryWh: 1264,
      runtime: null,
      noiseDba: 0, weightLb: 40,
      specs: "1,264Wh LiFePO4 battery · 2,000W continuous / 4,000W peak · 800W solar input · 40 lb · expandable to ~5kWh · includes 100W Mini solar panel · RESTORED unit of a DISCONTINUED model (replaced Sept 2026)",
      link: "https://walmrt.us/4eVey0a",
      reviewUrl: "/reviews/jackery-explorer-1000-plus-restored/"
    },
    river3plus: {
      name: "EcoFlow RIVER 3 Plus — Portable Power Station",
      short: "RIVER 3 Plus",
      price: 239, priceDisplay: "From $239",
      rating: "4.6 stars from 76 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 600, surgeW: null, batteryWh: 286, // surge null: 1,200W X-Boost is per the bundle variant name only, not a verified surge rating; battery 286Wh maker figure, bundle name says 268Wh
      runtime: null,
      noiseDba: null, weightLb: 10.4, // "under 30 dB" per the maker — no single dBA figure verified
      specs: "286Wh LiFePO4 battery (maker figure; bundle name says 268Wh) · 600W continuous (1,200W with X-Boost) · sub-10ms UPS · under 30 dB · 10.4 lb · 0–100% in 1 hour",
      link: "https://walmrt.us/4tozcMf", // verified RIVER 3 Plus item; the live review page's "Check price" link wrongly points at the DELTA 3 item 1108904221 — build-agent fix needed
      reviewUrl: "/reviews/ecoflow-river-3-plus/"
    },
    "bluetti-ac70": {
      name: "BLUETTI AC70 — Portable Power Station",
      short: "AC70",
      price: 549, priceDisplay: "$549.00",
      rating: "4.6 stars from 116 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 1000, surgeW: 2000, batteryWh: 768, // shared Elite 100 Mini / AC70 listing — AC70 is the 7,680 mAh $549.00 option, still out of stock Dec 21, 2026; the Mini option's dead listing showed $399.00 (was $429.00) that day, sibling identity unverified
      runtime: null,
      noiseDba: null, weightLb: 22.5, // 45 dB is the Silent charging mode only — no verified operating-noise figure
      specs: "768Wh LiFePO4 battery · 1,000W continuous / 2,000W surge · 500W solar input · 22.5 lb · 850W AC input, 0–100% in about 1.5 hours (Turbo) · Silent charging mode 45 dB",
      link: "https://walmrt.us/4lcIJnn",
      reviewUrl: "/reviews/bluetti-ac70/"
    },
    wgen7500dfc: {
      name: "Westinghouse WGen7500DFc — Dual Fuel Portable Generator",
      short: "WGen7500DFc",
      price: 949, priceDisplay: "$949",
      rating: "4.7 stars from 6,064 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 7500, gasPeakW: 9500,
      propaneRunningW: 6750, propanePeakW: 8550,
      runtime: "up to 11 hours on gas at 25% load",
      noiseDba: 72, weightLb: 202.1, // dry weight per Westinghouse spec table
      specs: "9,500 peak / 7,500 running watts on gas · 8,550 peak / 6,750 running on propane · up to 11 hours at 25% load · 72 dBA · CO sensor · transfer-switch ready · 202.1 lb",
      link: "https://walmrt.us/4j2Sao7",
      reviewUrl: "/reviews/westinghouse-wgen7500dfc/"
    },
    jackery2000v2: {
      name: "Jackery Explorer 2000 v2 — Portable Power Station",
      short: "Jackery Explorer 2000 v2",
      price: 879, priceDisplay: "$879",
      rating: "4.4 stars from 317 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 2200, surgeW: 4400, batteryWh: 2042, // Jackery maker figure; bundle name says 2,036Wh — rounding difference
      runtime: null,
      noiseDba: null, weightLb: 39.5, // "<30 dB" per the maker, 45 dB at full load — no single operating figure verified
      specs: "2,042Wh LiFePO4 battery (maker figure; bundle name says 2,036Wh) · 2,200W continuous / 4,400W surge · <20ms UPS · under 30 dB · 39.5 lb · 0–100% in about 1.7 hours · 4,000 cycles",
      link: "https://walmrt.us/4kuPEYW", // bare /ip/ URL — no slugged URL on the listing
      reviewUrl: "/reviews/jackery-explorer-2000-v2/"
    },
    "pecron-f1000lfp": {
      name: "PECRON F1000LFP — Portable Power Station",
      short: "F1000LFP",
      price: 329, priceDisplay: "$329.00 listed — out of stock (Dec 23, 2026)",
      rating: "4.5 stars from 23 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 1500, surgeW: 3000, batteryWh: 960,
      runtime: null,
      noiseDba: 25, weightLb: 23.9,
      specs: "960Wh LiFePO4 battery · 1,500W continuous / 3,000W surge · 600W solar input · 25 dB · 23.9 lb · 1,000W AC input, 0–80% in 50 minutes · <20ms UPS · 3,500+ cycles",
      link: "https://walmrt.us/4ANVhpR",
      reviewUrl: "/reviews/pecron-f1000lfp/"
    },
    "bluetti-elite-30-v2": {
      name: "BLUETTI Elite 30 V2 — Portable Power Station",
      short: "Elite 30 V2",
      price: 299.99, priceDisplay: "$299.99 listed — out of stock (Dec 21, 2026; unlabeled siblings not verified, not buyable here)",
      rating: "4.2 stars from 67 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 600, surgeW: null, batteryWh: 288, // 1,500W Power Lifting is a resistive-load mode, not a surge rating
      runtime: null,
      noiseDba: null, weightLb: 9.48,
      specs: "288Wh LiFePO4 battery · 600W continuous (1,500W Power Lifting, resistive loads only) · 200W solar input · ≤10ms UPS · 9.48 lb · 3,000+ cycles",
      link: "https://walmrt.us/4zNnXP9",
      reviewUrl: "/reviews/bluetti-elite-30-v2/"
    },
    "oukitel-p2001-plus": {
      name: "OUKITEL P2001 Plus — Portable Power Station",
      short: "P2001 Plus",
      price: 689.99, priceDisplay: "$689.99",
      rating: "4.7 stars from 6 ratings",
      stock: "In stock", inStock: true,
      continuousW: 2400, surgeW: 4800, batteryWh: 2048,
      runtime: null,
      noiseDba: null, weightLb: 48.5,
      specs: "2,048Wh LiFePO4 battery · 2,400W continuous / 4,800W surge · 500W solar input · <10ms EPS · 48.5 lb · 3,500+ cycles",
      link: "https://walmrt.us/4tjxDzd",
      reviewUrl: "/reviews/oukitel-p2001-plus/"
    },
    "greenworks-60v-2000w-inverter": {
      name: "Greenworks 60V 2000W 4-Slot Battery Inverter",
      short: "Greenworks 60V Inverter",
      price: 748.00, priceDisplay: "$748.00",
      rating: "4.2 stars from 20 ratings",
      stock: "In stock", inStock: true,
      continuousW: 2000, surgeW: 3000, batteryWh: null, // inverter-only: 0 Ah built in; up to 1,728Wh with the owner's own 60V batteries
      runtime: null,
      noiseDba: null, weightLb: null, // weight/dimensions not published anywhere found
      specs: "2,000W continuous / 3,000W surge inverter — BATTERIES NOT INCLUDED (0 Ah built in; up to 1,728Wh with the owner's own 60V batteries) · 3 AC outlets · 1,500W fast charger · smart LCD + Bluetooth app",
      link: "https://walmrt.us/3WQIwwi",
      reviewUrl: "/reviews/greenworks-60v-2000w-inverter/"
    },
    "bluetti-elite-10": {
      name: "BLUETTI Elite 10 — Portable Power Station",
      short: "Elite 10",
      price: 149.99, priceDisplay: "$149.99 listed — out of stock (Dec 21, 2026)",
      rating: "4.7 stars from 3 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 200, surgeW: 300, batteryWh: 128, // 400W Power Lifting is resistive-only, not surge
      runtime: null,
      noiseDba: null, weightLb: 3.97,
      specs: "128Wh LiFePO4 battery · 200W continuous / 300W surge (400W Power Lifting, resistive loads only) · 100W solar input · 10ms UPS · 3.97 lb · 3,000+ cycles",
      link: "https://walmrt.us/49eDNqV",
      reviewUrl: "/reviews/bluetti-elite-10/"
    },
    "bailibatt-2000w": {
      name: "Bailibatt 2000W — Portable Power Station",
      short: "Bailibatt 2000W",
      price: 739.99, priceDisplay: "$739.99",
      rating: "4.1 stars from 12 ratings",
      stock: "In stock", inStock: true,
      continuousW: 2000, surgeW: 4000, batteryWh: null, // Wh capacity NOT stated on the listing — never compute it
      runtime: null,
      noiseDba: null, weightLb: null, // weight/dimensions not stated on the listing
      specs: "2,000W continuous / 4,000W surge · LiFePO4 · 4,000+ cycles — Wh capacity NOT stated on the listing, so no battery size is claimed",
      link: "https://walmrt.us/4th04gY",
      reviewUrl: "/reviews/bailibatt-2000w/"
    },
    "jackery-homepower-1000-v2": {
      name: "Jackery HomePower 1000 v2 — Portable Power Station",
      short: "HomePower 1000 v2",
      price: 549, priceDisplay: "$549",
      rating: "3.5 stars from 11 ratings",
      stock: "In stock", inStock: true,
      continuousW: 1500, surgeW: 3000, batteryWh: 1024,
      runtime: "8 hours", // listing spec-block figure
      noiseDba: null, weightLb: null, // weight/dimensions NOT stated on the listing
      specs: "1,024Wh LiFePO4 battery · 1,500W continuous / 3,000W surge · 400W solar input · sub-10ms UPS · 6,000 cycles to 70%+ · 50-min Emergency Charge",
      link: "https://walmrt.us/49ge811",
      reviewUrl: "/reviews/jackery-homepower-1000-v2/"
    },
    "champion-6500w-rv-ready-inverter": {
      name: "Champion 6500W RV Ready Inverter Generator",
      short: "6500W RV Ready",
      price: 999, priceDisplay: "Last $999 (Dec 18, 2026) — out of stock Dec 19, 2026, no price shown",
      rating: "4.9 stars from 115 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 5000, gasPeakW: 6500,
      propaneRunningW: null, propanePeakW: null,
      runtime: "up to 18 hours at 25% load",
      noiseDba: 64, weightLb: null, // weight and tank capacity NOT verified — never invent them
      specs: "6,500 peak / 5,000 running watts on gas · up to 18 hours at 25% load · 64 dBA at 23 feet · CO Shield auto-shutoff · TT-30R RV outlet · <3% THD",
      link: "https://www.walmart.com/ip/18034608937",
      reviewUrl: "/reviews/champion-6500w-rv-ready-inverter/"
    },
    "jackery-explorer-2000-v2-solar-bundle": {
      name: "Jackery Explorer 2000 v2 + 2×100W Mini Solar Panels — Portable Power Station",
      short: "Explorer 2000 v2 Solar Bundle",
      price: 999, priceDisplay: "$999",
      rating: "4.6 stars from 10 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 2200, surgeW: null, batteryWh: 2042, // surge wattage NOT stated on the Jackery page — never invent one
      runtime: null,
      noiseDba: null, weightLb: 39.5, // "<30 dB" per the maker — no single operating figure verified
      specs: "2,042Wh LiFePO4 battery · 2,200W continuous · 2×100W Mini solar panels included · ≤20ms UPS · under 30 dB · 39.5 lb · LiFePO4 rated 10+ years",
      link: "https://www.walmart.com/ip/15009717653",
      reviewUrl: "/reviews/jackery-explorer-2000-v2-solar-bundle/"
    },
    "pulsar-pg12000b": {
      name: "Pulsar PG12000B — Dual Fuel Portable Generator",
      short: "PG12000B",
      price: 1091.47, priceDisplay: "$1,091.47",
      rating: "3.9 stars from 169 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 9500, gasPeakW: 12000,
      propaneRunningW: 9500, propanePeakW: 12000, // Pulsar's spec table lists 9,500W running for BOTH fuels — quoted as listed
      runtime: "up to 12 hours at 50% load",
      noiseDba: 74, weightLb: 209,
      specs: "12,000 peak / 9,500 running watts · dual fuel · up to 12 hours at 50% load · 74 dB · 14-50R transfer-switch outlet · 209 lb",
      link: "https://walmrt.us/4j7EvuI", // verified resolving to item 695477131
      reviewUrl: "/reviews/pulsar-pg12000b/"
    },
    "pulsar-pgx60bisrco": {
      name: "Pulsar PGX60BiSRCO — Dual Fuel Inverter Generator",
      short: "PGX60BiSRCO",
      price: 799, priceDisplay: "$799",
      rating: "4.6 stars from 36 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 5400, gasPeakW: 6000,
      propaneRunningW: 4600, propanePeakW: 5400,
      runtime: "up to 6.5 hours at 50% load on gas",
      noiseDba: 67, weightLb: 93.5,
      specs: "6,000 peak / 5,400 running watts on gas · 5,400 peak / 4,600 running on propane · up to 6.5 hours at 50% load · 67 dB · remote start · CO detection with auto shutoff · 93.5 lb",
      link: "https://walmrt.us/4fJT0UJ",
      reviewUrl: "/reviews/pulsar-pgx60bisrco/"
    },
    "wen-df451i": {
      name: "WEN DF451i — Dual Fuel Inverter Generator",
      short: "DF451i",
      price: 879.99, priceDisplay: "$879.99",
      rating: "4.6 stars from 23 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 3500, gasPeakW: 4500,
      propaneRunningW: 3150, propanePeakW: 4500,
      runtime: "up to 8.5 hours at 50% load on gas",
      noiseDba: 58, weightLb: 100, // WEN's own 58 dBA at quarter load; one retailer table lists 63 dB
      specs: "4,500 peak / 3,500 running watts on gas · 4,500 peak / 3,150 running on propane · up to 8.5 hours at 50% load · 58 dBA at quarter load · keyless electric start · 100 lb",
      link: "https://www.walmart.com/ip/1800120129",
      reviewUrl: "/reviews/wen-df451i/"
    },
    "champion-7250w-open-frame-inverter": {
      name: "Champion 7250W Open Frame Inverter Generator",
      short: "7250W Open Frame",
      price: 999, priceDisplay: "Last $999 (Dec 18, 2026) — out of stock Dec 19, 2026, no price shown",
      rating: "4.5 stars from 6 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 5500, gasPeakW: 7250,
      propaneRunningW: null, propanePeakW: null,
      runtime: "up to 15 hours at 25% load",
      noiseDba: 69, weightLb: 111.6,
      specs: "7,250 peak / 5,500 running watts · gas-only open-frame inverter · up to 15 hours at 25% load · 69 dBA at 23 feet · CO Shield · TT-30R + L14-30R · 111.6 lb",
      link: "https://www.walmart.com/ip/18037912019",
      reviewUrl: "/reviews/champion-7250w-open-frame-inverter/"
    },
    "pulsar-gd10kbn": {
      name: "Pulsar GD10KBN — Dual Fuel Inverter Generator",
      short: "GD10KBN",
      price: 999, priceDisplay: "$999",
      rating: "4.3 stars from 650 ratings",
      stock: "In stock (back in stock Dec 18, 2026, sold by Skytech; the 12,000W and 15,000W variants are still out)", inStock: true,
      gasRunningW: 8000, gasPeakW: 10500,
      propaneRunningW: 7200, propanePeakW: 9400,
      runtime: "up to 10 hours at half load on gasoline",
      noiseDba: 68, weightLb: 125, // 68 dB is the spec-block figure; listing copy claims 50 dB, a buyer measured ~72–75 dB
      specs: "10,500 peak / 8,000 running watts on gas · 9,400 peak / 7,200 running on propane · up to 10 hours at half load · 68 dB · electric push-button start · 14-50R RV outlet · 125 lb",
      link: "https://www.walmart.com/ip/12533757646",
      reviewUrl: "/reviews/pulsar-gd10kbn/"
    },
    "firman-w01781": {
      name: "Firman W01781 — Portable Gas Inverter Generator",
      short: "Firman W01781",
      price: 513.35, priceDisplay: "$513.35",
      rating: "4.5 stars from 245 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 1700, gasPeakW: 2100,
      propaneRunningW: null, propanePeakW: null, // gas-only — no propane option
      runtime: null, // runtime not stated on the listing — never invent one
      noiseDba: null, weightLb: null, // noise + weight not stated on the listing — never invent one
      specs: "2,100 peak / 1,700 running watts · gas inverter · Whisper Series muffler",
      link: "https://www.walmart.com/ip/Firman-W01781-2100-1700W-Portable-Gas-Inverter-Generator-with-Whisper-Series-Muffler/55267116",
      reviewUrl: "/reviews/firman-w01781/"
    },
    "powersmart-4400w": {
      name: "PowerSmart 4400W — Gas Portable Inverter Generator",
      short: "PowerSmart 4400W",
      price: 279.79, priceDisplay: "$279.79",
      rating: "4.2 stars from 2,463 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3600, gasPeakW: 4400,
      propaneRunningW: null, propanePeakW: null, // gas-only — no propane option
      runtime: null, // runtime not stated on the listing — never invent one
      noiseDba: 69, weightLb: null, // 69 dB is the spec-block figure; feature text claims a 76 dB max; weight not stated — never invent one
      specs: "4,400 peak / 3,600 running watts · gas inverter · 223cc · 69 dB (feature text claims 76 dB max) · EPA compliant",
      link: "https://www.walmart.com/ip/PowerSmart-4400-Watt-Powered-for-Outdoor-and-Home-Use-EPA-Compliant-Gas-Portable-Inverter-Generator/515940832",
      reviewUrl: "/reviews/powersmart-4400w-inverter-generator/"
    },
    "a-ipower-gxs4300id": {
      name: "A-iPower GXS4300iD — Dual Fuel Inverter Generator",
      short: "A-iPower GXS4300iD",
      price: 549.99, priceDisplay: "$549.99",
      rating: "4.6 stars from 41 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3500, gasPeakW: 4300,
      propaneRunningW: null, propanePeakW: null, // propane watts not stated on the listing — never invent one
      runtime: null, // runtime not stated on the listing — never invent one
      noiseDba: null, weightLb: null, // no verified noise figure for this dual-fuel unit (62 dB belongs to the gas-only twin); weight not stated — never invent one
      specs: "4,300 peak / 3,500 running watts on gas · dual fuel (gasoline/propane) · Fuel Sense · CO sensor · recoil start",
      link: "https://www.walmart.com/ip/A-iPower-4300-Watts-Dual-Fuel-Portable-Inverter-Generator-with-Recoil-Start-Fuel-Sense-and-CO-Sensor/19358220715",
      reviewUrl: "/reviews/a-ipower-gxs4300id/"
    },
    "powersmart-4300w": {
      name: "PowerSmart 4300W Portable Inverter Generator (DB5041)",
      short: "PowerSmart 4300W",
      price: 279.99, priceDisplay: "$279.99",
      rating: "4.2 stars from 5 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3500, gasPeakW: 4300,
      propaneRunningW: null, propanePeakW: null, // gas-only — no propane option
      runtime: null, // runtime not stated on the listing — never invent one
      noiseDba: null, weightLb: null, // noise + weight not stated on the listing — never invent one
      specs: "4,300 peak / 3,500 running watts · gas inverter · 223cc · 30A RV-ready · EPA compliant",
      link: "https://www.walmart.com/ip/PowerSmart-4300-Watt-Portable-Inverter-Generator-3500-Rated-Watts-223cc-Gas-Powered-Engine-30A-RV-Ready-EPA-Compliant-Home-Backup-Camping-Emergency/20063914485",
      reviewUrl: "/reviews/powersmart-4300w-inverter-generator/"
    },
    "efurden-2500w": {
      name: "Efurden 2500W Portable Inverter Generator",
      short: "Efurden 2500W",
      price: 299.59, priceDisplay: "$299.59",
      rating: "4.3 stars from 12 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 1800, gasPeakW: 2500,
      propaneRunningW: null, propanePeakW: null, // gas-only — no propane option
      runtime: null, // runtime not stated on the listing — never invent one
      noiseDba: 58, weightLb: null, // weight not stated on the listing — never invent one
      specs: "2,500 surge / 1,800 continuous watts · gas inverter · 58 dB · CO shutdown",
      link: "https://www.walmart.com/ip/Efurden-4000-Watt-Portable-Inverter-Generator-Gas-Powered-Generator-Emergency-Home-Backup-Outdoor-Camping-RV-Ready-EPA-Compliant-Black-Blue/16473360517",
      reviewUrl: "/reviews/efurden-2500w-inverter-generator/"
    },
    "aceup-4000w": {
      name: "Aceup Energy 4000W Dual Fuel Inverter Generator",
      short: "Aceup 4000W",
      price: 415.99, priceDisplay: "$415.99 (listed price only — this second AceUp listing is out of stock as of Dec 19, 2026; the primary AI4000S is $378.88 in stock)",
      rating: "4.4 stars from 21 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 3200, gasPeakW: 4000,
      propaneRunningW: null, propanePeakW: null, // propane watts not stated on the listing — never invent one
      runtime: null, // runtime not stated on the listing — never invent one
      noiseDba: 62, weightLb: null, // weight not stated on the listing — never invent one
      specs: "4,000 peak / 3,200 running watts · dual fuel (gasoline/propane) · 62 dB · 149cc · RV-ready · EPA compliant",
      link: "https://www.walmart.com/ip/Aceup-Energy-4000W-Dual-Fuel-Inverter-Generator-3200W-Running-149Cc-Rv-Ready-Pull-Cord-Start-Epa-Compliant-Charger-Gas-Home/17964252048",
      reviewUrl: "/reviews/aceup-energy-4000w-dual-fuel-inverter/"
    },
    "delta-3-max": {
      name: "EcoFlow DELTA 3 Max — Portable Power Station",
      short: "DELTA 3 Max",
      price: 949, priceDisplay: "$949.00",
      rating: "4.3 stars from 82 ratings",
      stock: "In stock", inStock: true,
      continuousW: 2400, surgeW: 3400, batteryWh: 2048,
      runtime: null,
      noiseDba: 0, weightLb: null,
      specs: "2,048 Wh LiFePO4 battery · 2,400W continuous / 3,400W X-Boost · solar-generator panel optional · indoor-safe",
      link: "https://www.walmart.com/ip/EF-EcoFlow-DELTA-3-Max-Black-Portable-Power-Station-2048Wh-LiFePO4-3400W-X-Boost-Solar-Generator-Panel-Optional-Ultra-Fast-Charge-Home-Backup-RV/18147058645",
      reviewUrl: "/reviews/ecoflow-delta-3-max/"
    },
    "elite-100-mini": {
      name: "BLUETTI Elite 100 Mini — Portable Power Station",
      short: "Elite 100 Mini",
      price: 399, priceDisplay: "$399.00 listed (was $429.00) — out of stock (Dec 21, 2026; sibling identity unverified)",
      rating: "4.5 stars from 116 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 700, surgeW: null, batteryWh: 1004.8,
      runtime: null,
      noiseDba: 0, weightLb: null,
      specs: "1,004.8 Wh LiFePO4 battery · 700W continuous · indoor-safe · camping / home backup",
      link: "https://walmrt.us/4lcIJnn",
      reviewUrl: "/reviews/bluetti-elite-100-mini/"
    },
    "gm5500ihd": {
      name: "Genmax GM5500iHD — Hybrid Inverter Generator",
      short: "GM5500iHD",
      price: 799.99, priceDisplay: "$799.99",
      rating: "No ratings yet",
      stock: "Out of stock", inStock: false,
      gasRunningW: 3800, gasPeakW: 5500,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "5,500 peak / 3,800 running watts · hybrid battery-boost · CO sensor · EPA certified · RV / home / emergency",
      link: "https://www.walmart.com/ip/Portable-Hybrid-Inverter-Generator-GENMAX-GM5500iHD-5500W-Peak-3800W-Rated-CO-Sensor-Ultra-Quiet-EPA-Certified-for-RV-Home-Emergency-Use/20334160178",
      reviewUrl: "/reviews/genmax-gm5500ihd/"
    },
    "sportsman-gen1000i": {
      name: "Sportsman 1000W Inverter Generator GEN1000i",
      short: "GEN1000i",
      price: 426.90, priceDisplay: "$426.90",
      rating: "4.2 stars from 481 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 800, gasPeakW: 1000,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "1,000 peak / 800 running watts · CARB approved · camping / small essentials",
      link: "https://www.walmart.com/ip/Sportsman-1000-Watt-Inverter-Generator-CARB-Approved/55484475",
      reviewUrl: "/reviews/sportsman-1000w-inverter-generator/"
    },
    "a-ipower-10700w": {
      name: "A-iPower 10700W — Electric Start Portable Generator",
      short: "10700W",
      price: 1149.99, priceDisplay: "$1,149.99",
      rating: "4.6 stars from 5 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: null, gasPeakW: 10700,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "10,700W dual-fuel (gas/propane) · electric start · CO sensor",
      link: "https://www.walmart.com/ip/A-iPower-10700W-Electric-Start-Portable-Generator-Gas-Propane-CO-Sensor/20970619396",
      reviewUrl: "/reviews/a-ipower-10700w/"
    },
    "wen-gn875i": {
      name: "WEN GN875i — Open Frame Inverter Generator",
      short: "GN875i",
      price: 899.99, priceDisplay: "$899.99",
      rating: "3.8 stars from 6 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: null, gasPeakW: 8750,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "8,750W open-frame inverter · RV and transfer-switch ready · 120V/240V · electric start · CARB compliant",
      link: "https://www.walmart.com/ip/WEN-8750-Watt-RV-and-Transfer-Switch-Ready-120V-240V-Electric-Start-Open-Frame-Inverter-Generator-CARB-Compliant/698872136",
      reviewUrl: "/reviews/wen-gn875i/"
    },
    "wen-56477i": {
      name: "WEN 56477i — RV-Ready Inverter Generator",
      short: "56477i",
      price: 573, priceDisplay: "$573.00",
      rating: "4.4 stars from 77 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 4000, gasPeakW: 4800,
      propaneRunningW: null, propanePeakW: null,
      runtime: "up to 7 hours at half load",
      noiseDba: 62, weightLb: 72.7,
      specs: "4,800 peak / 4,000 running watts · 224cc · up to 7 hours at half load · 62 dBA at quarter load (Northern Tool lists 70 dB) · 72.7 lb · fuel shut-off · TT-30R RV outlet",
      link: "https://www.walmart.com/ip/WEN-Quiet-and-Lightweight-4800-Watt-RV-Ready-Portable-Inverter-Generator-with-Fuel-Shut-Off-56477i/3734751531",
      reviewUrl: "/reviews/wen-56477i/"
    },
    "pulsar-pgd40isco": {
      name: "Pulsar PGD40iSCO — Super Quiet Inverter Generator",
      short: "PGD40iSCO",
      price: 498, priceDisplay: "$498.00",
      rating: "4.4 stars from 383 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3200, gasPeakW: 4000,
      propaneRunningW: null, propanePeakW: null,
      runtime: "up to 4.5 hours at half load",
      noiseDba: 60, weightLb: 47,
      specs: "4,000 peak / 3,200 running watts · 145cc · up to 4.5 hours at half load · 60 dB (some listings say 59 dB) · 47 lb · CO Sentry · TT-30R RV outlet",
      link: "https://www.walmart.com/ip/Pulsar-4000-Watt-Super-Quiet-Gas-Powered-Inverter-Generator-with-CO-Sentry/2973792774",
      reviewUrl: "/reviews/pulsar-pgd40isco/"
    },
    "wen-56480ix": {
      name: "WEN 56480iX — Electric Start Inverter Generator",
      short: "56480iX",
      price: 789.99, priceDisplay: "$789.99",
      rating: "4.3 stars from 31 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 4000, gasPeakW: 4800,
      propaneRunningW: null, propanePeakW: null,
      runtime: "up to 7 hours at half load",
      noiseDba: 62, weightLb: 77,
      specs: "4,800 peak / 4,000 running watts · 224cc · electric start · up to 7 hours at half load · 62 dBA at quarter load (Northern Tool lists 70 dB) · 77 lb · CO Watchdog · TT-30R RV outlet",
      link: "https://www.walmart.com/ip/WEN-4800-Watt-Portable-Inverter-Generator-Electric-Start-RV-Ready-Quiet-and-Lightweight-with-Fuel-Shut-Off-and-CO-Watchdog/1212826730",
      reviewUrl: "/reviews/wen-56480ix/"
    },
    "powersmart-3800w": {
      name: "PowerSmart 3800W Inverter Generator",
      short: "3800W",
      price: 389.99, priceDisplay: "$389.99",
      rating: "4.3 stars from 319 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3200, gasPeakW: 3800,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: 59, weightLb: 52,
      specs: "3,800 peak / 3,200 running watts · 143cc gas-only (model DB5068 — not the dual-fuel twin) · 59 dB · 52 lb",
      link: "https://www.walmart.com/ip/PowerSmart-3800-Watt-Portable-Inverter-Generator-Super-Quiet-59dB-Gas-Powered-Engine-143cc/19692204617",
      reviewUrl: "/reviews/powersmart-3800w-inverter-generator/"
    },
    "genmax-gm10500xit": {
      name: "Genmax GM10500XiT — Tri-Fuel Open Frame Inverter Generator",
      short: "GM10500XiT",
      price: 1399.99, priceDisplay: "$1,399.99",
      rating: "5.0 stars from 1 rating",
      stock: "Out of stock", inStock: false,
      gasRunningW: 7800, gasPeakW: 10500,
      propaneRunningW: 7000, propanePeakW: 9500, // manual figures — tri-fuel claim contested (listing says Dual Fuel)
      runtime: "up to 13.5 hours on gasoline (per secondary sources)",
      noiseDba: 74, weightLb: 123.5,
      specs: "10,500 peak / 7,800 running watts on gasoline · tri-fuel per manual (9,500/7,000 propane, 8,500/6,250 natural gas) — listing says Dual Fuel, contested · 74 dBA · 123.5 lb · 50A outlet · ATS port",
      link: "https://www.walmart.com/ip/10500W-Genmax-Tri-Fuel-Open-Frame-Inverter-Generator-Ats-Port-Low-Noise-CO-Safety-Sensor-Digital-Readout-50A-Outlet-RV-Construction-Household-Backup/20500253685",
      reviewUrl: "/reviews/genmax-gm10500xit/"
    },
    "wen-gn400ix": {
      name: "WEN GN400iX — Open Frame Inverter Generator",
      short: "GN400iX",
      price: 524.99, priceDisplay: "$524.99",
      rating: "4.5 stars from 2 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 3500, gasPeakW: 4000,
      propaneRunningW: null, propanePeakW: null,
      runtime: "7 hours at 50% load",
      noiseDba: 68, weightLb: 70,
      specs: "4,000 surge / 3,500 running watts · 212cc · 7 hours at 50% load · 68 dB per the listing (third-party sources cite 67 dBA) · 70 lb · CO Watchdog · TT-30R RV outlet",
      link: "https://www.walmart.com/ip/WEN-RV-Ready-4000-Watt-Open-Frame-Inverter-Generator-with-CO-Watchdog-GN400iX/506908692",
      reviewUrl: "/reviews/wen-gn400ix/"
    },
    "generac-gp3300i": {
      name: "Generac GP3300i — Portable Inverter Generator",
      short: "GP3300i",
      price: 933.72, priceDisplay: "$933.72",
      rating: "4.3 stars from 396 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 2500, gasPeakW: 3300,
      propaneRunningW: null, propanePeakW: null,
      runtime: "4.5 hours at 50% load / 7 hours at 25% load",
      noiseDba: null, weightLb: 59.5,
      specs: "3,300 surge / 2,500 running watts with PowerRush · 149cc · 4.5 hours at 50% load / 7 hours at 25% load · 59.5 lb · COsense · TruePower under 3% THD",
      link: "https://www.walmart.com/ip/Generac-7153-GP3300i-3-300-Watt-Gas-Powered-Portable-Inverter-Generator/11372569832",
      reviewUrl: "/reviews/generac-gp3300i/"
    },
    "vtoman-jump-600x": {
      name: "VTOMAN Jump 600X — Portable Power Station",
      short: "Jump 600X",
      price: 249.99, priceDisplay: "$249.99",
      rating: "4.1 stars from 76 ratings",
      stock: "In stock", inStock: true,
      continuousW: 600, surgeW: 1200, batteryWh: 299, // pattern label — title says 268.8Wh; contested
      runtime: null,
      noiseDba: 0, weightLb: 9.92,
      specs: "600W continuous / 1,200W surge · LiFePO4 · 9.92 lb · indoor-safe — capacity CONTESTED: pattern label says 299Wh, listing title says 268.8Wh",
      link: "https://www.walmart.com/ip/VTOMAN-Jump-600X-Portable-Power-Station-600W-268-8Wh-LiFePO4-Battery-Solar-Generator-for-Home-Camping-Backup-Rvs-Outdoors/2641473565",
      reviewUrl: "/reviews/vtoman-jump-600x/"
    },
    "jackery-300d-solar-bundle": {
      name: "Jackery Explorer 300D — Portable Power Station with 40W Solar Panel",
      short: "Explorer 300D + 40W Panel",
      price: 229, priceDisplay: "$229.00",
      rating: "4.6 stars from 16 ratings",
      stock: "In stock", inStock: true,
      continuousW: 300, surgeW: 600, batteryWh: 280, // Walmart figure — Jackery says 288Wh
      runtime: null,
      noiseDba: 0, weightLb: 5.5,
      specs: "280Wh LiFePO4 (Jackery says 288Wh) · 300W output / 600W surge · 40W solar panel included · 5.5 lb · indoor-safe",
      link: "https://www.walmart.com/ip/Jackery-Explorer-300D-Portable-Power-Station-40W-Solar-Panel-280Wh-LiFePO4-Battery-300W-Output-Multi-Device-Charging-Fast-Recharge-Compact-Power-Solu/19136570822",
      reviewUrl: "/reviews/jackery-explorer-300d-solar-bundle/"
    },
    "delta-3-plus": {
      name: "EcoFlow DELTA 3 Plus — Portable Power Station",
      short: "DELTA 3 Plus",
      price: 719, priceDisplay: "$719.00",
      rating: "No ratings yet",
      stock: "In stock (as of Dec 18, 2026 — no restock date, so this plan carries no buy link)", inStock: true,
      continuousW: 1800, surgeW: 3600, batteryWh: 1024,
      runtime: null,
      noiseDba: 0, weightLb: 27.6,
      specs: "1,024 Wh LiFePO4 battery · 1,800W continuous / 3,600W surge (2,200W X-Boost) · 1,000W solar input · under-10ms UPS · 27.6 lb · indoor-safe",
      link: "https://www.awin1.com/cread.php?awinmid=59181&awinaffid=3162280&ued=https%3A%2F%2Fus.ecoflow.com%2Fproducts%2Fdelta-3-plus-portable-power-station",
      reviewUrl: "/reviews/ecoflow-delta-3-plus/"
    },
    "duromax-xp5500hx": {
      name: "DuroMax XP5500HX — Dual Fuel Portable Generator",
      short: "XP5500HX",
      price: 629, priceDisplay: "$629.00",
      rating: "4.7 stars from 266 ratings",
      stock: "In stock", inStock: false,
      gasRunningW: 4500, gasPeakW: 5500,
      propaneRunningW: 4275, propanePeakW: 5225, // per DuroMax spec sheet — Walmart listing disagrees with itself on propane watts
      runtime: "up to 19 hours on gas at 25% load (9 hours at 50%); propane up to 15 hours at 25% load (8 hours at 50%)",
      noiseDba: 69, weightLb: 128,
      specs: "5,500 peak / 4,500 running watts on gas · 5,225 peak / 4,275 running on propane (per DuroMax — listing disagrees) · up to 19 hours at 25% load · 69 dB · 128 lb · CO Alert · remote start · 120/240V",
      link: "https://walmrt.us/4zWg9KG",
      reviewUrl: "/reviews/duromax-xp5500hx/"
    },
    "jackery-explorer-2000-v2-12v-bundle": {
      name: "Jackery Explorer 2000 v2 + 12V Cable Bundle — Portable Power Station",
      short: "Explorer 2000 v2 12V Bundle",
      price: 999, priceDisplay: "$999.00 (was $1,199.00 — back in stock Dec 21, 2026; this listing flips, so confirm stock)",
      rating: "4.8 stars from 225 ratings",
      stock: "In stock", inStock: true,
      continuousW: 2200, surgeW: 4400, batteryWh: 2042, // Jackery maker figure; bundle title says 2,036Wh — rounding difference
      runtime: null,
      noiseDba: null, weightLb: 39.5, // "<30 dB" per the maker — no single operating figure verified
      specs: "2,042Wh LiFePO4 battery (maker figure; bundle title says 2,036Wh) · 2,200W continuous / 4,400W surge · <20ms UPS · under 30 dB · 39.5 lb · 12V car-charging cable included, no solar panel · not expandable",
      link: "https://walmrt.us/4jixJUp", // Dec 21, 2026: restocked — its own tracked link restored
      reviewUrl: "/reviews/jackery-explorer-2000-v2-12v-cable-bundle/"
    },
    "pulsar-pg5250bco": {
      name: "Pulsar PG5250BCO — Dual Fuel Portable Generator",
      short: "PG5250BCO",
      price: 524, priceDisplay: "$524.00",
      rating: "4.3 stars from 354 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 4250, gasPeakW: 5250,
      propaneRunningW: 3850, propanePeakW: 4750,
      runtime: "up to 10 hours at half load on gas",
      noiseDba: 73.5, weightLb: null, // weight NOT published on the listing
      specs: "5,250 peak / 4,250 running watts on gas · 4,750 peak / 3,850 running on propane · up to 10 hours at half load · 73.5 dB · CO Sentry · Switch & Go fuel switching · 120/240V · weight not published",
      link: "https://walmrt.us/4kVZRhn",
      reviewUrl: "/reviews/pulsar-pg5250bco/"
    },
    "maxpeedingrods-mxr2350": {
      name: "Maxpeedingrods MXR2350 — Inverter Generator",
      short: "MXR2350",
      price: 259, priceDisplay: "$259.00",
      rating: "4.4 stars from 186 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 1800, gasPeakW: 2350,
      propaneRunningW: null, propanePeakW: null,
      runtime: "4 hours at 50% load (4.8 hours at quarter load, per the manual)",
      noiseDba: 58, weightLb: 33,
      specs: "2,350 peak / 1,800 running watts · 79.7cc · 58 dB at 7 m / 25% load · <3% THD pure sine wave · parallel-ready, cables in the box · 33 lb",
      link: "https://walmrt.us/4g4lmsL",
      reviewUrl: "/reviews/maxpeedingrods-mxr2350/"
    },
    "dyna-glo-bfss30lpt-4p": {
      name: "Dyna-Glo BFSS30LPT-4P — 30,000 BTU Propane Wall Heater",
      short: "BFSS30LPT-4P",
      type: "heater",
      price: 241.36, priceDisplay: "$241.36",
      rating: "4.6 stars from 43 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "30,000 BTU liquid propane blue flame vent-free wall heater · heats up to 1,000 sq ft · thermostat · no electricity required — keeps heating when the power is out · 100-lb propane tank or larger required (not included)",
      link: "https://walmrt.us/4A1CjLR",
      reviewUrl: "/reviews/dyna-glo-bfss30lpt-4p/"
    },
    "champion-201169": {
      name: "Champion 201169 — 6500W Tri-Fuel Generator",
      short: "201169",
      price: 1048.49, priceDisplay: "$1,048.49",
      rating: "4.8 stars from 129 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 6500, gasPeakW: 8125,
      propaneRunningW: 6000, propanePeakW: 7500,
      runtime: "up to 12 hours at 50% load on gas; 6.5 hours at 50% load on propane",
      noiseDba: 74, weightLb: 206,
      specs: "8,125 peak / 6,500 running watts on gas · 7,500 / 6,000 on propane · 6,875 / 5,500 on natural gas · up to 12 hours at 50% load on gas · 74 dBA · 206 lb · CO Shield · electric start · 120/240V",
      link: "https://walmrt.us/4tFkYGP",
      reviewUrl: "/reviews/champion-201169-tri-fuel-generator/"
    },
    "ecoflow-delta-3-ultra": {
      name: "EcoFlow DELTA 3 Ultra — Portable Power Station",
      short: "DELTA 3 Ultra",
      price: 1499, priceDisplay: "$1,499.00",
      rating: "No ratings yet",
      stock: "In stock at EcoFlow — limited stock (select the $1,499 Basic option, not the $2,099 Pro bundle the page defaults to)", inStock: true,
      continuousW: 3600, surgeW: null, batteryWh: 3072, // surge watts not published on the EcoFlow listing — never invent one
      runtime: null,
      noiseDba: null, weightLb: 72, // no operating-noise figure published on the EcoFlow listing
      specs: "3,072Wh LiFePO4 · 3,600W continuous output · 800W solar input · 120V only, no 240V · fixed battery, no expansion · 72 lb · indoor-safe",
      link: "https://www.awin1.com/cread.php?awinmid=59181&awinaffid=3162280&ued=https%3A%2F%2Fus.ecoflow.com%2Fproducts%2Fecoflow-delta-3-ultra-portable-power-station-3072wh",
      reviewUrl: "/reviews/ecoflow-delta-3-ultra/"
    },
    "be-power-4700w": {
      name: "BE Power 4700W — Dual-Fuel Inverter Generator",
      short: "4700W",
      price: 1399.99, priceDisplay: "$1,399.99",
      rating: "4.6 stars from 5 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 4000, gasPeakW: 4700,
      propaneRunningW: 3500, propanePeakW: 3800,
      runtime: null,
      noiseDba: null, weightLb: null, // runtime, noise and weight NOT published on the listing
      specs: "4,700 peak / 4,000 running watts on gas · 3,800 peak / 3,500 running on propane · 160cc · electric start · CO detector · runtime, noise, weight and outlets not published",
      link: "https://walmrt.us/4Bck5bl",
      reviewUrl: "/reviews/be-power-4700w-dual-fuel-inverter-generator/"
    },
    "all-power-g10000egl": {
      name: "All Power G10000EGL — Dual Fuel Generator",
      short: "G10000EGL",
      price: 1250, priceDisplay: "$1,250.00",
      rating: "4.8 stars from 4 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 7000, gasPeakW: 10000,
      propaneRunningW: null, propanePeakW: 8500, // propane running watts NOT published on the listing — only the 8,500W peak
      runtime: "11 hours (load level not stated)",
      noiseDba: null, weightLb: null, // noise and weight NOT published on the listing
      specs: "10,000W peak on gas · 8,500W peak on propane · 7,000W continuous · 458cc · 11-hour runtime · noise and weight not published · $49.97 freight shipping",
      link: "https://walmrt.us/4fg1geU",
      reviewUrl: "/reviews/all-power-g10000egl-dual-fuel-generator/"
    },
    "a-ipower-2300w": {
      name: "A-iPower 2300W — Portable Inverter Generator",
      short: "2300W",
      price: 573.65, priceDisplay: "$573.65",
      rating: "4.5 stars from 270 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 1800, gasPeakW: 2300,
      propaneRunningW: null, propanePeakW: null,
      runtime: "Up to 9 hours at 25% load",
      noiseDba: 61, weightLb: 40.8,
      specs: "2,300 peak / 1,800 running watts · 80cc · 61 dBA · 40.8 lb · up to 9 hours at 25% load · pure sine wave under 3% THD · CO Sensor Shutdown · parallel-ready, cables included · wheel kit",
      link: "https://walmrt.us/4AsNdLD", // Dec 22, 2026: restocked — tracked buy link restored
      reviewUrl: "/reviews/a-ipower-2300w-inverter-generator/"
    },
    "mr-heater-mhvfrd30ngt": {
      name: "Mr. Heater MHVFRD30NGT — 30,000 BTU Radiant Natural Gas Heater",
      short: "MHVFRD30NGT",
      type: "heater",
      price: 229.99, priceDisplay: "$229.99 last buyable — out of stock Dec 22, 2026 (the listing shows $212.00, a dead price)",
      rating: "4.44 stars from 86 reviews",
      stock: "Out of stock", inStock: false,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "30,000 BTU radiant natural gas vent-free wall heater · heats up to 1,000 sq ft · no electricity required — keeps heating when the power is out · 99.9% efficiency · ODS shutoff · battery ignition · not approved for California or Canada",
      link: null, // Dec 22, 2026: out of stock — tracked buy link removed
      reviewUrl: "/reviews/mr-heater-30000-btu-radiant-natural-gas-heater/"
    },
    "firman-p03613": {
      name: "Firman P03613 — Gas Generator",
      short: "P03613",
      price: 688.87, priceDisplay: "$688.87",
      rating: "4.8 stars from 102 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3650, gasPeakW: 4550,
      propaneRunningW: null, propanePeakW: null,
      runtime: null, // runtime NOT published on the listing
      noiseDba: null, weightLb: null, // noise and weight NOT published on the listing
      specs: "4,550 peak / 3,650 running watts · gasoline only · recoil start · CO Alert · 120V · runtime, tank size, weight, noise and outlets not published",
      link: "https://walmrt.us/4fjoDo1",
      reviewUrl: "/reviews/firman-p03613-gas-generator/"
    },
    "mr-heater-mhvbf30ngt": {
      name: "Mr. Heater MHVFBF30NGT — 30,000 BTU Blue Flame Natural Gas Heater",
      short: "MHVFBF30NGT",
      type: "heater",
      price: 259.99, priceDisplay: "$259.99",
      rating: "4.4 stars from 1,060 ratings (variant-family figure)",
      stock: "In stock", inStock: true,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "30,000 BTU blue-flame (convection) natural gas vent-free wall heater · heats up to 1,000 sq ft · no electricity required — keeps heating when the power is out · thermostat · battery ignition · ODS shutoff",
      link: "https://walmrt.us/4A0f7NR",
      reviewUrl: "/reviews/mr-heater-30000-btu-blue-flame-natural-gas-heater/"
    },
    "firman-p06701": {
      name: "Firman P06701 — Gas Generator",
      short: "P06701",
      price: 1100, priceDisplay: "$1,100.00",
      rating: "4.6 stars from 14 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 6700, gasPeakW: 8350,
      propaneRunningW: null, propanePeakW: null,
      runtime: "12 hours at 50% load",
      noiseDba: 74, weightLb: null, // weight conflicts on listing (178 vs 212 lb)
      specs: "8,350 peak / 6,700 running watts · gasoline only · recoil start · 120/240V 30A · 12 hours at 50% load · 74 dBA · tank size (8 vs 9 gal) and weight conflict on listing",
      link: "https://walmrt.us/4A1ytSL",
      reviewUrl: "/reviews/firman-p06701-gas-generator/"
    },
    "mr-heater-mhvbf20ngt": {
      name: "Mr. Heater MHVFBF20NGT — 20,000 BTU Blue Flame Natural Gas Heater",
      short: "MHVFBF20NGT",
      type: "heater",
      price: 154.53, priceDisplay: "$154.53 (was $213.95)",
      rating: "4.2 stars from 219 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "20,000 BTU blue-flame (convection) natural gas vent-free wall heater · heats up to 700 sq ft · no electricity required — keeps heating when the power is out · thermostat · battery ignition · ODS shutoff",
      link: "https://walmrt.us/4Bi3N0F",
      reviewUrl: "/reviews/mr-heater-20000-btu-blue-flame-natural-gas-heater/"
    },
    "vevor-8kw-diesel-air-heater": {
      name: "VEVOR 8kW Diesel Air Heater — Style 3 / CY-29",
      short: "VEVOR 8kW",
      type: "heater",
      price: 115.11, priceDisplay: "$115.11",
      rating: "4.1 stars from 31 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "8 kW diesel air heater (Style 3 / CY-29) · heats 161–215 sq ft · DC 12–24V power required · 5L tank · indoor use needs ventilation and exhaust routing",
      link: "https://walmrt.us/4jAR95S",
      reviewUrl: "/reviews/vevor-8kw-diesel-air-heater/"
    },
    "wgen9500tfc": {
      name: "Westinghouse WGen9500TFc — Tri-Fuel Generator",
      short: "WGen9500TFc",
      price: 1149, priceDisplay: "$1,149.00",
      rating: "4.8 stars from 48,226 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 9500, gasPeakW: 12500,
      propaneRunningW: 8500, propanePeakW: 11200,
      runtime: "Up to 12 hours at 25% load on gas",
      noiseDba: 74, weightLb: 215,
      specs: "12,500 peak / 9,500 running watts on gas · 11,200 / 8,500 on propane · 9,500 / 7,500 on natural gas · tri-fuel · remote electric start · CO sensor · 74 dBA · 215 lb · transfer-switch ready",
      link: "https://walmrt.us/4AOJ5G5",
      reviewUrl: "/reviews/westinghouse-wgen9500tfc/"
    },
    "delta3": {
      name: "EcoFlow DELTA 3 — Portable Power Station",
      short: "DELTA 3",
      price: 629, priceDisplay: "$629.00",
      rating: "4.4 stars from 319 ratings",
      stock: "In stock", inStock: true,
      continuousW: 1800, surgeW: 3600, batteryWh: 1024,
      runtime: null,
      noiseDba: 0, weightLb: 27.6,
      specs: "1,024 Wh LiFePO4 battery · 1,800W continuous / 3,600W surge · 500W solar input · 27.6 lb · extra-battery expansion to 5 kWh · 4,000 cycles to 80%",
      link: "https://walmrt.us/3Ycv3zf",
      reviewUrl: "/reviews/ecoflow-delta-3/"
    },
    "anker-solix-c800x": {
      name: "Anker SOLIX C800X — Portable Power Station",
      short: "C800X",
      price: 599.99, priceDisplay: "$599.99 (listed price only — out of stock at Walmart since Dec 18, 2026; was-price $708.88 on Dec 19, 2026)",
      rating: "4.5 stars from 15 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 1200, surgeW: 1600, batteryWh: 768,
      runtime: null,
      noiseDba: 0, weightLb: 23.1,
      specs: "768 Wh LiFePO4 battery · 1,200W continuous / 1,600W surge · 300W solar input · 23.1 lb · 10 outlets · retractable camping light · 58-minute recharge",
      link: "https://walmrt.us/4tIxSnD",
      reviewUrl: "/reviews/anker-solix-c800x/"
    },
    "mr-heater-mhvbf30lpt": {
      name: "Mr. Heater MHVFBF30LPT — 30,000 BTU Blue Flame Propane Heater",
      short: "MHVFBF30LPT",
      type: "heater",
      price: 269.99, priceDisplay: "$269.99",
      rating: "4.4 stars from 1,070 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "30,000 BTU blue-flame (convection) propane vent-free wall heater · heats up to 1,000 sq ft (some listings say 750 — plan for 750) · no electricity required — keeps heating when the power is out · thermostat · battery ignition · ODS shutoff",
      link: "https://walmrt.us/4jt10vy",
      reviewUrl: "/reviews/mr-heater-30000-btu-blue-flame-propane-heater/"
    },
    "mr-heater-mhvbf20lpt": {
      name: "Mr. Heater MHVFBF20LPT — 20,000 BTU Blue Flame Propane Heater",
      short: "MHVFBF20LPT",
      type: "heater",
      price: 179.99, priceDisplay: "$179.99",
      rating: "4.5 stars from 140 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "20,000 BTU blue-flame (convection) propane vent-free wall heater · heats up to 700 sq ft (manual says ~500 as supplemental heat — plan for 500) · no electricity required — keeps heating when the power is out · thermostat · battery ignition · ODS shutoff",
      link: "https://walmrt.us/4tI9Itb",
      reviewUrl: "/reviews/mr-heater-20000-btu-blue-flame-propane-heater/"
    },
    "champion-201324": {
      name: "Champion 201324 — Wireless Remote Start Inverter Generator",
      short: "201324",
      price: 969, priceDisplay: "$969",
      rating: "4.8 stars from 212 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3500, gasPeakW: 4500,
      propaneRunningW: null, propanePeakW: null,
      runtime: "14 hours at 25% load",
      noiseDba: 61, weightLb: 100.6,
      specs: "4,500 peak / 3,500 running watts · gasoline only · wireless remote start · 61 dBA · CO Shield · RV-ready",
      link: "https://walmrt.us/4tUh64X",
      reviewUrl: "/reviews/champion-201324/"
    },
    "dyna-glo-30000-btu-propane-infrared-wall-heater": {
      name: "Dyna-Glo 30,000 BTU Liquid Propane Infrared Wall Heater",
      short: "Dyna-Glo 30K LP IR",
      type: "heater",
      price: 240.00, priceDisplay: "$240.00",
      rating: "4.4 stars from 260 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "30,000 BTU liquid propane infrared (radiant) vent-free wall heater · heats up to 1,000 sq ft · no electricity required — keeps heating when the power is out · manual control · 260-review figure is a family figure shared with the natural gas variant",
      link: "https://walmrt.us/4fjpvZJ",
      reviewUrl: "/reviews/dyna-glo-30000-btu-propane-infrared-wall-heater/"
    },
    "comfort-glow-cgp150": {
      name: "Comfort Glow CGP150 — 10,000 BTU Blue Flame Propane Wall Heater",
      short: "CGP150",
      type: "heater",
      price: 138, priceDisplay: "$138.00",
      rating: "4.6 stars from 16 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "10,000 BTU blue-flame (convection) propane vent-free wall heater · heats up to 400 sq ft · no electricity required — keeps heating when the power is out",
      link: "https://walmrt.us/4l0umCM",
      reviewUrl: "/reviews/comfort-glow-cgp150/"
    },
    "a-ipower-gxs7600ird": {
      name: "A-iPower GXS7600iRD — Dual-Fuel Inverter Generator",
      short: "GXS7600iRD",
      price: 1499.99, priceDisplay: "$1,499.99 (Dec 21, 2026, up $170.00 — CR 'Don't Buy' alert still stands)",
      rating: "3.9 stars from 8 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 6100, gasPeakW: 7600,
      propaneRunningW: 5500, propanePeakW: 6900,
      runtime: "10 hours",
      noiseDba: 68, weightLb: 131,
      specs: "7,600 peak / 6,100 running watts on gas · 6,900 peak / 5,500 running on propane · remote start · CO sensor · 68 dB · 131 lb · 10 hr runtime — CR 'Don't Buy' safety alert: CO shutoff failed in testing",
      link: "https://walmrt.us/4A7UZtd",
      reviewUrl: "/reviews/a-ipower-gxs7600ird/"
    },
    "westinghouse-wgen7500c": {
      name: "Westinghouse WGen7500c — Gas Generator",
      short: "WGen7500c",
      price: 849, priceDisplay: "$849.00",
      rating: "4.8 stars from 6,478 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 7500, gasPeakW: 9500,
      propaneRunningW: null, propanePeakW: null,
      runtime: "11 hours",
      noiseDba: 72, weightLb: 197.1,
      specs: "9,500 peak / 7,500 running watts · gasoline only · 120/240V with L14-30R transfer-switch outlet · CO sensor · remote + push-button + recoil start · 72 dB · 197.1 lb · 11 hr runtime",
      link: "https://walmrt.us/4u69Hjj",
      reviewUrl: "/reviews/westinghouse-wgen7500c/"
    },
    "westinghouse-igen2550dfc": {
      name: "Westinghouse iGen2550DFc — Dual-Fuel Inverter Generator",
      short: "iGen2550DFc",
      price: 529, priceDisplay: "$529.00",
      rating: "4.7 stars from 3,946 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 1900, gasPeakW: 2550,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: 52, weightLb: 43.2,
      specs: "2,550 peak / 1,900 running watts · dual fuel · CO sensor · 52 dBA · 43.2 lb",
      link: "https://walmrt.us/49cGZn2",
      reviewUrl: "/reviews/westinghouse-igen2550dfc/"
    },
    "jackery-e300new": {
      name: "Jackery E300New — Portable Power Station",
      short: "E300New",
      price: 289, priceDisplay: "$289.00",
      rating: "4.4 stars from 118 ratings",
      stock: "In stock", inStock: true,
      continuousW: 300, surgeW: 600, batteryWh: 290,
      runtime: null,
      noiseDba: 0, weightLb: 7.1,
      specs: "290Wh LiFePO4 battery (listing; Jackery lists 292Wh) · 300W continuous / 600W surge · 100W USB-C · 4,000 cycles to 70%+ · 7.1 lb",
      link: "https://walmrt.us/4Avsaba",
      reviewUrl: "/reviews/jackery-e300new/"
    },
    "ecoflow-river-2": {
      name: "EcoFlow RIVER 2 — Portable Power Station",
      short: "RIVER 2",
      price: 189, priceDisplay: "$189.00 (listed price only — out of stock at Walmart as of Dec 19, 2026)",
      rating: "4.5 stars from 354 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: null, surgeW: 600, batteryWh: 240,
      runtime: null,
      noiseDba: 0, weightLb: 7.7,
      specs: "240Wh LiFePO4 battery (listing; EcoFlow lists 256Wh) · 600W surge output · 1-hour fast recharge · 3,000 cycles · 7.7 lb",
      link: "https://walmrt.us/4jJkET2",
      reviewUrl: "/reviews/ecoflow-river-2/"
    },
    "procom-mn180hpa-b": {
      name: "ProCom MN180HPA-B — 18,000 BTU Natural Gas Infrared Heater",
      short: "MN180HPA-B",
      type: "heater",
      price: 169.99, priceDisplay: "$169.99",
      rating: "4.3 stars from 106 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "18,000 BTU natural-gas vent-free infrared plaque heater · heats up to 900 sq ft · manual control · base feet included · no electricity required — keeps heating when the power is out",
      link: "https://walmrt.us/4k5cFRu",
      reviewUrl: "/reviews/procom-mn180hpa-b/"
    },
    "audew-8kw-diesel-air-heater": {
      name: "Audew 8kW Diesel Air Heater",
      short: "Audew 8kW",
      type: "heater",
      price: 209.99, priceDisplay: "$209.99 (was $229.99)",
      rating: "4.1 stars from 120 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "8kW all-in-one diesel air heater · 12V DC + 110V AC · app control · altitude mode · remote control — needs 12V power and exhaust routing indoors; pictured unit carries Hcalory markings, not Audew branding",
      link: "https://walmrt.us/4tJewP8",
      reviewUrl: "/reviews/audew-8kw-diesel-air-heater/"
    },
    "genmax-gm6000ied": {
      name: "Genmax GM6000iED — Dual-Fuel Inverter Generator",
      short: "GM6000iED",
      price: 1182.40, priceDisplay: "$1,182.40",
      rating: "No ratings yet",
      stock: "In stock", inStock: true,
      gasRunningW: 5250, gasPeakW: 6000,
      propaneRunningW: 4750, propanePeakW: 5500,
      runtime: "8.5 hours",
      noiseDba: 62, weightLb: 117.9,
      specs: "6,000 peak / 5,250 running watts on gas · 5,500 / 4,750 on propane · 224cc · 3.6 gal tank · 8.5 hr runtime · 62 dBA · remote + push-button start · CO sensor · 117.9 lb · 120/240V",
      link: "https://walmrt.us/4tPfYj6",
      reviewUrl: "/reviews/genmax-gm6000ied/"
    },
    "genmax-gm7250iedc": {
      name: "Genmax GM7250iEDC — Dual-Fuel Inverter Generator",
      short: "GM7250iEDC",
      price: 1299, priceDisplay: "$1,299.00",
      rating: "No ratings yet",
      stock: "Out of stock", inStock: false,
      gasRunningW: 6000, gasPeakW: 7250,
      propaneRunningW: 5500, propanePeakW: 6000,
      runtime: null, // no runtime figure verified on the listing — never invent one,
      noiseDba: 62, weightLb: 114.6,
      specs: "7,250 peak / 6,000 running watts on gas · 6,000 / 5,500 on propane · 312cc · 62 dB · ATS port · remote + push-button + pull-cord start · CO shut-off · 114.6 lb · 120/240V",
      link: "https://walmrt.us/4jsTHnI",
      reviewUrl: "/reviews/genmax-gm7250iedc/"
    },
    "westinghouse-ecogen10000": {
      name: "Westinghouse ecoGen10000 — Inverter Generator",
      short: "ecoGen10000",
      price: 1149, priceDisplay: "$1,149.00",
      rating: "4.7 stars from 609 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 7600, gasPeakW: 10000,
      propaneRunningW: null, // gas-only — no propane option, propanePeakW: null, // gas-only — no propane option,
      runtime: "12 hours",
      noiseDba: 79, weightLb: 147.7,
      specs: "10,000 peak / 7,600 running watts · gasoline only · 120/240V with 14-50R 50A + L14-30R 30A outlets · CO sensor · remote + push-button + recoil start · 79 dB · 147.7 lb · 12 hr runtime",
      link: "https://walmrt.us/3WjEw7t",
      reviewUrl: "/reviews/westinghouse-ecogen10000/"
    },
    "firman-p03628": {
      name: "FIRMAN P03628 — Gas Generator",
      short: "P03628",
      price: 801.15, priceDisplay: "$801.15",
      rating: "5.0 stars from 10 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3650, gasPeakW: 4550,
      propaneRunningW: null, // gas-only — no propane option, propanePeakW: null, // gas-only — no propane option,
      runtime: "14 hours",
      noiseDba: null, // no operating-noise figure published on the listing, weightLb: 119.5,
      specs: "4,550 peak / 3,650 running watts · gasoline only · 120V / 30A · 14 hr runtime · remote start · CO Alert · 119.5 lb",
      link: "https://walmrt.us/4Aj96My",
      reviewUrl: "/reviews/firman-p03628/"
    },
    "champion-201223": {
      name: "Champion 201223 — Tri-Fuel Generator",
      short: "201223",
      price: 749, priceDisplay: "$749.00",
      rating: "4.8 stars from 217 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 4000, gasPeakW: 5000,
      propaneRunningW: 3600, propanePeakW: 4500,
      runtime: "14 hours",
      noiseDba: null, // no operating-noise figure published on the listing, weightLb: 135,
      specs: "5,000 peak / 4,000 running watts on gas · 4,500 / 3,600 on propane · 4,050 / 3,240 on natural gas · 25-ft NG hose included · CO Shield · electric + recoil start · 135 lb · 14 hr runtime",
      link: "https://walmrt.us/4jMgf1z",
      reviewUrl: "/reviews/champion-201223/"
    },
    "abok-ark2000": {
      name: "ABOK Ark2000 — 400W Solar Kit",
      short: "Ark2000",
      price: 1099, priceDisplay: "$1,099.00",
      rating: "4.8 stars from 411 ratings",
      stock: "In stock", inStock: true,
      continuousW: 2000, surgeW: 4000, batteryWh: 1536,
      runtime: null,
      noiseDba: 0, weightLb: 39.7,
      specs: "1,536Wh LiFePO4 battery (expandable to 4,608Wh) · 2,000W continuous / 4,000W surge · 1,200W max solar input · 2x 200W panels included · 80-min AC recharge · 39.7 lb",
      link: "https://walmrt.us/4k5Z6Aj",
      reviewUrl: "/reviews/abok-ark2000/"
    },
    "solarplay-q2501-2-pack": {
      name: "SolarPlay Q2501 2-Pack — Portable Power Station",
      short: "Q2501 2-Pack",
      price: 799.00, priceDisplay: "$799.00",
      rating: "4.2 stars from 178 ratings",
      stock: "In stock", inStock: true,
      continuousW: 2400, surgeW: 4800, batteryWh: 2160,
      runtime: null,
      noiseDba: 0, weightLb: 60.9,
      specs: "2,160Wh LiFePO4 per station (2-pack) · 2,400W continuous / 4,800W surge · 3,500+ cycles · 60.9 lb for the 2-pack · +$135 seller shipping",
      link: "https://walmrt.us/4tQSc6m",
      reviewUrl: "/reviews/solarplay-q2501-2-pack/"
    },
    "durostar-ds13000mxt": {
      name: "DuroStar DS13000MXT — Tri-Fuel Generator",
      short: "DS13000MXT",
      price: 999, priceDisplay: "$999.00",
      rating: "4.60 stars from 47 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 10500, gasPeakW: 13000,
      propaneRunningW: 10000, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: 255,
      specs: "13,000 peak / 10,500 running watts on gas · 10,000 running on propane · 9,000 running on natural gas · 500cc · 120/240V with 50A outlet · electric + remote + recoil start · CO Alert · 255 lb",
      link: "https://walmrt.us/4jOUbDH",
      reviewUrl: "/reviews/durostar-ds13000mxt/"
    },
    "cummins-onan-p9500df": {
      name: "Cummins Onan P9500df — Dual-Fuel Generator",
      short: "P9500df",
      price: 1272.00, priceDisplay: "$1,272.00",
      rating: "No ratings yet",
      stock: "In stock", inStock: true,
      gasRunningW: 7500, gasPeakW: 9500,
      propaneRunningW: null, propanePeakW: null,
      runtime: "16 hours at 25% load on gas",
      noiseDba: null, weightLb: 202,
      specs: "9,500 peak / 7,500 running watts on gas · dual fuel (gas/propane) · 420cc · 6.6 gal tank · 16 hr runtime at 25% load on gas · remote start to 99 ft · 202 lb · 49-state (not CA)",
      link: "https://walmrt.us/49b9u4H",
      reviewUrl: "/reviews/cummins-onan-p9500df/"
    },
    "armor-power-ap7500edi": {
      name: "Armor Power AP7500EDi — Dual-Fuel Inverter Generator",
      short: "AP7500EDi",
      price: 1099, priceDisplay: "$1,099.00",
      rating: "4.91 stars from 22 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 5800, gasPeakW: 7500,
      propaneRunningW: 5200, propanePeakW: 6900,
      runtime: "7 hours at 1/4 load",
      noiseDba: 67, weightLb: 98,
      specs: "7,500 peak / 5,800 running watts on gas · 6,900 / 5,200 on propane · 230cc · 120/240V 30A twist-lock · parallel capable · 67 dBA at 1/4 load · remote start · CO shutoff · 98 lb",
      link: "https://walmrt.us/4BlWhlo",
      reviewUrl: "/reviews/armor-power-ap7500edi/"
    },
    "ecoflow-smart-generator-3000": {
      name: "EcoFlow Smart Generator 3000 — Dual-Fuel Smart Generator",
      short: "Smart Generator 3000",
      price: 689, priceDisplay: "$689.00 listed (was $799.00) — out of stock Dec 21, 2026",
      rating: "4.4 stars from 30 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 2000, gasPeakW: 3000,
      propaneRunningW: 1800, propanePeakW: null,
      runtime: "9 hours at 25% load",
      noiseDba: 69, weightLb: 48,
      specs: "2,000W rated on gas / 1,800W on LPG (3,000W is the X-Boost peak, not continuous) · 4L tank · up to 9 hr at 25% load · auto start/stop syncs with DELTA 3 Plus · app monitoring · 69 dB at 23 ft · 120V/25A · 48 lb",
      link: null, // Dec 21, 2026: out of stock — tracked buy link removed
      reviewUrl: "/reviews/ecoflow-smart-generator-3000/"
    },
    "pulsar-pg7750bco": {
      name: "Pulsar PG7750BCO — Dual-Fuel Generator",
      short: "PG7750BCO",
      price: 887, priceDisplay: "$887.00",
      rating: "4.8 stars from 5 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 6250, gasPeakW: 7750,
      propaneRunningW: 6000, propanePeakW: 7500,
      runtime: "9.5 hours at half load",
      noiseDba: null, weightLb: null,
      specs: "7,750 peak / 6,250 running watts on gas · 7,500 / 6,000 on propane · 420cc · 6.6 gal tank · 9.5 hr at half load · electric start · CO Sentry · +$49.97 freight ($936.97 delivered)",
      link: "https://walmrt.us/4AHk67t",
      reviewUrl: "/reviews/pulsar-pg7750bco/"
    },
    "bluetti-elite-200-mini": {
      name: "BLUETTI Elite 200 mini — Portable Power Station",
      short: "Elite 200 mini",
      price: 849, priceDisplay: "$849.00 listed — out of stock (Dec 21, 2026; $899.00 was the last live price)",
      rating: "No ratings yet",
      stock: "Out of stock", inStock: false,
      continuousW: 1500, surgeW: 3000, batteryWh: 2009.6,
      runtime: null,
      noiseDba: 0, weightLb: 41.45,
      specs: "2,009.6Wh LiFePO4 battery · 1,500W continuous / 3,000W peak · 1,000W solar input · 6,000+ cycles · 41.45 lb",
      link: "https://walmrt.us/4BlVvou",
      reviewUrl: "/reviews/bluetti-elite-200-mini/"
    },
    "jackery-homepower-2000-plus-v2": {
      name: "Jackery HomePower 2000 Plus v2 — Portable Power Station",
      short: "HomePower 2000 Plus v2",
      price: 1199, priceDisplay: "$1,199.00",
      rating: "5.0 stars from 1 rating",
      stock: "Out of stock", inStock: false,
      continuousW: 2400, surgeW: 4800, batteryWh: 2038,
      runtime: null,
      noiseDba: 0, weightLb: 40.57,
      specs: "2,038Wh LiFePO4 battery (expandable to 12kWh) · 2,400W continuous / 4,800W surge · 140W USB-C · 40.57 lb",
      link: "https://walmrt.us/4D2Gxph",
      reviewUrl: "/reviews/jackery-homepower-2000-plus-v2/"
    },
    "duromax-xp11000ih": {
      name: "DuroMax XP11000iH — Dual-Fuel Inverter Generator",
      short: "XP11000iH",
      price: 2599, priceDisplay: "$2,599.00",
      rating: "4.7 stars from 185 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 9000, gasPeakW: 11000,
      propaneRunningW: 8550, propanePeakW: 10450,
      runtime: null,
      noiseDba: 61, weightLb: null,
      specs: "11,000 peak / 9,000 running watts on gas · 10,450 / 8,550 on propane · 459cc · 61 dB at 25% load · 50A + 30A outlets · CO Alert · not CARB / not 50-state",
      link: "https://walmrt.us/4tVgV9p",
      reviewUrl: "/reviews/duromax-xp11000ih/"
    },
    "aivolt-8000w-dual-fuel-inverter": {
      name: "AIVOLT 8000W — Dual-Fuel Inverter Generator",
      short: "AIVOLT 8000W",
      price: 1299.99, priceDisplay: "$1,299.99 (back down from a one-day $1,499.99 spike, but still $200 above its Dec 16 price with unresolved spec conflicts; see the review before buying)",
      rating: "5.0 stars from 1 rating",
      stock: "In stock", inStock: true,
      gasRunningW: 6100, gasPeakW: 8000,
      propaneRunningW: 5500, propanePeakW: 7200,
      runtime: "over 10 hours at 25% load (Eco Mode, maker claim)",
      noiseDba: 62, weightLb: 129,
      specs: "8,000 peak / 6,100 running watts on gas · 7,200 / 5,500 on propane · 322cc · 62 dBA claimed · Eco Mode · 129 lb",
      link: "https://walmrt.us/4AoVSOn",
      reviewUrl: "/reviews/aivolt-8000w-dual-fuel-inverter/"
    },
    "generac-gp2500i": {
      name: "Generac GP2500i — Inverter Generator",
      short: "GP2500i",
      price: 663.89, priceDisplay: "$663.89",
      rating: "4.4 stars from 569 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 2200, gasPeakW: 2500,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: 48,
      specs: "2,500 peak / 2,200 running watts, gasoline-only · 98cc · COsense · CARB compliant · 48 lb",
      link: "https://walmrt.us/4AnSDXk",
      reviewUrl: "/reviews/generac-gp2500i/"
    },
    "jackery-homepower-3600-plus": {
      name: "Jackery HomePower 3600 Plus — Portable Power Station",
      short: "HomePower 3600 Plus",
      price: 1899, priceDisplay: "$1,899.00 listed — out of stock (Dec 23, 2026)",
      rating: "5.0 stars from 4 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 3600, surgeW: null, batteryWh: 3574,
      runtime: null,
      noiseDba: 0, weightLb: null,
      specs: "3,574Wh LiFePO4 battery (expandable to 21kWh) · 3,600W continuous output · 2-hour hybrid AC+DC recharge claim",
      link: "https://walmrt.us/49TZv3O",
      reviewUrl: "/reviews/jackery-homepower-3600-plus/"
    },
    "ecoflow-titan-5000-classic": {
      name: "EcoFlow TITAN 5000 Classic — Whole-Home Backup Power Station",
      short: "TITAN 5000 Classic",
      price: 2399, priceDisplay: "$2,399.00",
      rating: "5.0 stars from 2 ratings",
      stock: "In stock", inStock: true,
      continuousW: 4000, surgeW: null, batteryWh: 5017.6,
      runtime: null,
      noiseDba: 0, weightLb: null,
      specs: "5,017.6Wh LFP battery (expandable 5-30kWh) · 4,000W output on 120V only · 3,200W solar input · 10-circuit backup support",
      link: "https://walmrt.us/4jBy9W4",
      reviewUrl: "/reviews/ecoflow-titan-5000-classic/"
    },
    "dji-power-2000": {
      name: "DJI Power 2000 — Portable Power Station",
      short: "DJI Power 2000",
      price: 759, priceDisplay: "$759.00",
      rating: "No ratings yet",
      stock: "In stock", inStock: true,
      continuousW: 3000, surgeW: null, batteryWh: 2048,
      runtime: null,
      noiseDba: 0, weightLb: null,
      specs: "2,048Wh LFP battery · 3,000W continuous output · four AC outlets · four USB-C + four USB-A ports",
      link: "https://walmrt.us/4lQQrns",
      reviewUrl: "/reviews/dji-power-2000/"
    },
    "westinghouse-wgen20000c": {
      name: "Westinghouse WGen20000c — Home Backup Generator",
      short: "WGen20000c",
      price: 3799, priceDisplay: "$3,799.00",
      rating: "4.7 stars from 2,496 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 20000, gasPeakW: 28000,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: 74, weightLb: null,
      specs: "28,000 peak / 20,000 running watts, gasoline-only · 999cc V-Twin · 74 dB · 50A 14-50R + 30A L14-30R outlets · remote electric start · not CARB",
      link: "https://walmrt.us/4BAFZp8",
      reviewUrl: "/reviews/westinghouse-wgen20000c/"
    },
    "champion-201281-7500w-dual-fuel": {
      name: "Champion 201281 — 7,500W Dual-Fuel Generator",
      short: "Champion 201281",
      price: 1099, priceDisplay: "Last $1,099.00 (Dec 18, 2026) — out of stock Dec 19, 2026, no price shown",
      rating: "4.8 stars from 98 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 7500, gasPeakW: 9375,
      propaneRunningW: null, propanePeakW: null,
      runtime: "10 h per listing specs (load basis not stated)",
      noiseDba: 74, weightLb: 205,
      specs: "9,375 peak / 7,500 running watts on gas · dual fuel (propane watts not in verified specs) · CO Shield · electric start · 74 dB · 205 lb · not CARB",
      link: "https://walmrt.us/4gq3FnF",
      reviewUrl: "/reviews/champion-201281-7500w-dual-fuel/"
    },
    "durostar-ds13000mx": {
      name: "DuroStar DS13000MX — Dual-Fuel Generator",
      short: "DS13000MX",
      price: 899, priceDisplay: "$899.00",
      rating: "4.6 stars from 108 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 10500, gasPeakW: 13000,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "13,000 peak / 10,500 running watts · dual fuel (propane watts not in verified specs) · 500cc · electric start · CO Alert",
      link: "https://walmrt.us/4tSEekt",
      reviewUrl: "/reviews/durostar-ds13000mx/"
    },
    "pulsar-gl760bn": {
      name: "Pulsar GL760BN — Dual-Fuel Inverter Generator",
      short: "GL760BN",
      price: 1199.99, priceDisplay: "$1,199.99",
      rating: "4.4 stars from 319 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 5800, gasPeakW: 7600,
      propaneRunningW: 5200, propanePeakW: 6800,
      runtime: "5.4 hr per listing specs (load not stated)",
      noiseDba: 65, weightLb: 92.6,
      specs: "7,600 peak / 5,800 running watts on gas · 6,800 / 5,200 on propane · 224cc inverter · 65 dB · pull-cord start · 92.6 lb",
      link: "https://walmrt.us/4jD2hAi",
      reviewUrl: "/reviews/pulsar-gl760bn/"
    },
    "champion-8000w-wireless-remote-start": {
      name: "Champion 201506 — 8,000W Wireless Remote Start Generator",
      short: "Champion 201506",
      price: 1199.99, priceDisplay: "Last $1,199.99 (Dec 18, 2026) — out of stock Dec 19, 2026, no price shown",
      rating: "4.9 stars from 83 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 8000, gasPeakW: 10000,
      propaneRunningW: null, propanePeakW: null,
      runtime: "10 h per listing specs",
      noiseDba: 74, weightLb: 203.9,
      specs: "10,000 peak / 8,000 running watts, gasoline-only · wireless remote start to 80 ft · CO Shield · 74 dB · 203.9 lb · not CARB",
      link: "https://walmrt.us/4CVcq2Z",
      reviewUrl: "/reviews/champion-8000w-wireless-remote-start/"
    },
    "westinghouse-igen4000-remote-start": {
      name: "Westinghouse iGen4000c — Remote Start Inverter Generator",
      short: "iGen4000c",
      price: 749, priceDisplay: "$749.00",
      rating: "4.8 stars from 876 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3300, gasPeakW: 4000,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: 61.7,
      specs: "4,000 peak / 3,300 running watts, gasoline-only inverter · remote + push-button electric start · TT-30R RV outlet · CO sensor · 61.7 lb · not CARB",
      link: "https://walmrt.us/4tRNZiE",
      reviewUrl: "/reviews/westinghouse-igen4000-remote-start/"
    },
    "firman-p08008": {
      name: "Firman P08008 \u2014 Remote Start Generator",
      short: "Firman P08008",
      price: 1543.87, priceDisplay: "$1,543.87",
      rating: "5.0 stars from 30 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 8000, gasPeakW: 10000,
      propaneRunningW: null, propanePeakW: null,
      runtime: "12 h claim in listing specs; load basis unverified",
      noiseDba: null, weightLb: null,
      specs: "10,000 starting / 8,000 running watts, gasoline-only \u00b7 remote + push-button start \u00b7 120/240V \u00b7 CO Alert \u00b7 wheel kit \u00b7 CARB-compliant per listing",
      link: "https://walmrt.us/4fAoPPJ",
      reviewUrl: "/reviews/firman-p08008/"
    },
    "jackery-e2000ac": {
      name: "Jackery E2000AC \u2014 Portable Power Station",
      short: "Jackery E2000AC",
      price: 849, priceDisplay: "$849.00",
      rating: "4.8 stars from 211 ratings",
      stock: "Out of stock", inStock: false,
      continuousW: 2200, surgeW: 4400, batteryWh: 2032,
      runtime: null,
      noiseDba: 0, weightLb: 39.5,
      specs: "2032Wh LiFePO4 battery (Walmart SKU figure) \u00b7 2,200W AC output per title/description (specs say 2,030W) \u00b7 4,400W surge \u00b7 100W USB-C PD \u00b7 39.5 lb",
      link: "https://walmrt.us/4CXWlJE",
      reviewUrl: "/reviews/jackery-e2000ac/"
    },
    "powersmart-4800w-inverter-generator": {
      name: "PowerSmart PS5045 \u2014 4800W Inverter Generator",
      short: "PowerSmart PS5045",
      price: 599.99, priceDisplay: "$599.99",
      rating: "4.4 stars from 246 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3800, gasPeakW: 4800,
      propaneRunningW: null, propanePeakW: null,
      runtime: "10 h at 50% load; 13.6 h at 25% load (listing figures)",
      noiseDba: 67, weightLb: 89,
      specs: "4,800 peak / 3,800 running watts, gasoline inverter \u00b7 223cc \u00b7 67 dB \u00b7 electric start + recoil \u00b7 89 lb \u00b7 parallel-ready \u00b7 not CARB",
      link: "https://walmrt.us/4tVNPqH",
      reviewUrl: "/reviews/powersmart-4800w-inverter-generator/"
    },
    "champion-2500w-dual-fuel-inverter": {
      name: "Champion 201323 \u2014 2500W Dual-Fuel Inverter Generator",
      short: "Champion 201323",
      price: 706.36, priceDisplay: "$706.36",
      rating: "4.7 stars from 173 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 1850, gasPeakW: 2500,
      propaneRunningW: 1665, propanePeakW: null,
      runtime: null,
      noiseDba: 53, weightLb: null,
      specs: "2,500 starting / 1,850 running watts on gas \u00b7 1,665 running watts on propane \u00b7 53 dBA at 23 ft \u00b7 CO Shield \u00b7 recoil EZ Start \u00b7 parallel-ready",
      link: "https://walmrt.us/3XBagW8",
      reviewUrl: "/reviews/champion-2500w-dual-fuel-inverter/"
    },
    "generac-gp2200i": {
      name: "Generac GP2200i (7117) \u2014 Inverter Generator",
      short: "Generac GP2200i",
      price: 569.9, priceDisplay: "$569.90",
      rating: "4.3 stars from 588 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 1700, gasPeakW: 2200,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: 46.6,
      specs: "2,200 max / 1,700 running watts, gasoline inverter \u00b7 TruePower \u00b7 economy mode \u00b7 USB \u00b7 parallel-ready \u00b7 46.6 lb \u00b7 CARB compliant",
      link: "https://walmrt.us/49kt6Du",
      reviewUrl: "/reviews/generac-gp2200i/"
    },
    "kingchii-4500w-inverter-generator": {
      name: "KingChii 4500W \u2014 Inverter Generator",
      short: "KingChii 4500W",
      price: 308.99, priceDisplay: "$308.99",
      rating: "4.3 stars from 299 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3600, gasPeakW: 4500,
      propaneRunningW: null, propanePeakW: null,
      runtime: "8 h at 25% load, ECO mode (listing rating)",
      noiseDba: 66, weightLb: 61.73,
      specs: "4,500 peak / 3,600 running watts, gasoline inverter \u00b7 66 dBA at 23 ft \u00b7 30A RV outlet \u00b7 CO sensor \u00b7 pull start \u00b7 61.73 lb \u00b7 not CARB",
      link: "https://walmrt.us/4jP08jM",
      reviewUrl: "/reviews/kingchii-4500w-inverter-generator/"
    },
    "duromax-xp16000iht": {
      name: "DuroMax XP16000iHT \u2014 Tri-Fuel Inverter Generator",
      short: "DuroMax XP16000iHT",
      price: 5299, priceDisplay: "$5,299.00",
      rating: "4.9 stars from 104 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: null, gasPeakW: 16000,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "16,000 peak watts verified in listing specs, tri-fuel inverter \u00b7 running watts unverified in spec table (photo graphic claims 13,000 W gasoline) \u00b7 CO shut-off \u00b7 noise and weight unverified",
      link: "https://walmrt.us/4kgNECT",
      reviewUrl: "/reviews/duromax-xp16000iht/"
    },
    "pulsar-gs95tisco": {
      name: "Pulsar GS95TiSCO \u2014 Tri-Fuel Inverter Generator",
      short: "Pulsar GS95TiSCO",
      price: 1995, priceDisplay: "$1,995.00",
      rating: "5.0 stars from 4 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 7600, gasPeakW: 9500,
      propaneRunningW: null, propanePeakW: null,
      runtime: "3 h claim in listing specs; load basis unverified",
      noiseDba: 62, weightLb: 243,
      specs: "9,500 peak / 7,600 rated watts on gasoline, tri-fuel inverter \u00b7 remote + electric start \u00b7 CO Sentry \u00b7 62 dB \u00b7 243 lb \u00b7 propane/natural-gas watts conflict in listing graphics",
      link: "https://walmrt.us/3XJGQ8b",
      reviewUrl: "/reviews/pulsar-gs95tisco/"
    },
    "tmg-gdi105": {
      name: "TMG GDI105 \u2014 Tri-Fuel Inverter Generator",
      short: "TMG GDI105",
      price: 2199, priceDisplay: "$2,199.00",
      rating: "4.86 stars from 14 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 8500, gasPeakW: 10500,
      propaneRunningW: 8000, propanePeakW: 9500,
      runtime: "8 hrs at 50% load (listing title claim)",
      noiseDba: 62, weightLb: 335,
      specs: "Manual-rated 8,500 running / 10,500 max watts on gasoline, 8,000 / 9,500 on propane, 6,800 / 8,400 on natural gas, tri-fuel inverter \u00b7 458cc \u00b7 62 dB manual figure \u00b7 keyed start \u00b7 335 lb \u00b7 not CARB \u00b7 panel/50A outlet detail unverified",
      link: "https://walmrt.us/4jOlQV1",
      reviewUrl: "/reviews/tmg-gdi105/"
    },
    "nexpow-2250w-inverter-generator": {
      name: "NEXPOW 2250W \u2014 Inverter Generator",
      short: "NEXPOW 2250W",
      price: 259.98, priceDisplay: "$259.98",
      rating: "4.2 stars from 686 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 1800, gasPeakW: 2250,
      propaneRunningW: null, propanePeakW: null,
      runtime: "10 h per listing specs; load unverified",
      noiseDba: 58, weightLb: 39,
      specs: "2,250 peak / 1,800 running watts, gasoline inverter \u00b7 58 dB \u00b7 eco mode \u00b7 parallel capable per listing \u00b7 pull-cord start \u00b7 39 lb \u00b7 not CARB \u00b7 outlet count unverified",
      link: "https://walmrt.us/3VtHKFe",
      reviewUrl: "/reviews/nexpow-2250w-inverter-generator/"
    },
    "reliance-510c": {
      name: "Reliance 510C \u2014 Pro/Tran 2 Transfer Switch",
      short: "Reliance 510C",
      type: "transfer-switch",
      price: 529, priceDisplay: "$529.00 (listed price only — out of stock at Walmart as of Dec 22, 2026, DuroMax Power again; Toolboxsupply held it the day before)",
      rating: "4.86 stars from 14 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "10-circuit indoor manual transfer switch \u00b7 50-amp \u00b7 12,500W per listing specs \u00b7 connects a portable generator to home circuits \u00b7 inlet/cord/breaker sizes unverified",
      link: "https://walmrt.us/4fAuzZR",
      reviewUrl: "/reviews/reliance-510c/"
    }    ,
    "champion-201438-tri-fuel": {
      name: "Champion 201438 — Tri-Fuel Generator",
      short: "Champion 201438",
      price: 1399, priceDisplay: "Last $1,399.00 (Dec 18, 2026) — out of stock Dec 19, 2026, no price shown",
      rating: "4.9 stars from 115 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 10000, gasPeakW: 12500,
      propaneRunningW: 9000, propanePeakW: 11250,
      runtime: "8 hrs at 50% on gasoline",
      noiseDba: 74, weightLb: 231,
      specs: "Maker-rated 10,000 running / 12,500 starting watts on gasoline, 9,000 / 11,250 on propane, 8,000 / 10,000 on natural gas, tri-fuel open frame · 500cc · electric start · CO Shield · 74 dBA at 23 ft · 231 lb · not an inverter · natural gas needs a dedicated line sized by a certified plumber",
      link: "https://walmrt.us/4gBGmr6",
      reviewUrl: "/reviews/champion-201438-tri-fuel/"
    }    ,
    "champion-201494": {
      name: "Champion 201494 — Gasoline Generator",
      short: "Champion 201494",
      price: 1130, priceDisplay: "$1,130.00",
      rating: "4.8 stars from 341 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 9200, gasPeakW: 11500,
      propaneRunningW: null, propanePeakW: null,
      runtime: "10-hr runtime claim; load unverified",
      noiseDba: 74, weightLb: 203,
      specs: "11,500 starting / 9,200 running watts, gasoline only, open frame · 459cc · electric start with Cold Start · CO Shield · 74 dB · 203 lb · 3-year limited warranty · outlet panel not manual-confirmed",
      link: "https://walmrt.us/4ATJHdx",
      reviewUrl: "/reviews/champion-201494/"
    }    ,
    "efurden-5800w-inverter-generator": {
      name: "Efurden 5800W — Open-Frame Inverter Generator",
      short: "Efurden 5800W",
      price: 399.99, priceDisplay: "$399.99",
      rating: "4.6 stars from 124 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 4400, gasPeakW: 5800,
      propaneRunningW: null, propanePeakW: null,
      runtime: "9 hrs at 50% claim",
      noiseDba: 70, weightLb: 72,
      specs: "5,800 starting / 4,400 running watts, gasoline open-frame inverter · 223cc · 30A RV outlet · ECO mode · 70 dB at 23 ft maker figure · pull cord only · 72 lb · 1-year warranty",
      link: "https://walmrt.us/4jHDyLf",
      reviewUrl: "/reviews/efurden-5800w-inverter-generator/"
    }    ,
    "efurden-4200w-inverter-generator": {
      name: "Efurden EDOG12-MM 4200W — Inverter Generator",
      short: "Efurden 4200W",
      price: 379.97, priceDisplay: "$379.97",
      rating: "4.6 stars from 118 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3200, gasPeakW: 4200,
      propaneRunningW: null, propanePeakW: null,
      runtime: "5 hrs claimed; load unstated",
      noiseDba: 60, weightLb: 45,
      specs: "3,200 running / 4,200 peak watts per the title and description (spec table says 3,300/4,300 — roster uses the lower figures), gasoline inverter · 60 dB at 23 ft maker claim · pull cord only · 45 lb · 2x120V + USB + USB-C · no CO shutdown listed · no warranty field on this listing",
      link: "https://walmrt.us/49CnaFY",
      reviewUrl: "/reviews/efurden-4200w-inverter-generator/"
    }    ,
    "westinghouse-wgen10500tfc": {
      name: "Westinghouse WGen10500TFc — Tri-Fuel Generator",
      short: "WGen10500TFc",
      price: 1249, priceDisplay: "$1,249.00 last buyable — out of stock Dec 22, 2026",
      rating: "4.8 stars from 49,102 ratings (variant-family pool)",
      stock: "Out of stock", inStock: false,
      gasRunningW: 10500, gasPeakW: 13500,
      propaneRunningW: 9500, propanePeakW: 12500,
      runtime: "9.5 hrs at 50% on gasoline (19 hrs at 25%); 7 hrs at 50% on propane",
      noiseDba: 74, weightLb: 230,
      specs: "Maker-rated 10,500 running / 13,500 starting watts on gasoline, 9,500 / 12,500 on propane, 8,500 / 10,000 on natural gas, tri-fuel open frame · 500cc · 9.5 gal · CO sensor with shutdown · 14-50R + L14-30R · bonded neutral · THD at or under 23% · 74 dBA · 230 lb · not CARB",
      link: null, // Dec 22, 2026: out of stock — tracked buy link removed
      reviewUrl: "/reviews/westinghouse-wgen10500tfc/"
    }    ,
    "westinghouse-wgen10500dfc": {
      name: "Westinghouse WGen10500DFc — Dual Fuel Generator",
      short: "WGen10500DFc",
      price: 1099, priceDisplay: "$1,099.00 last buyable — out of stock Dec 22, 2026",
      rating: "4.9 stars from 7,725 ratings",
      stock: "Out of stock", inStock: false,
      gasRunningW: 10500, gasPeakW: 13500,
      propaneRunningW: 9500, propanePeakW: 12500,
      runtime: null,
      noiseDba: 74, weightLb: 230,
      specs: "10,500 running / 13,500 starting watts on gasoline, 9,500 / 12,500 on propane, dual fuel open frame · CO sensor with shutdown · 14-50R + L14-30R · bonded neutral · THD at or under 23% · 74 dBA · 230 lb · not CARB · no natural gas mode",
      link: null, // Dec 22, 2026: out of stock — tracked buy link removed
      reviewUrl: "/reviews/westinghouse-wgen10500dfc/"
    }    ,
    "sportsman-gen4000tri": {
      name: "Sportsman GEN4000TRI — Tri-Fuel Generator",
      short: "Sportsman GEN4000TRI",
      price: 482.82, priceDisplay: "$482.82 + $38.99 shipping shown",
      rating: "4.05 stars from 19 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3500, gasPeakW: 4000,
      propaneRunningW: null, propanePeakW: null,
      runtime: "10 hrs gasoline / 12 hrs propane at 50%, claimed",
      noiseDba: null, weightLb: null,
      specs: "3,500 running / 4,000 surge watts on gasoline (Buffalo Tools); propane ~3,150W and natural gas ~2,800W by the maker's derating — arithmetic, not printed, so no propane field here · 212cc · 3.6 gal · recoil · 120V only, no 240V · noise under 69 dB at 0% load only · not CARB · 1-year warranty",
      link: "https://walmrt.us/4li3Epl",
      reviewUrl: "/reviews/sportsman-gen4000tri/"
    }    ,
    "pulsar-gx230n": {
      name: "Pulsar GX230N — Inverter Generator",
      short: "Pulsar GX230N",
      price: 299.00, priceDisplay: "$299.00 (was $379.00, Dec 24, 2026 — caution pick; seller Explorer Bear)",
      rating: "4.4 stars from 322 ratings (pools disagree)",
      stock: "In stock", inStock: true,
      gasRunningW: 1800, gasPeakW: 2300,
      propaneRunningW: null, propanePeakW: null,
      runtime: "6.5 hrs on 0.95 gal (lower of two listing figures)",
      noiseDba: 63, weightLb: 40,
      specs: "1,800 running / 2,300 peak watts, gasoline inverter · 80cc · 63 dB claimed · parallel capable · 40 lb · no manufacturer spec page — warranty, CO sensor and start type unverified",
      link: "https://walmrt.us/4lnRlYy",
      reviewUrl: "/reviews/pulsar-gx230n/"
    }    ,
    "champion-201193-transfer-switch": {
      name: "Champion 201193 — 50A Manual Transfer Switch Kit",
      short: "Champion 201193",
      type: "transfer-switch",
      price: 735.51, priceDisplay: "$735.51 (Omnihop; other sellers from $757.31)",
      rating: "4.8 stars from 72 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: null, gasPeakW: null,
      propaneRunningW: null, propanePeakW: null,
      runtime: null,
      noiseDba: null, weightLb: null,
      specs: "50A 240V manual transfer switch kit · 10 circuits · UL 1008 · prewired 59-inch cable + 12-inch conduit · weather-resistant inlet · 30-foot 14-50P cord · kit is not complete — you still need a 50A two-pole breaker matched to your panel plus NM-B wire · needs a 240V generator with a 14-50R outlet (120V-only machines can't feed it)",
      link: "https://walmrt.us/4Dax0wf",
      reviewUrl: "/reviews/champion-201193-transfer-switch/"
    }    ,
    "champion-201509": {
      name: "Champion 201509 — Enclosed Inverter Generator",
      short: "Champion 201509",
      price: 1799, priceDisplay: "$1,799.00",
      rating: "4.7 stars from 66 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 7000, gasPeakW: 8500,
      propaneRunningW: null, propanePeakW: null,
      runtime: "14 hrs at 25% load; about 7 hrs at 50% (Northern Tool)",
      noiseDba: 64, weightLb: 215,
      specs: "7,000 running / 8,500 starting watts, gasoline enclosed inverter · under 3% THD · 420cc · 5.33 gal · L14-30R 120/240V 30A + GFCI duplexes · no 50A outlet, no parallel, no remote start · neutral bonding and 240V GFCI UNVERIFIED · CO Shield · 64 dBA at 23 ft · 215 lb · not CARB per Northern",
      link: "https://walmrt.us/4DbCSp9",
      reviewUrl: "/reviews/champion-201509/"
    }    ,
    "champion-201299": {
      name: "Champion 201299 — Portable Generator",
      short: "Champion 201299",
      price: 799, priceDisplay: "$799.00",
      rating: "4.9 stars from 64 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 5500, gasPeakW: 6875,
      propaneRunningW: null, propanePeakW: null,
      runtime: "10 hrs at 50% load",
      noiseDba: 74, weightLb: 155.5,
      specs: "5,500 running / 6,875 starting watts, gasoline open frame · 389cc · 7.7 gal · recoil only · L14-30R 120/240V (23A) + GFCI duplexes · bonded neutral (manual), GFCI on 120V only · CO Shield · 74 dBA at 23 ft · 155.5 lb · CARB not verified",
      link: "https://walmrt.us/4Ddq1mm",
      reviewUrl: "/reviews/champion-201299/"
    }    ,
    "powerhorse-6075716": {
      name: "Powerhorse 6075716 — Dual Fuel Generator",
      short: "Powerhorse 6075716",
      price: 549.99, priceDisplay: "$549.99",
      rating: "4.8 stars from 144 ratings (syndicated pool)",
      stock: "In stock", inStock: true,
      gasRunningW: 3600, gasPeakW: 4500,
      propaneRunningW: null, propanePeakW: null,
      runtime: "about 10.6 hrs at 50% on gasoline (secondary)",
      noiseDba: 95, weightLb: null,
      specs: "3,600 running / 4,500 surge watts on gasoline; propane about 3,240W by secondary specs only, so no propane field here · 212cc · 3.9 gal · electric + recoil (battery inclusion unclear) · 120V only, 30A max · CO shutdown · published 95 dB, test distance unverified · weight 110-121 lb depending on source · not CARB",
      link: "https://walmrt.us/4m1xC12",
      reviewUrl: "/reviews/powerhorse-6075716/"
    }    ,
    "oupes-mega-1-lite": {
      name: "OUPES Mega 1 Lite — Portable Power Station",
      short: "OUPES Mega 1 Lite",
      price: 419.00, priceDisplay: "$419.00 (was $489)",
      rating: "4.3 stars from 180 ratings",
      stock: "In stock", inStock: true,
      continuousW: 1800, surgeW: 4500, batteryWh: 1024,
      runtime: null,
      noiseDba: 0, weightLb: 26.8,
      specs: "1,024Wh LiFePO4 · 1,800W continuous on the listing (spec pages say 2,000W — conflict named) / 4,500W surge · 1,400W AC, about 46 minutes to full · 800W solar · under 20ms UPS · not expandable · 26.8 lb",
      link: "https://walmrt.us/4BQDoaJ",
      reviewUrl: "/reviews/oupes-mega-1-lite/"
    }    ,
    "champion-201286": {
      name: "Champion 201286 — Portable Generator",
      short: "Champion 201286",
      price: 499, priceDisplay: "$499.00",
      rating: "4.8 stars from 325 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3500, gasPeakW: 4375,
      propaneRunningW: null, propanePeakW: null,
      runtime: "up to 12 hours at 50% load",
      noiseDba: 68, weightLb: null,
      specs: "3,500 running / 4,375 starting watts, gasoline open frame · 212cc · 4.7 gal · recoil only · 120V ONLY — TT-30R RV + L5-30R locking + 5-20R duplex, no 240V · CO Shield · 68 dBA at 23 ft · weight not stated on Champion's page · EPA certified, NOT CARB compliant · 3-year limited warranty",
      link: "https://walmrt.us/4BKUO8i",
      reviewUrl: "/reviews/champion-201286/"
    }    ,
    "a-ipower-gxs11300r": {
      name: "A-iPower GXS11300R — Portable Generator",
      short: "GXS11300R",
      price: 992.74, priceDisplay: "$992.74 (+ $49.97 freight)",
      rating: "4.78 stars from 18 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 9000, gasPeakW: 11300,
      propaneRunningW: null, propanePeakW: null,
      runtime: "18 hours at 25% load",
      noiseDba: 78, weightLb: 216,
      specs: "9,000 running / 11,300 starting watts, gasoline ONLY per maker PDF · brushed AVR alternator, THD listed only as \"Standard\" — not an inverter · 459cc · 9.5 gal · recoil + electric + remote fob · 14-50R 50A 120/240V + L14-30R, L5-30R, GFCI duplex · bonded neutral — electrician must resolve before house hookup · CO sensor · 78 dB · 216 lb · EPA/CARB/PGMA per maker PDF · 3-year residential warranty per maker PDF (Northern Tool says 2 years — conflict flagged)",
      link: "https://walmrt.us/4BMx4Ri",
      reviewUrl: "/reviews/a-ipower-gxs11300r/"
    }    ,
    "duromax-xp15000hx": {
      name: "DuroMax XP15000HX — Dual Fuel Portable Generator",
      short: "XP15000HX",
      price: 1899, priceDisplay: "$1,899.00",
      rating: "4.78 stars from 223 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 12000, gasPeakW: 15000,
      propaneRunningW: 11400, propanePeakW: 14250,
      runtime: "12 hours at 50% load on gas, 8.5 hours at 50% load on propane (60 lb tank minimum suggested); 17.9 hours at 25% load on gas",
      noiseDba: 78, weightLb: 345,
      specs: "15,000 peak / 12,000 running watts on gas · 14,250 peak / 11,400 running on propane · 670cc · 13.2 gal · push-button electric + remote + recoil start · 14-50R 50A 120/240V transfer-switch-ready + L14-30R, L5-30R, 10x 5-20R GFCI · CO Alert · conventional non-inverter alternator — THD figures conflict between sources (<5% vs 12-20%), so no single THD figure is claimed and sensitive electronics need a caveat · 78 dB at 50% load · 345 lb · EPA certified, NOT CARB compliant",
      link: "https://walmrt.us/4k3yS1b",
      reviewUrl: "/reviews/duromax-xp15000hx/"
    }    ,
    "champion-201297": {
      name: "Champion 201297 — Dual Fuel Portable Generator",
      short: "Champion 201297",
      price: 649, priceDisplay: "$649.00",
      rating: "4.69 stars from 13 ratings",
      stock: "In stock", inStock: true,
      gasRunningW: 3500, gasPeakW: 4375,
      propaneRunningW: 3150, propanePeakW: 3950,
      runtime: "up to 14 hours at 50% load on gas, 10.5 hours at 50% load on propane (20 lb tank)",
      noiseDba: 68, weightLb: 126,
      specs: "4,375 peak / 3,500 running watts on gas · 3,950 peak / 3,150 running on propane · 224cc · 4.7 gal · wireless remote start (up to 80 ft) + push-button electric start · 120V ONLY — TT-30R RV + L5-30R locking + 5-20R duplex, no 240V · CO Shield · 68 dBA at 23 ft · 126 lb per secondary spec records · EPA certified · 3-year limited warranty",
      link: "https://walmrt.us/4kuxbep",
      reviewUrl: "/reviews/champion-201297/"
    }
  };

  // Job estimates — the same estimates the matcher uses (functions/api/
  // match.js). Labelled as estimates on the page, never as metered loads.
  var JOBS = {
    small: {
      label: "Small loads — phones, laptop, a few lights",
      watts: 1500,
      loads: ["Phones", "Laptop", "A few lights"]
    },
    essentials: {
      label: "Outage essentials — fridge, lights, furnace fan, phones",
      watts: 3300,
      loads: ["Fridge", "Lights", "Furnace fan", "Phones"]
    },
    whole: {
      label: "Whole house — well pump, AC, everything at once",
      watts: 9500,
      loads: ["Well pump", "Air conditioning", "Fridge", "Lights", "Everything at once"]
    }
  };

  var BUDGETS = {
    under500: { label: "Under $500", max: 500 },
    around1000: { label: "Around $1,000", max: 1000 },
    over1000: { label: "Over $1,000", max: null }
  };

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function fmt(n) { return n.toLocaleString("en-US"); }
  function $(id) { return document.getElementById(id); }

  function params() {
    var q = new URLSearchParams(window.location.search);
    var product = (q.get("product") || "").trim();
    var use = (q.get("use") || q.get("use_case") || "").trim().toLowerCase();
    if (use === "whole-home") use = "whole";
    var fuel = (q.get("fuel") || "").trim().toLowerCase();
    var budget = (q.get("budget") || "").trim().toLowerCase();
    var budgetMax = q.get("budget_max");
    var watts = q.get("watts");
    var words = (q.get("q") || "").trim().slice(0, 200);
    return {
      product: product,
      use: use,
      fuel: fuel,
      budget: budget,
      budgetMax: budgetMax !== null && budgetMax !== "" ? parseInt(budgetMax, 10) : null,
      watts: watts !== null && watts !== "" ? parseInt(watts, 10) : null,
      words: words
    };
  }

  function effectiveWatts(m) {
    // Gas running watts for fuel generators, continuous watts for the
    // power station — same rule as the matcher.
    if (m.continuousW) return m.continuousW;
    return m.gasRunningW;
  }

  function renderEmpty() {
    $("plan").hidden = true;
    $("empty").hidden = false;
    document.title = "Your Outage Plan — Garage Reviews";
  }

  function render(p) {
    var m = ROSTER[p.product];
    if (!m) { renderEmpty(); return; }

    var job = JOBS[p.use] || null;
    var jobWatts = (p.watts && p.watts > 0) ? p.watts : (job ? job.watts : null);
    var runW = effectiveWatts(m);
    var isStation = !!m.continuousW;

    // --- Loads: from the visitor's answers, plus anything named in
    // their own plain words (sump pump / well pump / AC). ---
    var loads = job ? job.loads.slice() : [];
    var w = p.words.toLowerCase();
    if (w.indexOf("sump pump") !== -1 && loads.indexOf("Sump pump") === -1) loads.push("Sump pump");
    if (w.indexOf("well pump") !== -1 && loads.indexOf("Well pump") === -1) loads.push("Well pump");
    if ((w.indexOf("air condition") !== -1 || /\bac\b/.test(w)) && loads.indexOf("Air conditioning") === -1) loads.push("Air conditioning");

    // --- Budget: quiz bucket or matcher budget_max. ---
    var budgetLabel = null, budgetMax = null;
    if (p.budgetMax && p.budgetMax > 0) {
      budgetMax = p.budgetMax;
      budgetLabel = "Under $" + fmt(budgetMax);
    } else if (BUDGETS[p.budget]) {
      budgetLabel = BUDGETS[p.budget].label;
      budgetMax = BUDGETS[p.budget].max;
    }
    var overBy = (budgetMax !== null) ? m.price - budgetMax : null;

    document.title = "Your Outage Plan — " + m.short + " — Garage Reviews";
    $("plan").hidden = false;
    $("empty").hidden = true;

    // Header / what they asked for.
    var asked = [];
    if (job) asked.push(job.label);
    else if (p.words) asked.push("“" + p.words + "”");
    else asked.push("A generator for an outage");
    if (p.fuel === "solar") asked.push("solar only, no fuel");
    else if (p.fuel === "gas" || p.fuel === "dual-fuel") asked.push("gas or propane");
    if (budgetLabel) asked.push("budget " + budgetLabel);
    $("plan-summary").textContent = asked.join(" · ") + ".";

    // 1. WHAT TO BUY
    $("buy-name").textContent = m.name;
    $("buy-price").textContent = m.priceDisplay;
    $("buy-rating").textContent = m.rating;
    $("buy-specs").textContent = m.specs + ".";
    var stockEl = $("buy-stock");
    stockEl.textContent = m.stock + " — checked Dec 22, 2026";
    stockEl.className = m.inStock ? "stock in" : "stock out";
    // No buy button for a plain out-of-stock unit (preorders keep theirs,
    // and an in-stock eBay alternative still shows below).
    $("buy-link").hidden = !m.inStock && m.stock.indexOf("Preorder") !== 0;
    $("buy-link").href = m.link || m.reviewUrl; // out-of-stock units may carry link: null (Dec 20, 2026)
    $("buy-link").textContent = "Shop the " + m.short + " — " + m.priceDisplay;
    var alt = $("buy-alt");
    if (m.altLink) {
      alt.hidden = false;
      $("buy-alt-link").href = m.altLink;
      $("buy-alt-link").textContent = "Same " + m.short + " on eBay — " + m.altPriceDisplay + " (" + m.altStock + ", checked Nov 30, 2026)";
    } else {
      alt.hidden = true;
    }
    $("buy-review").href = m.reviewUrl;
    $("buy-review").textContent = "Read the full " + m.short + " review";
    if (!m.inStock) {
      $("buy-stock-note").hidden = false;
      $("buy-stock-note").textContent = m.altLink
        ? "The Walmart listing is out of stock right now — the eBay option above is in stock. Check the listing before you buy."
        : (m.stock.indexOf("Preorder") === 0
          ? "This one is on preorder — " + m.stock + ". It is not in stock yet; check the listing before you buy."
          : "This one is out of stock on Walmart right now — check the listing before you buy, or re-run the finder for an in-stock option.");
    } else {
      $("buy-stock-note").hidden = true;
    }

    // 2. WHAT IT RUNS
    var runsEl = $("runs-list");
    if (loads.length) {
      runsEl.innerHTML = loads.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("");
    } else {
      runsEl.innerHTML = "<li>Your loads, as described — see “what you asked for” above.</li>";
    }
    var fitEl = $("runs-fit");
    if (m.type === "transfer-switch") {
      // A transfer switch generates no power — it safely connects a
      // portable generator (up to 7,500W) to 10 home circuits. Never run
      // the watts fit check on it: effectiveWatts is null here by design.
      fitEl.className = "fit unknown";
      fitEl.innerHTML = "<strong>This is a transfer switch, not a generator.</strong> It does not generate power — it safely connects a portable generator (within the switch rating in the specs above) to 10 home circuits. Pair it with a generator from the roster; the switch alone runs nothing.";
    } else if (m.type === "heater") {
      // A heater generates no electricity — it heats without power. Never run
      // the watts fit check on it: effectiveWatts is null here by design.
      fitEl.className = "fit ok";
      fitEl.innerHTML = "<strong>This is a heater, not a generator.</strong> It does not generate power — it puts out 30,000 BTU of blue flame heat for up to 1,000 sq ft with no electricity at all, so it keeps heating when the power is out. Pair it with a generator from the roster if you also need electricity.";
    } else if (jobWatts) {
      if (runW >= jobWatts) {
        fitEl.className = "fit ok";
        fitEl.innerHTML = "<strong>It fits.</strong> This job needs about " + fmt(jobWatts) +
          " running watts (estimate) and the " + esc(m.short) + " delivers " + fmt(runW) +
          (isStation ? "W continuous" + (m.surgeW ? " (" + fmt(m.surgeW) + "W surge for motor starts)" : "") : " running watts on gas") +
          " — enough to run these loads together.";
      } else {
        fitEl.className = "fit no";
        fitEl.innerHTML = "<strong>It will not run the whole job at once.</strong> This job needs about " +
          fmt(jobWatts) + " running watts (estimate) and the " + esc(m.short) + " delivers " +
          fmt(runW) + (isStation ? "W continuous" : " running watts on gas") +
          " — short by about " + fmt(jobWatts - runW) + " watts. Run the loads in turns, or pick a bigger unit.";
        if (p.use === "whole" && m !== ROSTER.wgen9500df) {
          fitEl.innerHTML += " For whole-home backup, the WGen9500DF in the roster delivers 9,500 running watts on gas.";
        }
      }
    } else {
      fitEl.className = "fit unknown";
      fitEl.textContent = "No wattage estimate for this job — add up the running watts on your appliances' labels and compare with the " +
        fmt(runW) + (isStation ? "W continuous" : " running watts on gas") + " this unit delivers.";
    }
    if (m.type === "transfer-switch") {
      $("runs-note").textContent = "A transfer switch does not generate power — pair it with a portable generator within the switch rating in the specs above, and have it installed by a licensed electrician.";
    } else if (m.type === "heater") {
      $("runs-note").textContent = "No electricity needed — it heats during an outage. It needs a 100-lb propane tank or larger with a two-stage regulator (not included).";
    } else if (isStation) {
      $("runs-note").textContent = "A power station runs a fridge for hours, not days — recharge it from the wall or a solar panel between uses.";
    } else if (m.runtime) {
      $("runs-note").textContent = "Runtime: " + m.runtime + ".";
    } else {
      $("runs-note").textContent = "";
    }

    // 3. WHAT IT COSTS
    $("cost-price").textContent = m.priceDisplay;
    var costNote = $("cost-note");
    if (overBy !== null && overBy > 0) {
      costNote.className = "cost-over";
      costNote.innerHTML = "<strong>Over your budget by $" + fmt(overBy) + ".</strong> Your budget was " +
        esc(budgetLabel) + " and this pick costs " + m.priceDisplay + ". We would rather tell you that than stretch it.";
    } else if (budgetMax !== null) {
      costNote.className = "cost-ok";
      costNote.textContent = "Within your budget of " + budgetLabel + ".";
    } else {
      costNote.className = "";
      costNote.textContent = "No budget was given with this plan.";
    }
    $("cost-extra").textContent = m.type === "transfer-switch"
      ? "That is the switch kit only. A generator to feed it, and electrician installation, are extra and are not priced here."
      : m.type === "heater"
      ? "That is the heater only. A 100-lb propane tank, two-stage regulator and qualified installation are extra and are not priced here."
      : "That is the unit only. Fuel, extension cords, and — for whole-home use — an electrician-installed transfer switch are extra and are not priced here.";

    // 4. SAFETY BASICS — from the review pages (iGen4500DF review,
    // WGen9500DF review, homepage outage guide).
    var safetyEl = $("safety-list");
    if (m.type === "transfer-switch") {
      safetyEl.innerHTML =
        "<li><strong>Have it installed by a licensed electrician.</strong> A transfer switch is wired into your home's panel — this is not a DIY job.</li>" +
        "<li><strong>Never backfeed.</strong> Never plug a generator into a wall outlet to feed the house. A transfer switch is the safe way to power home circuits from a generator.</li>" +
        "<li><strong>Stay within the switch rating.</strong> The specs above state this switch\u2019s amps and watts — do not feed it with a larger generator than it is rated for.</li>";
    } else if (m.type === "heater") {
      safetyEl.innerHTML =
        "<li><strong>Have it installed by a qualified installer, gas supplier, or service agency.</strong> This is a vent-free gas heater — installation is not a DIY job.</li>" +
        "<li><strong>Check local rules first.</strong> Vent-free rules vary by state and locality, and this heater is not for sale in California or Canada.</li>" +
        "<li><strong>It has a built-in oxygen depletion sensor.</strong> Dyna-Glo describes it as safe indoor supplemental heat — follow the manual's clearances and ventilation guidance.</li>";
    } else if (isStation) {
      safetyEl.innerHTML =
        "<li><strong>No fuel, no fumes — safe indoors.</strong> This is a battery power station, not an engine. There is no exhaust and no carbon-monoxide risk.</li>" +
        "<li><strong>Never backfeed.</strong> Never plug it into a wall outlet to feed the house — use its outlets for your appliances directly.</li>" +
        "<li><strong>Do not overload it.</strong> Stay under " + fmt(m.continuousW) + "W continuous" + (m.surgeW ? " (" + fmt(m.surgeW) + "W surge for motor starts)" : "") + ".</li>";
    } else {
      safetyEl.innerHTML =
        "<li><strong>Run it outdoors, at least 20 feet from the house,</strong> exhaust pointing away — never in a garage or under a porch roof. Carbon monoxide is odorless and kills every storm season.</li>" +
        "<li><strong>Never backfeed into a wall outlet.</strong> Never send generator power into a wall outlet. For whole-home use, have an electrician install a transfer switch.</li>" +
        "<li><strong>Let it cool before refueling.</strong> Never refuel a hot generator — shut it down, wait for it to cool, then fill the tank.</li>";
    }

    $("plan-date").textContent = "Prices and stock checked Dec 22, 2026 — re-check the listing before you buy; prices can change.";
  }

  var printBtn = $("print-btn");
  if (printBtn) {
    printBtn.addEventListener("click", function () { window.print(); });
  }

  render(params());
})();

// ---------------------------------------------------------------------------
// Query-param contract (finder -> plan page)
//   /outage-plan/?product=<roster id>&use=<small|essentials|whole>
//                 &fuel=<gas|solar|either>&budget=<under500|around1000|over1000>
//   /outage-plan/?product=<roster id>&use_case=<small|essentials|whole-home|other>
//                 &fuel=<dual-fuel|solar|any>&budget_max=<number>
//                 &watts=<number>&q=<visitor's plain words>
// Either style works; the plan page normalises them. `product` must be a
// roster id (igen4500df, wgen9500df, igen4000dfc, jackery1000v2, wgen3600c,
// igen2500, g12kbn, delta3classical1000, gxs4300i, ai4000s, wen4750w,
// reliance310crk, g1200sg, wendf472, wgen9500dfc, champion201319, river2pro,
// jackery300v2, jackery300lifepo4, igen12000dfc, igen2800dfc, igen5000c,
// xp13000hx, igen5000, anker-solix-c1000x-gen2, wen-df680ix, wen-df480ix,
// wen-56360i, jackery1000plus-restored, river3plus, bluetti-ac70,
// wgen7500dfc, jackery2000v2, pecron-f1000lfp,
// bluetti-elite-30-v2, oukitel-p2001-plus, greenworks-60v-2000w-inverter,
// bluetti-elite-10, bailibatt-2000w, jackery-homepower-1000-v2,
// champion-6500w-rv-ready-inverter, jackery-explorer-2000-v2-solar-bundle,
// pulsar-pg12000b, pulsar-pgx60bisrco, wen-df451i,
// champion-7250w-open-frame-inverter, pulsar-gd10kbn,
// firman-w01781, powersmart-4980w, a-ipower-gxs4300id, powersmart-4300w,
// efurden-2500w, aceup-4000w) —
// anything else shows the empty state. No params at all -> empty state.
// Email delivery is PHASE 2 and is not part of this page.
// ---------------------------------------------------------------------------
