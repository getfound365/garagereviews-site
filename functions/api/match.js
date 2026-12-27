// Conversational generator matcher — Pages Function for garagereviews.us
// POST /api/match  { "query": "backup for my sump pump, quiet, under $800" }
//   -> { needs, parsed_by: "ai" | "keywords", picks: [...], note }
//
// Architecture: Workers AI (env.AI) ONLY parses the visitor's plain words
// into structured needs. Matching is DETERMINISTIC against the verified
// roster below — the AI never invents specs, prices, or ratings, and the
// reasons shown to the visitor are built from roster fields only.
// If env.AI is not bound yet (Feature-1 worker owns the binding) or the AI
// call fails, a keyword parser produces the same needs shape, so the
// matcher still works — it just says so in `parsed_by`.
//
// Model: @cf/meta/llama-3.3-70b-instruct-fp8-fast — same model the Ask box
// uses (proven live). GLM 4.7-flash was tried first but is a reasoning model:
// it burns the token budget on its thinking trace and its JSON answer never
// completes inside max_tokens, so the matcher always fell back to keywords.
const MODEL_ID = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
// chat model (docs, checked 2026-11-18; no planned-deprecation tag,
// function calling, 131,072-token context). Do NOT use
// @cf/meta/llama-3.1-8b-instruct (deprecated 2026-05-30) or its -fp8
// variant (Cloudflare docs list planned deprecation 2026-11-20).
//
// Roster verified 2026-11-18 from the live review pages in this repo
// (reviews/westinghouse-igen4500df, reviews/westinghouse-wgen9500df,
// reviews/westinghouse-igen4000dfc, reviews/jackery-explorer-1000-v2).
// Prices/stock as of Nov 18, 2026. Update the roster here AND the quiz
// in generator-finder/index.html when the roster changes.
// Nov 19, 2026: +9 models from the day's verified review pages
// (wgen3600c, igen2500, g12kbn, delta3classical1000, gxs4300i, ai4000s,
// wen4750w, g1200sg, wendf472). Prices/stock as of Nov 19, 2026.
// Nov 20, 2026: +10 models from the day's verified review pages
// (wgen9500dfc, champion201319, river2pro, jackery300v2, jackery300lifepo4,
// igen12000dfc, igen2800dfc, igen5000c, xp13000hx, igen5000). Prices/stock
// as of Nov 20, 2026. Also reconciled to the live finder: DELTA 3 $462 ->
// $479.00, wen4750w + wendf472 flipped to out of stock, g1200sg back in
// stock (all verified on the live site Nov 20, 2026).
// Nov 21, 2026: river2pro flipped to out of stock (verified live Nov 21, 2026).
// Nov 21, 2026: +5 models from the day's verified review pages
// (anker-solix-c1000x-gen2, wen-df680ix, wen-df480ix, wen-56360i,
// jackery-explorer-1000-plus-restored). Prices/stock as of Nov 21, 2026.
// Nov 22, 2026: +1 model from the day's verified review pages
// (ecoflow-river-3-plus). Price/stock as of Nov 22, 2026. RIVER 3 Plus is
// OUT OF STOCK (no buy button on the page). Capacity CONTESTED (286Wh
// maker vs 268Wh bundle name) — battery_wh uses the 286Wh maker figure
// with the dispute in the comment + fit copy; surge_w is null (1,200W
// X-Boost is per the bundle variant name only, not a verified surge
// rating); noise_dba is null ("under 30 dB" per the maker, no single
// figure verified). The other 9 Nov 22 pages are not backup-power gear
// and stay out of the matcher (KB + deal watcher only).
// Nov 23, 2026: +1 model from the day's verified review pages
// (bluetti-ac70). Price/stock as of Nov 25, 2026. AC70 is the 7,680 mAh
// $549.00 option on a shared Elite 100 Mini / AC70 listing, OUT OF STOCK;
// the $429.00 in-stock option is the Elite 100 Mini (1,004.8Wh), a different
// station — corrected Nov 25, 2026 after a variant-by-variant live read;
// the fit copy states this plainly.
// noise_dba is null — 45 dB on the review page is the Silent charging
// mode only, not a verified operating-noise figure. The other 9 Nov 23
// pages are not backup-power gear and stay out of the matcher (KB +
// deal watcher only).
// Nov 24, 2026: +3 models from the day's verified review pages
// (wgen7500dfc, jackery2000v2, pecron-f1000lfp). Prices/stock as of
// Nov 25, 2026. Jackery 2000 v2 is BACK IN STOCK (Nov 25; "only 4 left" wording gone Nov 26) —
// rating_value/rating_count are 4.5/300 and the fit copy states the restock
// plainly with the Pecron as the smaller alternative (out of stock as of Dec 23, 2026). Its battery is 2,042Wh per Jackery (the
// bundle name says 2,036Wh — rounding difference, stated in the fit).
// noise_dba is null for both new stations (Jackery: "<30 dB" per the
// maker, 45 dB at full load — no single figure; Pecron's 25 dB IS a
// verified operating figure). The other 7 Nov 24 pages (sauna, 4 trail
// cams, tool chest, heater) are not backup-power gear and stay out of
// the matcher (KB + deal watcher only).
// Nov 25, 2026: +6 models from the day's verified review pages
// (bluetti-elite-30-v2, oukitel-p2001-plus, greenworks-60v-2000w-inverter,
// bluetti-elite-10, bailibatt-2000w, jackery-homepower-1000-v2). Prices/stock
// as of Nov 25, 2026. Elite 30 V2 is OUT OF STOCK ($259 was $289.99); its
// fit copy points at the Elite 10 and Pecron (Pecron out of stock as of Dec 23, 2026). HomePower 1000 v2 is
// the only 0-rating roster entry — the 4.7 stars / 23 figure in the Nov 25
// verify file was a search-result figure that does not survive a PDP read
// (the listing shows 0 ratings; builder B re-verified). Greenworks is an
// inverter ONLY — no built-in battery (0 Ah; up to 1,728Wh with the owner's
// own 60V batteries) — battery_wh and weight_lb are null, and the fit copy
// says so plainly. Bailibatt Wh capacity is NOT stated on the listing, so
// battery_wh is null; its fit copy carries the 1-star mislabelling
// allegation. noise_dba is null for all six new stations (no verified
// operating figure). The other 4 Nov 25 pages (Tactacam 2-pack, 3 saunas)
// are not backup-power gear and stay out of the matcher (KB + deal watcher
// only).
// Nov 26, 2026: +7 models from the day's verified review pages
// (champion-6500w-rv-ready-inverter, jackery-explorer-2000-v2-solar-bundle,
// pulsar-pg12000b, pulsar-pgx60bisrco, wen-df451i,
// champion-7250w-open-frame-inverter, pulsar-gd10kbn). Prices/stock as of
// Nov 26, 2026. WEN DF451i is OUT OF STOCK ($879.99); its fit copy points
// at the in-stock Pulsar PGX60BiSRCO and Champion 6500W. The Jackery bundle
// is a DISTINCT SKU from the standalone Explorer 2000 v2 ($879) — same
// 2,042Wh / 2,200W station, two 100W Mini panels instead of one 200W
// panel; it has NO ratings yet (0 ratings on the PDP). Pulsar PG12000B
// lists the same 9,500W running watts for gas and propane per Pulsar's own
// spec table — quoted as listed — and has NO CO auto-shutoff, plus a CARB
// conflict (Walmart title says CARB Approved, Pulsar says CARB Certified:
// No). GD10KBN's PDP 4.3/602 is a FAMILY FIGURE aggregating all wattage
// variants; the 10,500W variant's own base is BV 3.97/37 — flagged in the
// fit copy. GD10KBN noise uses the 68 dB spec-block figure (listing copy
// claims 50 dB, a buyer measured ~72–75 dB). Champion 6500W weight and
// tank capacity were NOT verified, so weight_lb is null; it is the
// gas-only model 201513 (5,000 running watts), not the dual-fuel 201532.
// The other 3 Nov 26 pages (DeWalt combo kit, Hyper Tough cabinet,
// MUCHANT sauna) are not backup-power gear and stay out of the matcher
// (KB + deal watcher only).
// Surge watts on the Anker C1000X Gen 2 are CONTESTED on the listing
// (2,400W marketing copy vs 3,000W spec table) — surge_w is null and the
// fit copy says so; the 2,000W continuous figure is the agreed number.
// The Jackery 1000 Plus bundle is a RESTORED unit of a DISCONTINUED model
// (replaced Sept 2026) — stated in its fit copy.
// Nov 27, 2026: +7 models from the day's verified review pages
// (champion-4000w-dual-fuel-inverter-201050, powersmart-2500w, firman-w01781,
// jackery-homepower-3000-v2, pulsar-gx400bn, champion-11000w-inverter-201407,
// wen-56235ix). Prices/stock as of Nov 27, 2026. WEN 56235iX is OUT OF STOCK
// ($484 shown, Notify me only) with NO ratings yet. PowerSmart 2500W PDP
// 4.4/1,790 is a FAMILY FIGURE (variant base BV 4.44/1,246) — flagged in the
// fit copy. Champion 11000W is GASOLINE-ONLY. Jackery HomePower 3000 v2
// listing title cites "3600W Surge 7200W Output" with no single
// continuous-watts figure — continuous_w and surge_w are null, stated in the
// fit copy. Running watts NOT stated on the listing for the Champion 4000W,
// PowerSmart 2500W, Pulsar GX400BN, Champion 11000W, or WEN 56235iX —
// gas_running_w is null (never invent one); those entries never pass a
// running-watts filter and their fit copy says so. The other 3 Nov 27 pages
// (Milwaukee tool kit, Stealth Cam SOL-PAK, Hyindoor ice bath tub) are not
// backup-power gear and stay out of the matcher (KB + deal watcher only).
// Nov 28, 2026: +7 models from the day's verified review pages
// (powersmart-4400w, maxpeedingrods-4850w, a-ipower-gxs4300id, efurden-4400w,
// powersmart-4300w, efurden-2500w, aceup-4000w). Prices/stock as of
// Nov 28, 2026. Maxpeedingrods 4850W: only 1 left, 72 dB open-frame.
// PowerSmart 4400W noise CONTESTED (69 dB spec block vs 76 dB feature text)
// — noise_dba is 69 dB with the conflict in the comment + fit copy. Efurden
// 2500W rating is THIN (4.3/12) and may be family-shared (URL slug says
// 4000W; reviews mention a 4300W variant). PowerSmart 4300W rating is THIN
// (4.2/5); seller is AMERISUN, not DOBEST. Running watts NOT stated on the
// listing for the Maxpeedingrods 4850W or the Efurden 4400W — gas_running_w
// is null. The other 3 Nov 28 pages (Milwaukee tool kit, EASYHAWK sauna,
// Stealth Cam Fusion Max 2.0) are not backup-power gear and stay out of the
// matcher (KB + deal watcher only).
// Nov 28, 2026 flips: jackery300v2 BACK IN STOCK at Walmart ($198, only 1
// left) — fit copy updated; GD10KBN 10500W/12000W/15000W variants all out of
// stock (already stock "out" here); reliance310crk $491.71 in the outage plan
// only; BLUETTI AC70 ratings 115 -> 116.
// Dec 1, 2026: +9 models from the day's verified review pages
// (wen-56477i OOS, pulsar-pgd40isco, wen-56480ix OOS, powersmart-3800w,
// genmax-gm10500xit, wen-gn400ix OOS, generac-gp3300i, vtoman-jump-600x,
// jackery-300d-solar-bundle). Prices/stock as of Dec 1, 2026.
// WEN 56477i + 56480iX + GN400iX are OUT OF STOCK (Notify me only); fit copy
// points at the in-stock Pulsar PGD40iSCO. WEN noise CONTESTED (62 dBA per
// WEN vs 70 dB at Northern Tool) — noise_dba is 62 with the conflict in the
// comment + fit copy. Pulsar noise 60 dB per spec sheet (some listings 59).
// Genmax tri-fuel is CONTESTED (manual says tri-fuel, listing specs table
// says Dual Fuel) — fuel stays "dual-fuel" per the listing, propane watts
// from the manual, fit copy names the conflict. PowerSmart tank/runtime/
// outlets NOT verified — runtime_h null. Generac GP3300i has NO published
// noise figure — noise_dba null. VTOMAN capacity CONTESTED (299Wh pattern
// label vs 268.8Wh title) — battery_wh is 299 with the conflict in the
// comment + fit copy. Jackery 300D capacity 280Wh per Walmart (Jackery says
// 288Wh) — battery_wh is 280. Tactacam Reveal X Pro 3.0 is not backup-power
// gear and stays out of the matcher (KB + deal watcher only).
// Dec 2, 2026: +2 models from the day's verified review pages
// (delta-3-plus, duromax-xp5500hx). Prices/stock as of Dec 2, 2026.
// Dec 3, 2026: +3 models from the day's verified review pages
// (jackery-explorer-2000-v2-12v-cable-bundle, pulsar-pg5250bco,
// maxpeedingrods-mxr2350). Prices/stock as of Dec 3, 2026. The Jackery
// bundle is a PREORDER (released Dec 5, arrives Dec 11) — stock "out" with
// a preorder stock_display, same pattern as jackery2000v2. Pulsar weight
// NOT published on the listing (null, never guessed). Saunas and toolboxes
// are not backup-power gear and stay out of the matcher (KB + deal watcher
// only).
// Dec 4, 2026: +5 models from the day's verified review pages
// (champion-201169-tri-fuel-generator, ecoflow-delta-3-ultra,
// be-power-4700w-dual-fuel-inverter-generator,
// all-power-g10000egl-dual-fuel-generator,
// a-ipower-2300w-inverter-generator). Prices/stock as of Dec 4, 2026.
// Dec 5, 2026: +1 model (firman-p03613-gas-generator) — verified from the live review page that day. Firman is gas-only (no propane fields in the matcher); runtime, tank size, weight, noise and outlets NOT published (nulls). Prices/stock as of Dec 5, 2026.
// Dec 6, 2026: +1 model (firman-p06701-gas-generator)
// Dec 7, 2026: +3 models (wgen9500tfc tri-fuel, delta3, anker-solix-c800x)
// Dec 8, 2026: +1 model (champion-201324) — verified from the live review page that day. Gas-only inverter; wireless remote start, 61 dBA, 100.6 lb; 14h runtime at 25% load. Prices/stock as of Dec 8, 2026. — verified from the live review pages that day. TFc sits in dual-fuel (no tri-fuel bucket; Champion precedent); DELTA 3 + C800X are solar power stations. Prices/stock as of Dec 7, 2026. — verified from the live review page that day. Gas-only; 12h runtime at 50% load and 74 dBA per PDP copy; tank size (9 vs 8.0 gal) and weight (178 vs 212 lb) conflict on listing — weight null, tank conflict in specs. Prices/stock as of Dec 6, 2026.
// Dec 9, 2026: +5 models (a-ipower-gxs7600ird, westinghouse-wgen7500c, westinghouse-igen2550dfc, jackery-e300new, ecoflow-river-2) — verified from the live review pages that day. Roster now 96 models. GXS7600iRD carries a CR 'Don't Buy' safety alert (CO shutoff failed in testing); RIVER 2 continuous watts not stated on the listing (surge 600W only), battery 240Wh per listing vs 256Wh per EcoFlow; E300New 290Wh per listing vs 292Wh per Jackery. Prices/stock as of Dec 9, 2026.
// Dec 10, 2026: +7 models (genmax-gm6000ied, genmax-gm7250iedc, westinghouse-ecogen10000, firman-p03628, champion-201223, abok-ark2000, solarplay-q2501-2-pack) — verified from the live review pages that day. Roster now 103 models. GM6000iED and GM7250iEDC have zero buyer reviews; ABOK and SolarPlay ratings are PDP family aggregates (item BV bases 2.5/6 and 3.83/24); GM7250iEDC runtime not verified on the listing; P03628 and Champion 201223 noise not published. Prices/stock as of Dec 10, 2026.
// Champion is verified TRI-FUEL (gas/propane/natural gas) but the matcher
// has no tri-fuel bucket, so it sits in dual-fuel; specs + fit carry the
// third fuel. DELTA 3 Ultra has NO buyer ratings published and no published
// surge watts (null). BE Power runtime/noise/weight/outlets NOT published
// (nulls). All Power propane running watts + noise + weight NOT published
// (nulls). Plunge Chill is not backup-power gear and stays out of the
// matcher (KB + deal watcher only; Mr. Heater is in the outage plan only).
// DELTA 3 Plus has NO buyer ratings published on the EcoFlow listing.
// DuroMax propane watts are per DuroMax's spec sheet — the Walmart listing
// disagrees with itself on them (labels fuel "Gasoline" only, specs table
// numbers match the propane column). Dyna-Glo heater, LZBEITEM shed and
// PABIMIA sauna are not backup-power gear and stay out of the matcher
// (KB + deal watcher only; heater is in the outage plan only).
// Dec 8, 2026: deal-watcher updates — WGen9500DF OUT OF STOCK; Jackery
// 1000 v2 PREORDER (releases Jan 4, 2027, arrives Jan 12; eBay $529.99
// still the buyable option); Jackery 2000 v2 12V bundle BACK IN STOCK;
// GP3300i $719 -> $899.90 (Max Warehouse); DELTA 3 $599 -> $629;
// DELTA 3 Ultra $1,369 -> $1,499 (still preorder); Greenworks 60V
// $699.99 -> $748.00; Jackery 1000 Plus (Restored) $449 -> $559 (HK JEST,
// low stock); ratings: HomePower 1000 v2 3.5/11, 2000 v2 solar bundle
// 4.6/10, GM10500XiT 5.0/1; PG12000B seller now Brandsmart USA.
// Prices/stock as of Dec 8, 2026.
// Dec 10, 2026: deal-watcher updates — GP3300i $909.48 -> $934.26 (Supply
// the Home); OUKITEL P2001 Plus $659.99 -> $699.00; A-iPower 2300W $575 ->
// $500 (fg.com); Firman P03613 $682.19 -> $688.87 (SIM Supply Inc);
// DuroMax XP5500HX OUT OF STOCK; WGen9500TFc OUT OF STOCK (both keep last
// live price). Prices/stock as of Dec 10, 2026.
// Dec 11, 2026: deal-watcher updates — Pulsar G12KBN OUT OF STOCK at
// $999.99 (seller ChiChat; eBay second option still sold out); GD10KBN
// seller now Skytech (still out of stock at $999); OUKITEL P2001 Plus
// $699.00 -> $689.99; Firman P03613 $688.87 -> $682.19 (FIRMAN Power
// Equipment, Inc.); Anker SOLIX C800X $708.88 -> $638.00 (was $710.00).
// Prices/stock as of Dec 11, 2026.
// Dec 12, 2026: +6 models (duromax-xp11000ih, aivolt-8000w-dual-fuel-inverter,
// generac-gp2500i, jackery-homepower-3600-plus, ecoflow-titan-5000-classic,
// dji-power-2000) — verified Dec 12. Roster now 116 models.
// Dec 13, 2026: +6 models (westinghouse-wgen20000c, champion-201281-7500w-dual-fuel,
// durostar-ds13000mx, pulsar-gl760bn, champion-8000w-wireless-remote-start,
// westinghouse-igen4000-remote-start) — verified Dec 13. Roster now 122 models.
// WGen20000c weight/runtime conflict, DS13000MX noise/weight/propane watts and
// Champion 201281 propane watts not verified — null, never invented.
// Dec 12, 2026: deal-watcher updates — Jackery Explorer 2000 v2 solar
// bundle OUT OF STOCK at $999 (Walmart.com); Genmax GM5500iHD RELISTED
// IN STOCK $799.99 (ProGen Outdoor Power); PowerSmart 3800W $389.99 ->
// $369.99 (was $559.99, DOBEST; stock field corrected out -> in, fit copy
// already said in stock); Generac GP3300i $934.26 -> $934.09 (seller
// The Factory Depot); G12KBN seller ChiChat -> Skytech (still out of
// stock $999.99, eBay still sold out); GD10KBN seller Skytech ->
// Explorer Bear (still out of stock $999). Prices/stock as of Dec 12, 2026.
// Dec 14, 2026: +6 models (firman-p08008, jackery-e2000ac,
// powersmart-4800w-inverter-generator, champion-2500w-dual-fuel-inverter,
// generac-gp2200i, kingchii-4500w-inverter-generator) — verified Dec 14.
// Roster now 128 models. Unverified fields null (Firman noise/weight + frame
// type not stated — type "generator"; Champion weight/runtime conflict;
// Generac noise/runtime; Jackery 2200W vs 2030W output conflict flagged).
// Dec 13, 2026: deal-watcher updates — BLUETTI Elite 200 mini OUT OF STOCK
// at $899.00 (Bluetti Official); Elite 100 Mini main 314.01Ah variant OUT
// OF STOCK at $429.00 (314Ah variant still in stock on same listing; never
// recommended as buyable); Firman P03613 $682.19 -> $688.87 (SIM Supply
// Inc.); G12KBN seller Skytech -> ChiChat (still out of stock $999.99, eBay
// still sold out); GD10KBN seller Explorer Bear -> Skytech (still out of
// stock $999). Prices/stock as of Dec 13, 2026.

// Dec 15, 2026: deal-watcher updates — WGen9500DFc BACK IN STOCK $1,049
// (Westinghouse Outdoor Power); WGen9500TFc BACK IN STOCK $1,149
// (Westinghouse Outdoor Power); BLUETTI Elite 10 OUT OF STOCK $139.99
// (Bluetti Official; never recommended as buyable); WGen7500c OUT OF
// STOCK $849 (Westinghouse Outdoor Power; never recommended as buyable);
// RIVER 2 Pro $349 -> $369 (was $549); Generac GP3300i $934.09 ->
// $934.14 (Supply the Home); SolarPlay Q2501 2-Pack $724.63 -> $918.97
// (was $1,578.99, SolarPlay Official Store, +$135 shipping = $1,053.97
// delivered); Champion 201323 $599.00 -> $736.06 (SIM Supply Inc,
// shipping not verified); G12KBN seller Skytech -> ChiChat and GD10KBN
// seller Explorer Bear -> Skytech (both still out of stock).
// Prices/stock as of Dec 15, 2026.
// Dec 15, 2026: +2 models (duromax-xp16000iht, pulsar-gs95tisco) —
// verified Dec 15. Roster now 130 models. DuroMax running watts/noise/
// weight/runtime unverified (null; never passes a wattage filter);
// Pulsar propane/natural-gas watts conflict (null), rating base thin.
// Dec 16, 2026: +2 models (tmg-gdi105, nexpow-2250w-inverter-generator) —
// verified Dec 16. Roster now 132 models. TMG manual-rated tri-fuel
// 8,500/8,000/6,800W, listing spec table misleading, panel unverified;
// NEXPOW runtime load + outlet count unverified.
// Dec 17, 2026: +3 models (champion-201438-tri-fuel, champion-201494,
// efurden-5800w-inverter-generator) — verified Dec 17. Roster now 135
// models. VEVOR 50A transfer switch and the two heaters are not in this
// roster (UL listing unconfirmed; heaters generate no watts).
// Dec 17, 2026: deal-watcher updates — RIVER 2 Pro OUT OF STOCK $369;
// Genmax GM7250iEDC OUT OF STOCK $1,299; DuroMax XP11000iH OUT OF STOCK
// $2,599; A-iPower 2300W BACK IN STOCK $575 (SALESNOW, above its old
// $500 list — not a budget pick at this price); DELTA 3 Ultra IN STOCK
// $1,499 at EcoFlow direct, limited (was preorder); AIVOLT $1,099.99 ->
// $1,499.99 (verdict now against it — fit copy says so, price field does
// the demotion in budget scoring); Champion 201324 $900 -> $969
// (SuperGen); 201223 $845 -> $749 (Champion Power Equipment); 201323
// $659.33 -> $684.26 (The Factory Depot); GP3300i $934.02; Elite 10
// $149 still out; G12KBN seller ChiChat, GD10KBN seller Skytech (both
// still out). Prices/stock as of Dec 17, 2026.
// Dec 18, 2026: deal-watcher updates — Pulsar GD10KBN BACK IN STOCK $999
// (Skytech; G12KBN and 15,000W variants still out, G12KBN seller back to
// Skytech); Anker SOLIX C800X OUT OF STOCK, listed $599.99 (Anker Solix
// Direct); EcoFlow DELTA 3 Plus SOLD OUT at EcoFlow direct, $719;
// PowerSmart 3800W $365.99; Firman P03613 $688.87 (SIM Supply Inc);
// Champion 201324 $969 -> $900 (METROGOODS USA, was-price $969 shown);
// Cummins P9500df $1,272 -> $1,246.97 (Zohan Store); AIVOLT $1,499.99 ->
// $1,299.99 (still $200 above its Dec 16 price — caution stands);
// Champion 201323 $684.26 -> $736.06 (SIM Supply Inc). VEVOR 50A switch
// went out of stock too, but it is not in this roster. iGen4500DF check
// errored today, so its Dec 16 out-of-stock state carries over.
// Prices/stock as of Dec 18, 2026.
// Dec 19, 2026: deal-watcher — five Champions OUT OF STOCK with no price
// shown (6500W RV, 7250W, 201281, 201506, 201438), plus RIVER 2 $189 and
// the second AceUp listing $415.99; Jackery 1000 Plus listing now returns
// nothing. Champion's own offers vanished elsewhere too: 201223 $845,
// 201324 $969, 201319 $1,029 (all SuperGen). 201323 $684.26; P03613
// $682.19; GP3300i $933.96; Cummins $1,272.00; G12KBN seller ChiChat;
// C800X was-price $708.88. VEVOR 50A restocked $220.99 but the UL/ETL hold
// stands, so it stays out of this roster. Ranking now puts buyable units
// first outright. Prices/stock as of Dec 19, 2026.

// Dec 20, 2026: deal-watcher — Jackery Explorer 2000 v2 + 12V Cable
// Bundle OUT OF STOCK at $999.00 (was $1,199.00, JACKERY); stock "out" AND
// its tracked buy link removed (link: null), so nothing here can present
// it as buyable even if a renderer changes. GP3300i $933.90; Champion
// 201323 $684.92 (The Factory Depot); G12KBN seller Skytech, still out at
// $999.99 (the $999 GD10KBN is its own tracked product, unchanged).
// Jackery Explorer 1000 v2 stays PREORDER — the connector says in stock,
// the baseline says it releases Jan 4, 2027, and we do not flip it from
// connector stock alone. Prices/stock as of Dec 20, 2026.
// Dec 20, 2026: deal-watcher — Jackery Explorer 2000 v2 + 12V Cable
// Bundle OUT OF STOCK at $999.00 (was $1,199.00, JACKERY); stock "out" AND
// its tracked buy link removed (link: null), so nothing here can present
// it as buyable even if a renderer changes. GP3300i $933.90; Champion
// 201323 $684.92 (The Factory Depot); G12KBN seller Skytech, still out at
// $999.99 (the $999 GD10KBN is its own tracked product, unchanged).
// Jackery Explorer 1000 v2 stays PREORDER — the connector says in stock,
// the baseline says it releases Jan 4, 2027, and we do not flip it from
// connector stock alone. Prices/stock as of Dec 20, 2026.
// Dec 20, 2026: deal-watcher — Jackery Explorer 2000 v2 + 12V Cable
// Bundle OUT OF STOCK at $999.00 (was $1,199.00, JACKERY); stock "out" AND
// its tracked buy link removed (link: null), so nothing here can present
// it as buyable even if a renderer changes. GP3300i $933.90; Champion
// 201323 $684.92 (The Factory Depot); G12KBN seller Skytech, still out at
// $999.99 (the $999 GD10KBN is its own tracked product, unchanged).
// Jackery Explorer 1000 v2 stays PREORDER — the connector says in stock,
// the baseline says it releases Jan 4, 2027, and we do not flip it from
// connector stock alone. Prices/stock as of Dec 20, 2026.
// Dec 19, 2026: +1 model (efurden-4200w-inverter-generator) at the LOWER 3,200 running / 4,200 peak figures, because the listing conflicts with itself. Gewna 3450W dual-fuel HELD OUT: its 2,450 continuous watts have no fuel split anywhere opened, so there is no honest gas_running_w to filter on and the dual-fuel filter would recommend it for propane at an invented output; no CO shutdown, manual or written warranty either. Mr. Heater F299820 also out (heater).
// Roster now 136 models.
// Dec 20, 2026 (Batch 33): +4 models (wgen10500tfc, wgen10500dfc,
// sportsman-gen4000tri, pulsar-gx230n). Tri-fuels sit in dual-fuel (no
// tri-fuel bucket; precedent) with the natural-gas figure leading the fit
// copy — TFc is 8,500W on NG, so a 9,500W job only fits it on gasoline.
// Sportsman propane/NG watts are derating arithmetic, not printed, so its
// propane fields are null; noise null (0%-load figure), 120V-only stated.
// GX230N rostered as a caution at the lower runtime figure — watts are
// consistent across listings, but no maker page exists, so warranty, CO
// sensor and start type are unverified in the copy, never invented.
// Champion 201193 is a transfer switch, not a generator (outage plan
// only); snow, heaters and the trail cam are KB + deal watcher only.
// Roster now 140 models.

// Dec 21, 2026: deal-watcher — A-iPower 2300W and EcoFlow Smart Generator 3000 OUT OF STOCK (links removed, link: null; the A-iPower's $389.99 listing price is dead, last buyable $575); Jackery 2000 v2 12V bundle back IN STOCK at $999.00 with its own tracked link restored (it flips: out Dec 6, back Dec 8, out Dec 20, back today). GXS7600iRD $1,499.99, GX230N $299.99, Champion 201323 $684.80, BLUETTI dead-listing figures moved (Elite 30 V2 $299.99, Elite 200 mini $849, Elite 10 $149.99, Elite 100 Mini $399; AC70 itself still $549 OOS), DELTA 3 Max was-price gone, G12KBN seller ChiChat. VEVOR 50A out of stock again; UL/ETL hold stands, still held out. Jackery 1000 v2 stays PREORDER.
// Dec 21, 2026 (Batch 34): +4 models (champion-201509, champion-201299,
// powerhorse-6075716, oupes-mega-1-lite). The 201509's neutral bonding and
// 240V GFCI are unverified, so its fit copy leads with cord backup and
// refuses well-pump/transfer-switch duty (a well-pump query also defaults
// to 9,500W, above its 7,000, so the hard filter excludes it there).
// Powerhorse is 120V only; propane watts and weight are null (secondary /
// sources disagree) and 95 dB is the published figure, distance
// unverified. OUPES rosters the listing's 1,800W, not the 2,000W spec
// pages. Sump, heater, snow, saunas and cabinets are KB + deal watcher
// only. Roster now 144 models.
// Dec 22, 2026: +2 models (champion-201286, a-ipower-gxs11300r).
// Champion is 120V only (no 240V field to filter on), recoil only, not
// CARB, and its weight is null — Champion's page sections opened do not
// state one. Champion's 4,375 starting watts are used, not Walmart's
// 4,500W surge claim. A-iPower rosters the maker PDF's gasoline-only,
// brushed-AVR, bonded-neutral configuration; Northern Tool's dual-fuel /
// inverter description of the same model contradicts it and is not used.
// Its price is $992.74 plus a confirmed $49.97 freight charge. Roster
// now 146 models.
// Dec 23, 2026: +2 models (duromax-xp15000hx, champion-201297).
// Champion 201297 is 120V only (no 240V), wireless remote start, CO Shield,
// and its rating is the Walmart PDP display figure 4.69/13 (thin base; the
// BV subset is 5.0/12 and is NOT used). DuroMax XP15000HX THD is a CONFLICT
// (<5% per Outbound/GFO spec tables vs 12-20% per Northern Tool) — no single
// THD figure is rostered anywhere; it is a conventional non-inverter unit,
// EPA certified, NOT CARB. Roster now 148 models.
const ROSTER = [
  {
    id: "igen4500df",
    name: "Westinghouse iGen4500DF — Dual Fuel Inverter Generator",
    short: "iGen4500DF",
    price: 949,
    price_display: "$949",
    rating: "4.7 stars from 8,821 ratings",
    rating_value: 4.7,
    rating_count: 8821,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 4500,
    gas_running_w: 3700,
    propane_peak_w: 4050,
    propane_running_w: 3330,
    runtime_h: "up to 18 hours on gas at 25% load, 14 hours on propane",
    noise_dba: 52,
    weight_lb: 98,
    specs: "4,500 peak / 3,700 running watts on gas · 4,050 peak / 3,330 running on propane · up to 18 hours at 25% load · 52 dBA · remote start included · 98 lb",
    fit: "Fridge, lights, furnace fan and phones in an outage — exactly what this one is built for. Dual fuel means you are not stuck if one fuel runs out. Out of stock at Walmart as of Dec 16, 2026.",
    status: "reviewed",
    video: "https://www.youtube.com/watch?v=CT9JMiGgqgg",
    link: "https://walmrt.us/4t4whs1",
    review_url: "/reviews/westinghouse-igen4500df/",
  },
  {
    id: "wgen9500df",
    name: "Westinghouse WGen9500DF — Dual Fuel Portable Generator",
    short: "WGen9500DF",
    price: 999,
    price_display: "$999",
    rating: "4.8 stars from 26,408 ratings",
    rating_value: 4.8,
    rating_count: 26408,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 12500,
    gas_running_w: 9500,
    propane_peak_w: 11200,
    propane_running_w: 8500,
    runtime_h: "up to 12 hours",
    noise_dba: null, // open-frame; no dBA figure verified — never invent one
    weight_lb: 211,
    specs: "12,500 peak / 9,500 running watts on gas · 11,200 peak / 8,500 running on propane · up to 12 hours · 211 lb · 120/240V with transfer-switch outlet",
    fit: "The big one — feeds a transfer switch for whole-home backup. Open-frame, so louder than an inverter, and it needs an electrician-installed connection. Back in stock at Walmart as of Dec 16, 2026 at $999.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4kiUs3z",
    review_url: "/reviews/westinghouse-wgen9500df/",
  },
  {
    id: "igen4000dfc",
    name: "Westinghouse iGen4000DFc — Dual Fuel Inverter Generator",
    short: "iGen4000DFc",
    price: 799,
    price_display: "$799",
    rating: "4.8 stars from 1,170 ratings",
    rating_value: 4.8,
    rating_count: 1170,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 4000,
    gas_running_w: 3300,
    propane_peak_w: null, // dual fuel confirmed; propane split not stated on the review page
    propane_running_w: null,
    runtime_h: "up to 7 hours on a 1.69-gal tank",
    noise_dba: null, // no dBA figure verified — never invent one
    weight_lb: null,
    specs: "4,000 peak / 3,300 running watts · dual fuel · CO sensor · remote start · TT-30R RV outlet · up to 7 hours on a 1.69-gal tank",
    fit: "The essentials pick for $150 less than the iGen4500DF — smaller tank and shorter runtime, but a CO sensor is included.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4zq3W0w",
    review_url: "/reviews/westinghouse-igen4000dfc/",
  },
  {
    id: "jackery1000v2",
    name: "Jackery Explorer 1000 v2 — Portable Power Station",
    short: "Jackery Explorer 1000 v2",
    price: 589,
    price_display: "$589",
    rating: "4.9 stars from 299 ratings",
    rating_value: 4.9,
    rating_count: 299,
    stock: "out", // Walmart listing is a PREORDER (releases Jan 4, 2027); eBay alternative below is in stock
    stock_display: "Preorder — releases Jan 4, 2027",
    fuel: "solar",
    type: "power-station",
    battery_wh: 1060,
    continuous_w: 1500,
    surge_w: 3000,
    solar_input_w: 400,
    runtime_h: null,
    noise_dba: 0, // silent — no fuel, no engine
    weight_lb: 23.8,
    specs: "1,060 Wh LiFePO4 battery · 1,500W continuous / 3,000W surge · 400W solar input · 23.8 lb · charges from the wall or sun",
    fit: "No fuel, no fumes, safe indoors — runs a fridge for hours, not days. Add solar panels for longer outages. Preorder on Walmart — releases Jan 4, 2027, arrives Jan 12, 2027; the eBay option below ($529.99, in stock) is buyable now. (Walmart titles this listing 'Jackery E1000AC Sand Gold 1060Wh' — same Explorer 1000 v2 unit.)",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4zsmKfO",
    alt_link: "https://www.ebay.com/itm/840084662851?amdata=enc%3AAQALAAAAoCHNgUiiE%2FjQhlDTaMiAde8pxdFQG0HwwTGa1pSBEYrLM9tdeJbgLyJmRiOoKPhYolY0hbeDusQdPQ%2FHPrzc5KN9OHPQ2vSrkkwy1riURjIERHDjobDOvwKGM7cWZWb4Eihs%2BIDRVWsmLsXBmKcWBseQjJSD6ahBOGFMjdz2faKDOeP9z%2FeaaEesq37yxRRUtxuq9FKMZ6qzrhzMU87UcVM%3D&mkcid=1&mkrid=711-53200-19255-0&siteid=0&campid=5338434176&customid=&toolid=10001&mkevt=1",
    alt_price_display: "$529.99",
    alt_stock_display: "In stock on eBay",
    review_url: "/reviews/jackery-explorer-1000-v2/",
  },
  {
    id: "wgen3600c",
    name: "Westinghouse WGen3600c — Portable Generator",
    short: "WGen3600c",
    price: 399,
    price_display: "$399",
    rating: "4.8 stars from 4,859 ratings",
    rating_value: 4.8,
    rating_count: 4859,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 4650,
    gas_running_w: 3600,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: null, // runtime not confirmed from the sources reviewed — never invent one
    noise_dba: null, // noise level not confirmed from the sources reviewed
    weight_lb: null, // exact weight unverified (buyer-reported heavy)
    specs: "4,650 peak / 3,600 running watts · gas-only open-frame · 4-gal tank · TT-30R + L5-30R RV outlets · CO sensor",
    fit: "The budget essentials pick — 3,600 running watts with a CO sensor at $399 (down from $499). Open-frame, so louder than an inverter; run it outdoors, away from the house. Out of stock at Walmart as of Nov 29, 2026, so check the listing before you buy. Out of stock at Walmart as of Nov 29, 2026, so check the listing before you buy. Out of stock at Walmart as of Nov 29, 2026, so check the listing before you buy. Out of stock at Walmart as of Nov 29, 2026, so check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4kqHwsn",
    review_url: "/reviews/westinghouse-wgen3600c/",
  },
  {
    id: "igen2500",
    name: "Westinghouse iGen2500 — Inverter Generator",
    short: "iGen2500",
    price: 450,
    price_display: "$450",
    rating: "4.7 stars from 6,300 ratings",
    rating_value: 4.7,
    rating_count: 6300,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 2500,
    gas_running_w: 2200,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: null, // runtime not stated on the review page — never invent one
    noise_dba: 52,
    weight_lb: 47.4,
    specs: "2,500 peak / 2,200 running watts · gas inverter · 52 dBA · 47.4 lb · parallel-ready · CO shutdown · clean power (≤3% THD)",
    fit: "The quiet, light inverter for small loads and campgrounds — 52 dBA and 47.4 lb with the deepest review pool in this batch. Out of stock at Walmart right now, so check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4zuNPz0",
    review_url: "/reviews/westinghouse-igen2500/",
  },
  {
    id: "g12kbn",
    name: "Pulsar G12KBN — Dual Fuel Portable Generator",
    short: "G12KBN",
    price: 999.99,
    price_display: "$999.99",
    rating: "4.3 stars from 650 ratings",
    rating_value: 4.3,
    rating_count: 650,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 12000,
    gas_running_w: 9500,
    propane_peak_w: 10800,
    propane_running_w: 8550,
    runtime_h: null, // runtime not verified on the review page — never invent one
    noise_dba: 74,
    weight_lb: 209, // compare table: 209–214 lb, sources disagree
    specs: "12,000 peak / 9,500 running watts on gas · 10,800 peak / 8,550 running on propane · 50-amp outlet · 74 dB · 209–214 lb",
    fit: "Whole-home watts on a dual-fuel budget — 9,500 running watts and a 50-amp outlet, listed at $999.99 but still out of stock at Walmart as of Dec 22, 2026 (seller Skytech today — it flips daily; no was-price shown now). Its 10,500W GD10KBN sibling is in stock at $999, if inverter output matters more than the last 1,500 running watts. Open-frame and loud (74 dB), very heavy, and no CO shutoff — run it well away from the house. The eBay listing at $929.99 has also sold out, so there is no buyable route right now — check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4kpDiRS",
    review_url: "/reviews/pulsar-g12kbn/",
  },
  {
    id: "delta3classical1000",
    name: "EcoFlow DELTA 3 Classical 1000 — Portable Power Station",
    short: "DELTA 3 Classical 1000",
    price: 529.00,
    price_display: "$529.00",
    rating: "4.4 stars from 2,409 ratings",
    rating_value: 4.4,
    rating_count: 2409,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 1024,
    continuous_w: 1800,
    surge_w: 3600,
    solar_input_w: 500,
    runtime_h: null,
    noise_dba: 0, // silent — ≤30 dB per EcoFlow, no engine
    weight_lb: 26.7,
    specs: "1,024 Wh LiFePO4 battery · 1,800W continuous / 3,600W surge · 500W solar input · 26.7 lb · 0–80% charge in about 45 minutes",
    fit: "No fuel, no fumes, safe indoors — 1,800W of clean power in a 26.7 lb box, at $529.00 (down from $699). Runs a fridge for hours, not days; add solar panels for longer outages.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4Cahpwj",
    review_url: "/reviews/ecoflow-delta-3-classical-1000/",
  },
  {
    id: "gxs4300i",
    name: "A-iPower GXS4300i — Inverter Generator",
    short: "GXS4300i",
    price: 599.99,
    price_display: "$599.99",
    rating: "4.8 stars from 72 ratings",
    rating_value: 4.8,
    rating_count: 72,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 4300,
    gas_running_w: 3450,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "up to 9.5 hours at 25% load",
    noise_dba: null, // DISPUTED: 62 dB per A-iPower spec sheet (at half load) vs 52 dBA advertised on Walmart — never pick one
    weight_lb: 48.9,
    specs: "4,300 peak / 3,450 running watts · gas inverter · CO sensor · electric start · 48.9 lb · up to 9.5 hours at 25% load",
    fit: "A mid-size inverter with a CO sensor and electric start at $599.99 (was $499.99 Nov 27–Dec 3, 2026) — but the noise figure is disputed (62 dB spec sheet vs 52 dBA listing), so do not buy it for quiet campground use on the claim alone. Thin review pool: 72 ratings.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/3VG15CZ",
    review_url: "/reviews/a-ipower-gxs4300i/",
  },
  {
    id: "ai4000s",
    name: "Aceup Energy AI4000S — Inverter Generator",
    short: "AI4000S",
    price: 364.99,
    price_display: "$364.99",
    rating: "4.2 stars from 180 ratings",
    rating_value: 4.2,
    rating_count: 180,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 4000,
    gas_running_w: 3200, // Walmart listing states 3,200 running watts; the manual states 3,400 — roster uses the listing figure
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "up to 8.5 hours at 25% load",
    noise_dba: null, // no dBA figure verified — never invent one
    weight_lb: 50.7,
    specs: "4,000 peak / 3,200 running watts (manual states 3,400) · gas inverter · CO sensor · 50.7 lb · up to 8.5 hours at 25% load",
    fit: "The cheapest in-stock inverter in this batch at $458.99 (down from $599.99) — 3,200 running watts with a CO sensor. Note the running-watts conflict: the listing says 3,200, the manual says 3,400; we use the listing figure.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/3WL1Lr2",
    review_url: "/reviews/aceup-energy-ai4000s/",
  },
  {
    id: "wen4750w",
    name: "WEN 4750W Generator 56475 — Portable Generator",
    short: "4750W 56475",
    price: 525,
    price_display: "$525",
    rating: "4.3 stars from 137 ratings",
    rating_value: 4.3,
    rating_count: 137,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 4750,
    gas_running_w: 3750,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: null, // runtime not verified on the review page — never invent one
    noise_dba: null, // no dBA figure verified — never invent one
    weight_lb: null, // weight not verified on the review page — never invent one
    specs: "4,750 peak / 3,750 running watts · gas open-frame · electric start · RV-ready",
    fit: "Electric-start open-frame power for the essentials at $525 — RV-ready, but loud and heavy like every open-frame unit; run it outdoors, away from the house. Out of stock at Walmart right now, so check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4ADV3l0",
    review_url: "/reviews/wen-4750w-56475/",
  },
  {
    id: "g1200sg",
    name: "Pulsar G1200SG — Portable Generator",
    short: "G1200SG",
    price: 179,
    price_display: "$179",
    rating: "4.0 stars from 326 ratings",
    rating_value: 4.0,
    rating_count: 326,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 1200,
    gas_running_w: 900,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: null, // runtime conflicts across sources (5 vs 8.5 hours) — never pick one
    noise_dba: null, // noise conflicts across sources (65 vs 78 dB for sibling models) — never pick one
    weight_lb: 40, // ~40 lb per the manual
    specs: "1,200 peak / 900 running watts · 2-stroke gas — 40:1 gas/oil mix · ~40 lb · 1-gal tank · recoil start",
    fit: "The cheapest generator in this batch at $179 — a light 2-stroke for the smallest loads only, and it needs a 40:1 gas/oil mix. Back in stock at Walmart as of Nov 20, 2026.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/3V5eJz8",
    review_url: "/reviews/pulsar-g1200sg/",
  },
  {
    id: "wendf472",
    name: "WEN DF472 — Dual Fuel Portable Generator",
    short: "DF472",
    price: 499.52,
    price_display: "$499.52",
    rating: "4.3 stars from 9 ratings",
    rating_value: 4.3,
    rating_count: 9,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 4750,
    gas_running_w: 3800,
    propane_peak_w: 4350,
    propane_running_w: 3500,
    runtime_h: "~11 hours on gasoline at 50% load",
    noise_dba: null, // no dBA figure verified — never invent one
    weight_lb: 103.2,
    specs: "4,750 peak / 3,800 running watts on gas · 4,350 peak / 3,500 running on propane · 120/240V · 103.2 lb · recoil start only · no CO sensor listed",
    fit: "Dual fuel and 240V for the essentials at $499.52 — but recoil start only, no CO sensor listed, and a thin review pool (9 ratings), so the 4.3-star average is early, not proven. Out of stock at Walmart right now, so check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4tadlYD",
    review_url: "/reviews/wen-df472/",
  },
  {
    id: "wgen9500dfc",
    name: "Westinghouse WGen9500DFc — Dual Fuel Portable Generator",
    short: "WGen9500DFc",
    price: 1049,
    price_display: "$1,049",
    rating: "4.82 stars from 24,633 ratings", // BV product-specific count; PDP count (~48,176) is family-wide
    rating_value: 4.82,
    rating_count: 24633,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 12500,
    gas_running_w: 9500,
    propane_peak_w: 11200,
    propane_running_w: 8500,
    runtime_h: "up to 12 hours on gas at 25% load",
    noise_dba: 74,
    weight_lb: 212,
    specs: "12,500 peak / 9,500 running watts on gas · 11,200 peak / 8,500 running on propane · up to 12 hours at 25% load · 74 dBA · CO sensor · transfer-switch ready · 212 lb",
    fit: "The big dual-fuel home-backup unit with a CO sensor — 9,500 running watts and a transfer-switch outlet. Back in stock at Walmart as of Dec 15, 2026 at $1,049, sold by Westinghouse Outdoor Power; the non-CO-sensor WGen9500DF is out of stock as of Dec 8, 2026.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/205592694",
    review_url: "/reviews/westinghouse-wgen9500dfc/",
  },
  {
    id: "champion201319",
    name: "Champion 201319 4500W Dual Fuel Inverter — Portable Inverter Generator",
    short: "Champion 201319",
    price: 999,
    price_display: "$999",
    rating: "4.8 stars from 200 ratings",
    rating_value: 4.8,
    rating_count: 200,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 4500,
    gas_running_w: 3500,
    propane_peak_w: 4500,
    propane_running_w: 3150,
    runtime_h: "up to 14 hours on gas at 25% load, 21 hours on propane",
    noise_dba: 61,
    weight_lb: null, // weight not published on the sources checked — never invent one
    specs: "4,500 peak / 3,500 running watts on gas · 4,500 peak / 3,150 running on propane · up to 14 hours on gas at 25% load · 61 dBA · CO Shield · TT-30R RV outlet · <3% THD",
    fit: "A quiet dual-fuel inverter for RV and essentials backup — 61 dBA with CO Shield and electric start at $999 as of Dec 23, 2026, sold by Champion Power Equipment, Inc. — down from $1,029 under SuperGen, which puts it $100 above the quieter Westinghouse iGen5000c at $899, though this one burns propane too. The 3,500 running watts cover a fridge, lights, and furnace fan.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4fRZAIF",
    review_url: "/reviews/champion-201319-4500w-dual-fuel-inverter/",
  },
  {
    id: "river2pro",
    name: "EcoFlow RIVER 2 Pro — Portable Power Station",
    short: "RIVER 2 Pro",
    price: 369,
    price_display: "$369",
    rating: "4.5 stars from 853 ratings",
    rating_value: 4.5,
    rating_count: 853,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 716, // Walmart unit is the RIVER 2 Pro 700 (716Wh) variant; the standard RIVER 2 Pro is 768Wh
    continuous_w: 800,
    surge_w: 1600,
    solar_input_w: null, // solar input not verified on the sources checked — never invent one
    runtime_h: null,
    noise_dba: 0, // silent — no fuel, no engine
    weight_lb: 18.2,
    specs: "716Wh LiFePO4 battery (Walmart RIVER 2 Pro 700 variant; standard version is 768Wh) · 800W continuous / 1,600W surge · 18.2 lb · 0–100% in about 70 minutes",
    fit: "No fuel, no fumes, safe indoors — 800W of clean power in an 18.2 lb box at $369 (was $549). Runs a fridge for hours, not days; add solar panels for longer outages. Back in stock at Walmart as of Dec 23, 2026.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4jCTSN2",
    review_url: "/reviews/ecoflow-river-2-pro/",
  },
  {
    id: "jackery300v2",
    name: "Jackery Explorer 300 v2 Auto Kit — Portable Power Station",
    short: "Jackery Explorer 300 v2",
    price: 198,
    price_display: "$198",
    rating: "4.4 stars from 304 ratings",
    rating_value: 4.4,
    rating_count: 304,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 288,
    continuous_w: 300,
    surge_w: 600,
    solar_input_w: null, // solar input not verified on the sources checked — never invent one
    runtime_h: null,
    noise_dba: 0, // silent — no fuel, no engine
    weight_lb: 8.1,
    specs: "288Wh LiFePO4 battery · 300W continuous / 600W surge · 8.1 lb · includes 12V auto-charging cable · charges from the wall, car, or sun",
    fit: "The smallest, lightest power station in the roster at $198 — 8.1 lb for phones, a laptop, and lights, with a 12V car-charging cable in the kit. The standalone unit is sold out at Jackery direct. Back in stock at Walmart as of Nov 28, 2026 — only 1 left.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4ATl5kn",
    review_url: "/reviews/jackery-explorer-300-v2-auto-kit/",
  },
  {
    id: "jackery300lifepo4",
    name: "Jackery Explorer 300 LiFePO4 — Portable Power Station",
    short: "Jackery Explorer 300 LiFePO4",
    price: 309,
    price_display: "$309",
    rating: "4.6 stars from 110 ratings",
    rating_value: 4.6,
    rating_count: 110,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 292, // Walmart titles it "E300New 290Wh" (290 vs 292Wh is rounding)
    continuous_w: 300,
    surge_w: null, // surge watts not verified on the sources checked — never invent one
    solar_input_w: null, // solar input not verified on the sources checked — never invent one
    runtime_h: null,
    noise_dba: 0, // silent — no fuel, no engine
    weight_lb: 7.5,
    specs: "292Wh LiFePO4 battery · 300W continuous · 7.5 lb · 4,000+ cycles to 70% · 100W USB-C PD · 5-year warranty",
    fit: "No fuel, no fumes, safe indoors — the lightest power station in the roster at 7.5 lb, at $309 (was $349) — out of stock at Walmart as of Dec 16, 2026. Thin review base (3.53 stars from only 15 Bazaarvoice reviews), so the 4.6-star listing average is early, not proven.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4jdAqoK",
    review_url: "/reviews/jackery-explorer-300-lifepo4/",
  },
  {
    id: "igen12000dfc",
    name: "Westinghouse iGen12000DFc — Dual Fuel Inverter Generator",
    short: "iGen12000DFc",
    price: 1899,
    price_display: "$1,899",
    rating: "4.8 stars from 2,293 ratings",
    rating_value: 4.8,
    rating_count: 2293,
    stock: "out",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 12000,
    gas_running_w: 9000,
    propane_peak_w: 11000,
    propane_running_w: 8100,
    runtime_h: "up to 19 hours on gas at 25% load, 9 hours on propane",
    noise_dba: 64,
    weight_lb: 189,
    specs: "12,000 peak / 9,000 running watts on gas · 11,000 peak / 8,100 running on propane · up to 19 hours at 25% load · 64 dBA · remote start · CO sensor · 50A outlet · 189 lb",
    fit: "Whole-home inverter watts with a CO sensor and remote start — 9,000 running watts on gas. Out of stock at Walmart right now, so check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/48LFyMa",
    review_url: "/reviews/westinghouse-igen12000dfc/",
  },
  {
    id: "igen2800dfc",
    name: "Westinghouse iGen2800DFc — Dual Fuel Inverter Generator",
    short: "iGen2800DFc",
    price: 549,
    price_display: "$549",
    rating: "4.7 stars from 5,346 ratings",
    rating_value: 4.7,
    rating_count: 5346,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 2800,
    gas_running_w: 2200,
    propane_peak_w: 2520,
    propane_running_w: 1980,
    runtime_h: "up to 12 hours on gas at 25% load",
    noise_dba: null, // CONTESTED: 52 dBA in marketing text vs 62 dBA at 25% load in one spec table — never pick one
    weight_lb: 45.4,
    specs: "2,800 peak / 2,200 running watts on gas · 2,520 peak / 1,980 running on propane · up to 12 hours at 25% load · CO sensor · TT-30R RV outlet · 45.4 lb · recoil start only",
    fit: "A light dual-fuel inverter for RV and camping — 45.4 lb with a CO sensor at $549. Noise is contested (52 dBA marketing vs 62 dBA in one spec table). Out of stock at Walmart right now, so check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4AOGWtf",
    review_url: "/reviews/westinghouse-igen2800dfc/",
  },
  {
    id: "igen5000c",
    name: "Westinghouse iGen5000c — Gas Inverter Generator",
    short: "iGen5000c",
    price: 899,
    price_display: "$899",
    rating: "4.7 stars from 7,533 ratings",
    rating_value: 4.7,
    rating_count: 7533,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 5000,
    gas_running_w: 3900,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "up to 18 hours at 25% load, 15 hours at 50% load",
    noise_dba: 52,
    weight_lb: 105.8,
    specs: "5,000 peak / 3,900 running watts · gas inverter · CO sensor · up to 18 hours at 25% load · 52 dBA · 105.8 lb · TT-30R RV outlet",
    fit: "The essentials pick with a CO sensor — 3,900 running watts, quiet at 52 dBA, and in stock at $899. The gas-only twin without the CO sensor is $50 less.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/3WWAgLe",
    review_url: "/reviews/westinghouse-igen5000c/",
  },
  {
    id: "xp13000hx",
    name: "DuroMax XP13000HX — Dual Fuel Portable Generator",
    short: "XP13000HX",
    price: 1399,
    price_display: "$1,399",
    rating: "4.8 stars from 1,463 ratings",
    rating_value: 4.8,
    rating_count: 1463,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 13000,
    gas_running_w: 10500,
    propane_peak_w: 12500,
    propane_running_w: 10000,
    runtime_h: "up to 17 hours on gas at 25% load, 13 hours on propane",
    noise_dba: 74,
    weight_lb: 240,
    specs: "13,000 peak / 10,500 running watts on gas · 12,500 peak / 10,000 running on propane · up to 17 hours at 25% load · 74 dB · CO Alert · 240 lb",
    fit: "The biggest dual-fuel unit in the roster — 10,500 running watts with CO Alert for whole-home backup. Out of stock at Walmart right now, so check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4AcLWYU",
    review_url: "/reviews/duromax-xp13000hx/",
  },
  {
    id: "igen5000",
    name: "Westinghouse iGen5000 — Gas Inverter Generator",
    short: "iGen5000",
    price: 849,
    price_display: "$849",
    rating: "4.7 stars from 16,250 ratings", // PDP count is a variant-family aggregate; BV is 7,819
    rating_value: 4.7,
    rating_count: 16250,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 5000,
    gas_running_w: 3900,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "up to 18 hours at 25% load, 15 hours at 50% load",
    noise_dba: 52,
    weight_lb: 104.7,
    specs: "5,000 peak / 3,900 running watts · gas inverter · up to 18 hours at 25% load · 52 dBA · 104.7 lb · TT-30R RV outlet · no CO sensor",
    fit: "The essentials pick without the CO sensor — 3,900 running watts at $849, $50 less than the iGen5000c twin that adds the sensor. Same core specs otherwise.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4Ciz84R",
    review_url: "/reviews/westinghouse-igen5000/",
  },
  {
    id: "anker-solix-c1000x-gen2",
    name: "Anker SOLIX C1000X Gen 2 — Portable Power Station",
    short: "SOLIX C1000X Gen 2",
    price: 569.99,
    price_display: "$569.99",
    rating: "4.5 stars from 62 ratings",
    rating_value: 4.5,
    rating_count: 62,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 1024,
    continuous_w: 2000,
    surge_w: null, // CONTESTED: 2,400W in the marketing copy vs 3,000W in the spec table — never pick one
    solar_input_w: null, // solar input not verified on the sources checked — never invent one
    runtime_h: null,
    noise_dba: 0, // silent — no fuel, no engine
    weight_lb: 27.12,
    specs: "1,024Wh LiFePO4 battery · 2,000W continuous · 49-minute recharge · 4,000+ cycles · 27.12 lb · charges from the wall or sun",
    fit: "No fuel, no fumes, safe indoors — 2,000W of clean power in a 27.12 lb box at $569.99 (was $799.99). Runs a fridge for hours, not days; add solar panels for longer outages. Surge watts are contested on the listing (2,400W marketing copy vs 3,000W spec table) — we use the 2,000W continuous figure, which both sources agree on. Out of stock at Walmart right now, so check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4zHAtQ2",
    review_url: "/reviews/anker-solix-c1000x-gen-2/",
  },
  {
    id: "wen-df680ix",
    name: "WEN DF680iX — Dual Fuel Inverter Generator",
    short: "DF680iX",
    price: 798,
    price_display: "$798",
    rating: "4.1 stars from 55 ratings",
    rating_value: 4.1,
    rating_count: 55,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 6800,
    gas_running_w: 5100,
    propane_peak_w: 6000,
    propane_running_w: 4500,
    runtime_h: "up to 6.1 hours at half load on gas, 9 hours on propane",
    noise_dba: 64,
    weight_lb: 94.8, // spec table also lists 99.2 lb in one place — roster uses 94.8 lb from the listing
    specs: "6,800 peak / 5,100 running watts on gas · 6,000 peak / 4,500 running on propane · 224cc · 64 dB · 94.8 lb · electric start with recoil backup · up to 6.1 hours at half load",
    fit: "Dual-fuel inverter watts for the essentials — 5,100 running watts on gas at $798. Start method is contested on the listing (electric start with recoil backup in the title vs 'Pull Cord Start' in the spec table) — confirm it with WEN before you buy for someone who cannot pull-start a generator. Out of stock at Walmart right now, so check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4ClqnGW",
    review_url: "/reviews/wen-df680ix/",
  },
  {
    id: "wen-df480ix",
    name: "WEN DF480iX — Dual Fuel Inverter Generator",
    short: "DF480iX",
    price: 647,
    price_display: "$647",
    rating: "4.5 stars from 57 ratings",
    rating_value: 4.5,
    rating_count: 57,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 4800,
    gas_running_w: 4000,
    propane_peak_w: 4320,
    propane_running_w: 3600,
    runtime_h: "up to 7 hours at half load on gas, 12 hours on propane",
    noise_dba: 62,
    weight_lb: 78.5, // weight contested across sources (78.5 lb vs 91 lb) — roster uses 78.5 lb
    specs: "4,800 peak / 4,000 running watts on gas · 4,320 peak / 3,600 running on propane · 224cc · 62 dB · 78.5 lb · push-button start · up to 7 hours at half load",
    fit: "A quiet dual-fuel inverter for RV and essentials backup — 62 dB with push-button start at $647, the best-rated WEN in this batch. Consumer Reports lab-tested it and called its power 'especially clean.' Weight is contested across sources (78.5 lb vs 91 lb). Out of stock at Walmart right now, so check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4zHfPzu",
    review_url: "/reviews/wen-df480ix/",
  },
  {
    id: "wen-56360i",
    name: "WEN 56360i — Inverter Generator",
    short: "56360i",
    price: 498,
    price_display: "$498",
    rating: "4.7 stars from 55 ratings",
    rating_value: 4.7,
    rating_count: 55,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 3600,
    gas_running_w: 2900,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: null, // CONTESTED: 3 hours in the spec table vs "up to 5 hours at half load" in the description — never pick one
    noise_dba: 65,
    weight_lb: 46,
    specs: "3,600 peak / 2,900 running watts · gas inverter · 149cc · 65 dB · 46 lb · pull-cord start · TT-30R RV outlet",
    fit: "A light gas inverter for small loads and campgrounds — 46 lb at $498 (down from $498) with clean power (under 1.2% THD). Runtime is contested on the listing (3 hours in the spec table vs up to 5 hours at half load in the description). Out of stock at Walmart right now, so check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4zJXi5B",
    review_url: "/reviews/wen-56360i/",
  },
  {
    id: "jackery1000plus-restored",
    name: "Jackery Explorer 1000 Plus (Restored) + 100W Mini Panel — Portable Power Station",
    short: "Explorer 1000 Plus (Restored)",
    price: 559,
    price_display: "Last $559.00 (Dec 8, 2026) — listing unavailable",
    rating: "5.0 stars from 5 ratings",
    rating_value: 5.0,
    rating_count: 5,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 1264,
    continuous_w: 2000,
    surge_w: 4000,
    solar_input_w: 800,
    runtime_h: null,
    noise_dba: 0, // silent — no fuel, no engine
    weight_lb: 40,
    specs: "1,264Wh LiFePO4 battery · 2,000W continuous / 4,000W peak · 800W solar input · 40 lb · expandable to ~5kWh · includes 100W Mini solar panel",
    fit: "No fuel, no fumes, safe indoors — 2,000W of clean power with a 100W Mini solar panel in the box. This is a RESTORED unit of a DISCONTINUED model (replaced Sept 2026 by the HomePower 1000 Plus v2). The Walmart listing returns nothing at all as of Dec 19, 2026 — it went out of stock on Dec 9, 2026, and $559 on Dec 8, 2026 is its last price. Runs a fridge for hours, not days; add solar panels for longer outages. Thin review base: 5 ratings, no written reviews.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4eVey0a",
    review_url: "/reviews/jackery-explorer-1000-plus-restored/",
  },
  {
    id: "river3plus",
    name: "EcoFlow RIVER 3 Plus — Portable Power Station",
    short: "RIVER 3 Plus",
    price: 239,
    price_display: "From $239",
    rating: "4.6 stars from 76 ratings",
    rating_value: 4.6,
    rating_count: 76,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 286, // maker figure; the Walmart bundle name says 268Wh — print both, pick neither (see review page)
    continuous_w: 600,
    surge_w: null, // 1,200W with X-Boost is per the bundle variant name only, not a verified surge rating — never invent one
    solar_input_w: null, // solar input watts not verified on the sources checked — never invent one
    runtime_h: null,
    noise_dba: null, // "under 30 dB" per the maker — no single dBA figure verified; not silent-zero like the fanless stations
    weight_lb: 10.4,
    specs: "286Wh LiFePO4 battery (maker figure; bundle name says 268Wh) · 600W continuous (1,200W with X-Boost) · sub-10ms UPS · under 30 dB · 10.4 lb · 0–100% in 1 hour",
    fit: "No fuel, no fumes, safe indoors — 600W of clean power in a 10.4 lb box from $239, with a sub-10ms UPS for a router or CPAP through a short outage. Runs small loads for hours, not days; add solar panels for longer outages. Capacity is contested on the listing (286Wh per EcoFlow vs 268Wh in the bundle name) and the EB600 bundle named in the title has no variant or price shown. Out of stock at Walmart right now, so check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4tozcMf", // verified RIVER 3 Plus item (picker + build footnote + BV confirm today). NOTE: the live review page's own "Check price" link wrongly points at the DELTA 3 item 1108904221 — build-agent fix needed; do NOT copy that link here.
    review_url: "/reviews/ecoflow-river-3-plus/",
  },
  {
    id: "bluetti-ac70",
    name: "BLUETTI AC70 — Portable Power Station",
    short: "AC70",
    price: 549,
    price_display: "$549.00",
    rating: "4.6 stars from 116 ratings",
    rating_value: 4.6,
    rating_count: 116,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 768,
    continuous_w: 1000,
    surge_w: 2000,
    solar_input_w: 500,
    runtime_h: null,
    noise_dba: null, // 45 dB on the review page is the Silent charging mode only (per BLUETTI) — no verified operating-noise figure; never guess
    weight_lb: 22.5,
    specs: "768Wh LiFePO4 battery · 1,000W continuous / 2,000W surge · 500W solar input · 22.5 lb · 850W AC input, 0–100% in about 1.5 hours (Turbo) · Silent charging mode 45 dB",
    fit: "No fuel, no fumes, safe indoors — 1,000W of clean power in a 22.5 lb box at $549.00. Shared listing with the BLUETTI Elite 100 Mini — the AC70 is the 7,680 mAh option; the Mini option is the Elite 100 Mini (1,004.8Wh), a different station — its main variant went out of stock Dec 13, 2026 and the dead listing showed $399.00 (was $429.00) on Dec 21, 2026; sibling variants also show $399.00, but their identity was not re-verified, so none is presented as buyable. The AC70 itself is still $549.00 and out of stock. Runs a fridge for hours, not days; add solar panels for longer outages.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4lcIJnn",
    review_url: "/reviews/bluetti-ac70/",
  },
  {
    id: "wgen7500dfc",
    name: "Westinghouse WGen7500DFc — Dual Fuel Portable Generator",
    short: "WGen7500DFc",
    price: 949,
    price_display: "$949",
    rating: "4.7 stars from 6,064 ratings",
    rating_value: 4.7,
    rating_count: 6064,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 9500,
    gas_running_w: 7500,
    propane_peak_w: 8550,
    propane_running_w: 6750,
    runtime_h: "up to 11 hours on gas at 25% load",
    noise_dba: 72,
    weight_lb: 202.1, // dry weight per Westinghouse spec table
    specs: "9,500 peak / 7,500 running watts on gas · 8,550 peak / 6,750 running on propane · up to 11 hours at 25% load · 72 dBA · CO sensor · transfer-switch ready · 202.1 lb",
    fit: "A 7,500-running-watt dual-fuel unit with a CO sensor and a 30A transfer-switch outlet at $949 — the smaller sibling of the WGen9500DF, same transfer-switch-ready setup. Open-frame, so louder than an inverter, and it needs an electrician-installed connection. Remote start included; runtime is 11 hours on gas at 25% load per Westinghouse's own spec table. Out of stock at Walmart as of Nov 30, 2026, so check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4j2Sao7",
    review_url: "/reviews/westinghouse-wgen7500dfc/",
  },
  {
    id: "jackery2000v2",
    name: "Jackery Explorer 2000 v2 — Portable Power Station",
    short: "Jackery Explorer 2000 v2",
    price: 879,
    price_display: "$879",
    rating: "4.4 stars from 317 ratings",
    rating_value: 4.4,
    rating_count: 317,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 2042, // Jackery maker figure; bundle name says 2,036Wh — rounding difference
    continuous_w: 2200,
    surge_w: 4400,
    solar_input_w: null, // bundle includes one 200W panel; solar input watts not verified on the sources checked — never invent one
    runtime_h: null,
    noise_dba: null, // "<30 dB" per the maker, 45 dB at full load — no single operating figure verified
    weight_lb: 39.5,
    specs: "2,042Wh LiFePO4 battery (maker figure; bundle name says 2,036Wh) · 2,200W continuous / 4,400W surge · <20ms UPS · under 30 dB · 39.5 lb · 0–100% in about 1.7 hours · 4,000 cycles",
    fit: "The big Jackery station — 2,200W continuous for a fridge plus more, with a sub-20ms UPS. Out of stock at Walmart as of Dec 4, 2026 (the $1,189 variant was out of stock as of Nov 24 and was not re-checked); the Pecron F1000LFP at $329 was the in-stock alternative for smaller loads until it went out of stock on Dec 23, 2026. Jackery direct lists the unit-only version at $999 pre-order, shipping Dec 14.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4kuPEYW", // bare /ip/ URL — no slugged URL on the listing
    review_url: "/reviews/jackery-explorer-2000-v2/",
  },
  {
    id: "pecron-f1000lfp",
    name: "PECRON F1000LFP — Portable Power Station",
    short: "F1000LFP",
    price: 329,
    price_display: "$329.00 listed — out of stock (Dec 23, 2026)",
    rating: "4.5 stars from 23 ratings",
    rating_value: 4.5,
    rating_count: 23,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 960,
    continuous_w: 1500,
    surge_w: 3000,
    solar_input_w: 600,
    runtime_h: null,
    noise_dba: 25,
    weight_lb: 23.9,
    specs: "960Wh LiFePO4 battery · 1,500W continuous / 3,000W surge · 600W solar input · 25 dB · 23.9 lb · 1,000W AC input, 0–80% in 50 minutes · <20ms UPS · 3,500+ cycles",
    fit: "No fuel, no fumes, safe indoors — 1,500W of clean power in a 23.9 lb box at $329 (was $369). The cheapest way into a 1,500W station in the roster; runs a fridge for hours, not days. Thin review base (4.5 stars from 23 ratings), so the rating is early, not proven.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4ANVhpR",
    review_url: "/reviews/pecron-f1000lfp/",
  },
  {
    id: "bluetti-elite-30-v2",
    name: "BLUETTI Elite 30 V2 — Portable Power Station",
    short: "Elite 30 V2",
    price: 299.99,
    price_display: "$299.99 listed — out of stock",
    rating: "4.2 stars from 67 ratings",
    rating_value: 4.2,
    rating_count: 67,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 288,
    continuous_w: 600,
    surge_w: null, // 1,500W Power Lifting is a resistive-load mode, not a surge rating — never present it as surge
    solar_input_w: 200,
    runtime_h: null,
    noise_dba: null, // no verified operating-noise figure
    weight_lb: 9.48,
    specs: "288Wh LiFePO4 battery · 600W continuous (1,500W Power Lifting, resistive loads only) · 200W solar input · ≤10ms UPS · 9.48 lb · 3,000+ cycles",
    fit: "Out of stock on Walmart — the Light Sand Grey variant was $259 (was $289.99), and on Dec 21, 2026 the dead listing rose to $299.99 flat. Two unlabeled sibling variants show $299.99 in stock, but their identity is unverified, so none is presented as buyable. A 288Wh LiFePO4 station at 9.48 lb for phones, laptops and lights; the Elite 10 is out of stock too, and the Pecron F1000LFP at $329 is the in-stock step up to 1,500W.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4zNnXP9",
    review_url: "/reviews/bluetti-elite-30-v2/",
  },
  {
    id: "oukitel-p2001-plus",
    name: "OUKITEL P2001 Plus — Portable Power Station",
    short: "P2001 Plus",
    price: 689.99,
    price_display: "$689.99",
    rating: "4.7 stars from 6 ratings",
    rating_value: 4.7,
    rating_count: 6,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 2048,
    continuous_w: 2400,
    surge_w: 4800,
    solar_input_w: 500,
    runtime_h: null,
    noise_dba: null, // no verified operating-noise figure
    weight_lb: 48.5,
    specs: "2,048Wh LiFePO4 battery · 2,400W continuous / 4,800W surge · 500W solar input · <10ms EPS · 48.5 lb · 3,500+ cycles",
    fit: "No fuel, no fumes, safe indoors — 2,400W of clean power in a 48.5 lb box at $689.99, $30.00 more than the Bailibatt 2000W but with a stated 2,048Wh battery the Bailibatt listing never states. Flag: Walmart's Brand field reads FFpower, not OUKITEL — the seller is OUKITEL-Official-US. Thin review base (4.7 stars from 6 ratings), so the rating is early, not proven. In stock at Walmart as of Dec 11, 2026.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4tjxDzd",
    review_url: "/reviews/oukitel-p2001-plus/",
  },
  {
    id: "greenworks-60v-2000w-inverter",
    name: "Greenworks 60V 2000W 4-Slot Battery Inverter",
    short: "Greenworks 60V Inverter",
    price: 748.00,
    price_display: "$748.00",
    rating: "4.2 stars from 20 ratings",
    rating_value: 4.2,
    rating_count: 20,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station", // inverter-only unit modelled as a station so the matcher can surface it; battery_wh is null — it has NO built-in battery
    battery_wh: null, // 0 Ah built in — BATTERIES NOT INCLUDED; up to 1,728Wh only with the owner's own 60V batteries
    continuous_w: 2000,
    surge_w: 3000, // headline/bullets figure; the listing's spec block contradicts with 300W — flagged on the review page
    solar_input_w: null, // no solar input — it charges 60V batteries, it is not a solar station
    runtime_h: null,
    noise_dba: null, // no verified operating-noise figure
    weight_lb: null, // weight/dimensions not published anywhere found — never invent them
    specs: "2,000W continuous / 3,000W surge inverter — BATTERIES NOT INCLUDED (0 Ah built in; up to 1,728Wh with the owner's own 60V batteries) · 3 AC outlets · 1,500W fast charger · smart LCD + Bluetooth app",
    fit: "NOT a standalone power station — an inverter for owners who already own Greenworks 60V batteries, and only for them: with no batteries it does absolutely nothing. Do not compare its $748.00 (was $699.99) against standalone stations as if it were one; the complete Pecron F1000LFP at $329 is the cheaper way into a 1,500W station with a battery included.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/3WQIwwi",
    review_url: "/reviews/greenworks-60v-2000w-inverter/",
  },
  {
    id: "bluetti-elite-10",
    name: "BLUETTI Elite 10 — Portable Power Station",
    short: "Elite 10",
    price: 149.99,
    price_display: "$149.99 listed — out of stock",
    rating: "4.7 stars from 3 ratings",
    rating_value: 4.7,
    rating_count: 3,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 128,
    continuous_w: 200,
    surge_w: 300, // 400W Power Lifting is resistive-only, not a surge rating
    solar_input_w: 100,
    runtime_h: null,
    noise_dba: null, // no verified operating-noise figure
    weight_lb: 3.97,
    specs: "128Wh LiFePO4 battery · 200W continuous / 300W surge (400W Power Lifting, resistive loads only) · 100W solar input · 10ms UPS · 3.97 lb · 3,000+ cycles",
    fit: "No fuel, no fumes, safe indoors — the lightest station in the roster at 3.97 lb, listed at $149.99. Not a Walmart deal: Amazon lists it at $119, stated on the review page. 128Wh runs phones, laptops and lights for hours, not a fridge for a day. Thin review base (4.7 stars from 3 ratings), so the rating is early, not proven. Still out of stock at Walmart as of Dec 21, 2026, when the dead listing ticked up to $149.99 — not buyable right now.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/49eDNqV",
    review_url: "/reviews/bluetti-elite-10/",
  },
  {
    id: "bailibatt-2000w",
    name: "Bailibatt 2000W — Portable Power Station",
    short: "Bailibatt 2000W",
    price: 739.99,
    price_display: "$739.99",
    rating: "4.1 stars from 12 ratings",
    rating_value: 4.1,
    rating_count: 12,
    stock: "out",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: null, // Wh capacity NOT stated anywhere on the listing (31,200 mAh with no voltage) — never compute it
    continuous_w: 2000,
    surge_w: 4000,
    solar_input_w: null, // solar wattage not stated on the listing
    runtime_h: null,
    noise_dba: null, // no verified operating-noise figure
    weight_lb: null, // weight/dimensions not stated on the listing
    specs: "2,000W continuous / 4,000W surge · LiFePO4 · 4,000+ cycles — Wh capacity NOT stated on the listing, so no battery size is claimed",
    fit: "CAUTION: the single written review is 1 star and alleges the unit is mislabelled on wattage; no-name brand with no brand site and no stated Wh capacity, weight or warranty. At $739.99 (was $1,099.99) it costs $30.00 less than the OUKITEL P2001 Plus ($689.99), which states a 2,048Wh battery and a named seller — the OUKITEL is the safer buy for $30.00 more.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4th04gY",
    review_url: "/reviews/bailibatt-2000w/",
  },
  {
    id: "jackery-homepower-1000-v2",
    name: "Jackery HomePower 1000 v2 — Portable Power Station",
    short: "HomePower 1000 v2",
    price: 549,
    price_display: "$549",
    rating: "3.5 stars from 11 ratings",
    rating_value: 3.5,
    rating_count: 11,
    stock: "out",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 1024,
    continuous_w: 1500,
    surge_w: 3000,
    solar_input_w: 400,
    runtime_h: "8 hours", // listing spec-block figure
    noise_dba: null, // no verified operating-noise figure
    weight_lb: null, // weight/dimensions NOT stated on the listing — never invent them
    specs: "1,024Wh LiFePO4 battery · 1,500W continuous / 3,000W surge · 400W solar input · sub-10ms UPS · 6,000 cycles to 70%+ · 50-min Emergency Charge",
    fit: "No fuel, no fumes, safe indoors — 1,500W of clean power at $549 (was $629). Rated 3.5 stars from 11 ratings — a thin base, so treat the rating as early. The Pecron F1000LFP at $329 is the cheaper in-stock 1,500W alternative with a rating; the OUKITEL P2001 Plus at $689.99 is the step up to 2,400W — in stock as of Dec 11, 2026.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/49ge811",
    review_url: "/reviews/jackery-homepower-1000-v2/",
  },
  {
    id: "champion-6500w-rv-ready-inverter",
    name: "Champion 6500W RV Ready Inverter Generator",
    short: "6500W RV Ready",
    price: 999,
    price_display: "Last $999 (Dec 18, 2026) — no price shown now",
    rating: "4.9 stars from 115 ratings",
    rating_value: 4.9,
    rating_count: 115,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 6500,
    gas_running_w: 5000,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "up to 18 hours at 25% load",
    noise_dba: 64,
    weight_lb: null, // weight and tank capacity NOT verified on the listing or the maker spec as read — never invent them
    specs: "6,500 peak / 5,000 running watts on gas · up to 18 hours at 25% load · 64 dBA at 23 feet · CO Shield auto-shutoff · TT-30R RV outlet · <3% THD",
    fit: "Gasoline only — not the dual-fuel 6500W (model 201532, 5,250 running watts), a different unit; this is the gas-only model 201513. Out of stock at Walmart as of Dec 19, 2026, with no price shown at all — it was $999 on Dec 18, 2026, and it was the roster's named RV pick until that day. On paper: 5,000 running watts with a 4.9-star base of 115 ratings, CO Shield and an RV-ready TT-30R. The buyable RV inverters today are the Westinghouse iGen5000c at $899 (3,900 running watts, 52 dBA, TT-30R) and the dual-fuel Pulsar PGX60BiSRCO at $799 (5,400 running watts). Weight and tank capacity were not verified, so neither is quoted here. No remote start listed.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/18034608937",
    review_url: "/reviews/champion-6500w-rv-ready-inverter/",
  },
  {
    id: "jackery-explorer-2000-v2-solar-bundle",
    name: "Jackery Explorer 2000 v2 + 2×100W Mini Solar Panels — Portable Power Station",
    short: "Explorer 2000 v2 Solar Bundle",
    price: 999,
    price_display: "$999",
    rating: "4.6 stars from 10 ratings",
    rating_value: 4.6,
    rating_count: 10,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 2042,
    continuous_w: 2200,
    surge_w: null, // surge wattage NOT stated on the Jackery product page as read — never invent one
    solar_input_w: null, // bundle includes two 100W Mini panels; the station's solar input watts are not stated on the sources checked
    runtime_h: null,
    noise_dba: null, // "<30 dB" per the maker — no single operating figure verified
    weight_lb: 39.5, // 17.9 kg per Jackery
    specs: "2,042Wh LiFePO4 battery · 2,200W continuous · 2×100W Mini solar panels included · ≤20ms UPS · under 30 dB · 39.5 lb · LiFePO4 rated 10+ years",
    fit: "A DISTINCT SKU from the standalone Explorer 2000 v2 ($879) — the same 2,042Wh / 2,200W station, but with two 100W Mini panels instead of one 200W panel, at $999 ($380 below Jackery direct) — but OUT OF STOCK at Walmart as of Dec 12, 2026 (sold by Walmart.com); $999 is the last live price. Rated 4.6 stars from 10 ratings for this exact bundle — a thin base. Not expandable — 2,042Wh is the ceiling. Check the listing before you buy.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/15009717653",
    review_url: "/reviews/jackery-explorer-2000-v2-solar-bundle/",
  },
  {
    id: "pulsar-pg12000b",
    name: "Pulsar PG12000B — Dual Fuel Portable Generator",
    short: "PG12000B",
    price: 1091.47,
    price_display: "$1,091.47",
    rating: "3.9 stars from 169 ratings",
    rating_value: 3.9,
    rating_count: 169,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 12000,
    gas_running_w: 9500,
    propane_peak_w: 12000, // Pulsar's spec table lists 9,500W running for BOTH fuels — quoted as listed
    propane_running_w: 9500,
    runtime_h: "up to 12 hours at 50% load",
    noise_dba: 74,
    weight_lb: 209,
    specs: "12,000 peak / 9,500 running watts · dual fuel · up to 12 hours at 50% load · 74 dB · 14-50R transfer-switch outlet · 209 lb",
    fit: "12,000 peak / 9,500 running watts for $1,091.47 (was $1,299) — the most watts per dollar in today's set while it was in stock, sold by Brandsmart USA. Out of stock at Walmart as of Dec 5, 2026. Flags, stated plainly: NO carbon-monoxide auto-shutoff (Pulsar's own spec table says so), and a CARB conflict — the Walmart title says CARB Approved while Pulsar's spec sheet says CARB Certified: No. Not an inverter and not parallel capable. The weakest rating in today's set (3.9 stars from 169 ratings), with both poles quoted on the review page.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4j7EvuI", // verified resolving to item 695477131
    review_url: "/reviews/pulsar-pg12000b/",
  },
  {
    id: "pulsar-pgx60bisrco",
    name: "Pulsar PGX60BiSRCO — Dual Fuel Inverter Generator",
    short: "PGX60BiSRCO",
    price: 799,
    price_display: "$799",
    rating: "4.6 stars from 36 ratings",
    rating_value: 4.6,
    rating_count: 36,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 6000,
    gas_running_w: 5400,
    propane_peak_w: 5400,
    propane_running_w: 4600,
    runtime_h: "up to 6.5 hours at 50% load on gas",
    noise_dba: 67,
    weight_lb: 93.5,
    specs: "6,000 peak / 5,400 running watts on gas · 5,400 peak / 4,600 running on propane · up to 6.5 hours at 50% load · 67 dB · remote start · CO detection with auto shutoff · 93.5 lb",
    fit: "$799 and in stock as of Dec 19, 2026 — the Champion 6500W it used to undercut by $200 went out of stock that day with no price shown, so this is now the buyable 5,000W-plus RV inverter, with dual fuel and a key-fob remote start. 5,400 running watts on gas, 4,600 on propane, with CO detection and auto shutoff and a 14-50R outlet. Other sellers on the same listing start at $919.97.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4fJT0UJ",
    review_url: "/reviews/pulsar-pgx60bisrco/",
  },
  {
    id: "wen-df451i",
    name: "WEN DF451i — Dual Fuel Inverter Generator",
    short: "DF451i",
    price: 879.99,
    price_display: "$879.99",
    rating: "4.6 stars from 23 ratings",
    rating_value: 4.6,
    rating_count: 23,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 4500,
    gas_running_w: 3500,
    propane_peak_w: 4500,
    propane_running_w: 3150,
    runtime_h: "up to 8.5 hours at 50% load on gas",
    noise_dba: 58, // WEN's own 58 dBA at quarter load; one retailer table lists 63 dB — flagged on the review page
    weight_lb: 100,
    specs: "4,500 peak / 3,500 running watts on gas · 4,500 peak / 3,150 running on propane · up to 8.5 hours at 50% load · 58 dBA at quarter load · keyless electric start · 100 lb",
    fit: "Out of stock on Walmart as of Nov 26, 2026 — no Add to cart, Notify-me only, so none is presented as buyable. At $879.99 it is the quietest dual-fuel inverter in today's set (58 dBA at quarter load, WEN's own figure — one retailer table lists 63 dB, flagged on the review page) with auto fuel selection and keyless electric start. The in-stock Pulsar PGX60BiSRCO at $799 covers the same job for less; the Champion 6500W went out of stock too on Dec 19, 2026 with no price shown, so there is no gas-only Champion step up to buy today. No CO sensor is listed in the published specifications — stated as not listed, not as a confirmed absence.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/1800120129",
    review_url: "/reviews/wen-df451i/",
  },
  {
    id: "champion-7250w-open-frame-inverter",
    name: "Champion 7250W Open Frame Inverter Generator",
    short: "7250W Open Frame",
    price: 999,
    price_display: "Last $999 (Dec 18, 2026) — no price shown now",
    rating: "4.5 stars from 6 ratings",
    rating_value: 4.5,
    rating_count: 6,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "open-frame", // open-frame inverter — the open-frame chassis is what the matcher's quiet penalty keys on
    gas_peak_w: 7250,
    gas_running_w: 5500,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "up to 15 hours at 25% load",
    noise_dba: 69,
    weight_lb: 111.6,
    specs: "7,250 peak / 5,500 running watts · gas-only open-frame inverter · up to 15 hours at 25% load · 69 dBA at 23 feet · CO Shield · TT-30R + L14-30R · 111.6 lb",
    fit: "Gas-only — no propane option, and the sibling Champion 6500W page has a dual-fuel lookalike; do not confuse them. Out of stock at Walmart as of Dec 19, 2026, with no price shown — it was $999 on Dec 18, 2026, one of five Champion listings that emptied the same day. On paper: 5,500 running watts with CO Shield and a TT-30R + L14-30R outlet pair. Thin review base (4.5 stars from 6 ratings), so the rating is early, not proven.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/18037912019",
    review_url: "/reviews/champion-7250w-open-frame-inverter/",
  },
  {
    id: "pulsar-gd10kbn",
    name: "Pulsar GD10KBN — Dual Fuel Inverter Generator",
    short: "GD10KBN",
    price: 999,
    price_display: "$999",
    rating: "4.3 stars from 650 ratings",
    rating_value: 4.3,
    rating_count: 650,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 10500,
    gas_running_w: 8000,
    propane_peak_w: 9400,
    propane_running_w: 7200,
    runtime_h: "up to 10 hours at half load on gasoline",
    noise_dba: 68, // spec-block figure; the listing copy claims 50 dB and one buyer measured ~72–75 dB — flagged on the review page
    weight_lb: 125,
    specs: "10,500 peak / 8,000 running watts on gas · 9,400 peak / 7,200 running on propane · up to 10 hours at half load · 68 dB · electric push-button start · 14-50R RV outlet · 125 lb",
    fit: "$999 and back in stock at Walmart as of Dec 18, 2026 (seller Skytech) — but read the rating honestly: the PDP's 4.3 stars from 650 ratings is a FAMILY FIGURE aggregating every wattage variant on the listing; the 10,500W variant's own base is 3.97 stars from 37 Bazaarvoice reviews. Noise is contested too — the spec block says 68 dB, the listing copy claims 50 dB, and one buyer measured roughly 72–75 dB; 68 dB is the figure used here. This 10,500W variant is the only buyable one today: the 12,000W variant ($999.99) and the 15,000W ($1,299) variant are both out of stock as of Dec 18, 2026 and are never presented as buyable. At the same $999, the Westinghouse WGen9500DF gives you 1,500 more running watts and a far deeper owner base; this Pulsar is the inverter with cleaner output. That is the honest trade.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/12533757646",
    review_url: "/reviews/pulsar-gd10kbn/",
  },
  {
    id: "champion-4000w-dual-fuel-inverter-201050",
    name: "Champion 4000W Dual Fuel Inverter Generator (201050)",
    short: "Champion 4000W Dual Fuel",
    price: 739,
    price_display: "$739",
    rating: "4.8 stars from 420 ratings",
    rating_value: 4.8,
    rating_count: 420,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 4000,
    gas_running_w: null, // running watts not stated on the listing — never invent one
    propane_peak_w: null, // propane watts not stated on the listing — never invent one
    propane_running_w: null, // propane watts not stated on the listing — never invent one
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: null, // no verified noise figure on the listing — never invent one
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "4,000 peak watts · dual fuel (gasoline/propane) · CO Shield · RV-ready · running watts not stated on the listing",
    fit: "Dual-fuel 4,000 peak watts at $739 with CO Shield and a deep review pool (4.8 stars from 420 ratings). Sold by marketplace seller SuperGen Products — shipping may be restricted, arrives Dec 4–10. Running watts not stated on the listing, so the matcher does not rank it on running watts — compare on peak watts and price.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/4000-Watt-Dual-Fuel-RV-Ready-Portable-Inverter-Generator-with-Quiet-Technology-and-CO-Shield/5945694560",
    review_url: "/reviews/champion-4000w-dual-fuel-inverter-201050/",
  },
  {
    id: "powersmart-2500w",
    name: "PowerSmart 2500W Inverter Generator",
    short: "PowerSmart 2500W",
    price: 259.99,
    price_display: "$259.99",
    rating: "4.4 stars from 1,790 ratings",
    rating_value: 4.4,
    rating_count: 1790,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 2500,
    gas_running_w: null, // running watts not stated on the listing — never invent one
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: null, // no verified noise figure on the listing — never invent one
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "2,500 peak watts · gas inverter · CO Detect · low-oil shutdown · running watts not stated on the listing",
    fit: "The cheapest in-stock inverter in this batch at $259.99 (was $489.99, Black Friday) — 2,500 peak watts with CO Detect, sold by marketplace seller DOBEST and Fulfilled by Walmart. Read the rating honestly: the PDP's 4.4 stars from 1,790 ratings is a FAMILY FIGURE covering the variant family; the variant base is 4.44 stars from 1,246 Bazaarvoice reviews. Running watts not stated on the listing.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/PowerSmart-2500W-Portable-Inverter-Gas-Generator-CO-Detect-Super-Quiet-Low-Oil-Shutdown-for-Camping/924589416",
    review_url: "/reviews/powersmart-2500w-inverter-generator/",
  },
  {
    id: "firman-w01781",
    name: "Firman W01781 2100/1700W Inverter Generator",
    short: "Firman W01781",
    price: 513.35,
    price_display: "$513.35",
    rating: "4.5 stars from 245 ratings",
    rating_value: 4.5,
    rating_count: 245,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 2100,
    gas_running_w: 1700,
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: null, // no verified noise figure on the listing — never invent one
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "2,100 peak / 1,700 running watts · gas inverter · Whisper Series muffler",
    fit: "A quiet-series 2,100 peak / 1,700 running watts at $513.35, sold and shipped by Walmart. Whisper Series muffler, 4.5 stars from 245 ratings. Small-load and camping size — not a whole-home unit.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/Firman-W01781-2100-1700W-Portable-Gas-Inverter-Generator-with-Whisper-Series-Muffler/55267116",
    review_url: "/reviews/firman-w01781/",
  },
  {
    id: "jackery-homepower-3000-v2",
    name: "Jackery HomePower 3000 v2 — Portable Power Station",
    short: "HomePower 3000 v2",
    price: 1199,
    price_display: "$1,199",
    rating: "3.9 stars from 18 ratings",
    rating_value: 3.9,
    rating_count: 18,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 3070,
    continuous_w: null, // no single continuous-watts figure on the listing — title cites "3600W Surge 7200W Output" only; never resolve an ambiguous figure
    surge_w: null, // no single surge figure on the listing — title cites "3600W Surge 7200W Output" only
    solar_input_w: null, // solar input not verified on the sources checked — never invent one
    runtime_h: null,
    noise_dba: 0, // silent — no fuel, no engine
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "3,070Wh LiFePO4 battery · listing title cites 3,600W surge / 7,200W output · continuous watts not separately stated",
    fit: "No fuel, no fumes, safe indoors — 3,070Wh of home backup at $1,199 (was $1,699, Black Friday). The listing title cites 3,600W surge / 7,200W output but states no single continuous-watts figure, so the matcher does not rank it on continuous watts — compare on capacity and price. Thin review base (3.9 stars from 18 ratings), so the rating is early, not proven.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/Jackery-HomePower-3000-Portable-Power-Station-Essential-3070Wh-Home-Backup-with-3600W-Surge-7200W-Output-for-Power-Outage-Emergencies-and-RV-Use/17876708185",
    review_url: "/reviews/jackery-homepower-3000-v2/",
  },
  {
    id: "pulsar-gx400bn",
    name: "Pulsar GX400BN 4000W Dual Fuel Inverter Generator",
    short: "Pulsar GX400BN",
    price: 419,
    price_display: "$419",
    rating: "4.2 stars from 143 ratings",
    rating_value: 4.2,
    rating_count: 143,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 4000,
    gas_running_w: null, // running watts not stated on the listing — never invent one
    propane_peak_w: null, // propane watts not stated on the listing — never invent one
    propane_running_w: null, // propane watts not stated on the listing — never invent one
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: null, // no verified noise figure on the listing — never invent one
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "4,000 peak watts · dual fuel (gasoline/propane) · CO Alert · USB · 30A RV outlet · running watts not stated on the listing",
    fit: "Dual-fuel 4,000 peak watts at $419 (was $499, Black Friday) with CO Alert, USB and a 30A RV outlet — sold by marketplace seller Skytech. The PDP's 4.2 stars from 143 ratings is the display figure (Bazaarvoice reads 3.85 from 85 — the review page carries data-bv-live-stats=\"false\"). Running watts not stated on the listing.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/Pulsar-Dual-Fuel-Inverter-Generator-4000W-GX400BN-Portable-CO-Alert-USB-30A-RV-Quiet/5130396530",
    review_url: "/reviews/pulsar-gx400bn/",
  },
  {
    id: "champion-11000w-inverter-201407",
    name: "Champion 11000W Inverter Generator (201407)",
    short: "Champion 11000W",
    price: 1949,
    price_display: "$1,949",
    rating: "4.8 stars from 162 ratings",
    rating_value: 4.8,
    rating_count: 162,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 11000,
    gas_running_w: null, // running watts not stated on the listing — never invent one
    propane_peak_w: null, // gasoline-only — no propane option
    propane_running_w: null, // gasoline-only — no propane option
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: null, // no verified noise figure on the listing — never invent one
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "11,000 peak watts · gasoline-only · wireless remote start · CO Shield · running watts not stated on the listing",
    fit: "Whole-home inverter watts — 11,000 peak watts at $1,949 with wireless remote start and CO Shield. GASOLINE-ONLY — no propane option. The other seller on the listing charges $1,999. Shipping may be restricted, arrives Dec 4–10. Running watts not stated on the listing.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/Champion-Power-Equipment-11-000-Watt-Wireless-Remote-Start-Portable-Inverter-Generator-with-CO-Shield/5539351137",
    review_url: "/reviews/champion-11000w-inverter-201407/",
  },
  {
    id: "wen-56235ix",
    name: "WEN 56235iX 2350W Inverter Generator",
    short: "WEN 56235iX",
    price: 484,
    price_display: "$484",
    rating: "No ratings yet",
    rating_value: 0,
    rating_count: 0,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 2350,
    gas_running_w: null, // running watts not stated on the listing — never invent one
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: null, // no verified noise figure on the listing — never invent one
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "2,350 peak watts · gas inverter · fuel shut-off · CO sensor · running watts not stated on the listing",
    fit: "Super-quiet, ultra-lightweight 2,350 peak watts with fuel shut-off and a CO sensor — OUT OF STOCK at Walmart right now ($484 shown but no Add to cart, Notify me only), so check the listing before you buy. No ratings yet on this listing. Running watts not stated on the listing.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/WEN-Super-Quiet-Ultra-Lightweight-2350-Watt-Portable-Inverter-Generator-with-Fuel-Shut-Off-and-CO-Sensor/868660192",
    review_url: "/reviews/wen-56235ix/",
  },
  {
    id: "powersmart-4400w",
    name: "PowerSmart 4400W Gas Portable Inverter Generator",
    short: "PowerSmart 4400W",
    price: 279.79,
    price_display: "$279.79",
    rating: "4.2 stars from 2,463 ratings",
    rating_value: 4.2,
    rating_count: 2463,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 4400,
    gas_running_w: 3600,
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: 69, // spec-block figure; the feature text claims a maximum of 76 dB — flagged on the review page
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "4,400 peak / 3,600 running watts · gas inverter · 223cc · 69 dB (feature text claims 76 dB max) · EPA compliant",
    fit: "A Black Friday standout — 4,400 peak / 3,600 running watts at $279.79 (was $509.99), sold by marketplace seller DOBEST. Noise is contested: the spec block says 69 dB, the feature text says a maximum of 76 dB; 69 dB is the figure used here.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/PowerSmart-4400-Watt-Powered-for-Outdoor-and-Home-Use-EPA-Compliant-Gas-Portable-Inverter-Generator/515940832",
    review_url: "/reviews/powersmart-4400w-inverter-generator/",
  },
  {
    id: "maxpeedingrods-4850w",
    name: "Maxpeedingrods 4850W Open Frame Inverter Generator",
    short: "Maxpeedingrods 4850W",
    price: 299,
    price_display: "$299",
    rating: "4.2 stars from 67 ratings",
    rating_value: 4.2,
    rating_count: 67,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 4850,
    gas_running_w: null, // running watts not stated on the listing — never invent one
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: 72,
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "4,850 peak watts · gas open-frame inverter · 72 dB · recoil start · running watts not stated on the listing",
    fit: "Open-frame 4,850 peak watts at $299 (was $409.99, Flash Deal) — but only 1 left at Walmart, and loud at 72 dB: the open-frame trade-off for the price. Recoil start, sold by maXpeedingrods and Fulfilled by Walmart. Running watts not stated on the listing.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/Maxpeedingrods-4850-Watt-Portable-Inverter-Generator-Open-Frame-Generator-Gasoline-Power-for-Home-Backup-Camping-Recoil-Start/16119868608",
    review_url: "/reviews/maxpeedingrods-4850w-inverter-generator/",
  },
  {
    id: "a-ipower-gxs4300id",
    name: "A-iPower GXS4300iD 4300W Dual Fuel Inverter Generator",
    short: "A-iPower GXS4300iD",
    price: 549.99,
    price_display: "$549.99",
    rating: "4.6 stars from 41 ratings",
    rating_value: 4.6,
    rating_count: 41,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 4300,
    gas_running_w: 3500,
    propane_peak_w: null, // propane watts not stated on the listing — never invent one
    propane_running_w: null, // propane watts not stated on the listing — never invent one
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: null, // no verified noise figure for this dual-fuel unit on the listing — the 62 dB figure belongs to the gas-only twin; never invent one
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "4,300 peak / 3,500 running watts on gas · dual fuel (gasoline/propane) · Fuel Sense · CO sensor · recoil start",
    fit: "Dual-fuel 4,300 peak / 3,500 running watts at $549.99 (was $749.99) with Fuel Sense and a CO sensor — sold by marketplace seller AiPower. A second seller on the same listing charges $749.99. Distinct from the gas-only A-iPower 4300W twin ($499.99).",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/A-iPower-4300-Watts-Dual-Fuel-Portable-Inverter-Generator-with-Recoil-Start-Fuel-Sense-and-CO-Sensor/19358220715",
    review_url: "/reviews/a-ipower-gxs4300id/",
  },
  {
    id: "efurden-4400w",
    name: "Efurden 4400W Portable Inverter Generator",
    short: "Efurden 4400W",
    price: 269.99,
    price_display: "$269.99",
    rating: "4.7 stars from 964 ratings",
    rating_value: 4.7,
    rating_count: 964,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 4400,
    gas_running_w: null, // running watts not stated on the listing — never invent one
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: 72, // 72 dB at 23 ft per the spec block
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "4,400 peak watts · gas inverter · 72 dB at 23 ft · RV-ready · EPA compliant · running watts not stated on the listing",
    fit: "The value pick of the day — 4,400 peak watts at $269.99 (was $529.99, Black Friday) with the deepest review pool in this batch (4.7 stars from 964 ratings). 72 dB at 23 ft, sold by Efurden US and Fulfilled by Walmart. Running watts not stated on the listing.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/Efurden-4400-Watt-Portable-Inverter-Generator-Gas-Powered-Generator-for-Emergency-Home-Backup-Outdoor-Camping-RV-Ready-EPA-Compliant/15321201424",
    review_url: "/reviews/efurden-4400w-inverter-generator/",
  },
  {
    id: "powersmart-4300w",
    name: "PowerSmart 4300W Portable Inverter Generator (DB5041)",
    short: "PowerSmart 4300W",
    price: 279.99,
    price_display: "$279.99",
    rating: "4.2 stars from 5 ratings",
    rating_value: 4.2,
    rating_count: 5,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 4300,
    gas_running_w: 3500,
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: null, // no verified noise figure on the listing — never invent one
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "4,300 peak / 3,500 running watts · gas inverter · 223cc · 30A RV-ready · EPA compliant",
    fit: "4,300 peak / 3,500 running watts at $279.99 (was $319.99, Black Friday) with a 30A RV outlet — sold by marketplace seller AMERISUN, not DOBEST. Thin review base (4.2 stars from only 5 ratings), so the rating is early, not proven.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/PowerSmart-4300-Watt-Portable-Inverter-Generator-3500-Rated-Watts-223cc-Gas-Powered-Engine-30A-RV-Ready-EPA-Compliant-Home-Backup-Camping-Emergency/20063914485",
    review_url: "/reviews/powersmart-4300w-inverter-generator/",
  },
  {
    id: "efurden-2500w",
    name: "Efurden 2500W Portable Inverter Generator",
    short: "Efurden 2500W",
    price: 299.59,
    price_display: "$299.59",
    rating: "4.3 stars from 12 ratings",
    rating_value: 4.3,
    rating_count: 12,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 2500,
    gas_running_w: 1800,
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: 58,
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "2,500 surge / 1,800 continuous watts · gas inverter · 58 dB · CO shutdown",
    fit: "A light 2,500 surge / 1,800 continuous watts at $299.59 (was $549.99, Black Friday) with CO shutdown, quiet at 58 dB. Thin review base (4.3 stars from 12 ratings) and the rating may be shared across the family — the listing URL slug says 4000W while the unit is the 2500W, and reviews mention a 4300W variant — so quote it as the listing figure, not a variant-only base.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/Efurden-4000-Watt-Portable-Inverter-Generator-Gas-Powered-Generator-Emergency-Home-Backup-Outdoor-Camping-RV-Ready-EPA-Compliant-Black-Blue/16473360517",
    review_url: "/reviews/efurden-2500w-inverter-generator/",
  },
  {
    id: "aceup-4000w",
    name: "Aceup Energy 4000W Dual Fuel Inverter Generator",
    short: "Aceup 4000W",
    price: 415.99,
    price_display: "$415.99",
    rating: "4.4 stars from 21 ratings",
    rating_value: 4.4,
    rating_count: 21,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 4000,
    gas_running_w: 3200,
    propane_peak_w: null, // propane watts not stated on the listing — never invent one
    propane_running_w: null, // propane watts not stated on the listing — never invent one
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: 62,
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "4,000 peak / 3,200 running watts · dual fuel (gasoline/propane) · 62 dB · 149cc · RV-ready · EPA compliant",
    fit: "Dual-fuel 4,000 peak / 3,200 running watts, listed at $415.99 (was $699.99) but out of stock at Walmart as of Dec 19, 2026, so it carries no buy button. This is the second AceUp listing (item 17964252048); the primary AI4000S listing is still in stock at $378.88. 62 dB, RV-ready, sold by Aceup Energy.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/Aceup-Energy-4000W-Dual-Fuel-Inverter-Generator-3200W-Running-149Cc-Rv-Ready-Pull-Cord-Start-Epa-Compliant-Charger-Gas-Home/17964252048",
    review_url: "/reviews/aceup-energy-4000w-dual-fuel-inverter/",
  },
  {
    id: "delta-3-max",
    name: "EcoFlow DELTA 3 Max — Portable Power Station",
    short: "DELTA 3 Max",
    price: 949,
    price_display: "$949.00",
    rating: "4.3 stars from 82 ratings",
    rating_value: 4.3,
    rating_count: 82,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 2048,
    continuous_w: 2400,
    surge_w: 3400,
    solar_input_w: null, // solar input not stated on the listing — never invent one
    runtime_h: null,
    noise_dba: 0, // silent — no engine
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "2,048 Wh LiFePO4 battery · 2,400W continuous / 3,400W X-Boost · solar-generator panel optional · indoor-safe",
    fit: "The biggest EcoFlow in the set — 2,048 Wh and 2,400W continuous at $949, in stock as of Dec 21, 2026, with no was-price shown now (the $1,199 was-price is gone, so there is no $250 saving to claim). Indoor-safe, no fuel, no fumes; the $879 Cyber Monday price ended Nov 30, 2026.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/EF-EcoFlow-DELTA-3-Max-Black-Portable-Power-Station-2048Wh-LiFePO4-3400W-X-Boost-Solar-Generator-Panel-Optional-Ultra-Fast-Charge-Home-Backup-RV/18147058645",
    review_url: "/reviews/ecoflow-delta-3-max/",
  },
  {
    id: "elite-100-mini",
    name: "BLUETTI Elite 100 Mini — Portable Power Station",
    short: "Elite 100 Mini",
    price: 399,
    price_display: "$399.00 listed — out of stock",
    rating: "4.5 stars from 116 ratings",
    rating_value: 4.5,
    rating_count: 116,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 1004.8,
    continuous_w: 700,
    surge_w: null, // surge watts not stated on the listing — never invent one
    solar_input_w: null, // solar input not stated on the listing — never invent one
    runtime_h: null,
    noise_dba: 0, // silent — no engine
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "1,004.8 Wh LiFePO4 battery · 700W continuous · indoor-safe · camping / home backup",
    fit: "The small-station pick on paper — 1,004.8 Wh — but the main variant is OUT OF STOCK, out since Dec 13, 2026, and the dead listing showed $399.00 (was $429.00) on Dec 21, 2026. Sibling variants also show $399.00; their identity was not re-verified, so none is presented as buyable here. The honest limit is the 700W output: fine for phones, lights, and small electronics, not for 1,800W rivals' loads.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4lcIJnn",
    review_url: "/reviews/bluetti-elite-100-mini/",
  },
  {
    id: "gm5500ihd",
    name: "Genmax GM5500iHD — Hybrid Inverter Generator",
    short: "GM5500iHD",
    price: 799.99,
    price_display: "$799.99",
    rating: "No ratings yet",
    rating_value: 0,
    rating_count: 0,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 5500,
    gas_running_w: 3800,
    propane_peak_w: null, // propane watts not stated on the listing — never invent one
    propane_running_w: null, // propane watts not stated on the listing — never invent one
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: null, // no verified noise figure on the listing — never invent one
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "5,500 peak / 3,800 running watts · hybrid battery-boost · CO sensor · EPA certified · RV / home / emergency",
    fit: "New brand on the site — a hybrid inverter with a battery boost, 3,800 running watts at $799.99, listing not available at Walmart as of Dec 14, 2026, last live price $799.99 Dec 13, 2026 (sold by ProGen Outdoor Power; the listing was not found since Dec 5, 2026 and has relisted). Honest catch: Amazon sold the same unit for $639.99 through Dec 1 — check both before you buy. No reviews yet.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/Portable-Hybrid-Inverter-Generator-GENMAX-GM5500iHD-5500W-Peak-3800W-Rated-CO-Sensor-Ultra-Quiet-EPA-Certified-for-RV-Home-Emergency-Use/20334160178",
    review_url: "/reviews/genmax-gm5500ihd/",
  },
  {
    id: "sportsman-gen1000i",
    name: "Sportsman 1000W Inverter Generator GEN1000i",
    short: "GEN1000i",
    price: 426.90,
    price_display: "$426.90",
    rating: "4.2 stars from 481 ratings",
    rating_value: 4.2,
    rating_count: 481,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 1000,
    gas_running_w: 800,
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: null, // no verified noise figure on the listing — never invent one
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "1,000 peak / 800 running watts · CARB approved · camping / small essentials",
    fit: "The smallest inverter in the roster — 800 running watts covers phones, lights, and small electronics only, never a fridge. $426.90 at Walmart, in stock — but Tractor Supply sells it for $249.99, $177 less.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/Sportsman-1000-Watt-Inverter-Generator-CARB-Approved/55484475",
    review_url: "/reviews/sportsman-1000w-inverter-generator/",
  },
  {
    id: "a-ipower-10700w",
    name: "A-iPower 10700W — Electric Start Portable Generator",
    short: "10700W",
    price: 1149.99,
    price_display: "$1,149.99",
    rating: "4.6 stars from 5 ratings",
    rating_value: 4.6,
    rating_count: 5,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 10700,
    gas_running_w: null, // running watts not stated on the listing — never invent one
    propane_peak_w: null, // propane watts not stated on the listing — never invent one
    propane_running_w: null, // propane watts not stated on the listing — never invent one
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: null, // no verified noise figure on the listing — never invent one
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "10,700W dual-fuel (gas/propane) · electric start · CO sensor",
    fit: "OUT OF STOCK at Walmart as of Dec 3, 2026 — do not buy this listing today. At $1,099.99 — $50 less — the in-stock A-iPower GXS11300RT gives more watts plus tri-fuel.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/A-iPower-10700W-Electric-Start-Portable-Generator-Gas-Propane-CO-Sensor/20970619396",
    review_url: "/reviews/a-ipower-10700w/",
  },
  {
    id: "wen-gn875i",
    name: "WEN GN875i — Open Frame Inverter Generator",
    short: "GN875i",
    price: 899.99,
    price_display: "$899.99",
    rating: "3.8 stars from 6 ratings",
    rating_value: 3.8,
    rating_count: 6,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 8750,
    gas_running_w: null, // running watts not stated on the listing — never invent one
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: null, // runtime not stated on the listing — never invent one
    noise_dba: null, // no verified noise figure on the listing — never invent one
    weight_lb: null, // weight not stated on the listing — never invent one
    specs: "8,750W open-frame inverter · RV and transfer-switch ready · 120V/240V · electric start · CARB compliant",
    fit: "OUT OF STOCK at Walmart as of Nov 30, 2026 — and the weakest rating in the set at 3.8 stars from 6 ratings. The Genmax GM5500iHD listing was not available Dec 14, 2026 either.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/WEN-8750-Watt-RV-and-Transfer-Switch-Ready-120V-240V-Electric-Start-Open-Frame-Inverter-Generator-CARB-Compliant/698872136",
    review_url: "/reviews/wen-gn875i/",
  },
  {
    id: "wen-56477i",
    name: "WEN 56477i — RV-Ready Inverter Generator",
    short: "56477i",
    price: 573,
    price_display: "$573.00",
    rating: "4.4 stars from 77 ratings",
    rating_value: 4.4,
    rating_count: 77,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 4800,
    gas_running_w: 4000,
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: "up to 7 hours at half load",
    noise_dba: 62, // WEN figure at quarter load — Northern Tool lists 70 dB; test conditions differ
    weight_lb: 72.7,
    specs: "4,800 peak / 4,000 running watts · 224cc · up to 7 hours at half load · 62 dBA at quarter load (Northern Tool lists 70 dB) · 72.7 lb · fuel shut-off · TT-30R RV outlet",
    fit: "OUT OF STOCK at Walmart as of Dec 2, 2026 — do not buy this listing today. The in-stock Pulsar PGD40iSCO gives the same 4,000 running watts for $498.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/WEN-Quiet-and-Lightweight-4800-Watt-RV-Ready-Portable-Inverter-Generator-with-Fuel-Shut-Off-56477i/3734751531",
    review_url: "/reviews/wen-56477i/",
  },
  {
    id: "pulsar-pgd40isco",
    name: "Pulsar PGD40iSCO — Super Quiet Inverter Generator",
    short: "PGD40iSCO",
    price: 498,
    price_display: "$498.00",
    rating: "4.4 stars from 383 ratings",
    rating_value: 4.4,
    rating_count: 383,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 4000,
    gas_running_w: 3200,
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: "up to 4.5 hours at half load",
    noise_dba: 60, // spec sheet figure — some listings say 59 dB
    weight_lb: 47,
    specs: "4,000 peak / 3,200 running watts · 145cc · up to 4.5 hours at half load · 60 dB · 47 lb · CO Sentry · TT-30R RV outlet",
    fit: "The lightest 4,000W inverter in the set at 47 lb — 3,200 running watts with CO Sentry at $498, in stock. The trade is runtime: a 1-gallon tank gives up to 4.5 hours at half load.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/Pulsar-4000-Watt-Super-Quiet-Gas-Powered-Inverter-Generator-with-CO-Sentry/2973792774",
    review_url: "/reviews/pulsar-pgd40isco/",
  },
  {
    id: "wen-56480ix",
    name: "WEN 56480iX — Electric Start Inverter Generator",
    short: "56480iX",
    price: 789.99,
    price_display: "$789.99",
    rating: "4.3 stars from 31 ratings",
    rating_value: 4.3,
    rating_count: 31,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 4800,
    gas_running_w: 4000,
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: "up to 7 hours at half load",
    noise_dba: 62, // WEN figure at quarter load — Northern Tool lists 70 dB; test conditions differ
    weight_lb: 77,
    specs: "4,800 peak / 4,000 running watts · 224cc · electric start · up to 7 hours at half load · 62 dBA at quarter load (Northern Tool lists 70 dB) · 77 lb · CO Watchdog · TT-30R RV outlet",
    fit: "OUT OF STOCK at Walmart as of Dec 1, 2026 — the electric-start twin of the 56477i at $221 more. The in-stock Pulsar PGD40iSCO covers the same 4,000 running watts for $498.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/WEN-4800-Watt-Portable-Inverter-Generator-Electric-Start-RV-Ready-Quiet-and-Lightweight-with-Fuel-Shut-Off-and-CO-Watchdog/1212826730",
    review_url: "/reviews/wen-56480ix/",
  },
  {
    id: "powersmart-3800w",
    name: "PowerSmart 3800W Inverter Generator",
    short: "3800W",
    price: 389.99,
    price_display: "$389.99",
    rating: "4.3 stars from 319 ratings",
    rating_value: 4.3,
    rating_count: 319,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 3800,
    gas_running_w: 3200,
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: null, // runtime not verified on the listing — never invent one
    noise_dba: 59,
    weight_lb: 52,
    specs: "3,800 peak / 3,200 running watts · 143cc gas-only (model DB5068 — not the dual-fuel twin) · 59 dB · 52 lb",
    fit: "Gas-only — model DB5068, not the dual-fuel PowerSmart 3800W twin. 3,200 running watts at $365.99 (was $559.99), in stock as of Dec 18, 2026, sold by DOBEST. Tank, runtime and outlet count are unverified on the listing — check before you buy.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/PowerSmart-3800-Watt-Portable-Inverter-Generator-Super-Quiet-59dB-Gas-Powered-Engine-143cc/19692204617",
    review_url: "/reviews/powersmart-3800w-inverter-generator/",
  },
  {
    id: "genmax-gm10500xit",
    name: "Genmax GM10500XiT — Tri-Fuel Open Frame Inverter Generator",
    short: "GM10500XiT",
    price: 1399.99,
    price_display: "$1,399.99",
    rating: "5.0 stars from 1 rating",
    rating_value: 5.0,
    rating_count: 1,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel", // listing specs table says Dual Fuel; manual claims tri-fuel (gas/propane/NG) — contested, see fit copy
    type: "open-frame",
    gas_peak_w: 10500,
    gas_running_w: 7800,
    propane_peak_w: 9500, // manual figure — only as good as the contested tri-fuel claim
    propane_running_w: 7000, // manual figure — only as good as the contested tri-fuel claim
    runtime_h: "up to 13.5 hours on gasoline (per secondary sources)",
    noise_dba: 74,
    weight_lb: 123.5,
    specs: "10,500 peak / 7,800 running watts on gasoline · tri-fuel per manual (9,500/7,000 propane, 8,500/6,250 natural gas) — listing says Dual Fuel, contested · 74 dBA · 123.5 lb · 50A outlet · ATS port",
    fit: "The biggest open-frame inverter in the set — 7,800 running watts at $1,399.99, out of stock as of Dec 3, 2026. Honest catch: the manual calls it tri-fuel, but the listing's own specs table says Dual Fuel, so do not buy it as a settled tri-fuel unit until the listing is corrected. Rated 5.0 stars from 1 rating — a single review, so treat the rating as unproven.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/10500W-Genmax-Tri-Fuel-Open-Frame-Inverter-Generator-Ats-Port-Low-Noise-CO-Safety-Sensor-Digital-Readout-50A-Outlet-RV-Construction-Household-Backup/20500253685",
    review_url: "/reviews/genmax-gm10500xit/",
  },
  {
    id: "wen-gn400ix",
    name: "WEN GN400iX — Open Frame Inverter Generator",
    short: "GN400iX",
    price: 524.99,
    price_display: "$524.99",
    rating: "4.5 stars from 2 ratings",
    rating_value: 4.5,
    rating_count: 2,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 4000,
    gas_running_w: 3500,
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: "7 hours at 50% load",
    noise_dba: 68, // listing figure — third-party sources cite 67 dBA
    weight_lb: 70,
    specs: "4,000 surge / 3,500 running watts · 212cc · 7 hours at 50% load · 68 dB per the listing (third-party sources cite 67 dBA) · 70 lb · CO Watchdog · TT-30R RV outlet",
    fit: "OUT OF STOCK at Walmart as of Dec 1, 2026 — and a thin base at 4.5 stars from 2 ratings. The in-stock Generac GP3300i is the closest buyable pick at $933.78 (Dec 24, 2026).",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/WEN-RV-Ready-4000-Watt-Open-Frame-Inverter-Generator-with-CO-Watchdog-GN400iX/506908692",
    review_url: "/reviews/wen-gn400ix/",
  },
  {
    id: "generac-gp3300i",
    name: "Generac GP3300i — Portable Inverter Generator",
    short: "GP3300i",
    price: 933.72,
    price_display: "$933.72",
    rating: "4.3 stars from 396 ratings",
    rating_value: 4.3,
    rating_count: 396,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 3300,
    gas_running_w: 2500,
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: "4.5 hours at 50% load / 7 hours at 25% load",
    noise_dba: null, // no published noise figure on the listing — never invent one
    weight_lb: 59.5,
    specs: "3,300 surge / 2,500 running watts with PowerRush · 149cc · 4.5 hours at 50% load / 7 hours at 25% load · 59.5 lb · COsense · TruePower under 3% THD",
    fit: "PowerRush gives 2,500 running watts from a 3,300W surge at $933.84, in stock as of Dec 22, 2026, sold by Supply the Home — six cents cheaper than Dec 20, which changes nothing about the pick. No published noise figure — the one gap on an otherwise deep review base of 396 ratings.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/Generac-7153-GP3300i-3-300-Watt-Gas-Powered-Portable-Inverter-Generator/11372569832",
    review_url: "/reviews/generac-gp3300i/",
  },
  {
    id: "vtoman-jump-600x",
    name: "VTOMAN Jump 600X — Portable Power Station",
    short: "Jump 600X",
    price: 249.99,
    price_display: "$249.99",
    rating: "4.1 stars from 76 ratings",
    rating_value: 4.1,
    rating_count: 76,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 299, // pattern label — listing title says 268.8Wh; capacity contested, see fit copy
    continuous_w: 600,
    surge_w: 1200,
    solar_input_w: null, // solar input not stated on the listing — never invent one
    runtime_h: null,
    noise_dba: 0, // silent — no engine
    weight_lb: 9.92,
    specs: "600W continuous / 1,200W surge · LiFePO4 · 9.92 lb · indoor-safe — capacity CONTESTED: pattern label says 299Wh, listing title says 268.8Wh",
    fit: "The small-station pick at $249.99 (was $479.98), in stock as of Dec 22, 2026 — back to the Dec 7 price. 600W continuous covers laptops, phones, router and lights — but the capacity is contested (299Wh pattern label vs 268.8Wh title), so treat runtime estimates as approximate.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/VTOMAN-Jump-600X-Portable-Power-Station-600W-268-8Wh-LiFePO4-Battery-Solar-Generator-for-Home-Camping-Backup-Rvs-Outdoors/2641473565",
    review_url: "/reviews/vtoman-jump-600x/",
  },
  {
    id: "jackery-300d-solar-bundle",
    name: "Jackery Explorer 300D — Portable Power Station with 40W Solar Panel",
    short: "Explorer 300D + 40W Panel",
    price: 229,
    price_display: "$229.00",
    rating: "4.6 stars from 16 ratings",
    rating_value: 4.6,
    rating_count: 16,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 280, // Walmart figure — Jackery says 288Wh
    continuous_w: 300,
    surge_w: 600,
    solar_input_w: 40, // 40W panel included in the bundle
    runtime_h: null,
    noise_dba: 0, // silent — no engine
    weight_lb: 5.5,
    specs: "280Wh LiFePO4 (Jackery says 288Wh) · 300W output / 600W surge · 40W solar panel included · 5.5 lb · indoor-safe",
    fit: "The bundle pick — 300D station plus a 40W solar panel at $229, in stock, arrives Dec 3. 4.6 stars from 16 ratings (thin base). Capacity is 280Wh per Walmart, 288Wh per Jackery.",
    status: "coming",
    video: null,
    link: "https://www.walmart.com/ip/Jackery-Explorer-300D-Portable-Power-Station-40W-Solar-Panel-280Wh-LiFePO4-Battery-300W-Output-Multi-Device-Charging-Fast-Recharge-Compact-Power-Solu/19136570822",
    review_url: "/reviews/jackery-explorer-300d-solar-bundle/",
  },
  {
    id: "delta-3-plus",
    name: "EcoFlow DELTA 3 Plus — Portable Power Station",
    short: "DELTA 3 Plus",
    price: 719,
    price_display: "$719.00",
    rating: "No ratings yet",
    rating_value: 0,
    rating_count: 0,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 1024,
    continuous_w: 1800,
    surge_w: 3600,
    solar_input_w: 1000, // 1,000W MPPT (2 ports, 500W max each)
    runtime_h: null,
    noise_dba: 0, // no engine — EcoFlow rates it under 30 dB below 600W
    weight_lb: 27.6,
    specs: "1,024Wh LiFePO4 expandable to 5kWh · 1,800W continuous / 3,600W surge (2,200W X-Boost) · 1,000W solar input · under-10ms UPS · 27.6 lb · indoor-safe",
    fit: "The mid-size EcoFlow, listed at $719 (was $799) and back in stock at EcoFlow US as of Dec 23, 2026 (it was sold out on Dec 18, 2026). On paper: 1,024Wh and 1,800W continuous with under-10ms UPS switchover. No buyer ratings published yet on the EcoFlow listing, so the score is unproven either way. If you need a station today, pick an in-stock one from the roster rather than waiting on a restock EcoFlow has not dated.",
    status: "coming",
    video: null,
    link: "https://www.awin1.com/cread.php?awinmid=59181&awinaffid=3162280&ued=https%3A%2F%2Fus.ecoflow.com%2Fproducts%2Fdelta-3-plus-portable-power-station",
    review_url: "/reviews/ecoflow-delta-3-plus/",
  },
  {
    id: "duromax-xp5500hx",
    name: "DuroMax XP5500HX — Dual Fuel Portable Generator",
    short: "XP5500HX",
    price: 629,
    price_display: "$629.00",
    rating: "4.7 stars from 266 ratings",
    rating_value: 4.7,
    rating_count: 266,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 5500,
    gas_running_w: 4500,
    propane_peak_w: 5225, // DuroMax spec-sheet figure — the Walmart listing disagrees with itself on propane watts
    propane_running_w: 4275, // DuroMax spec-sheet figure — the Walmart listing disagrees with itself on propane watts
    runtime_h: "up to 19 hours on gas at 25% load (9 hours at 50%); propane up to 15 hours at 25% load (8 hours at 50%)",
    noise_dba: 69,
    weight_lb: 128,
    specs: "5,500 peak / 4,500 running watts on gas · 5,225 peak / 4,275 running on propane (per DuroMax — listing disagrees) · up to 19 hours at 25% load · 69 dB · 128 lb · CO Alert · remote start · 120/240V",
    fit: "Dual-fuel open-frame at $629, out of stock on Walmart as of Dec 10, 2026 — 4,500 running watts with remote start, CO Alert and 120/240V. The trade is noise: 69 dB is loud for a campground. Propane watts are per DuroMax's spec sheet; the Walmart listing disagrees with itself on them. Sold by marketplace seller DuroMax Power, not shipped by Walmart.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4zWg9KG",
    review_url: "/reviews/duromax-xp5500hx/",
  },
  {
    id: "jackery-explorer-2000-v2-12v-cable-bundle",
    name: "Jackery Explorer 2000 v2 + 12V Cable Bundle — Portable Power Station",
    short: "Explorer 2000 v2 12V Bundle",
    price: 999,
    price_display: "$999.00 (was $1,199.00)",
    rating: "4.8 stars from 225 ratings",
    rating_value: 4.8,
    rating_count: 225,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 2042, // Jackery maker figure; bundle title lists 2,036Wh — rounding difference
    continuous_w: 2200,
    surge_w: 4400,
    solar_input_w: null, // bundle includes a 12V car-charging cable, no solar panel; solar input watts not verified — never invent one
    runtime_h: null,
    noise_dba: null, // "<30 dB" per the maker — no single operating figure verified
    weight_lb: 39.5,
    specs: "2,042Wh LiFePO4 battery (maker figure; bundle title says 2,036Wh) · 2,200W continuous / 4,400W surge · <20ms UPS · under 30 dB · 39.5 lb · 12V car-charging cable included, no solar panel · not expandable",
    fit: "Back in stock at Walmart as of Dec 21, 2026 at $999.00 (was $1,199.00, JACKERY), a day after it sold out — this listing flips (gone Dec 6, back Dec 8, out Dec 20, back today), so confirm stock before you count on it. It is the same 2,042Wh / 2,200W station as the $879 solar-bundle page, with a 12V car-charging cable instead of a panel, at 4.8 stars from 225 ratings, and right now it is Jackery's only buyable 2,000 Wh-class station in this roster.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4jixJUp", // Dec 21, 2026: restocked — its own tracked link restored
    review_url: "/reviews/jackery-explorer-2000-v2-12v-cable-bundle/",
  },
  {
    id: "pulsar-pg5250bco",
    name: "Pulsar PG5250BCO — Dual Fuel Portable Generator",
    short: "PG5250BCO",
    price: 524,
    price_display: "$524.00",
    rating: "4.3 stars from 354 ratings",
    rating_value: 4.3,
    rating_count: 354,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 5250,
    gas_running_w: 4250,
    propane_peak_w: 4750,
    propane_running_w: 3850,
    runtime_h: "up to 10 hours at half load on gas",
    noise_dba: 73.5,
    weight_lb: null, // weight NOT published on the listing — never invent one
    specs: "5,250 peak / 4,250 running watts on gas · 4,750 peak / 3,850 running on propane · up to 10 hours at half load · 73.5 dB · CO Sentry · Switch & Go fuel switching · 120/240V · weight not published",
    fit: "Dual-fuel open-frame at $524, in stock, ships today — 4,250 running watts with CO Sentry and Switch & Go fuel switching while running. The trade is noise: 73.5 dB and recoil start. Weight is not published on the listing.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4kVZRhn",
    review_url: "/reviews/pulsar-pg5250bco/",
  },
  {
    id: "maxpeedingrods-mxr2350",
    name: "Maxpeedingrods MXR2350 — Inverter Generator",
    short: "MXR2350",
    price: 259,
    price_display: "$259.00",
    rating: "4.4 stars from 186 ratings",
    rating_value: 4.4,
    rating_count: 186,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 2350,
    gas_running_w: 1800,
    runtime_h: "4 hours at 50% load (4.8 hours at quarter load, per the manual)",
    noise_dba: 58,
    weight_lb: 33,
    specs: "2,350 peak / 1,800 running watts · 79.7cc · 58 dB at 7 m / 25% load · <3% THD pure sine wave · parallel-ready, cables in the box · 33 lb",
    fit: "Gas-only inverter at $259 (was $499), in stock — 1,800 running watts in a 33 lb package with parallel-ready cables in the box. 58 dB and under 3% THD, safe for sensitive electronics.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4g4lmsL",
    review_url: "/reviews/maxpeedingrods-mxr2350/",
  },
  {
    id: "champion-201169-tri-fuel-generator",
    name: "Champion 201169 — 6500W Tri-Fuel Generator",
    short: "201169",
    price: 1048.49,
    price_display: "$1,048.49",
    rating: "4.8 stars from 129 ratings",
    rating_value: 4.8,
    rating_count: 129,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel", // verified TRI-FUEL (gas/propane/natural gas) — matcher has no tri-fuel bucket; specs + fit carry the third fuel
    type: "open-frame",
    gas_peak_w: 8125,
    gas_running_w: 6500,
    propane_peak_w: 7500,
    propane_running_w: 6000,
    runtime_h: "up to 12 hours at 50% load on gas; 6.5 hours at 50% load on propane",
    noise_dba: 74,
    weight_lb: 206,
    specs: "8,125 peak / 6,500 running watts on gas · 7,500 / 6,000 on propane · 6,875 / 5,500 on natural gas · up to 12 hours at 50% load on gas · 74 dBA · 206 lb · CO Shield · electric start · 120/240V",
    fit: "The tri-fuel pick at $1,048.49, in stock — 6,500 running watts on gas with propane and natural gas as backups, CO Shield and electric start. The trade is noise and weight: 74 dBA and 206 lb, and it is a conventional (non-inverter) unit under 5% THD. Sold by Omnihop (marketplace).",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4tFkYGP",
    review_url: "/reviews/champion-201169-tri-fuel-generator/",
  },
  {
    id: "ecoflow-delta-3-ultra",
    name: "EcoFlow DELTA 3 Ultra — Portable Power Station",
    short: "DELTA 3 Ultra",
    price: 1499,
    price_display: "$1,499.00",
    rating: "No ratings yet",
    rating_value: 0,
    rating_count: 0,
    stock: "in",
    stock_display: "In stock at EcoFlow — limited stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 3072,
    continuous_w: 3600,
    surge_w: null, // surge watts not published on the EcoFlow listing — never invent one
    solar_input_w: 800,
    runtime_h: null,
    noise_dba: null, // no operating-noise figure published on the EcoFlow listing
    weight_lb: 72,
    specs: "3,072Wh LiFePO4 · 3,600W continuous output · 800W solar input · 120V only, no 240V · fixed battery, no expansion · 72 lb · indoor-safe",
    fit: "The biggest EcoFlow station at $1,499 (was $1,599), in stock at EcoFlow US as of Dec 17, 2026, with EcoFlow flagging limited stock and no restock. The $1,499 price is the Basic option; the product page defaults to a $2,099 Pro bundle, so select Basic for the standalone unit. 3,072Wh and 3,600W continuous with a TT-30 RV outlet. Limits, stated plainly: 120V only, fixed battery with no expansion, 800W solar cap, and no buyer ratings published yet. Buy link is the EcoFlow US affiliate link (Awin).",
    status: "coming",
    video: null,
    link: "https://www.awin1.com/cread.php?awinmid=59181&awinaffid=3162280&ued=https%3A%2F%2Fus.ecoflow.com%2Fproducts%2Fecoflow-delta-3-ultra-portable-power-station-3072wh",
    review_url: "/reviews/ecoflow-delta-3-ultra/",
  },
  {
    id: "be-power-4700w-dual-fuel-inverter-generator",
    name: "BE Power 4700W — Dual-Fuel Inverter Generator",
    short: "4700W",
    price: 1399.99,
    price_display: "$1,399.99",
    rating: "4.6 stars from 5 ratings",
    rating_value: 4.6,
    rating_count: 5,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 4700,
    gas_running_w: 4000,
    propane_peak_w: 3800,
    propane_running_w: 3500,
    runtime_h: null, // runtime NOT published on the listing — never invent one
    noise_dba: null, // noise NOT published on the listing
    weight_lb: null, // weight NOT published on the listing
    specs: "4,700 peak / 4,000 running watts on gas · 3,800 peak / 3,500 running on propane · 160cc · electric start · CO detector · runtime, noise, weight and outlets not published",
    fit: "Dual-fuel inverter at $1,399.99, in stock — 4,000 running watts with electric start and a CO detector. Honest catches: only 5 ratings, and the listing publishes no runtime, noise, weight or outlet figures. It also sits above the site's $950–$1,350 lead band for big generators.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4Bck5bl",
    review_url: "/reviews/be-power-4700w-dual-fuel-inverter-generator/",
  },
  {
    id: "all-power-g10000egl-dual-fuel-generator",
    name: "All Power G10000EGL — Dual Fuel Generator",
    short: "G10000EGL",
    price: 1250,
    price_display: "$1,250.00",
    rating: "4.8 stars from 4 ratings",
    rating_value: 4.8,
    rating_count: 4,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 10000,
    gas_running_w: 7000,
    propane_peak_w: 8500,
    propane_running_w: null, // propane running watts NOT published on the listing — only the 8,500W peak
    runtime_h: "11 hours (load level not stated)",
    noise_dba: null, // noise NOT published on the listing
    weight_lb: null, // weight NOT published on the listing
    specs: "10,000W peak on gas · 8,500W peak on propane · 7,000W continuous · 458cc · 11-hour runtime · noise and weight not published · $49.97 freight shipping",
    fit: "10,000W dual-fuel home backup at $1,250, in stock — 7,000W continuous with an 11-hour runtime, sold by Walmart.com. Honest catches: only 4 ratings, and the two sources diverge on them (Bazaarvoice 4.5 from the same 2 reviews); noise and weight are not published, and freight shipping adds $49.97 at the door.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4fg1geU",
    review_url: "/reviews/all-power-g10000egl-dual-fuel-generator/",
  },
  {
    id: "a-ipower-2300w-inverter-generator",
    name: "A-iPower 2300W — Portable Inverter Generator",
    short: "2300W",
    price: 573.65,
    price_display: "$573.65",
    rating: "4.5 stars from 270 ratings",
    rating_value: 4.5,
    rating_count: 270,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 2300,
    gas_running_w: 1800,
    runtime_h: "Up to 9 hours at 25% load",
    noise_dba: 61,
    weight_lb: 40.8,
    specs: "2,300 peak / 1,800 running watts · 80cc · 61 dBA · 40.8 lb · up to 9 hours at 25% load · pure sine wave under 3% THD · CO Sensor Shutdown · parallel-ready, cables included · wheel kit",
    fit: "Back in stock at Walmart as of Dec 22, 2026 at $573.65, sold by winseller — $1.35 under the $575 it last sold at on Dec 17 (SALESNOW, above its old $500 list); the listing's $389.99 (STL PRO, Inc.) was the same dead price it carried while out of stock on Dec 16, not a deal. The hardware is still good on paper: 1,800 running watts, 40.8 lb, wheel kit and parallel cables included, 61 dBA, 270 ratings.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4AsNdLD", // Dec 22, 2026: restocked — tracked buy link restored
    review_url: "/reviews/a-ipower-2300w-inverter-generator/",
  },
  {
    id: "firman-p03613-gas-generator",
    name: "Firman P03613 — Gas Generator",
    short: "P03613",
    price: 682.19,
    price_display: "$682.19",
    rating: "4.8 stars from 102 ratings",
    rating_value: 4.8,
    rating_count: 102,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 4550,
    gas_running_w: 3650,
    runtime_h: null, // runtime NOT published on the listing — never invent one
    noise_dba: null, // noise NOT published on the listing
    weight_lb: null, // weight NOT published on the listing
    specs: "4,550 peak / 3,650 running watts · gasoline only · recoil start · CO Alert · 120V · runtime, tank size, weight, noise and outlets not published",
    fit: "Sub-$700 gas generator at $682.19, in stock as of Dec 19, 2026 — 3,650 running watts with CO Alert and recoil start. Sold by FIRMAN Power Equipment, Inc. today; the price keeps bouncing between $682.19 and $688.87 as the seller rotates. Honest catches: gasoline only with no propane option, recoil-only start, and the listing publishes no runtime, tank size, weight or noise figures.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4fjoDo1",
    review_url: "/reviews/firman-p03613-gas-generator/",
  },
  {
    id: "firman-p06701-gas-generator",
    name: "Firman P06701 — Gas Generator",
    short: "P06701",
    price: 1100,
    price_display: "$1,100.00",
    rating: "4.6 stars from 14 ratings",
    rating_value: 4.6,
    rating_count: 14,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 8350,
    gas_running_w: 6700,
    runtime_h: "12 hours at 50% load",
    noise_dba: 74,
    weight_lb: null, // weight NOT published consistently (178 vs 212 lb conflict) — never invent one
    specs: "8,350 peak / 6,700 running watts · gasoline only · recoil start · 120/240V 30A · 12 hours at 50% load · 74 dBA · tank size (8 vs 9 gal) and weight conflict on listing",
    fit: "Big sub-$1,100 open-frame generator at $1,100, in stock — 6,700 running watts for whole-home storm backup with 120/240V output. Sold by Edicodo LLC, Fulfilled by Walmart (marketplace). Honest catches: gasoline only with no propane option, recoil-only start, and the listing conflicts on tank size (9 gal in key features vs 8.0 gal in the manual) and weight.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4A1ytSL",
    review_url: "/reviews/firman-p06701-gas-generator/",
  },
  {
    id: "wgen9500tfc",
    name: "Westinghouse WGen9500TFc — Tri-Fuel Generator",
    short: "WGen9500TFc",
    price: 1149,
    price_display: "$1,149.00",
    rating: "4.8 stars from 48,226 ratings",
    rating_value: 4.8,
    rating_count: 48226,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel", // verified TRI-FUEL (gas/propane/natural gas) — matcher has no tri-fuel bucket; specs + fit carry the third fuel
    type: "open-frame",
    gas_peak_w: 12500,
    gas_running_w: 9500,
    propane_peak_w: 11200,
    propane_running_w: 8500,
    runtime_h: "Up to 12 hours at 25% load on gas",
    noise_dba: 74,
    weight_lb: 215,
    specs: "12,500 peak / 9,500 running watts on gas · 11,200 / 8,500 on propane · 9,500 / 7,500 on natural gas · tri-fuel · remote electric start · CO sensor · 74 dBA · 215 lb · up to 12 hours at 25% load on gas · transfer-switch ready",
    fit: "The tri-fuel whole-home pick at $1,149, back in stock on Walmart as of Dec 15, 2026 — 9,500 running watts on gas with propane and natural gas as backups, remote start and CO sensor. Sold and shipped by Westinghouse Outdoor Power. Honest catches: 74 dBA and 215 lb, and a conventional (non-inverter) unit with THD under 23% — not for sensitive electronics.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4AOJ5G5",
    review_url: "/reviews/westinghouse-wgen9500tfc/",
  },
  {
    id: "champion-201324",
    name: "Champion 201324 — Wireless Remote Start Inverter Generator",
    short: "201324",
    price: 969,
    price_display: "$969",
    rating: "4.8 stars from 212 ratings",
    rating_value: 4.8,
    rating_count: 212,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 4500,
    gas_running_w: 3500,
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: "14 hours at 25% load",
    noise_dba: 61,
    weight_lb: 100.6,
    specs: "4,500 peak / 3,500 running watts · gasoline only · wireless remote start · 61 dBA · CO Shield · RV-ready · 100.6 lb",
    fit: "Quiet 61 dBA inverter at $969, in stock as of Dec 19, 2026 — 3,500 running watts with wireless remote start and CO Shield for RV and home backup. Sold by SuperGen Products, LLC; the $900 price lasted one day (Dec 18, 2026) and no was-price is shown now. At $969 the Westinghouse iGen5000c at $899 is quieter and makes 400 more running watts. Honest catches: gasoline only with no propane option, and a third-party seller.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4tUh64X",
    review_url: "/reviews/champion-201324/",
  },
  {
    id: "delta3",
    name: "EcoFlow DELTA 3 — Portable Power Station",
    short: "DELTA 3",
    price: 629,
    price_display: "$629.00",
    rating: "4.4 stars from 319 ratings",
    rating_value: 4.4,
    rating_count: 319,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 1024,
    continuous_w: 1800,
    surge_w: 3600,
    solar_input_w: 500,
    runtime_h: null,
    noise_dba: 0, // silent — under 30 dB below 600W per EcoFlow, no engine
    weight_lb: 27.6,
    specs: "1,024 Wh LiFePO4 battery · 1,800W continuous / 3,600W surge · 500W solar input · 27.6 lb · extra-battery expansion to 5 kWh · 4,000 cycles to 80%",
    fit: "No fuel, no fumes, safe indoors — 1,800W of clean power in a 27.6 lb box at $629, in stock, with extra-battery expansion to 5 kWh. Runs a fridge for hours, not days; add solar panels or an extra battery for longer outages. Sold and shipped by EcoFlow Technology Inc.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/3Ycv3zf",
    review_url: "/reviews/ecoflow-delta-3/",
  },
  {
    id: "anker-solix-c800x",
    name: "Anker SOLIX C800X — Portable Power Station",
    short: "C800X",
    price: 599.99,
    price_display: "$599.99",
    rating: "4.5 stars from 15 ratings",
    rating_value: 4.5,
    rating_count: 15,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 768,
    continuous_w: 1200,
    surge_w: 1600,
    solar_input_w: 300,
    runtime_h: null,
    noise_dba: 0, // no engine — silent in operation; no dB figure published
    weight_lb: 23.1,
    specs: "768 Wh LiFePO4 battery · 1,200W continuous / 1,600W surge · 300W solar input · 23.1 lb · 10 outlets · retractable camping light · 58-minute recharge",
    fit: "No fuel, no fumes, safe indoors — 1,200W in a 23.1 lb box with a retractable camping light, listed at $599.99 (was-price now $708.88, still out of stock Dec 19, 2026) but OUT OF STOCK at Walmart as of Dec 18, 2026 (seller now Anker Solix Direct; it was $638.00 in stock from Martin and Co US). A lower price you cannot buy is not a deal, so it carries no buy button here. Honest catches if it returns: Anker direct's larger C1000 Gen 2 is $699.99, and the listing's own copy names the C800 Plus inside C800X copy — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4tIxSnD",
    review_url: "/reviews/anker-solix-c800x/",
  },
  {
    id: "a-ipower-gxs7600ird",
    name: "A-iPower GXS7600iRD — Dual-Fuel Inverter Generator",
    short: "GXS7600iRD",
    price: 1499.99,
    price_display: "$1,499.99",
    rating: "3.9 stars from 8 ratings",
    rating_value: 3.9,
    rating_count: 8,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 7600,
    gas_running_w: 6100,
    propane_peak_w: 6900,
    propane_running_w: 5500,
    runtime_h: "10 hours",
    noise_dba: 68,
    weight_lb: 131,
    specs: "7,600 peak / 6,100 running watts on gas · 6,900 peak / 5,500 running on propane · remote start · CO sensor · 68 dB · 131 lb · 10 hr runtime",
    fit: "Dual-fuel inverter with remote start at $1,499.99 as of Dec 21, 2026 (Walmart.com), up $170.00 from $1,329.99 — and Consumer Reports gave it a 'Don't Buy' safety alert: the CO shutoff failed to activate in testing on two units. The rise removes whatever value case the old price made; read the safety alert on the review before buying, and do not buy on watts alone.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4A7UZtd",
    review_url: "/reviews/a-ipower-gxs7600ird/",
  },
  {
    id: "westinghouse-wgen7500c",
    name: "Westinghouse WGen7500c — Gas Generator",
    short: "WGen7500c",
    price: 849,
    price_display: "$849.00",
    rating: "4.8 stars from 6,478 ratings",
    rating_value: 4.8,
    rating_count: 6478,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 9500,
    gas_running_w: 7500,
    propane_peak_w: null, // gas-only — no propane option
    propane_running_w: null, // gas-only — no propane option
    runtime_h: "11 hours",
    noise_dba: 72,
    weight_lb: 197.1,
    specs: "9,500 peak / 7,500 running watts · gasoline only · 120/240V with L14-30R transfer-switch outlet · CO sensor · remote + push-button + recoil start · 72 dB · 197.1 lb · 11 hr runtime",
    fit: "Open-frame home backup at $849 (was $1,199) — 7,500 running watts through a transfer-switch outlet with a CO sensor. Gas-only, not an inverter, so louder than the inverter options and not for sensitive electronics without checking THD. Out of stock at Walmart as of Dec 15, 2026 — not buyable right now.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4u69Hjj",
    review_url: "/reviews/westinghouse-wgen7500c/",
  },
  {
    id: "westinghouse-igen2550dfc",
    name: "Westinghouse iGen2550DFc — Dual-Fuel Inverter Generator",
    short: "iGen2550DFc",
    price: 529,
    price_display: "$529.00",
    rating: "4.7 stars from 3,946 ratings",
    rating_value: 4.7,
    rating_count: 3946,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 2550,
    gas_running_w: 1900,
    propane_peak_w: null, // propane peak watts not stated on the live listing — never invent one
    propane_running_w: null, // propane running watts not stated on the live listing — never invent one
    runtime_h: null, // runtime not stated in the verified figures — never invent one
    noise_dba: 52,
    weight_lb: 43.2,
    specs: "2,550 peak / 1,900 running watts · dual fuel · CO sensor · 52 dBA · 43.2 lb",
    fit: "Quiet 52 dBA dual-fuel inverter at $529 — 1,900 running watts in a 43.2 lb box with a CO sensor. Propane running watts are not stated on the listing, so size it on the gas figures.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/49cGZn2",
    review_url: "/reviews/westinghouse-igen2550dfc/",
  },
  {
    id: "jackery-e300new",
    name: "Jackery E300New — Portable Power Station",
    short: "E300New",
    price: 289,
    price_display: "$289.00",
    rating: "4.4 stars from 118 ratings",
    rating_value: 4.4,
    rating_count: 118,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 290, // listing says 290Wh; Jackery lists 292Wh
    continuous_w: 300,
    surge_w: 600,
    solar_input_w: null, // solar input not verified on the sources checked — never invent one
    runtime_h: null,
    noise_dba: 0, // no engine — silent in operation; no dB figure published
    weight_lb: 7.1,
    specs: "290Wh LiFePO4 battery (listing; Jackery lists 292Wh) · 300W continuous / 600W surge · 100W USB-C · 4,000 cycles to 70%+ · 7.1 lb",
    fit: "No fuel, no fumes, safe indoors — a 290Wh LiFePO4 station at $289 with 300W of AC and 100W USB-C laptop charging. Small-load and camping size — runs phones, a laptop, and lights, not a fridge for long.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4Avsaba",
    review_url: "/reviews/jackery-e300new/",
  },
  {
    id: "ecoflow-river-2",
    name: "EcoFlow RIVER 2 — Portable Power Station",
    short: "RIVER 2",
    price: 189,
    price_display: "$189.00",
    rating: "4.5 stars from 354 ratings",
    rating_value: 4.5,
    rating_count: 354,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 240, // listing says 240Wh (model "RIVER 2 240"); EcoFlow lists 256Wh
    continuous_w: null, // continuous watts not stated on the live listing — never resolve an ambiguous figure
    surge_w: 600,
    solar_input_w: null, // solar input not verified on the sources checked — never invent one
    runtime_h: null,
    noise_dba: 0, // no engine — silent in operation; no dB figure published
    weight_lb: 7.7,
    specs: "240Wh LiFePO4 battery (listing; EcoFlow lists 256Wh) · 600W surge output · 1-hour fast recharge · 3,000 cycles · 7.7 lb",
    fit: "No fuel, no fumes, safe indoors — a 240Wh LiFePO4 station listed at $189 but out of stock at Walmart as of Dec 19, 2026 (EcoFlow Technology Inc.), so it carries no buy button — EcoFlow now has no small station you can buy here, and its cheapest buyable model in the roster is the DELTA 3 Classical 1000 at $529.00. On paper: 600W of surge output and a 1-hour fast recharge. Small-load size — phones, a laptop, and lights; the listing does not state a continuous-watts figure, so the matcher does not rank it on continuous watts.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4jJkET2",
    review_url: "/reviews/ecoflow-river-2/",
  },
  {
    id: "genmax-gm6000ied",
    name: "Genmax GM6000iED — Dual-Fuel Inverter Generator",
    short: "GM6000iED",
    price: 1182.40,
    price_display: "$1,182.40",
    rating: "No ratings yet",
    rating_value: 0,
    rating_count: 0,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 6000,
    gas_running_w: 5250,
    propane_peak_w: 5500,
    propane_running_w: 4750,
    runtime_h: "8.5 hours",
    noise_dba: 62,
    weight_lb: 117.9,
    specs: "6,000 peak / 5,250 running watts on gas · 5,500 / 4,750 on propane · 224cc · 3.6 gal tank · 8.5 hr runtime · 62 dBA · remote + push-button start · CO sensor · 117.9 lb · 120/240V",
    fit: "Dual-fuel inverter at $1,182.40, in stock — 5,250 running watts on gas with propane as backup, remote start and CO sensor. No buyer reviews yet, so the rating is unproven — buy on the spec sheet, not the review base.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4tPfYj6",
    review_url: "/reviews/genmax-gm6000ied/",
  },
  {
    id: "genmax-gm7250iedc",
    name: "Genmax GM7250iEDC — Dual-Fuel Inverter Generator",
    short: "GM7250iEDC",
    price: 1299,
    price_display: "$1,299.00",
    rating: "No ratings yet",
    rating_value: 0,
    rating_count: 0,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 7250,
    gas_running_w: 6000,
    propane_peak_w: 6000,
    propane_running_w: 5500,
    runtime_h: null, // no runtime figure verified on the listing — never invent one,
    noise_dba: 62,
    weight_lb: 114.6,
    specs: "7,250 peak / 6,000 running watts on gas · 6,000 / 5,500 on propane · 312cc · 62 dB · ATS port · remote + push-button + pull-cord start · CO shut-off · 114.6 lb · 120/240V",
    fit: "Dual-fuel inverter listed at $1,299, out of stock at Walmart as of Dec 17, 2026 — a price reference today, not one you can buy: 6,000 running watts on gas with propane backup, a real 50A outlet and an ATS port for transfer-switch backup. No buyer reviews yet. One roundup flags user reports of CO-sensor false shutdowns — unverified, a question to check in owner reviews once they exist.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4jsTHnI",
    review_url: "/reviews/genmax-gm7250iedc/",
  },
  {
    id: "westinghouse-ecogen10000",
    name: "Westinghouse ecoGen10000 — Inverter Generator",
    short: "ecoGen10000",
    price: 1149,
    price_display: "$1,149.00",
    rating: "4.7 stars from 609 ratings",
    rating_value: 4.7,
    rating_count: 609,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 10000,
    gas_running_w: 7600,
    propane_peak_w: null, // gas-only — no propane option,
    propane_running_w: null, // gas-only — no propane option,
    runtime_h: "12 hours",
    noise_dba: 79,
    weight_lb: 147.7,
    specs: "10,000 peak / 7,600 running watts · gasoline only · 120/240V with 14-50R 50A + L14-30R 30A outlets · CO sensor · remote + push-button + recoil start · 79 dB · 147.7 lb · 12 hr runtime",
    fit: "Whole-home inverter at $1,149, out of stock — 7,600 running watts with a 50-amp outlet for transfer-switch backup through the storm. 609 ratings at 4.7 stars, the proven base in this batch. The trade is noise: 79 dB, louder than the quiet inverter class.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/3WjEw7t",
    review_url: "/reviews/westinghouse-ecogen10000/",
  },
  {
    id: "firman-p03628",
    name: "FIRMAN P03628 — Gas Generator",
    short: "P03628",
    price: 801.15,
    price_display: "$801.15",
    rating: "5.0 stars from 10 ratings",
    rating_value: 5.0,
    rating_count: 10,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 4550,
    gas_running_w: 3650,
    propane_peak_w: null, // gas-only — no propane option,
    propane_running_w: null, // gas-only — no propane option,
    runtime_h: "14 hours",
    noise_dba: null, // no operating-noise figure published on the listing,
    weight_lb: 119.5,
    specs: "4,550 peak / 3,650 running watts · gasoline only · 120V / 30A · 14 hr runtime · remote start · CO Alert · 119.5 lb",
    fit: "Budget outage generator at $801.15, in stock — 3,650 running watts with remote start and CO Alert. Thin base: 5.0 stars from 10 ratings, perfect but early. Note the listing's main photo shows the P03613 sibling's markings — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4Aj96My",
    review_url: "/reviews/firman-p03628/",
  },
  {
    id: "champion-201223",
    name: "Champion 201223 — Tri-Fuel Generator",
    short: "201223",
    price: 749,
    price_display: "$749.00",
    rating: "4.8 stars from 217 ratings",
    rating_value: 4.8,
    rating_count: 217,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel", // verified TRI-FUEL (gas/propane/natural gas) — matcher has no tri-fuel bucket; specs + fit carry the third fuel
    type: "open-frame",
    gas_peak_w: 5000,
    gas_running_w: 4000,
    propane_peak_w: 4500,
    propane_running_w: 3600,
    runtime_h: "14 hours",
    noise_dba: null, // no operating-noise figure published on the listing,
    weight_lb: 135,
    specs: "5,000 peak / 4,000 running watts on gas · 4,500 / 3,600 on propane · 4,050 / 3,240 on natural gas · 25-ft NG hose included · CO Shield · electric + recoil start · 135 lb · 14 hr runtime",
    fit: "The tri-fuel pick at $845, in stock as of Dec 19, 2026, sold by SuperGen Products, LLC — Champion's own $749 offer is gone, the same pattern that emptied five other Champion listings that day, so judge it at $845 and not at the price the review was written around: 4,000 running watts on gas with propane and a 25-ft natural-gas hose as backups, CO Shield and electric start. The trade is weight and type: 135 lb and a conventional (non-inverter) unit.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4jMgf1z",
    review_url: "/reviews/champion-201223/",
  },
  {
    id: "abok-ark2000",
    name: "ABOK Ark2000 — 400W Solar Kit",
    short: "Ark2000",
    price: 1099,
    price_display: "$1,099.00",
    rating: "4.8 stars from 411 ratings", // PDP count is a variant-family aggregate; item base BV is 2.5 stars from 6 reviews
    rating_value: 4.8,
    rating_count: 411,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 1536,
    continuous_w: 2000,
    surge_w: 4000,
    solar_input_w: 1200,
    runtime_h: null,
    noise_dba: 0, // no engine — silent in operation; no dB figure published
    weight_lb: 39.7,
    specs: "1,536Wh LiFePO4 battery (expandable to 4,608Wh) · 2,000W continuous / 4,000W surge · 1,200W max solar input · 2x 200W panels included · 80-min AC recharge · 39.7 lb",
    fit: "A 1,536Wh LiFePO4 solar kit at $1,099 (was $1,299), in stock — 2,000W continuous with two 200W panels included. The 4.8-star figure is a family aggregate; the kit's own Bazaarvoice base is 2.5 stars from 6 reviews, so read the review before buying.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4k5Z6Aj",
    review_url: "/reviews/abok-ark2000/",
  },
  {
    id: "solarplay-q2501-2-pack",
    name: "SolarPlay Q2501 2-Pack — Portable Power Station",
    short: "Q2501 2-Pack",
    price: 799.00,
    price_display: "$799.00",
    rating: "4.2 stars from 178 ratings", // PDP count is a variant-family aggregate; item base BV is 3.83 stars from 24 reviews
    rating_value: 4.2,
    rating_count: 178,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 2160, // per station; sold as a 2-pack
    continuous_w: 2400,
    surge_w: 4800,
    solar_input_w: null, // solar input not verified on the sources checked — never invent one
    runtime_h: null,
    noise_dba: 0, // no engine — silent in operation; no dB figure published
    weight_lb: 60.9, // 60.9 lb is the 2-pack figure per the spec table; single-station weight not stated
    specs: "2,160Wh LiFePO4 per station (2-pack) · 2,400W continuous / 4,800W surge · 3,500+ cycles · 60.9 lb for the 2-pack · +$135 seller shipping",
    fit: "Two 2,160Wh stations for $799.00 (was $1,578.99), in stock as of Dec 15, 2026, sold by SolarPlay Official Store — 2,400W continuous each. The 4.2-star figure is a family aggregate; the item's own Bazaarvoice base is 3.83 stars from 24 reviews. Note the $135 seller shipping — $1,053.97 delivered, so the price is not all-in.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4tQSc6m",
    review_url: "/reviews/solarplay-q2501-2-pack/",
  },
  {
    id: "durostar-ds13000mxt",
    name: "DuroStar DS13000MXT — Tri-Fuel Generator",
    short: "DS13000MXT",
    price: 999,
    price_display: "$999.00",
    rating: "4.60 stars from 47 ratings",
    rating_value: 4.6,
    rating_count: 47,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel", // verified TRI-FUEL (gas/propane/natural gas) — matcher has no tri-fuel bucket
    type: "open-frame",
    gas_peak_w: 13000,
    gas_running_w: 10500,
    propane_peak_w: null,
    propane_running_w: 10000,
    runtime_h: null,
    noise_dba: null,
    weight_lb: 255,
    specs: "13,000 peak / 10,500 running watts on gas · 10,000 running on propane · 9,000 running on natural gas · 500cc · 120/240V with 50A outlet · electric + remote + recoil start · CO Alert · 255 lb",
    fit: "Tri-fuel whole-home power at $999, in stock — 10,500 running watts on gas (10,000 propane, 9,000 natural gas) with a 50-amp outlet and remote start. 4.60 stars from 47 ratings. Shipping may be restricted by state — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4jOUbDH",
    review_url: "/reviews/durostar-ds13000mxt/",
  },
  {
    id: "cummins-onan-p9500df",
    name: "Cummins Onan P9500df — Dual-Fuel Generator",
    short: "P9500df",
    price: 1272.00,
    price_display: "$1,272.00",
    rating: "No ratings yet",
    rating_value: 0,
    rating_count: 0,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 9500,
    gas_running_w: 7500,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "16 hours at 25% load on gas",
    noise_dba: null,
    weight_lb: 202,
    specs: "9,500 peak / 7,500 running watts on gas · dual fuel (gas/propane) · 420cc · 6.6 gal tank · 16 hr runtime at 25% load on gas · remote start to 99 ft · 202 lb · 49-state (not CA)",
    fit: "Cummins Onan dual-fuel at $1,272.00, in stock as of Dec 19, 2026 (sold by Parts Via, back to its Dec 17, 2026 price after one day at $1,246.97) — 7,500 running watts on gas, remote start, 16-hour listed runtime. Still no buyer ratings at Walmart, which is the real risk at this price, and it is open-frame despite the listing title saying inverter — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/49b9u4H",
    review_url: "/reviews/cummins-onan-p9500df/",
  },
  {
    id: "armor-power-ap7500edi",
    name: "Armor Power AP7500EDi — Dual-Fuel Inverter Generator",
    short: "AP7500EDi",
    price: 1099,
    price_display: "$1,099.00",
    rating: "4.91 stars from 22 ratings",
    rating_value: 4.91,
    rating_count: 22,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 7500,
    gas_running_w: 5800,
    propane_peak_w: 6900,
    propane_running_w: 5200,
    runtime_h: "7 hours at 1/4 load",
    noise_dba: 67,
    weight_lb: 98,
    specs: "7,500 peak / 5,800 running watts on gas · 6,900 / 5,200 on propane · 230cc · 120/240V 30A twist-lock · parallel capable · 67 dBA at 1/4 load · remote start · CO shutoff · 98 lb",
    fit: "Dual-fuel inverter at $1,099, in stock — 5,800 running watts on gas, 5,200 on propane, 67 dBA and parallel capable at 98 lb. 4.91 stars from only 22 ratings (likely promo-syndicated) — thin evidence, see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4BlWhlo",
    review_url: "/reviews/armor-power-ap7500edi/",
  },
  {
    id: "ecoflow-smart-generator-3000",
    name: "EcoFlow Smart Generator 3000 — Dual-Fuel Smart Generator",
    short: "Smart Generator 3000",
    price: 689,
    price_display: "$689.00 listed — out of stock",
    rating: "4.4 stars from 30 ratings",
    rating_value: 4.4,
    rating_count: 30,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 3000,
    gas_running_w: 2000,
    propane_peak_w: null,
    propane_running_w: 1800,
    runtime_h: "9 hours at 25% load",
    noise_dba: 69,
    weight_lb: 48,
    specs: "2,000W rated on gas / 1,800W on LPG (3,000W is the X-Boost peak, not continuous) · 4L tank · up to 9 hr at 25% load · auto start/stop syncs with DELTA 3 Plus · app monitoring · 69 dB at 23 ft · 120V/25A · 48 lb",
    fit: "Out of stock at Walmart as of Dec 21, 2026 at a listed $689.00 (was $799.00, EcoFlow Technology Inc.), so the matcher will not rank it as buyable. On paper: auto start/stop syncing with a DELTA 3 Plus, app monitoring, 48 lb, 2,000W rated on gas (3,000W is peak only); shipping may be restricted by state. 4.4 stars from 30 ratings.",
    status: "coming",
    video: null,
    link: null, // Dec 21, 2026: out of stock — tracked buy link removed
    review_url: "/reviews/ecoflow-smart-generator-3000/",
  },
  {
    id: "pulsar-pg7750bco",
    name: "Pulsar PG7750BCO — Dual-Fuel Generator",
    short: "PG7750BCO",
    price: 887,
    price_display: "$887.00",
    rating: "4.8 stars from 5 ratings",
    rating_value: 4.8,
    rating_count: 5,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 7750,
    gas_running_w: 6250,
    propane_peak_w: 7500,
    propane_running_w: 6000,
    runtime_h: "9.5 hours at half load",
    noise_dba: null,
    weight_lb: null,
    specs: "7,750 peak / 6,250 running watts on gas · 7,500 / 6,000 on propane · 420cc · 6.6 gal tank · 9.5 hr at half load · electric start · CO Sentry · +$49.97 freight ($936.97 delivered)",
    fit: "Dual-fuel value at $887 plus $49.97 freight ($936.97 delivered), in stock — 6,250 running watts on gas, 6,000 on propane, CO Sentry. 4.8 stars from only 5 ratings — thin base.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4AHk67t",
    review_url: "/reviews/pulsar-pg7750bco/",
  },
  {
    id: "bluetti-elite-200-mini",
    name: "BLUETTI Elite 200 mini — Portable Power Station",
    short: "Elite 200 mini",
    price: 849,
    price_display: "$849.00 listed — out of stock",
    rating: "No ratings yet",
    rating_value: 0,
    rating_count: 0,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 2009.6,
    continuous_w: 1500,
    surge_w: 3000,
    solar_input_w: 1000,
    runtime_h: null,
    noise_dba: 0, // no engine — silent in operation; no dB figure published
    weight_lb: 41.45,
    specs: "2,009.6Wh LiFePO4 battery · 1,500W continuous / 3,000W peak · 1,000W solar input · 6,000+ cycles · 41.45 lb",
    fit: "New 2kWh-class station, OUT OF STOCK at Walmart since Dec 13, 2026 (sold by Bluetti Official). $899.00 was the last live price; the dead listing showed $849.00 on Dec 21, 2026, which nobody can pay. 2,009.6Wh LiFePO4, 1,500W AC output, 1,000W solar input at 41.45 lb. Launch week with no buyer reviews yet.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4BlVvou",
    review_url: "/reviews/bluetti-elite-200-mini/",
  },
  {
    id: "jackery-homepower-2000-plus-v2",
    name: "Jackery HomePower 2000 Plus v2 — Portable Power Station",
    short: "HomePower 2000 Plus v2",
    price: 1199,
    price_display: "$1,199.00",
    rating: "5.0 stars from 1 rating",
    rating_value: 5.0,
    rating_count: 1,
    stock: "in",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 2038,
    continuous_w: 2400,
    surge_w: 4800,
    runtime_h: null,
    noise_dba: 0, // no engine — silent in operation; no dB figure published
    weight_lb: 40.57,
    specs: "2,038Wh LiFePO4 battery (expandable to 12kWh) · 2,400W continuous / 4,800W surge · 140W USB-C · 40.57 lb",
    fit: "Expandable home backup at $1,199, out of stock at Walmart as of Dec 14, 2026 — 2,038Wh, 2,400W continuous, expandable to 12kWh. Effectively no owner base yet (5.0 stars from 1 rating) — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4D2Gxph",
    review_url: "/reviews/jackery-homepower-2000-plus-v2/",
  },

  {
    id: "duromax-xp11000ih",
    name: "DuroMax XP11000iH — Dual-Fuel Inverter Generator",
    short: "XP11000iH",
    price: 2599,
    price_display: "$2,599.00",
    rating: "4.7 stars from 185 ratings",
    rating_value: 4.7,
    rating_count: 185,
    stock: "in",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 11000,
    gas_running_w: 9000,
    propane_peak_w: 10450,
    propane_running_w: 8550,
    runtime_h: null,
    noise_dba: 61,
    weight_lb: null, // sources conflict (216 vs 226 lb) — not published here,
    specs: "11,000 peak / 9,000 running watts on gas · 10,450 / 8,550 on propane · 459cc · 61 dB at 25% load · 50A + 30A outlets · CO Alert · not CARB / not 50-state",
    fit: "Quiet whole-home dual-fuel inverter listed at $2,599, out of stock at Walmart as of Dec 17, 2026 — not buyable right now. On paper: 9,000 running watts on gas, 8,550 on propane, 61 dB at quarter load and a 50-amp outlet. 4.7 stars from 185 ratings. Not CARB / not 50-state, and DuroMax direct listed it $100 less on sale — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4tVgV9p",
    review_url: "/reviews/duromax-xp11000ih/",
  },
  {
    id: "aivolt-8000w-dual-fuel-inverter",
    name: "AIVOLT 8000W — Dual-Fuel Inverter Generator",
    short: "AIVOLT 8000W",
    price: 1299.99,
    price_display: "$1,299.99",
    rating: "5.0 stars from 1 rating",
    rating_value: 5.0,
    rating_count: 1,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 8000,
    gas_running_w: 6100,
    propane_peak_w: 7200,
    propane_running_w: 5500,
    runtime_h: "over 10 hours at 25% load (Eco Mode, maker claim)",
    noise_dba: 62,
    weight_lb: 129,
    specs: "8,000 peak / 6,100 running watts on gas · 7,200 / 5,500 on propane · 322cc · 62 dBA claimed · Eco Mode · 129 lb",
    fit: "The price came back down to $1,299.99 (in stock as of Dec 18, 2026, was $1,599.99; it spiked to $1,499.99 for a day), but our caution stands: that is still $200 above the $1,099.99 it carried on Dec 16, the spec conflicts on the listing are unresolved, and there is effectively no Walmart owner base (5.0 stars from 1 rating). 6,100 running watts on gas and 5,500 on propane are real numbers on paper; whether they are worth $1,299.99 from an unproven listing is the question the review walks through.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4AoVSOn",
    review_url: "/reviews/aivolt-8000w-dual-fuel-inverter/",
  },
  {
    id: "generac-gp2500i",
    name: "Generac GP2500i — Inverter Generator",
    short: "GP2500i",
    price: 663.89,
    price_display: "$663.89",
    rating: "4.4 stars from 569 ratings",
    rating_value: 4.4,
    rating_count: 569,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 2500,
    gas_running_w: 2200,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: null,
    noise_dba: null, // no maker-confirmed noise rating published
    weight_lb: 48,
    specs: "2,500 peak / 2,200 running watts, gasoline-only · 98cc · COsense · CARB compliant · 48 lb",
    fit: "Lightweight essentials inverter at $663.89, in stock — 2,200 running watts at 48 lb with a deep 569-rating owner base (4.4 stars). Gasoline-only; no maker-confirmed noise rating — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4AnSDXk",
    review_url: "/reviews/generac-gp2500i/",
  },
  {
    id: "jackery-homepower-3600-plus",
    name: "Jackery HomePower 3600 Plus — Portable Power Station",
    short: "HomePower 3600 Plus",
    price: 1899,
    price_display: "$1,899.00 listed — out of stock (Dec 23, 2026)",
    rating: "5.0 stars from 4 ratings",
    rating_value: 5.0,
    rating_count: 4,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 3574,
    continuous_w: 3600,
    surge_w: null, // surge watts not verified — never invent one
    runtime_h: null,
    noise_dba: 0, // no engine — silent in operation; no dB figure published
    weight_lb: null,
    specs: "3,574Wh LiFePO4 battery (expandable to 21kWh) · 3,600W continuous output · 2-hour hybrid AC+DC recharge claim",
    fit: "Expandable home backup at $1,899, back in stock at Walmart as of Dec 22, 2026 after being out since Dec 14 — 3,574Wh, 3,600W continuous, expandable to 21kWh. Tiny owner base (5.0 stars from 4 ratings), and Walmart is above the $1,709 Jackery-direct sale price seen in reviews — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/49TZv3O",
    review_url: "/reviews/jackery-homepower-3600-plus/",
  },
  {
    id: "ecoflow-titan-5000-classic",
    name: "EcoFlow TITAN 5000 Classic — Whole-Home Backup Power Station",
    short: "TITAN 5000 Classic",
    price: 2399,
    price_display: "$2,399.00",
    rating: "5.0 stars from 2 ratings",
    rating_value: 5.0,
    rating_count: 2,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 5017.6,
    continuous_w: 4000,
    surge_w: null, // surge watts not verified — never invent one
    solar_input_w: 3200,
    runtime_h: null,
    noise_dba: 0, // no engine — silent in operation; no dB figure published
    weight_lb: null,
    specs: "5,017.6Wh LFP battery (expandable 5-30kWh) · 4,000W output on 120V only · 3,200W solar input · 10-circuit backup support",
    fit: "Floor-standing whole-home battery at $2,399, in stock — 5,017.6Wh and 4,000W, expandable to 30kWh. The catch: 120V only, so no 240V well pump or central AC. Brand-new model, 5.0 stars from 2 ratings — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4jBy9W4",
    review_url: "/reviews/ecoflow-titan-5000-classic/",
  },
  {
    id: "dji-power-2000",
    name: "DJI Power 2000 — Portable Power Station",
    short: "DJI Power 2000",
    price: 759,
    price_display: "$759.00",
    rating: "No ratings yet",
    rating_value: 0,
    rating_count: 0,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 2048,
    continuous_w: 3000,
    surge_w: null, // surge watts not verified — never invent one
    runtime_h: null,
    noise_dba: 0, // no engine — silent in operation; no dB figure published
    weight_lb: null,
    specs: "2,048Wh LFP battery · 3,000W continuous output · four AC outlets · four USB-C + four USB-A ports",
    fit: "2kWh station at $759, in stock — 2,048Wh LFP and 3,000W continuous from DJI. No buyer reviews yet and sold by a third-party seller (AirSnap Market) — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4lQQrns",
    review_url: "/reviews/dji-power-2000/",
  },
  {
    id: "westinghouse-wgen20000c",
    name: "Westinghouse WGen20000c — Home Backup Generator",
    short: "WGen20000c",
    price: 3799,
    price_display: "$3,799.00",
    rating: "4.7 stars from 2,496 ratings",
    rating_value: 4.7,
    rating_count: 2496,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 28000,
    gas_running_w: 20000,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: null,
    noise_dba: 74,
    weight_lb: null,
    specs: "28,000 peak / 20,000 running watts, gasoline-only · 999cc V-Twin · 74 dB · 50A 14-50R + 30A L14-30R outlets · remote electric start · not CARB",
    fit: "Halo whole-home gas unit at $3,799, in stock — 20,000 running watts, 50-amp outlet and a deep 2,496-rating base (4.7 stars). Gasoline-only, not CARB, and weight/runtime claims conflict — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4BAFZp8",
    review_url: "/reviews/westinghouse-wgen20000c/",
  },
  {
    id: "champion-201281-7500w-dual-fuel",
    name: "Champion 201281 — 7,500W Dual-Fuel Generator",
    short: "Champion 201281",
    price: 1099,
    price_display: "Last $1,099.00 (Dec 18, 2026) — no price shown now",
    rating: "4.8 stars from 98 ratings",
    rating_value: 4.8,
    rating_count: 98,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 9375,
    gas_running_w: 7500,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "10 h per listing specs (load basis not stated)",
    noise_dba: 74,
    weight_lb: 205,
    specs: "9,375 peak / 7,500 running watts on gas · dual fuel (propane watts not in verified specs) · CO Shield · electric start · 74 dB · 205 lb · not CARB",
    fit: "Dual-fuel home backup, out of stock at Walmart as of Dec 19, 2026 with no price shown (last $1,099 on Dec 18, 2026) — 7,500 running watts on gas, CO Shield and electric start, 4.8 stars from 98 ratings. The buyable whole-home picks today are the WGen9500DF and the Pulsar GD10KBN, both $999. Propane output watts were not in the verified specs — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4gq3FnF",
    review_url: "/reviews/champion-201281-7500w-dual-fuel/",
  },
  {
    id: "durostar-ds13000mx",
    name: "DuroStar DS13000MX — Dual-Fuel Generator",
    short: "DS13000MX",
    price: 899,
    price_display: "$899.00",
    rating: "4.6 stars from 108 ratings",
    rating_value: 4.6,
    rating_count: 108,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 13000,
    gas_running_w: 10500,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: null,
    noise_dba: null,
    weight_lb: null,
    specs: "13,000 peak / 10,500 running watts · dual fuel (propane watts not in verified specs) · 500cc · electric start · CO Alert",
    fit: "Big dual-fuel watts per dollar at $899, in stock — 10,500 running watts and 4.6 stars from 108 ratings. Noise, weight and propane watts were not confirmed in the verified specs — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4tSEekt",
    review_url: "/reviews/durostar-ds13000mx/",
  },
  {
    id: "pulsar-gl760bn",
    name: "Pulsar GL760BN — Dual-Fuel Inverter Generator",
    short: "GL760BN",
    price: 1199.99,
    price_display: "$1,199.99",
    rating: "4.4 stars from 319 ratings",
    rating_value: 4.4,
    rating_count: 319,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 7600,
    gas_running_w: 5800,
    propane_peak_w: 6800,
    propane_running_w: 5200,
    runtime_h: "5.4 hr per listing specs (load not stated)",
    noise_dba: 65,
    weight_lb: 92.6,
    specs: "7,600 peak / 5,800 running watts on gas · 6,800 / 5,200 on propane · 224cc inverter · 65 dB · pull-cord start · 92.6 lb",
    fit: "Dual-fuel inverter at $1,199.99, in stock — 5,800 running watts on gas, 5,200 on propane, 65 dB at 92.6 lb, 4.4 stars from 319 ratings. Pull-cord start only — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4jD2hAi",
    review_url: "/reviews/pulsar-gl760bn/",
  },
  {
    id: "champion-8000w-wireless-remote-start",
    name: "Champion 201506 — 8,000W Wireless Remote Start Generator",
    short: "Champion 201506",
    price: 999,
    price_display: "Last $999.00 (Dec 18, 2026) — no price shown now",
    rating: "4.9 stars from 83 ratings",
    rating_value: 4.9,
    rating_count: 83,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 10000,
    gas_running_w: 8000,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "10 h per listing specs",
    noise_dba: 74,
    weight_lb: 203.9,
    specs: "10,000 peak / 8,000 running watts, gasoline-only · wireless remote start to 80 ft · CO Shield · 74 dB · 203.9 lb · not CARB",
    fit: "Wireless remote start, out of stock at Walmart as of Dec 19, 2026 with no price shown (last $999 on Dec 18, 2026) — on paper you start it from up to 80 feet away, 8,000 running watts, 4.9 stars from 83 ratings. Gasoline-only and not CARB — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4CVcq2Z",
    review_url: "/reviews/champion-8000w-wireless-remote-start/",
  },
  {
    id: "westinghouse-igen4000-remote-start",
    name: "Westinghouse iGen4000c — Remote Start Inverter Generator",
    short: "iGen4000c",
    price: 749,
    price_display: "$749.00",
    rating: "4.8 stars from 876 ratings",
    rating_value: 4.8,
    rating_count: 876,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 4000,
    gas_running_w: 3300,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: null,
    noise_dba: null,
    weight_lb: 61.7,
    specs: "4,000 peak / 3,300 running watts, gasoline-only inverter · remote + push-button electric start · TT-30R RV outlet · CO sensor · 61.7 lb · not CARB",
    fit: "RV-ready remote-start inverter at $749, in stock — 3,300 running watts at 61.7 lb with a deep 876-rating base (4.8 stars). Gasoline-only; runtime claims conflict — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4tRNZiE",
    review_url: "/reviews/westinghouse-igen4000-remote-start/",
  },
  {
    id: "firman-p08008",
    name: "Firman P08008 \u2014 Remote Start Generator",
    short: "Firman P08008",
    price: 1543.87,
    price_display: "$1,543.87",
    rating: "5.0 stars from 30 ratings",
    rating_value: 5.0,
    rating_count: 30,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "generator",
    gas_peak_w: 10000,
    gas_running_w: 8000,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "12 h claim in listing specs; load basis unverified",
    noise_dba: null,
    weight_lb: null,
    specs: "10,000 starting / 8,000 running watts, gasoline-only \u00b7 remote + push-button start \u00b7 120/240V \u00b7 CO Alert \u00b7 wheel kit \u00b7 CARB-compliant per listing",
    fit: "Remote-start home backup at $1,543.87 plus $49.97 freight, in stock \u2014 8,000 running watts, 120/240V, CO Alert and a perfect 5.0 stars from 30 ratings. Gasoline-only; noise and weight are unverified \u2014 see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4fAoPPJ",
    review_url: "/reviews/firman-p08008/",
  },
  {
    id: "jackery-e2000ac",
    name: "Jackery E2000AC \u2014 Portable Power Station",
    short: "Jackery E2000AC",
    price: 849,
    price_display: "$849.00",
    rating: "4.8 stars from 211 ratings",
    rating_value: 4.8,
    rating_count: 211,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 2032,
    continuous_w: 2200,
    surge_w: 4400,
    runtime_h: null,
    noise_dba: 0,
    weight_lb: 39.5,
    specs: "2032Wh LiFePO4 battery (Walmart SKU figure) \u00b7 2,200W AC output per title/description (specs say 2,030W) \u00b7 4,400W surge \u00b7 100W USB-C PD \u00b7 39.5 lb",
    fit: "2kWh station at $849 (was $1,199), out of stock at Walmart as of Dec 16, 2026 \u2014 2032Wh LiFePO4, 2,200W output claim and 4.8 stars from 211 ratings at 39.5 lb. Output figure conflicts with the specs block (2,030W) \u2014 see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4CXWlJE",
    review_url: "/reviews/jackery-e2000ac/",
  },
  {
    id: "powersmart-4800w-inverter-generator",
    name: "PowerSmart PS5045 \u2014 4800W Inverter Generator",
    short: "PowerSmart PS5045",
    price: 599.99,
    price_display: "$599.99",
    rating: "4.4 stars from 246 ratings",
    rating_value: 4.4,
    rating_count: 246,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 4800,
    gas_running_w: 3800,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "10 h at 50% load; 13.6 h at 25% load (listing figures)",
    noise_dba: 67,
    weight_lb: 89,
    specs: "4,800 peak / 3,800 running watts, gasoline inverter \u00b7 223cc \u00b7 67 dB \u00b7 electric start + recoil \u00b7 89 lb \u00b7 parallel-ready \u00b7 not CARB",
    fit: "Electric-start inverter at $599.99, in stock \u2014 3,800 running watts, 67 dB, 4.4 stars from 246 ratings. Gasoline-only and not CARB \u2014 see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4tVNPqH",
    review_url: "/reviews/powersmart-4800w-inverter-generator/",
  },
  {
    id: "champion-2500w-dual-fuel-inverter",
    name: "Champion 201323 \u2014 2500W Dual-Fuel Inverter Generator",
    short: "Champion 201323",
    price: 706.36,
    price_display: "$706.36",
    rating: "4.7 stars from 173 ratings",
    rating_value: 4.7,
    rating_count: 173,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "inverter",
    gas_peak_w: 2500,
    gas_running_w: 1850,
    propane_peak_w: null,
    propane_running_w: 1665,
    runtime_h: null,
    noise_dba: 53,
    weight_lb: null,
    specs: "2,500 starting / 1,850 running watts on gas \u00b7 1,665 running watts on propane \u00b7 53 dBA at 23 ft \u00b7 CO Shield \u00b7 recoil EZ Start \u00b7 parallel-ready",
    fit: "Quiet dual-fuel inverter at $684.92, in stock as of Dec 22, 2026, sold by The Factory Depot (shipping not verified) — up twelve cents on the day, back to the Dec 20 price. The seller and price rotate almost daily on this listing — it was $684.80 on Dec 21, $736.06 on Dec 18, 2026 and $684.26 on Dec 17 and Dec 19 — so re-check before you buy \u2014 53 dBA, propane or gas, 4.7 stars from 173 ratings. Weight and runtime claims conflict \u2014 see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/3XBagW8",
    review_url: "/reviews/champion-2500w-dual-fuel-inverter/",
  },
  {
    id: "generac-gp2200i",
    name: "Generac GP2200i (7117) \u2014 Inverter Generator",
    short: "Generac GP2200i",
    price: 569.9,
    price_display: "$569.90",
    rating: "4.3 stars from 588 ratings",
    rating_value: 4.3,
    rating_count: 588,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 2200,
    gas_running_w: 1700,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: null,
    noise_dba: null,
    weight_lb: 46.6,
    specs: "2,200 max / 1,700 running watts, gasoline inverter \u00b7 TruePower \u00b7 economy mode \u00b7 USB \u00b7 parallel-ready \u00b7 46.6 lb \u00b7 CARB compliant",
    fit: "CARB-compliant inverter at $569.90, out of stock at Walmart as of Dec 16, 2026 \u2014 1,700 running watts at 46.6 lb with a deep 588-rating base (4.3 stars). Noise and runtime are unverified \u2014 see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/49kt6Du",
    review_url: "/reviews/generac-gp2200i/",
  },
  {
    id: "kingchii-4500w-inverter-generator",
    name: "KingChii 4500W \u2014 Inverter Generator",
    short: "KingChii 4500W",
    price: 308.99,
    price_display: "$308.99",
    rating: "4.3 stars from 299 ratings",
    rating_value: 4.3,
    rating_count: 299,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 4500,
    gas_running_w: 3600,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "8 h at 25% load, ECO mode (listing rating)",
    noise_dba: 66,
    weight_lb: 61.73,
    specs: "4,500 peak / 3,600 running watts, gasoline inverter \u00b7 66 dBA at 23 ft \u00b7 30A RV outlet \u00b7 CO sensor \u00b7 pull start \u00b7 61.73 lb \u00b7 not CARB",
    fit: "Cheapest inverter watts in the roster at $308.99, in stock \u2014 3,600 running watts, 30A RV outlet, 4.3 stars from 299 ratings. Pull start only and not CARB \u2014 see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4jP08jM",
    review_url: "/reviews/kingchii-4500w-inverter-generator/",
  },
  {
    id: "duromax-xp16000iht",
    name: "DuroMax XP16000iHT \u2014 Tri-Fuel Inverter Generator",
    short: "DuroMax XP16000iHT",
    price: 5299,
    price_display: "$5,299.00",
    rating: "4.9 stars from 104 ratings",
    rating_value: 4.9,
    rating_count: 104,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel", // verified TRI-FUEL (gas/propane/natural gas) — matcher has no tri-fuel bucket; specs + fit carry the third fuel
    type: "inverter",
    gas_peak_w: 16000,
    gas_running_w: null, // running watts not stated in listing specs — never invent one
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: null,
    noise_dba: null,
    weight_lb: null,
    specs: "16,000 peak watts verified in listing specs, tri-fuel inverter \u00b7 running watts unverified in spec table (photo graphic claims 13,000 W gasoline) \u00b7 CO shut-off \u00b7 noise and weight unverified",
    fit: "Biggest tri-fuel inverter in the roster at $5,299, out of stock at Walmart as of Dec 16, 2026 \u2014 16,000 peak watts verified and 4.9 stars from 104 ratings. Running watts, noise and weight are unverified in the spec table, so it never passes a wattage filter here \u2014 see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4kgNECT",
    review_url: "/reviews/duromax-xp16000iht/",
  },
  {
    id: "pulsar-gs95tisco",
    name: "Pulsar GS95TiSCO \u2014 Tri-Fuel Inverter Generator",
    short: "Pulsar GS95TiSCO",
    price: 1995,
    price_display: "$1,995.00",
    rating: "5.0 stars from 4 ratings",
    rating_value: 5.0,
    rating_count: 4,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel", // verified TRI-FUEL (gas/propane/natural gas) — matcher has no tri-fuel bucket; specs + fit carry the third fuel
    type: "inverter",
    gas_peak_w: 9500,
    gas_running_w: 7600,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "3 h claim in listing specs; load basis unverified",
    noise_dba: 62,
    weight_lb: 243,
    specs: "9,500 peak / 7,600 rated watts on gasoline, tri-fuel inverter \u00b7 remote + electric start \u00b7 CO Sentry \u00b7 62 dB \u00b7 243 lb \u00b7 propane/natural-gas watts conflict in listing graphics",
    fit: "Tri-fuel inverter home backup at $1,995, in stock \u2014 7,600 rated watts on gasoline, remote start, CO Sentry and 62 dB. Rating base is thin (5.0 stars from 4 ratings) and propane/natural-gas watts conflict \u2014 see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/3XJGQ8b",
    review_url: "/reviews/pulsar-gs95tisco/",
  },
  {
    id: "tmg-gdi105",
    name: "TMG GDI105 \u2014 Tri-Fuel Inverter Generator",
    short: "TMG GDI105",
    price: 2199,
    price_display: "$2,199.00",
    rating: "4.86 stars from 14 ratings",
    rating_value: 4.86,
    rating_count: 14,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel", // verified TRI-FUEL (gas/propane/natural gas) — matcher has no tri-fuel bucket; specs + fit carry the third fuel
    type: "inverter",
    gas_peak_w: 10500,
    gas_running_w: 8500,
    propane_peak_w: 9500,
    propane_running_w: 8000,
    runtime_h: "8 hrs at 50% load (listing title claim)",
    noise_dba: 62,
    weight_lb: 335,
    specs: "Manual-rated 8,500 running / 10,500 max watts on gasoline, 8,000 / 9,500 on propane, 6,800 / 8,400 on natural gas, tri-fuel inverter \u00b7 458cc \u00b7 62 dB manual figure \u00b7 keyed start \u00b7 335 lb \u00b7 not CARB \u00b7 panel/50A outlet detail unverified",
    fit: "Tri-fuel inverter home backup at $2,199, in stock \u2014 manual-rated 8,500 watts on gasoline, 8,000 on propane, 6,800 on natural gas, 62 dB manual figure. Rating base is thin (4.86 stars from 14 ratings), the listing spec table is misleading, and panel/50A detail is unverified \u2014 see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4jOlQV1",
    review_url: "/reviews/tmg-gdi105/",
  },
  {
    id: "nexpow-2250w-inverter-generator",
    name: "NEXPOW 2250W \u2014 Inverter Generator",
    short: "NEXPOW 2250W",
    price: 259.98,
    price_display: "$259.98",
    rating: "4.2 stars from 686 ratings",
    rating_value: 4.2,
    rating_count: 686,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 2250,
    gas_running_w: 1800,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "10 h per listing specs; load unverified",
    noise_dba: 58,
    weight_lb: 39,
    specs: "2,250 peak / 1,800 running watts, gasoline inverter \u00b7 58 dB \u00b7 eco mode \u00b7 parallel capable per listing \u00b7 pull-cord start \u00b7 39 lb \u00b7 not CARB \u00b7 outlet count unverified",
    fit: "Budget small inverter at $299.99, in stock \u2014 1,800 running watts, 58 dB, 39 lb and 4.2 stars from 686 ratings. Pull start only, not CARB, runtime load and outlet count unverified \u2014 see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/3VtHKFe",
    review_url: "/reviews/nexpow-2250w-inverter-generator/",
  },
  {
    id: "champion-201438-tri-fuel",
    name: "Champion 201438 — Tri-Fuel Generator",
    short: "Champion 201438",
    price: 1399,
    price_display: "Last $1,399.00 (Dec 18, 2026) — no price shown now",
    rating: "4.9 stars from 115 ratings",
    rating_value: 4.9,
    rating_count: 115,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel", // verified TRI-FUEL (gas/propane/natural gas) — matcher has no tri-fuel bucket; specs + fit carry the third fuel
    type: "open-frame",
    gas_peak_w: 12500,
    gas_running_w: 10000,
    propane_peak_w: 11250,
    propane_running_w: 9000,
    runtime_h: "8 hrs at 50% on gasoline",
    noise_dba: 74,
    weight_lb: 231,
    specs: "Maker-rated 10,000 running / 12,500 starting watts on gasoline, 9,000 / 11,250 on propane, 8,000 / 10,000 on natural gas, tri-fuel open frame · 500cc · electric start · CO Shield · 74 dBA at 23 ft · 231 lb · not an inverter · natural gas needs a dedicated line sized by a certified plumber",
    fit: "Tri-fuel home backup, out of stock at Walmart as of Dec 19, 2026 with no price shown (last $1,399 on Dec 18, 2026, two days after we published it) — on paper 10,000 running watts on gasoline, 9,000 on propane, 8,000 on natural gas, 4.9 stars from 115 ratings. Nobody can buy it today, so it carries no buy button; the gasoline-only Champion 201494 at $1,130 and the dual-fuel WGen9500DF at $999 are the buyable big units. Open frame and loud at 74 dBA, and natural gas needs a plumber-sized dedicated line that is not in the price — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4gBGmr6",
    review_url: "/reviews/champion-201438-tri-fuel/",
  },
  {
    id: "champion-201494",
    name: "Champion 201494 — Gasoline Generator",
    short: "Champion 201494",
    price: 1130,
    price_display: "$1,130.00",
    rating: "4.8 stars from 341 ratings",
    rating_value: 4.8,
    rating_count: 341,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 11500,
    gas_running_w: 9200,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "10-hr runtime claim; load unverified",
    noise_dba: 74,
    weight_lb: 203,
    specs: "11,500 starting / 9,200 running watts, gasoline only, open frame · 459cc · electric start with Cold Start · CO Shield · 74 dB · 203 lb · 3-year limited warranty · outlet panel not manual-confirmed",
    fit: "Proven gasoline-only home backup at $1,130, in stock — 9,200 running watts and 4.8 stars from 341 ratings. The honest catch used to be that $269 more bought the tri-fuel Champion 201438, but that listing went out of stock on Dec 19, 2026 with no price shown, so this is the buyable big Champion today. Stored gasoline still needs treatment and rotation — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4ATJHdx",
    review_url: "/reviews/champion-201494/",
  },
  {
    id: "efurden-5800w-inverter-generator",
    name: "Efurden 5800W — Open-Frame Inverter Generator",
    short: "Efurden 5800W",
    price: 399.99,
    price_display: "$399.99",
    rating: "4.6 stars from 124 ratings",
    rating_value: 4.6,
    rating_count: 124,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 5800,
    gas_running_w: 4400,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "9 hrs at 50% claim",
    noise_dba: 70,
    weight_lb: 72,
    specs: "5,800 starting / 4,400 running watts, gasoline open-frame inverter · 223cc · 30A RV outlet · ECO mode · 70 dB at 23 ft maker figure · pull cord only · 72 lb · 1-year warranty",
    fit: "Budget essentials inverter at $399.99, in stock — 4,400 running watts, 30A RV outlet, 72 lb, 4.6 stars from 124 ratings. Open frame means 70 dB, not campground-quiet, and it is pull start only with a 1-year warranty — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4jHDyLf",
    review_url: "/reviews/efurden-5800w-inverter-generator/",
  },  {
    id: "efurden-4200w-inverter-generator",
    name: "Efurden EDOG12-MM 4200W — Inverter Generator",
    short: "Efurden 4200W",
    price: 379.97,
    price_display: "$379.97",
    rating: "4.6 stars from 118 ratings",
    rating_value: 4.6,
    rating_count: 118,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 4200,
    gas_running_w: 3200,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "5 hrs claimed; load unstated",
    noise_dba: 60,
    weight_lb: 45,
    specs: "3,200 running / 4,200 peak watts per the title and description (spec table says 3,300/4,300 — roster uses the lower figures), gasoline inverter · 60 dB at 23 ft maker claim · pull cord only · 45 lb · 2x120V + USB + USB-C · no CO shutdown listed · no warranty field on this listing",
    fit: "Cheap in-stock inverter at $379.97 while the Champion shelf is empty — plan on 3,200 running watts, because the listing conflicts with itself (title 4,200/3,200, spec table 4,300/3,300) and we roster the lower pair. 4.6 stars from 118 ratings, 45 lb, pull start, 5-hour runtime claim with the load unstated, and no CO shutdown listed, so run it well away from the house — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/49CnaFY",
    review_url: "/reviews/efurden-4200w-inverter-generator/",
  },
  {
    id: "westinghouse-wgen10500tfc",
    name: "Westinghouse WGen10500TFc — Tri-Fuel Generator",
    short: "WGen10500TFc",
    price: 1249,
    price_display: "$1,249.00 — out of stock Dec 22, 2026 (last buyable price)",
    rating: "4.8 stars from 49,102 ratings (variant-family pool)",
    rating_value: 4.8,
    rating_count: 49102,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 13500,
    gas_running_w: 10500,
    propane_peak_w: 12500,
    propane_running_w: 9500,
    runtime_h: "9.5 hrs at 50% on gasoline (19 hrs at 25%); 7 hrs at 50% on propane",
    noise_dba: 74,
    weight_lb: 230,
    specs: "Maker-rated 10,500 running / 13,500 starting watts on gasoline, 9,500 / 12,500 on propane, 8,500 / 10,000 on natural gas, tri-fuel open frame · 500cc · 9.5 gal · CO sensor with shutdown · 14-50R + L14-30R · bonded neutral · THD at or under 23% · 74 dBA · 230 lb · not CARB",
    fit: "Out of stock at Walmart as of Dec 22, 2026 — last buyable $1,249.00 (was $1,449.00). A tri-fuel whole-home machine: size it to the fuel you'll actually burn — 8,500 running watts on natural gas, not the 13,500 headline, so a job that needs 9,500W only fits on gasoline. THD at or under 23% means open-frame power, not inverter-clean, and the 49,102 ratings are the variant-family pool, not this model alone. Sold by Westinghouse Outdoor Power — see the review.",
    status: "coming",
    video: null,
    link: null, // Dec 22, 2026: out of stock — tracked buy link removed
    review_url: "/reviews/westinghouse-wgen10500tfc/",
  },
  {
    id: "westinghouse-wgen10500dfc",
    name: "Westinghouse WGen10500DFc — Dual Fuel Generator",
    short: "WGen10500DFc",
    price: 1099,
    price_display: "$1,099.00 — out of stock Dec 22, 2026 (last buyable price)",
    rating: "4.9 stars from 7,725 ratings",
    rating_value: 4.9,
    rating_count: 7725,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 13500,
    gas_running_w: 10500,
    propane_peak_w: 12500,
    propane_running_w: 9500,
    runtime_h: null,
    noise_dba: 74,
    weight_lb: 230,
    specs: "10,500 running / 13,500 starting watts on gasoline, 9,500 / 12,500 on propane, dual fuel open frame · CO sensor with shutdown · 14-50R + L14-30R · bonded neutral · THD at or under 23% · 74 dBA · 230 lb · not CARB · no natural gas mode",
    fit: "Out of stock at Walmart as of Dec 22, 2026 — last buyable $1,099.00, $150 under the tri-fuel TFc when both were buyable. Gasoline or propane, full stop — Walmart's copy claims natural gas and Westinghouse's own page says otherwise, so don't buy this one for a gas meter. Open-frame THD at or under 23%, 4.9 stars from 7,725 ratings — see the review.",
    status: "coming",
    video: null,
    link: null, // Dec 22, 2026: out of stock — tracked buy link removed
    review_url: "/reviews/westinghouse-wgen10500dfc/",
  },
  {
    id: "sportsman-gen4000tri",
    name: "Sportsman GEN4000TRI — Tri-Fuel Generator",
    short: "Sportsman GEN4000TRI",
    price: 482.82,
    price_display: "$482.82 + $38.99 shipping shown",
    rating: "4.05 stars from 19 ratings",
    rating_value: 4.05,
    rating_count: 19,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 4000,
    gas_running_w: 3500,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "10 hrs gasoline / 12 hrs propane at 50%, claimed",
    noise_dba: null,
    weight_lb: null,
    specs: "3,500 running / 4,000 surge watts on gasoline (Buffalo Tools); propane ~3,150W and natural gas ~2,800W by the maker's derating — arithmetic, not printed, so no propane field here · 212cc · 3.6 gal · recoil · 120V only, no 240V · noise under 69 dB at 0% load only · not CARB · 1-year warranty",
    fit: "The cheapest tri-fuel we track, and the 120V-only output matters more than the fuel badge: extension cords to individual loads, never a transfer switch, well pump or anything 240V. Walmart's $482.82 plus $38.99 shipping shown also isn't the best price — Tractor Supply had it at $429.99 on Dec 20, 2026, so check there first. Recoil start, 1-year warranty — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4li3Epl",
    review_url: "/reviews/sportsman-gen4000tri/",
  },
  {
    id: "pulsar-gx230n",
    name: "Pulsar GX230N — Inverter Generator",
    short: "Pulsar GX230N",
    price: 299.00,
    price_display: "$299.00 (was $379.00)",
    rating: "4.4 stars from 322 ratings (pools disagree)",
    rating_value: 4.4,
    rating_count: 322,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 2300,
    gas_running_w: 1800,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "6.5 hrs on 0.95 gal (lower of two listing figures)",
    noise_dba: 63,
    weight_lb: 40,
    specs: "1,800 running / 2,300 peak watts, gasoline inverter · 80cc · 63 dB claimed · parallel capable · 40 lb · no manufacturer spec page — warranty, CO sensor and start type unverified",
    fit: "Cheap quiet-ish inverter at $299.00 (was $379.00, Skytech) as of Dec 22, 2026, down from $299.00 (Explorer Bear) the day before and $319.00 before that — rostered as a caution all the same, because the drop answers none of the open questions: the watts are consistent across listings (1,800 running) and we use the lower runtime figure, but Pulsar publishes no spec page, so the warranty (retailers claim 1, 2 and 3 years), any CO sensor and the start type stay unverified. Assume no CO shutdown and run it well away from the house — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4lnRlYy",
    review_url: "/reviews/pulsar-gx230n/",
  },
  {
    id: "champion-201509",
    name: "Champion 201509 — Enclosed Inverter Generator",
    short: "Champion 201509",
    price: 1799,
    price_display: "$1,799.00",
    rating: "4.7 stars from 66 ratings",
    rating_value: 4.7,
    rating_count: 66,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "inverter",
    gas_peak_w: 8500,
    gas_running_w: 7000,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "14 hrs at 25% load; about 7 hrs at 50% (Northern Tool)",
    noise_dba: 64,
    weight_lb: 215,
    specs: "7,000 running / 8,500 starting watts, gasoline enclosed inverter · under 3% THD · 420cc · 5.33 gal · L14-30R 120/240V 30A + GFCI duplexes · no 50A outlet, no parallel, no remote start · neutral bonding and 240V GFCI UNVERIFIED · CO Shield · 64 dBA at 23 ft · 215 lb · not CARB per Northern",
    fit: "Quiet, clean cord backup at $1,865 — that's the honest job today. The 240V outlet stops at 30 amps (about 7,200W through that plug) with no 50A outlet, and we couldn't verify neutral bonding or GFCI protection on the 240V path, so this is not a well-pump, interlock or transfer-switch recommendation until Champion or a licensed electrician confirms both facts. On cords, under 3% THD at 64 dBA is the strongest inverter we've reviewed — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4DbCSp9",
    review_url: "/reviews/champion-201509/",
  },
  {
    id: "champion-201299",
    name: "Champion 201299 — Portable Generator",
    short: "Champion 201299",
    price: 799,
    price_display: "$799.00",
    rating: "4.9 stars from 64 ratings",
    rating_value: 4.9,
    rating_count: 64,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 6875,
    gas_running_w: 5500,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "10 hrs at 50% load",
    noise_dba: 74,
    weight_lb: 155.5,
    specs: "5,500 running / 6,875 starting watts, gasoline open frame · 389cc · 7.7 gal · recoil only · L14-30R 120/240V (23A) + GFCI duplexes · bonded neutral (manual), GFCI on 120V only · CO Shield · 74 dBA at 23 ft · 155.5 lb · CARB not verified",
    fit: "Champion support and a real 240V outlet for $829, if you'll pull a rope on a cold morning — there's no electric start on this model. The manual verifies a bonded neutral and requires a listed 30A transfer switch installed by a licensed electrician, so house or well-pump hookup isn't plug-and-play; the electrician resolves neutral switching or bond removal first. 4.9 stars from 64 ratings — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4Ddq1mm",
    review_url: "/reviews/champion-201299/",
  },
  {
    id: "powerhorse-6075716",
    name: "Powerhorse 6075716 — Dual Fuel Generator",
    short: "Powerhorse 6075716",
    price: 549.99,
    price_display: "$549.99",
    rating: "4.8 stars from 144 ratings (syndicated pool)",
    rating_value: 4.8,
    rating_count: 144,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 4500,
    gas_running_w: 3600,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "about 10.6 hrs at 50% on gasoline (secondary)",
    noise_dba: 95,
    weight_lb: null,
    specs: "3,600 running / 4,500 surge watts on gasoline; propane about 3,240W by secondary specs only, so no propane field here · 212cc · 3.9 gal · electric + recoil (battery inclusion unclear) · 120V only, 30A max · CO shutdown · published 95 dB, test distance unverified · weight 110-121 lb depending on source · not CARB",
    fit: "Stored-propane backup for 120V essentials at $549.99, placed far from bedrooms. It's 120V only — extension cords, never a transfer switch, well pump or anything 240V — and the published noise figure is 95 dB with the test distance unverified, so plan placement as if it's very loud. Specs are secondary because Northern's own page didn't surface, and the 144 ratings look syndicated — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4m1xC12",
    review_url: "/reviews/powerhorse-6075716/",
  },
  {
    id: "oupes-mega-1-lite",
    name: "OUPES Mega 1 Lite — Portable Power Station",
    short: "OUPES Mega 1 Lite",
    price: 419.00,
    price_display: "$419.00 (was $489)",
    rating: "4.3 stars from 180 ratings",
    rating_value: 4.3,
    rating_count: 180,
    stock: "in",
    stock_display: "In stock",
    fuel: "solar",
    type: "power-station",
    battery_wh: 1024,
    continuous_w: 1800,
    surge_w: 4500,
    solar_input_w: 800,
    runtime_h: null,
    noise_dba: 0,
    weight_lb: 26.8,
    specs: "1,024Wh LiFePO4 · 1,800W continuous on the listing (spec pages say 2,000W — conflict named) / 4,500W surge · 1,400W AC, about 46 minutes to full · 800W solar · under 20ms UPS · not expandable · 26.8 lb",
    fit: "A CPAP-and-essentials station at $419.00 whose real feature is the roughly 46-minute recharge between outage windows. We roster 1,800W because that's the listing; spec pages claim 2,000W. 1,024Wh plausibly covers a night or two of CPAP depending on humidifier use — the review states its assumptions and promises no medical outcome. Not expandable — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4BQDoaJ",
    review_url: "/reviews/oupes-mega-1-lite/",
  },
  {
    id: "champion-201286",
    name: "Champion 201286 — Portable Generator",
    short: "Champion 201286",
    price: 499,
    price_display: "$499.00",
    rating: "4.8 stars from 325 ratings",
    rating_value: 4.8,
    rating_count: 325,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 4375,
    gas_running_w: 3500,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "up to 12 hours at 50% load",
    noise_dba: 68,
    weight_lb: null, // weight not stated on the Champion page sections opened — never invent one
    specs: "3,500 running / 4,375 starting watts, gasoline open frame · 212cc · 4.7 gal · recoil only · 120V ONLY — TT-30R RV + L5-30R locking + 5-20R duplex, no 240V · CO Shield · 68 dBA at 23 ft · weight not stated on Champion's page · EPA certified, NOT CARB compliant · 3-year limited warranty",
    fit: "RV and cord-and-essentials backup at $569.00 — Champion rates it for a 15,000 BTU RV air conditioner and the TT-30R is a real RV outlet. It is 120V only (no well pump, no transfer switch, no house wiring) and recoil start only, and Champion's 4,375 starting watts are the figure used here, not Walmart's 4,500W surge claim. Northern Tool had the same model at $499.99 on Dec 22, 2026, $69.01 under Walmart — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4BKUO8i",
    review_url: "/reviews/champion-201286/",
  },
  {
    id: "a-ipower-gxs11300r",
    name: "A-iPower GXS11300R — Portable Generator",
    short: "GXS11300R",
    price: 992.74,
    price_display: "$992.74 (+ $49.97 freight)",
    rating: "4.78 stars from 18 ratings",
    rating_value: 4.78,
    rating_count: 18,
    stock: "in",
    stock_display: "In stock",
    fuel: "gas",
    type: "open-frame",
    gas_peak_w: 11300,
    gas_running_w: 9000,
    propane_peak_w: null,
    propane_running_w: null,
    runtime_h: "18 hours at 25% load",
    noise_dba: 78,
    weight_lb: 216,
    specs: "9,000 running / 11,300 starting watts, gasoline ONLY per maker PDF · brushed AVR alternator, THD listed only as \"Standard\" — not an inverter · 459cc · 9.5 gal · recoil + electric + remote fob · 14-50R 50A 120/240V + L14-30R, L5-30R, GFCI duplex · bonded neutral — electrician must resolve before house hookup · CO sensor · 78 dB · 216 lb · EPA/CARB/PGMA per maker PDF · 3-year residential warranty per maker PDF (Northern Tool says 2 years — conflict flagged)",
    fit: "50A home-backup headroom at $992.74 plus $49.97 freight ($1,042.71 delivered) — under Northern Tool's $1,169.99 even after freight. Buy it as the machine A-iPower documents: gasoline only, brushed AVR, and a bonded neutral a licensed electrician resolves before any interlock or transfer-switch hookup. Northern Tool's dual-fuel and inverter description of this model contradicts the maker PDF and is not used here. The rating base is thin — 4.78 stars from just 18 ratings — see the review.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4BMx4Ri",
    review_url: "/reviews/a-ipower-gxs11300r/",
  },
  {
    id: "duromax-xp15000hx",
    name: "DuroMax XP15000HX — Dual Fuel Portable Generator",
    short: "XP15000HX",
    price: 1899,
    price_display: "$1,899.00",
    rating: "4.78 stars from 223 ratings",
    rating_value: 4.78,
    rating_count: 223,
    stock: "out",
    stock_display: "Out of stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 15000,
    gas_running_w: 12000,
    propane_peak_w: 14250,
    propane_running_w: 11400,
    runtime_h: "12 hours at 50% load on gas, 8.5 hours at 50% load on propane (60 lb tank minimum suggested); 17.9 hours at 25% load on gas",
    noise_dba: 78,
    weight_lb: 345,
    specs: "15,000 peak / 12,000 running watts on gas · 14,250 peak / 11,400 running on propane · 670cc · 13.2 gal · push-button electric + remote + recoil start · 14-50R 50A 120/240V transfer-switch-ready + L14-30R, L5-30R, 10x 5-20R GFCI · CO Alert · conventional non-inverter alternator — THD figures conflict between sources (<5% vs 12-20%), so no single THD figure is claimed and sensitive electronics need a caveat · 78 dB at 50% load · 345 lb · EPA certified, NOT CARB compliant",
    fit: "Whole-house headroom at $1,899.00 — 12,000 running watts and a 50A 14-50R outlet for a transfer switch or interlock fitted by an electrician. Walmart is $600 under Northern Tool's $2,499.00, but not the cheapest ever seen ($1,709.10 at Fueled Outdoors on Nov 26, 2026). Conventional non-inverter power, 78 dB and 345 lb — plan for noise, weight, and a sensitive-electronics caveat. Owner reviews syndicated via Bazaarvoice praise outage and whole-house use most.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4k3yS1b",
    review_url: "/reviews/duromax-xp15000hx/",
  },
  {
    id: "champion-201297",
    name: "Champion 201297 — Dual Fuel Portable Generator",
    short: "Champion 201297",
    price: 649,
    price_display: "$649.00",
    rating: "4.69 stars from 13 ratings",
    rating_value: 4.69,
    rating_count: 13,
    stock: "in",
    stock_display: "In stock",
    fuel: "dual-fuel",
    type: "open-frame",
    gas_peak_w: 4375,
    gas_running_w: 3500,
    propane_peak_w: 3950,
    propane_running_w: 3150,
    runtime_h: "up to 14 hours at 50% load on gas, 10.5 hours at 50% load on propane (20 lb tank)",
    noise_dba: 68,
    weight_lb: 126, // per secondary spec records citing Champion's model page — not in the Champion page text fetched Dec 23, 2026
    specs: "4,375 peak / 3,500 running watts on gas · 3,950 peak / 3,150 running on propane · 224cc · 4.7 gal · wireless remote start (up to 80 ft) + push-button electric start · 120V ONLY — TT-30R RV + L5-30R locking + 5-20R duplex, no 240V · CO Shield · 68 dBA at 23 ft · 126 lb per secondary spec records · EPA certified · 3-year limited warranty",
    fit: "The wireless-remote sibling of the Champion 201286 at $649.00 — same 3,500 running watts, but dual fuel and a key-fob remote start up to 80 ft instead of recoil only, which is the reason to pick this one over the 201286. Still 120V only (no well pump, no transfer switch). Walmart dropped it $50 since Dec 22, 2026 and is $40.99 under Northern Tool's $689.99. Thin rating base — 4.69 stars from just 13 ratings on the Walmart PDP (the display figure used here) — so the average is early, not proven.",
    status: "coming",
    video: null,
    link: "https://walmrt.us/4kuxbep",
    review_url: "/reviews/champion-201297/",
  },
];




// Effective running watts for a needs check: gas running watts for fuel
// generators, continuous watts for the power station.
function effectiveWatts(m) {
  return m.type === "power-station" ? m.continuous_w : m.gas_running_w;
}

// ---------------------------------------------------------------------------
// Needs parsing
// ---------------------------------------------------------------------------

// Deterministic keyword fallback — same shape the AI returns. Used when
// env.AI is not bound yet or the AI call fails / returns bad JSON.
function parseKeywords(query) {
  const q = query.toLowerCase();
  const needs = {
    budget_max: null,
    running_watts_needed: null,
    fuel: "any", // "dual-fuel" | "solar" | "any"
    quiet: false,
    indoor: false,
    use_case: "other", // "small" | "essentials" | "whole-home" | "other"
    portable: false,
    summary: "",
  };

  // Budget: "under $800", "below 500", "max $1000", "around $900", "budget 700".
  const budgetRe = /(?:under|below|less than|at most|max(?:imum)?|around|about|budget(?: of)?|up to)\s*\$?\s*([\d,]{2,7})/;
  const bm = q.match(budgetRe);
  if (bm) needs.budget_max = parseInt(bm[1].replace(/,/g, ""), 10);

  // Explicit wattage: "3000 watts", "need 5000W".
  const wattRe = /(\d[\d,]{2,7})\s*(?:watts?|w)\b/;
  const wm = q.match(wattRe);
  if (wm) needs.running_watts_needed = parseInt(wm[1].replace(/,/g, ""), 10);

  if (/\b(solar|battery|power station|no fuel|no gas|no fumes|indoor|inside|apartment|camping|tent)\b/.test(q)) {
    needs.fuel = "solar";
  } else if (/\b(propane|dual[- ]?fuel|gas)\b/.test(q)) {
    needs.fuel = "dual-fuel";
  }
  if (/\b(indoor|inside|apartment|no fumes)\b/.test(q)) needs.indoor = true;
  if (/\b(quiet|silent|low noise|not loud|noise)\b/.test(q)) needs.quiet = true;
  if (/\b(light|lightweight|portable|carry|carryable|take (it )?with|rv|camper|camping)\b/.test(q)) needs.portable = true;

  if (/\b(whole[- ]?house|whole[- ]?home|well pump|air condition|\bac\b|central air|everything at once|entire house|entire home)\b/.test(q)) {
    needs.use_case = "whole-home";
    if (!needs.running_watts_needed) needs.running_watts_needed = 9500;
  } else if (/\b(sump pump|fridge|refrigerator|freezer|furnace|outage|power outage|backup|essentials|storm|hurricane)\b/.test(q)) {
    needs.use_case = "essentials";
    if (!needs.running_watts_needed) needs.running_watts_needed = 3300;
  } else if (/\b(phone|laptop|lights?|small|devices?|charge)\b/.test(q)) {
    needs.use_case = "small";
    if (!needs.running_watts_needed) needs.running_watts_needed = 1500;
  }

  // Solar / indoor forces a power station regardless of the use-case words.
  if (needs.fuel === "solar" || needs.indoor) {
    if (!needs.running_watts_needed) needs.running_watts_needed = 1500;
  }

  needs.summary = summarizeNeeds(needs);
  return needs;
}

function summarizeNeeds(n) {
  const parts = [];
  if (n.use_case === "whole-home") parts.push("whole-home backup");
  else if (n.use_case === "essentials") parts.push("outage essentials backup");
  else if (n.use_case === "small") parts.push("small loads");
  if (n.running_watts_needed) parts.push("about " + n.running_watts_needed.toLocaleString() + " running watts");
  if (n.budget_max) parts.push("under $" + n.budget_max.toLocaleString());
  if (n.fuel === "solar") parts.push("solar / no fuel");
  else if (n.fuel === "dual-fuel") parts.push("gas or propane");
  if (n.quiet) parts.push("quiet matters");
  if (n.indoor) parts.push("safe to run indoors");
  if (n.portable) parts.push("light enough to carry");
  return parts.length ? parts.join(" · ") : "a generator";
}

const PARSE_SYSTEM_PROMPT = [
  "You parse a visitor's plain-words description of the generator they need.",
  "Return ONLY a JSON object, no other text, with exactly these fields:",
  '{ "budget_max": number|null, "running_watts_needed": number|null, "fuel": "dual-fuel"|"solar"|"any", "quiet": boolean, "indoor": boolean, "use_case": "small"|"essentials"|"whole-home"|"other", "portable": boolean }',
  "Rules:",
  '- budget_max: the most they will pay, from phrases like "under $800" (800) or "around $1000" (1000). null if no budget is given.',
  "- running_watts_needed: running watts the job needs. Estimate from the use case when no number is given: small loads (phones, laptop, lights) 1500; outage essentials (fridge, lights, furnace fan, sump pump) 3300; whole home (well pump, AC, everything at once) 9500. Use an explicit number from the text when one is given.",
  '- fuel: "solar" when they want solar, battery, no fuel, or indoor-safe power; "dual-fuel" when they mention gas, propane, or dual fuel; otherwise "any".',
  '- quiet: true when they say quiet, silent, low noise, or not loud.',
  '- indoor: true when they say indoors, inside, apartment, or no fumes.',
  '- use_case: "small", "essentials", or "whole-home" as above; "other" if it fits none.',
  '- portable: true when they say light, lightweight, portable, carry, RV, or camping.',
  "Never add fields, never add explanations, never invent a product.",
].join("\n");

async function parseWithAI(env, query) {
  if (!env.AI) return null;
  const res = await env.AI.run(MODEL_ID, {
    messages: [
      { role: "system", content: PARSE_SYSTEM_PROMPT },
      { role: "user", content: query },
    ],
    temperature: 0.1,
    max_tokens: 300,
  });
  // GLM 4.7 is a reasoning model: its answer lands in the reasoning fields
  // with message.content null, not in res.response. Read every plausible
  // slot so a valid JSON answer is never missed.
  const msg = res && res.choices && res.choices[0] && res.choices[0].message;
  const text = (
    (res && typeof res.response === "string" && res.response) ||
    (msg && typeof msg.content === "string" && msg.content) ||
    (msg && typeof msg.reasoning_content === "string" && msg.reasoning_content) ||
    (msg && typeof msg.reasoning === "string" && msg.reasoning) ||
    ""
  ).trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  const parsed = JSON.parse(text.slice(start, end + 1));
  if (typeof parsed !== "object" || parsed === null) return null;
  return {
    budget_max: typeof parsed.budget_max === "number" && parsed.budget_max > 0 ? Math.round(parsed.budget_max) : null,
    running_watts_needed: typeof parsed.running_watts_needed === "number" && parsed.running_watts_needed > 0 ? Math.round(parsed.running_watts_needed) : null,
    fuel: ["dual-fuel", "solar", "any"].includes(parsed.fuel) ? parsed.fuel : "any",
    quiet: parsed.quiet === true,
    indoor: parsed.indoor === true,
    use_case: ["small", "essentials", "whole-home", "other"].includes(parsed.use_case) ? parsed.use_case : "other",
    portable: parsed.portable === true,
  };
}

// ---------------------------------------------------------------------------
// Deterministic matching — no AI output reaches the visitor beyond `needs`.
// ---------------------------------------------------------------------------

function matchNeeds(needs) {
  let pool = ROSTER.slice();
  const notes = [];

  // Fuel / indoor hard filters.
  if (needs.fuel === "solar" || needs.indoor) {
    pool = pool.filter((m) => m.type === "power-station");
    if (needs.indoor) notes.push("Indoor-safe means a power station — fuel generators must run outside.");
  } else if (needs.fuel === "dual-fuel") {
    pool = pool.filter((m) => m.fuel === "dual-fuel");
  }

  // Wattage hard filter — a pick must actually run the job.
  const watts = needs.running_watts_needed;
  if (watts) {
    const fitting = pool.filter((m) => effectiveWatts(m) >= watts);
    if (fitting.length) {
      pool = fitting;
    } else {
      // Nothing in the (fuel-filtered) pool can run it. Say so plainly and
      // show the strongest option as the honest "closest" pick.
      const buyablePool = pool.filter((m) => m.stock === "in" || m.alt_link);
      const strongest = (buyablePool.length ? buyablePool : pool).slice().sort((a, b) => effectiveWatts(b) - effectiveWatts(a))[0] || null;
      return {
        picks: strongest ? [buildPick(strongest, needs, 0, true)] : [],
        no_exact_fit: true,
        note:
          "Nothing in the roster can deliver " + watts.toLocaleString() + " running watts" +
          (needs.fuel === "solar" || needs.indoor ? " from a solar power station" : "") +
          ". The strongest option is shown below — it will not run the whole job at once.",
      };
    }
  }

  // Budget hard filter — never stretch the visitor's budget to make a sale.
  let overBudget = false;
  if (needs.budget_max) {
    const affordable = pool.filter((m) => m.price <= needs.budget_max);
    if (affordable.length) {
      pool = affordable;
    } else {
      overBudget = true;
      notes.push(
        "Nothing in the roster is under $" + needs.budget_max.toLocaleString() +
        " — every option below costs more than your budget. We would rather tell you that than stretch it."
      );
    }
  }

  // Rank the survivors: in stock first, then watts headroom, quiet, reviewed.
  const scored = pool.map((m) => {
    let score = 0;
    if (m.stock === "in") score += 30;
    else if (m.alt_link) score += 20; // buyable via the eBay alternative
    if (watts && effectiveWatts(m) >= watts * 1.25) score += 15;
    else if (watts) score += 10;
    if (needs.quiet && m.noise_dba !== null && m.noise_dba <= 60) score += 20;
    if (needs.quiet && m.type === "open-frame") score -= 20;
    // Small loads are a power-station job (same call the 3-question quiz makes).
    if (needs.use_case === "small" && m.type === "power-station") score += 25;
    if (needs.portable && m.weight_lb !== null && m.weight_lb <= 100) score += 10;
    if (needs.portable && m.weight_lb !== null && m.weight_lb <= 30) score += 10;
    if (m.status === "reviewed") score += 10;
    if (needs.budget_max && m.price <= needs.budget_max * 0.9) score += 5;
    score += Math.min(m.rating_value, 5); // tiny tiebreak on rating
    return { m, score };
  });
  // Dec 19, 2026: buyable first, always. Five Champion listings emptied in
  // one day, and a score bonus alone could still crown an out-of-stock
  // unit "best match" in a narrow pool. Out-of-stock units can still appear
  // below the pick for comparison, with no buy button.
  const buyable = (m) => (m.stock === "in" || m.alt_link ? 1 : 0);
  scored.sort((a, b) => buyable(b.m) - buyable(a.m) || b.score - a.score);

  const picks = scored.slice(0, 3).map((s, i) => buildPick(s.m, needs, i, false));

  // If the best match is out of stock with no buyable alternative, point at
  // the best in-stock option that can still do the job — even if it costs
  // more than the budget — and say so plainly.
  const bestBuyable = picks.length && (picks[0].in_stock);
  if (picks.length && !bestBuyable) {
    const shown = new Set(picks.map((p) => p.id));
    const altPool = ROSTER.filter((m) => {
      if (shown.has(m.id)) return false;
      if (needs.fuel === "solar" || needs.indoor) return m.type === "power-station";
      if (needs.fuel === "dual-fuel") return m.fuel === "dual-fuel";
      return true;
    }).filter((m) => !watts || effectiveWatts(m) >= watts)
      .filter((m) => m.stock === "in" || m.alt_link);
    if (altPool.length) {
      altPool.sort((a, b) => a.price - b.price);
      const alt = altPool[0];
      const altPick = buildPick(alt, needs, picks.length, false);
      altPick.best = false;
      altPick.alternative = true;
      altPick.reasons.unshift(
        "In-stock alternative to the out-of-stock best match" +
        (needs.budget_max && alt.price > needs.budget_max
          ? " — $" + (alt.price - needs.budget_max).toLocaleString() + " over your budget, but buyable today"
          : " — buyable today")
      );
      picks.push(altPick);
    }
  }

  return { picks, no_exact_fit: overBudget, note: notes.join(" ") || null };
}

function buildPick(m, needs, rank, isClosest) {
  const reasons = [];
  if (needs.budget_max) {
    if (m.price <= needs.budget_max) reasons.push(m.price_display + " — under your $" + needs.budget_max.toLocaleString() + " budget");
    else reasons.push(m.price_display + " — $" + (m.price - needs.budget_max).toLocaleString() + " over your $" + needs.budget_max.toLocaleString() + " budget");
  } else {
    reasons.push(m.price_display);
  }
  if (needs.running_watts_needed) {
    if (m.type === "power-station") {
      reasons.push(
        effectiveWatts(m) >= needs.running_watts_needed
          ? m.continuous_w.toLocaleString() + "W continuous covers the " + needs.running_watts_needed.toLocaleString() + "W job" + (m.surge_w ? " (" + m.surge_w.toLocaleString() + "W surge for motor starts)" : "")
          : "Only " + m.continuous_w.toLocaleString() + "W continuous — short of the " + needs.running_watts_needed.toLocaleString() + "W job"
      );
    } else {
      reasons.push(
        effectiveWatts(m) >= needs.running_watts_needed
          ? effectiveWatts(m).toLocaleString() + " running watts covers the " + needs.running_watts_needed.toLocaleString() + "W job"
          : "Only " + effectiveWatts(m).toLocaleString() + " running watts — short of the " + needs.running_watts_needed.toLocaleString() + "W job"
      );
    }
  }
  if (needs.quiet) {
    if (m.noise_dba === 0) reasons.push("Silent — no engine, no noise at all");
    else if (m.noise_dba !== null && m.noise_dba <= 60) reasons.push(m.noise_dba + " dBA — the quietest fuel generator in the roster");
    else if (m.type === "open-frame") reasons.push("Open-frame design, so louder than an inverter — the trade-off for whole-home watts");
  }
  if (needs.indoor || needs.fuel === "solar") reasons.push("No fuel, no fumes — safe to run indoors");
  if (needs.portable && m.weight_lb !== null) reasons.push(m.weight_lb + " lb — light enough to carry");
  if (m.stock === "in") reasons.push(m.link && m.link.indexOf("awin1.com") !== -1 ? "In stock at EcoFlow US (checked Dec 22, 2026)" : "In stock on Walmart (checked Dec 22, 2026)");
  else if (m.stock_display && m.stock_display.indexOf("Preorder") === 0) reasons.push(m.stock_display + " on Walmart (checked Dec 22, 2026)");
  else if (m.alt_link) reasons.push("Out of stock on Walmart — but in stock on eBay at " + m.alt_price_display);
  else reasons.push("Out of stock on Walmart right now — check the listing before you buy");
  if (m.status === "reviewed") reasons.push("Reviewed on video by Garage Reviews");
  else reasons.push("Specs verified from the listing — video review coming");
  if (isClosest) reasons.unshift("Closest fit in the roster — not an exact match");

  return {
    id: m.id,
    name: m.name,
    short: m.short,
    price: m.price_display,
    rating: m.rating,
    stock: m.stock_display,
    in_stock: m.stock === "in" || !!m.alt_link,
    specs: m.specs,
    fit: m.fit,
    reasons,
    status: m.status,
    video: m.video,
    link: m.link,
    alt_link: m.alt_link || null,
    alt_price: m.alt_price_display || null,
    alt_stock: m.alt_stock_display || null,
    review_url: m.review_url,
    best: rank === 0,
  };
}

// ---------------------------------------------------------------------------
// Handler
// ---------------------------------------------------------------------------

export async function onRequest(context) {
  const { request, env } = context;
  if (request.method !== "POST") {
    return Response.json({ error: "Use POST with {\"query\": \"...\"}." }, { status: 405 });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Send a JSON body with a \"query\" field." }, { status: 400 });
  }
  const query = typeof body.query === "string" ? body.query.trim() : "";
  if (!query) {
    return Response.json({ error: "Describe what you need — for example, \"backup for my sump pump, quiet, under $800\"." }, { status: 400 });
  }
  if (query.length > 500) {
    return Response.json({ error: "Keep it under 500 characters." }, { status: 400 });
  }

  // 1. Parse the words (AI when bound, keywords otherwise).
  let needs = null;
  let parsedBy = "keywords";
  try {
    needs = await parseWithAI(env, query);
    if (needs) parsedBy = "ai";
  } catch {
    needs = null; // AI failed — fall through to the keyword parser.
  }
  if (!needs) needs = parseKeywords(query);
  needs.summary = summarizeNeeds(needs);

  // 2. Match deterministically against the verified roster.
  const { picks, no_exact_fit, note } = matchNeeds(needs);

  return Response.json(
    {
      query,
      needs,
      parsed_by: parsedBy,
      picks,
      no_exact_fit,
      note,
      checked: "Dec 21, 2026",
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
