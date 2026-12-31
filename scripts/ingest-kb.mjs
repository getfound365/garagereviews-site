// Ingest the Ask Garage Reviews knowledge base.
//
// Rebuilds ask/kb.json from the LIVE pages on garagereviews.us:
//   1. Fetch the source pages in PAGES below (full review catalog
//      plus /compare/, /best-dual-fuel-generators-under-1000/, /videos/)
//   2. Extract clean text from <main>, split into ~1400-char chunks
//   3. Embed each chunk with Workers AI @cf/baai/bge-base-en-v1.5 (768 dims)
//   4. Write ask/kb.json (the bundled KB that functions/api/ask.js reads)
//
// Usage (from the repo root):
//   CLOUDFLARE_ACCOUNT_ID=<id> CLOUDFLARE_API_TOKEN=<token> node scripts/ingest-kb.mjs
//   node scripts/ingest-kb.mjs --local        # parse local HTML files instead of fetching
//   node scripts/ingest-kb.mjs --vectorize    # ALSO upsert into Vectorize index
//                                              # garage-reviews-kb (creates it if missing)
//
// The API token needs Workers AI run permission for embedding, and (only with
// --vectorize) Vectorize Read + Write. No token is ever written to disk.
// Re-run whenever a review, price, stock status, or ranking changes — the KB
// is a snapshot, so stale chunks would serve stale answers.
//
// NOTE (2026-11-18): the Cloudflare API token available to agents on this
// project has Workers AI run permission but NOT vectorize.write, so the
// --vectorize step is currently blocked for agents. The Vectorize index
// (garage-reviews-kb, 768 dims, cosine) still needs creating once, from the
// dashboard (Workers & Pages > Vectorize > Create index) or with a token
// that has Vectorize Write. functions/api/ask.js already prefers a bound
// VECTORIZE index when one exists and falls back to ask/kb.json otherwise.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EMBED_MODEL = '@cf/baai/bge-base-en-v1.5';
const INDEX_NAME = 'garage-reviews-kb';
const INDEX_DIMS = 768;

const PAGES = [
  { file: 'reviews/westinghouse-igen4500df/index.html', url: 'https://garagereviews.us/reviews/westinghouse-igen4500df/', title: 'Westinghouse iGen4500DF Review' },
  { file: 'reviews/westinghouse-wgen9500df/index.html', url: 'https://garagereviews.us/reviews/westinghouse-wgen9500df/', title: 'Westinghouse WGen9500DF Review' },
  { file: 'reviews/westinghouse-igen4000dfc/index.html', url: 'https://garagereviews.us/reviews/westinghouse-igen4000dfc/', title: 'Westinghouse iGen4000DFc Review' },
  { file: 'reviews/jackery-explorer-1000-v2/index.html', url: 'https://garagereviews.us/reviews/jackery-explorer-1000-v2/', title: 'Jackery Explorer 1000 v2 Review' },
  { file: 'reviews/westinghouse-wgen3600c/index.html', url: 'https://garagereviews.us/reviews/westinghouse-wgen3600c/', title: 'Westinghouse WGen3600c Review' },
  { file: 'reviews/westinghouse-igen2500/index.html', url: 'https://garagereviews.us/reviews/westinghouse-igen2500/', title: 'Westinghouse iGen2500 Review' },
  { file: 'reviews/pulsar-g12kbn/index.html', url: 'https://garagereviews.us/reviews/pulsar-g12kbn/', title: 'Pulsar G12KBN Review' },
  { file: 'reviews/ecoflow-delta-3-classical-1000/index.html', url: 'https://garagereviews.us/reviews/ecoflow-delta-3-classical-1000/', title: 'EcoFlow DELTA 3 Classical 1000 Review' },
  { file: 'reviews/a-ipower-gxs4300i/index.html', url: 'https://garagereviews.us/reviews/a-ipower-gxs4300i/', title: 'A-iPower GXS4300i Review' },
  { file: 'reviews/aceup-energy-ai4000s/index.html', url: 'https://garagereviews.us/reviews/aceup-energy-ai4000s/', title: 'Aceup Energy AI4000S Review' },
  { file: 'reviews/wen-4750w-56475/index.html', url: 'https://garagereviews.us/reviews/wen-4750w-56475/', title: 'WEN 4750W Generator 56475 Review' },
  { file: 'reviews/reliance-controls-310crk/index.html', url: 'https://garagereviews.us/reviews/reliance-controls-310crk/', title: 'Reliance Controls 310CRK Review' },
  { file: 'reviews/pulsar-g1200sg/index.html', url: 'https://garagereviews.us/reviews/pulsar-g1200sg/', title: 'Pulsar G1200SG Review' },
  { file: 'reviews/wen-df472/index.html', url: 'https://garagereviews.us/reviews/wen-df472/', title: 'WEN DF472 Review' },
  { file: 'reviews/westinghouse-wgen9500dfc/index.html', url: 'https://garagereviews.us/reviews/westinghouse-wgen9500dfc/', title: 'Westinghouse WGen9500DFc Review' },
  { file: 'reviews/champion-201319-4500w-dual-fuel-inverter/index.html', url: 'https://garagereviews.us/reviews/champion-201319-4500w-dual-fuel-inverter/', title: 'Champion 201319 4500W Dual Fuel Inverter Review' },
  { file: 'reviews/ecoflow-river-2-pro/index.html', url: 'https://garagereviews.us/reviews/ecoflow-river-2-pro/', title: 'EcoFlow RIVER 2 Pro Review' },
  { file: 'reviews/jackery-explorer-300-v2-auto-kit/index.html', url: 'https://garagereviews.us/reviews/jackery-explorer-300-v2-auto-kit/', title: 'Jackery Explorer 300 v2 Auto Kit Review' },
  { file: 'reviews/jackery-explorer-300-lifepo4/index.html', url: 'https://garagereviews.us/reviews/jackery-explorer-300-lifepo4/', title: 'Jackery Explorer 300 LiFePO4 Review' },
  { file: 'reviews/westinghouse-igen12000dfc/index.html', url: 'https://garagereviews.us/reviews/westinghouse-igen12000dfc/', title: 'Westinghouse iGen12000DFc Review' },
  { file: 'reviews/westinghouse-igen2800dfc/index.html', url: 'https://garagereviews.us/reviews/westinghouse-igen2800dfc/', title: 'Westinghouse iGen2800DFc Review' },
  { file: 'reviews/westinghouse-igen5000c/index.html', url: 'https://garagereviews.us/reviews/westinghouse-igen5000c/', title: 'Westinghouse iGen5000c Review' },
  { file: 'reviews/duromax-xp13000hx/index.html', url: 'https://garagereviews.us/reviews/duromax-xp13000hx/', title: 'DuroMax XP13000HX Review' },
  { file: 'reviews/westinghouse-igen5000/index.html', url: 'https://garagereviews.us/reviews/westinghouse-igen5000/', title: 'Westinghouse iGen5000 Review' },
  { file: 'reviews/anker-solix-c1000x-gen-2/index.html', url: 'https://garagereviews.us/reviews/anker-solix-c1000x-gen-2/', title: 'Anker SOLIX C1000X Gen 2 Review' },
  { file: 'reviews/wen-df680ix/index.html', url: 'https://garagereviews.us/reviews/wen-df680ix/', title: 'WEN DF680iX Review' },
  { file: 'reviews/wen-df480ix/index.html', url: 'https://garagereviews.us/reviews/wen-df480ix/', title: 'WEN DF480iX Review' },
  { file: 'reviews/wen-56360i/index.html', url: 'https://garagereviews.us/reviews/wen-56360i/', title: 'WEN 56360i Review' },
  { file: 'reviews/moultrie-edge-2-pro/index.html', url: 'https://garagereviews.us/reviews/moultrie-edge-2-pro/', title: 'Moultrie Edge 2 Pro Review' },
  { file: 'reviews/moultrie-edge/index.html', url: 'https://garagereviews.us/reviews/moultrie-edge/', title: 'Moultrie Edge Review' },
  { file: 'reviews/moultrie-edge-solar/index.html', url: 'https://garagereviews.us/reviews/moultrie-edge-solar/', title: 'Moultrie EDGE Solar Review' },
  { file: 'reviews/lifepro-rejuvacure-sauna/index.html', url: 'https://garagereviews.us/reviews/lifepro-rejuvacure-sauna/', title: 'LifePro RejuvaCure Sauna Review' },
  { file: 'reviews/campark-tc35/index.html', url: 'https://garagereviews.us/reviews/campark-tc35/', title: 'Campark TC35 Review' },
  { file: 'reviews/jackery-explorer-1000-plus-restored/index.html', url: 'https://garagereviews.us/reviews/jackery-explorer-1000-plus-restored/', title: 'Jackery Explorer 1000 Plus (Restored) Review' },
  { file: 'reviews/moultrie-edge-4/index.html', url: 'https://garagereviews.us/reviews/moultrie-edge-4/', title: 'Moultrie Edge 4 Review' },
  { file: 'reviews/moultrie-edge-4-solar/index.html', url: 'https://garagereviews.us/reviews/moultrie-edge-4-solar/', title: 'Moultrie Edge 4 Solar Review' },
  { file: 'reviews/ecoflow-river-3-plus/index.html', url: 'https://garagereviews.us/reviews/ecoflow-river-3-plus/', title: 'EcoFlow RIVER 3 Plus Review' },
  { file: 'reviews/lifepro-rejuvacure-duet/index.html', url: 'https://garagereviews.us/reviews/lifepro-rejuvacure-duet/', title: 'LifePro RejuvaCure Duet Review' },
  { file: 'reviews/dynamic-barcelona-sauna/index.html', url: 'https://garagereviews.us/reviews/dynamic-barcelona-sauna/', title: 'Dynamic Barcelona Sauna Review' },
  { file: 'reviews/stealth-cam-deceptor-max/index.html', url: 'https://garagereviews.us/reviews/stealth-cam-deceptor-max/', title: 'Stealth Cam Deceptor Max Review' },
  { file: 'reviews/campark-tc32/index.html', url: 'https://garagereviews.us/reviews/campark-tc32/', title: 'Campark TC32 Review' },
  { file: 'reviews/nepsam-portable-sauna/index.html', url: 'https://garagereviews.us/reviews/nepsam-portable-sauna/', title: 'Nepsam Portable Sauna Review' },
  { file: 'reviews/seville-ultrahd-rolling-cabinet/index.html', url: 'https://garagereviews.us/reviews/seville-ultrahd-rolling-cabinet/', title: 'Seville UltraHD Rolling Cabinet Review' },
  { file: 'reviews/workpro-96-workbench/index.html', url: 'https://garagereviews.us/reviews/workpro-96-workbench/', title: 'WORKPRO 96" Workbench Review' },
  { file: 'reviews/mr-heater-buddy-mh9bx/index.html', url: 'https://garagereviews.us/reviews/mr-heater-buddy-mh9bx/', title: 'Mr. Heater Portable Buddy MH9BX Review' },
  { file: 'reviews/bluetti-ac70/index.html', url: 'https://garagereviews.us/reviews/bluetti-ac70/', title: 'Bluetti AC70 Review' },
  { file: 'reviews/mr-heater-big-buddy-mh18b/index.html', url: 'https://garagereviews.us/reviews/mr-heater-big-buddy-mh18b/', title: 'Mr. Heater Big Buddy MH18B Review' },
  { file: 'reviews/tactacam-reveal-x-3-0/index.html', url: 'https://garagereviews.us/reviews/tactacam-reveal-x-3-0/', title: 'Tactacam Reveal X 3.0 Review' },
  { file: 'reviews/spypoint-flex-m-solar-bundle/index.html', url: 'https://garagereviews.us/reviews/spypoint-flex-m-solar-bundle/', title: 'SPYPOINT Flex-M Solar Bundle Review' },
  { file: 'reviews/workpro-24-5-rolling-tool-chest/index.html', url: 'https://garagereviews.us/reviews/workpro-24-5-rolling-tool-chest/', title: 'WORKPRO 24.5-Inch Rolling Tool Chest Review' },
  { file: 'reviews/tactacam-reveal-x-2-0/index.html', url: 'https://garagereviews.us/reviews/tactacam-reveal-x-2-0/', title: 'Tactacam Reveal X 2.0 Review' },
  { file: 'reviews/campark-tc27/index.html', url: 'https://garagereviews.us/reviews/campark-tc27/', title: 'Campark TC27 Review' },
  { file: 'reviews/dewalt-41-tool-chest/index.html', url: 'https://garagereviews.us/reviews/dewalt-41-tool-chest/', title: 'DeWalt 41-Inch 6-Drawer Tool Chest Review' },
  { file: 'reviews/workpro-20-rolling-tool-chest/index.html', url: 'https://garagereviews.us/reviews/workpro-20-rolling-tool-chest/', title: 'WORKPRO 20-Inch Rolling Tool Chest Review' },
  { file: 'reviews/westinghouse-wgen7500dfc/index.html', url: 'https://garagereviews.us/reviews/westinghouse-wgen7500dfc/', title: 'Westinghouse WGen7500DFc Review' },
  { file: 'reviews/jackery-explorer-2000-v2/index.html', url: 'https://garagereviews.us/reviews/jackery-explorer-2000-v2/', title: 'Jackery Explorer 2000 v2 Review' },
  { file: 'reviews/pecron-f1000lfp/index.html', url: 'https://garagereviews.us/reviews/pecron-f1000lfp/', title: 'Pecron F1000LFP Review' },
  { file: 'reviews/netaje-2-person-spectrum-sauna/index.html', url: 'https://garagereviews.us/reviews/netaje-2-person-spectrum-sauna/', title: 'NETAJE 2-Person Spectrum Sauna Review' },
  { file: 'reviews/tactacam-reveal-x-4-0/index.html', url: 'https://garagereviews.us/reviews/tactacam-reveal-x-4-0/', title: 'Tactacam Reveal X 4.0 Review' },
  { file: 'reviews/spypoint-flex-m-twin-pack/index.html', url: 'https://garagereviews.us/reviews/spypoint-flex-m-twin-pack/', title: 'SPYPOINT Flex-M Twin Pack Review' },
  { file: 'reviews/campark-tc36-2-pack/index.html', url: 'https://garagereviews.us/reviews/campark-tc36-2-pack/', title: 'Campark TC36 2-Pack Review' },
  { file: 'reviews/dewalt-toughsystem-2-0-xl/index.html', url: 'https://garagereviews.us/reviews/dewalt-toughsystem-2-0-xl/', title: 'DeWalt ToughSystem 2.0 XL Review' },
  { file: 'reviews/mr-heater-little-buddy-mh4b/index.html', url: 'https://garagereviews.us/reviews/mr-heater-little-buddy-mh4b/', title: 'Mr. Heater Little Buddy MH4B Review' },
  { file: 'reviews/spypoint-flex-s/index.html', url: 'https://garagereviews.us/reviews/spypoint-flex-s/', title: 'SPYPOINT Flex-S Review' },
  { file: 'reviews/bluetti-elite-30-v2/index.html', url: 'https://garagereviews.us/reviews/bluetti-elite-30-v2/', title: 'BLUETTI Elite 30 V2 Review' },
  { file: 'reviews/oukitel-p2001-plus/index.html', url: 'https://garagereviews.us/reviews/oukitel-p2001-plus/', title: 'OUKITEL P2001 Plus Review' },
  { file: 'reviews/greenworks-60v-2000w-inverter/index.html', url: 'https://garagereviews.us/reviews/greenworks-60v-2000w-inverter/', title: 'Greenworks 60V 2000W 4-Slot Battery Inverter Review' },
  { file: 'reviews/bluetti-elite-10/index.html', url: 'https://garagereviews.us/reviews/bluetti-elite-10/', title: 'BLUETTI Elite 10 Review' },
  { file: 'reviews/bailibatt-2000w/index.html', url: 'https://garagereviews.us/reviews/bailibatt-2000w/', title: 'Bailibatt 2000W Portable Power Station Review' },
  { file: 'reviews/jackery-homepower-1000-v2/index.html', url: 'https://garagereviews.us/reviews/jackery-homepower-1000-v2/', title: 'Jackery HomePower 1000 v2 Review' },
  { file: 'reviews/tactacam-reveal-x-3-0-2-pack/index.html', url: 'https://garagereviews.us/reviews/tactacam-reveal-x-3-0-2-pack/', title: 'Tactacam Reveal X 3.0 2-Pack Review' },
  { file: 'reviews/netaje-6ft-smart-two-person-sauna/index.html', url: 'https://garagereviews.us/reviews/netaje-6ft-smart-two-person-sauna/', title: 'NETAJE 6FT Smart Two-Person Far Infrared Sauna Review' },
  { file: 'reviews/easyhawk-2-person-sauna/index.html', url: 'https://garagereviews.us/reviews/easyhawk-2-person-sauna/', title: 'EASYHAWK 2-Person Infrared Sauna Review' },
  { file: 'reviews/seizeen-1120w-1-person-sauna/index.html', url: 'https://garagereviews.us/reviews/seizeen-1120w-1-person-sauna/', title: 'Seizeen 1120W 1-Person Infrared Sauna Review' },
  { file: 'reviews/champion-6500w-rv-ready-inverter/index.html', url: 'https://garagereviews.us/reviews/champion-6500w-rv-ready-inverter/', title: 'Champion 6500W RV Ready Inverter Generator Review' },
  { file: 'reviews/jackery-explorer-2000-v2-solar-bundle/index.html', url: 'https://garagereviews.us/reviews/jackery-explorer-2000-v2-solar-bundle/', title: 'Jackery Explorer 2000 v2 + 2×100W Mini Solar Panels Review' },
  { file: 'reviews/pulsar-pg12000b/index.html', url: 'https://garagereviews.us/reviews/pulsar-pg12000b/', title: 'Pulsar PG12000B Review' },
  { file: 'reviews/pulsar-pgx60bisrco/index.html', url: 'https://garagereviews.us/reviews/pulsar-pgx60bisrco/', title: 'Pulsar PGX60BiSRCO Review' },
  { file: 'reviews/wen-df451i/index.html', url: 'https://garagereviews.us/reviews/wen-df451i/', title: 'WEN DF451i Review' },
  { file: 'reviews/champion-7250w-open-frame-inverter/index.html', url: 'https://garagereviews.us/reviews/champion-7250w-open-frame-inverter/', title: 'Champion 7250W Open Frame Inverter Generator Review' },
  { file: 'reviews/pulsar-gd10kbn/index.html', url: 'https://garagereviews.us/reviews/pulsar-gd10kbn/', title: 'Pulsar GD10KBN Review' },
  { file: 'reviews/dewalt-atomic-dck225d2/index.html', url: 'https://garagereviews.us/reviews/dewalt-atomic-dck225d2/', title: 'DeWalt ATOMIC 20V Max 2-Tool Combo Kit DCK225D2 Review' },
  { file: 'reviews/hyper-tough-36-tool-cabinet/index.html', url: 'https://garagereviews.us/reviews/hyper-tough-36-tool-cabinet/', title: 'Hyper Tough Hyper Stack 36-Inch Tool Cabinet Review' },
  { file: 'reviews/muchant-1-person-sauna/index.html', url: 'https://garagereviews.us/reviews/muchant-1-person-sauna/', title: 'MUCHANT 1-Person Infrared Sauna Review' },
  { file: 'reviews/barnett-demun-tri-strike/index.html', url: 'https://garagereviews.us/reviews/barnett-demun-tri-strike/', title: 'Barnett Demun Tri Strike Review' },
  { file: 'reviews/easyhawk-shed/index.html', url: 'https://garagereviews.us/reviews/easyhawk-shed/', title: 'EasyHawk 14x12 Steel Shed Review' },
  { file: 'reviews/hart-52-tool-chest/index.html', url: 'https://garagereviews.us/reviews/hart-52-tool-chest/', title: 'HART 52-Inch 6-Drawer Tool Chest Review' },
  { file: 'reviews/hart-72-tool-chest/index.html', url: 'https://garagereviews.us/reviews/hart-72-tool-chest/', title: 'HART 72-Inch Tool Chest Workbench Review' },
  { file: 'reviews/moultrie-edge-3/index.html', url: 'https://garagereviews.us/reviews/moultrie-edge-3/', title: 'Moultrie Edge 3 Review' },
  { file: 'reviews/patiowell-10x10-shed/index.html', url: 'https://garagereviews.us/reviews/patiowell-10x10-shed/', title: 'Patiowell 10x10 Metal Shed Review' },
  { file: 'reviews/sweaty-yeti-sauna/index.html', url: 'https://garagereviews.us/reviews/sweaty-yeti-sauna/', title: 'Sweaty Yeti Sauna Review' },
  { file: 'reviews/sweaty-yeti-sauna-models/index.html', url: 'https://garagereviews.us/reviews/sweaty-yeti-sauna-models/', title: 'Sweaty Yeti Sauna Models Compared' },
  { file: 'reviews/sweaty-yeti-sauna-vs-cold-plunge/index.html', url: 'https://garagereviews.us/reviews/sweaty-yeti-sauna-vs-cold-plunge/', title: 'Sweaty Yeti Sauna vs Cold Plunge' },
  { file: 'reviews/sweaty-yeti-sauna-cheaper-alternatives/index.html', url: 'https://garagereviews.us/reviews/sweaty-yeti-sauna-cheaper-alternatives/', title: 'Sweaty Yeti Sauna Cheaper Alternatives' },
  { file: 'reviews/sweaty-yeti-sauna-max-installed-cost/index.html', url: 'https://garagereviews.us/reviews/sweaty-yeti-sauna-max-installed-cost/', title: 'What Does the Sweaty Yeti Sauna Max Actually Cost to Get Installed?' },
  { file: 'reviews/walsunny-12x20-carport/index.html', url: 'https://garagereviews.us/reviews/walsunny-12x20-carport/', title: 'Walsunny 12x20 Steel-Roof Carport Review' },
  { file: 'reviews/westinghouse-igen4500df-vs-wgen9500df/index.html', url: 'https://garagereviews.us/reviews/westinghouse-igen4500df-vs-wgen9500df/', title: 'Westinghouse iGen4500DF vs WGen9500DF: Quiet Inverter or Whole-Home Power?' },
  { file: 'reviews/workpro-48-workbench/index.html', url: 'https://garagereviews.us/reviews/workpro-48-workbench/', title: 'WORKPRO 48" x 20" Garage Workbench Review' },
  { file: 'compare/index.html', url: 'https://garagereviews.us/compare/', title: 'Compare All Generators' },
  { file: 'best-dual-fuel-generators-under-1000/index.html', url: 'https://garagereviews.us/best-dual-fuel-generators-under-1000/', title: 'Best Dual Fuel Generator Under $1000' },
  { file: 'videos/index.html', url: 'https://garagereviews.us/videos/', title: 'Video Reviews' },
  { file: 'reviews/wen-56477i/index.html', url: 'https://garagereviews.us/reviews/wen-56477i/', title: 'WEN 56477i Review' },
  { file: 'reviews/pulsar-pgd40isco/index.html', url: 'https://garagereviews.us/reviews/pulsar-pgd40isco/', title: 'Pulsar PGD40iSCO Review' },
  { file: 'reviews/wen-56480ix/index.html', url: 'https://garagereviews.us/reviews/wen-56480ix/', title: 'WEN 56480iX Review' },
  { file: 'reviews/powersmart-3800w-inverter-generator/index.html', url: 'https://garagereviews.us/reviews/powersmart-3800w-inverter-generator/', title: 'PowerSmart 3800W Inverter Generator Review' },
  { file: 'reviews/genmax-gm10500xit/index.html', url: 'https://garagereviews.us/reviews/genmax-gm10500xit/', title: 'Genmax GM10500XiT Review' },
  { file: 'reviews/wen-gn400ix/index.html', url: 'https://garagereviews.us/reviews/wen-gn400ix/', title: 'WEN GN400iX Review' },
  { file: 'reviews/generac-gp3300i/index.html', url: 'https://garagereviews.us/reviews/generac-gp3300i/', title: 'Generac GP3300i Review' },
  { file: 'reviews/tactacam-reveal-x-pro-3-0/index.html', url: 'https://garagereviews.us/reviews/tactacam-reveal-x-pro-3-0/', title: 'Tactacam Reveal X Pro 3.0 Review' },
  { file: 'reviews/vtoman-jump-600x/index.html', url: 'https://garagereviews.us/reviews/vtoman-jump-600x/', title: 'VTOMAN Jump 600X Review' },
  { file: 'reviews/jackery-explorer-300d-solar-bundle/index.html', url: 'https://garagereviews.us/reviews/jackery-explorer-300d-solar-bundle/', title: 'Jackery Explorer 300D Review' },
  { file: 'reviews/ecoflow-delta-3-plus/index.html', url: 'https://garagereviews.us/reviews/ecoflow-delta-3-plus/', title: 'EcoFlow DELTA 3 Plus Review' },
  { file: 'reviews/dyna-glo-bfss30lpt-4p/index.html', url: 'https://garagereviews.us/reviews/dyna-glo-bfss30lpt-4p/', title: 'Dyna-Glo BFSS30LPT-4P 30,000 BTU Propane Wall Heater Review' },
  { file: 'reviews/lzbeitem-8x12-shed/index.html', url: 'https://garagereviews.us/reviews/lzbeitem-8x12-shed/', title: "LZBEITEM 8'x12' Outdoor Metal Storage Shed Review" },
  { file: 'reviews/duromax-xp5500hx/index.html', url: 'https://garagereviews.us/reviews/duromax-xp5500hx/', title: 'DuroMax XP5500HX Review' },
  { file: 'reviews/pabimia-2-person-infrared-sauna/index.html', url: 'https://garagereviews.us/reviews/pabimia-2-person-infrared-sauna/', title: 'PABIMIA 2-Person Infrared Sauna Review' },
  { file: 'reviews/jackery-explorer-2000-v2-12v-cable-bundle/index.html', url: 'https://garagereviews.us/reviews/jackery-explorer-2000-v2-12v-cable-bundle/', title: 'Jackery Explorer 2000 v2 + 12V Cable Bundle Review' },
  { file: 'reviews/pulsar-pg5250bco/index.html', url: 'https://garagereviews.us/reviews/pulsar-pg5250bco/', title: 'Pulsar PG5250BCO Review' },
  { file: 'reviews/maxpeedingrods-mxr2350/index.html', url: 'https://garagereviews.us/reviews/maxpeedingrods-mxr2350/', title: 'Maxpeedingrods MXR2350 Review' },
  { file: 'reviews/champion-201169-tri-fuel-generator/index.html', url: 'https://garagereviews.us/reviews/champion-201169-tri-fuel-generator/', title: 'Champion 201169 6500W Tri-Fuel Generator Review' },
  { file: 'reviews/ecoflow-delta-3-ultra/index.html', url: 'https://garagereviews.us/reviews/ecoflow-delta-3-ultra/', title: 'EcoFlow DELTA 3 Ultra Portable Power Station Review' },
  { file: 'reviews/be-power-4700w-dual-fuel-inverter-generator/index.html', url: 'https://garagereviews.us/reviews/be-power-4700w-dual-fuel-inverter-generator/', title: 'BE Power Equipment 4700W Dual-Fuel Inverter Generator Review' },
  { file: 'reviews/all-power-g10000egl-dual-fuel-generator/index.html', url: 'https://garagereviews.us/reviews/all-power-g10000egl-dual-fuel-generator/', title: 'All Power G10000EGL 10000W Dual Fuel Generator Review' },
  { file: 'reviews/a-ipower-2300w-inverter-generator/index.html', url: 'https://garagereviews.us/reviews/a-ipower-2300w-inverter-generator/', title: 'A-iPower 2300W Portable Inverter Generator Review' },
  { file: 'reviews/mr-heater-30000-btu-radiant-natural-gas-heater/index.html', url: 'https://garagereviews.us/reviews/mr-heater-30000-btu-radiant-natural-gas-heater/', title: 'Mr. Heater MHVFRD30NGT Review' },
  { file: 'reviews/plunge-chill-plus-chiller-cold-plunge-tub/index.html', url: 'https://garagereviews.us/reviews/plunge-chill-plus-chiller-cold-plunge-tub/', title: 'Plunge Chill Plus+Chiller Cold Plunge Tub Review' },
  { file: 'reviews/hyper-tough-hyper-stack-3-piece-toolbox/index.html', url: 'https://garagereviews.us/reviews/hyper-tough-hyper-stack-3-piece-toolbox/', title: 'Hyper Tough Hyper Stack 3-Piece Rolling Toolbox Review' },
  { file: 'reviews/lifepro-rejuvacure-1-person-sauna/index.html', url: 'https://garagereviews.us/reviews/lifepro-rejuvacure-1-person-sauna/', title: 'LifePro RejuvaCure 1-Person Infrared Sauna Review' },
  { file: 'reviews/dynamic-elite-1-person-sauna/index.html', url: 'https://garagereviews.us/reviews/dynamic-elite-1-person-sauna/', title: 'Dynamic Saunas Elite 1-Person Far Infrared Sauna Review' },
  { file: 'reviews/seizeen-5-drawer-rolling-tool-chest/index.html', url: 'https://garagereviews.us/reviews/seizeen-5-drawer-rolling-tool-chest/', title: 'Seizeen 5-Drawer Rolling Tool Chest Review' },
  { file: 'reviews/bupplee-2-person-infrared-sauna/index.html', url: 'https://garagereviews.us/reviews/bupplee-2-person-infrared-sauna/', title: 'BUPPLEE 2-Person Far Infrared Sauna Review' },
  { file: 'reviews/mr-heater-30000-btu-blue-flame-natural-gas-heater/index.html', url: 'https://garagereviews.us/reviews/mr-heater-30000-btu-blue-flame-natural-gas-heater/', title: 'Mr. Heater MHVFBF30NGT 30,000 BTU Blue Flame Natural Gas Heater Review' },
  { file: 'reviews/firman-p03613-gas-generator/index.html', url: 'https://garagereviews.us/reviews/firman-p03613-gas-generator/', title: 'Firman P03613 4550/3650W Gas Generator Review' },
  { file: 'reviews/moultrie-edge-2-2-pack/index.html', url: 'https://garagereviews.us/reviews/moultrie-edge-2-2-pack/', title: 'Moultrie Edge 2 Cellular Trail Camera 2-Pack Review' },
  { file: 'reviews/firman-p06701-gas-generator/index.html', url: 'https://garagereviews.us/reviews/firman-p06701-gas-generator/', title: 'Firman P06701 8350/6700W Gas Generator Review' },
  { file: 'reviews/mr-heater-20000-btu-blue-flame-natural-gas-heater/index.html', url: 'https://garagereviews.us/reviews/mr-heater-20000-btu-blue-flame-natural-gas-heater/', title: 'Mr. Heater MHVFBF20NGT 20,000 BTU Blue Flame Natural Gas Heater Review' },
  { file: 'reviews/vevor-8kw-diesel-air-heater/index.html', url: 'https://garagereviews.us/reviews/vevor-8kw-diesel-air-heater/', title: 'VEVOR 8kW Diesel Air Heater Review' },
  { file: 'reviews/spypoint-flex-m2-cellular-trail-camera/index.html', url: 'https://garagereviews.us/reviews/spypoint-flex-m2-cellular-trail-camera/', title: 'SPYPOINT FLEX-M2 Cellular Trail Camera Review' },
  { file: 'reviews/dewalt-dcd1007ww1-hammer-drill-kit/index.html', url: 'https://garagereviews.us/reviews/dewalt-dcd1007ww1-hammer-drill-kit/', title: 'DeWalt DCD1007WW1 Hammer Drill Kit Review' },
  { file: 'reviews/stealth-cam-spectre-4k-pro/index.html', url: 'https://garagereviews.us/reviews/stealth-cam-spectre-4k-pro/', title: 'Stealth Cam Spectre 4K Pro Cellular Trail Camera Review' },
  { file: 'reviews/milwaukee-2967-22r-impact-wrench-kit/index.html', url: 'https://garagereviews.us/reviews/milwaukee-2967-22r-impact-wrench-kit/', title: 'Milwaukee M18 FUEL 2967-22R Impact Wrench Kit Review' },
  { file: 'reviews/jnh-ensi-2-person-infrared-sauna/index.html', url: 'https://garagereviews.us/reviews/jnh-ensi-2-person-infrared-sauna/', title: 'JNH Lifestyles Ensi+ 2-Person Far Infrared Sauna Review' },
  { file: 'reviews/westinghouse-wgen9500tfc/index.html', url: 'https://garagereviews.us/reviews/westinghouse-wgen9500tfc/', title: 'Westinghouse WGen9500TFc 12,500/9,500W Tri-Fuel Generator Review' },
  { file: 'reviews/ecoflow-delta-3/index.html', url: 'https://garagereviews.us/reviews/ecoflow-delta-3/', title: 'EcoFlow DELTA 3 1024Wh Portable Power Station Review' },
  { file: 'reviews/anker-solix-c800x/index.html', url: 'https://garagereviews.us/reviews/anker-solix-c800x/', title: 'Anker SOLIX C800X 768Wh Portable Power Station Review' },
  { file: 'reviews/dewalt-dwst08450-rolling-toolbox/index.html', url: 'https://garagereviews.us/reviews/dewalt-dwst08450-rolling-toolbox/', title: 'DeWalt ToughSystem 2.0 Rolling Toolbox DWST08450 Review' },
  { file: 'reviews/stealth-cam-deceptor-max-3-0/index.html', url: 'https://garagereviews.us/reviews/stealth-cam-deceptor-max-3-0/', title: 'Stealth Cam Deceptor Max 3.0 Cellular Trail Camera Review' },
  { file: 'reviews/stealth-cam-fusion-max-3-0/index.html', url: 'https://garagereviews.us/reviews/stealth-cam-fusion-max-3-0/', title: 'Stealth Cam Fusion Max 3.0 Cellular Trail Camera Review' },
  { file: 'reviews/mr-heater-30000-btu-blue-flame-propane-heater/index.html', url: 'https://garagereviews.us/reviews/mr-heater-30000-btu-blue-flame-propane-heater/', title: 'Mr. Heater MHVFBF30LPT 30,000 BTU Blue Flame Propane Heater Review' },
  { file: 'reviews/mr-heater-20000-btu-blue-flame-propane-heater/index.html', url: 'https://garagereviews.us/reviews/mr-heater-20000-btu-blue-flame-propane-heater/', title: 'Mr. Heater MHVFBF20LPT 20,000 BTU Blue Flame Propane Heater Review' },
  { file: 'reviews/champion-201324/index.html', url: 'https://garagereviews.us/reviews/champion-201324/', title: 'Champion 201324 4,500W Wireless Remote Start Inverter Generator Review' },
  { file: 'reviews/lausaint-12x20-carport/index.html', url: 'https://garagereviews.us/reviews/lausaint-12x20-carport/', title: "LAUSAINT HOME 12' x 20' Outdoor Metal Carport Review" },
  { file: 'reviews/dyna-glo-30000-btu-propane-infrared-wall-heater/index.html', url: 'https://garagereviews.us/reviews/dyna-glo-30000-btu-propane-infrared-wall-heater/', title: 'Dyna-Glo 30,000 BTU Liquid Propane Infrared Vent-Free Wall Heater Review' },
  { file: 'reviews/milwaukee-packout-48-22-8427/index.html', url: 'https://garagereviews.us/reviews/milwaukee-packout-48-22-8427/', title: 'Milwaukee PACKOUT 48-22-8427 Rolling Tool Box Review' },
  { file: 'reviews/moultrie-edge-3-pro/index.html', url: 'https://garagereviews.us/reviews/moultrie-edge-3-pro/', title: 'Moultrie Edge 3 Pro Cellular Trail Camera Review' },
  { file: 'reviews/stealth-cam-revolver-360-2-0/index.html', url: 'https://garagereviews.us/reviews/stealth-cam-revolver-360-2-0/', title: 'Stealth Cam Revolver 360 2.0 Cellular Trail Camera Review' },
  { file: 'reviews/comfort-glow-cgp150/index.html', url: 'https://garagereviews.us/reviews/comfort-glow-cgp150/', title: 'Comfort Glow CGP150 10,000 BTU Blue Flame Propane Wall Heater Review' },
  { file: 'reviews/workpro-62-inch-rolling-tool-chest/index.html', url: 'https://garagereviews.us/reviews/workpro-62-inch-rolling-tool-chest/', title: 'WORKPRO 62-Inch Rolling Tool Chest Review' },
  { file: 'reviews/wen-gg531t-tool-chest/index.html', url: 'https://garagereviews.us/reviews/wen-gg531t-tool-chest/', title: 'WEN GG531T 52-Inch Tool Chest Review' },
  { file: 'reviews/a-ipower-gxs7600ird/index.html', url: 'https://garagereviews.us/reviews/a-ipower-gxs7600ird/', title: 'A-iPower GXS7600iRD Review' },
  { file: 'reviews/procom-mn180hpa-b/index.html', url: 'https://garagereviews.us/reviews/procom-mn180hpa-b/', title: 'ProCom MN180HPA-B Review' },
  { file: 'reviews/jackery-e300new/index.html', url: 'https://garagereviews.us/reviews/jackery-e300new/', title: 'Jackery E300New Review' },
  { file: 'reviews/westinghouse-wgen7500c/index.html', url: 'https://garagereviews.us/reviews/westinghouse-wgen7500c/', title: 'Westinghouse WGen7500c Review' },
  { file: 'reviews/ecoflow-river-2/index.html', url: 'https://garagereviews.us/reviews/ecoflow-river-2/', title: 'EcoFlow RIVER 2 Review' },
  { file: 'reviews/tactacam-reveal-x-2-0-2-pack/index.html', url: 'https://garagereviews.us/reviews/tactacam-reveal-x-2-0-2-pack/', title: 'Tactacam Reveal X Gen 2.0 2-Pack Review' },
  { file: 'reviews/westinghouse-igen2550dfc/index.html', url: 'https://garagereviews.us/reviews/westinghouse-igen2550dfc/', title: 'Westinghouse iGen2550DFc Review' },
  { file: 'reviews/spypoint-flex-m2-twin-pack/index.html', url: 'https://garagereviews.us/reviews/spypoint-flex-m2-twin-pack/', title: 'SPYPOINT FLEX-M2 Twin Pack Review' },
  { file: 'reviews/audew-8kw-diesel-air-heater/index.html', url: 'https://garagereviews.us/reviews/audew-8kw-diesel-air-heater/', title: 'Audew 8kW Diesel Air Heater Review' },
  { file: 'reviews/backyard-discovery-rylan-2-person-infrared-sauna/index.html', url: 'https://garagereviews.us/reviews/backyard-discovery-rylan-2-person-infrared-sauna/', title: 'Backyard Discovery Rylan 2-Person Infrared Sauna Review' },
  { file: 'reviews/genmax-gm6000ied/index.html', url: 'https://garagereviews.us/reviews/genmax-gm6000ied/', title: 'Genmax GM6000iED Review' },
  { file: 'reviews/gladiator-gatc4115jg/index.html', url: 'https://garagereviews.us/reviews/gladiator-gatc4115jg/', title: 'Gladiator GATC4115JG Review' },
  { file: 'reviews/abok-ark2000/index.html', url: 'https://garagereviews.us/reviews/abok-ark2000/', title: 'ABOK Ark2000 Review' },
  { file: 'reviews/solarplay-q2501-2-pack/index.html', url: 'https://garagereviews.us/reviews/solarplay-q2501-2-pack/', title: 'SolarPlay Q2501 2-Pack Review' },
  { file: 'reviews/quictent-20x20-carport/index.html', url: 'https://garagereviews.us/reviews/quictent-20x20-carport/', title: 'Quictent 20x20 Carport Review' },
  { file: 'reviews/genmax-gm7250iedc/index.html', url: 'https://garagereviews.us/reviews/genmax-gm7250iedc/', title: 'Genmax GM7250iEDC Review' },
  { file: 'reviews/westinghouse-ecogen10000/index.html', url: 'https://garagereviews.us/reviews/westinghouse-ecogen10000/', title: 'Westinghouse ecoGen10000 Review' },
  { file: 'reviews/firman-p03628/index.html', url: 'https://garagereviews.us/reviews/firman-p03628/', title: 'FIRMAN P03628 Review' },
  { file: 'reviews/champion-201223/index.html', url: 'https://garagereviews.us/reviews/champion-201223/', title: 'Champion 201223 Review' },
  { file: 'reviews/meissalivve-2-person-infrared-sauna/index.html', url: 'https://garagereviews.us/reviews/meissalivve-2-person-infrared-sauna/', title: 'MEISSALIVVE 2-Person Infrared Sauna Review' },  { file: 'reviews/durostar-ds13000mxt/index.html', url: 'https://garagereviews.us/reviews/durostar-ds13000mxt/', title: 'DuroStar DS13000MXT Review' },
  { file: 'reviews/cummins-onan-p9500df/index.html', url: 'https://garagereviews.us/reviews/cummins-onan-p9500df/', title: 'Cummins Onan P9500df Review' },
  { file: 'reviews/armor-power-ap7500edi/index.html', url: 'https://garagereviews.us/reviews/armor-power-ap7500edi/', title: 'Armor Power AP7500EDi Review' },
  { file: 'reviews/bluetti-elite-200-mini/index.html', url: 'https://garagereviews.us/reviews/bluetti-elite-200-mini/', title: 'BLUETTI Elite 200 mini Review' },
  { file: 'reviews/ecoflow-smart-generator-3000/index.html', url: 'https://garagereviews.us/reviews/ecoflow-smart-generator-3000/', title: 'EcoFlow Smart Generator 3000 Review' },
  { file: 'reviews/jackery-homepower-2000-plus-v2/index.html', url: 'https://garagereviews.us/reviews/jackery-homepower-2000-plus-v2/', title: 'Jackery HomePower 2000 Plus v2 Review' },
  { file: 'reviews/netaje-12x20-metal-carport/index.html', url: 'https://garagereviews.us/reviews/netaje-12x20-metal-carport/', title: 'NETAJE 12x20 Metal Carport Review' },
  { file: 'reviews/seychelles-2-person-infrared-sauna/index.html', url: 'https://garagereviews.us/reviews/seychelles-2-person-infrared-sauna/', title: 'Seychelles 2-Person Infrared Sauna Review' },
  { file: 'reviews/shopmax-52-15-drawer-tool-chest/index.html', url: 'https://garagereviews.us/reviews/shopmax-52-15-drawer-tool-chest/', title: 'SHOPMAX 52-Inch 15-Drawer Tool Chest Review' },
  { file: 'reviews/pulsar-pg7750bco/index.html', url: 'https://garagereviews.us/reviews/pulsar-pg7750bco/', title: 'Pulsar PG7750BCO Review' },
  { file: 'reviews/duromax-xp11000ih/index.html', url: 'https://garagereviews.us/reviews/duromax-xp11000ih/', title: 'DuroMax XP11000iH Review' },
  { file: 'reviews/tactacam-reveal-x-4-0-2-pack/index.html', url: 'https://garagereviews.us/reviews/tactacam-reveal-x-4-0-2-pack/', title: 'Tactacam REVEAL X 4.0 2-Pack Review' },
  { file: 'reviews/vyrox-12x20-metal-carport/index.html', url: 'https://garagereviews.us/reviews/vyrox-12x20-metal-carport/', title: 'Vyrox 12x20 Metal Carport Review' },
  { file: 'reviews/aivolt-8000w-dual-fuel-inverter/index.html', url: 'https://garagereviews.us/reviews/aivolt-8000w-dual-fuel-inverter/', title: 'AIVOLT 8000W Dual-Fuel Inverter Review' },
  { file: 'reviews/jackery-homepower-3600-plus/index.html', url: 'https://garagereviews.us/reviews/jackery-homepower-3600-plus/', title: 'Jackery HomePower 3600 Plus Review' },
  { file: 'reviews/ecoflow-titan-5000-classic/index.html', url: 'https://garagereviews.us/reviews/ecoflow-titan-5000-classic/', title: 'EcoFlow TITAN 5000 Classic Review' },
  { file: 'reviews/dji-power-2000/index.html', url: 'https://garagereviews.us/reviews/dji-power-2000/', title: 'DJI Power 2000 Review' },
  { file: 'reviews/generac-gp2500i/index.html', url: 'https://garagereviews.us/reviews/generac-gp2500i/', title: 'Generac GP2500i Review' },
  { file: 'reviews/kunsana-2-person-infrared-sauna/index.html', url: 'https://garagereviews.us/reviews/kunsana-2-person-infrared-sauna/', title: 'KUNSANA 2-Person Infrared Sauna Review' },
  { file: 'reviews/garvee-61-tool-chest/index.html', url: 'https://garagereviews.us/reviews/garvee-61-tool-chest/', title: 'Garvee 61-Inch Tool Chest Review' },
  { file: 'reviews/westinghouse-wgen20000c/index.html', url: 'https://garagereviews.us/reviews/westinghouse-wgen20000c/', title: 'Westinghouse WGen20000c Review' },
  { file: 'reviews/champion-201281-7500w-dual-fuel/index.html', url: 'https://garagereviews.us/reviews/champion-201281-7500w-dual-fuel/', title: 'Champion 201281 7500W Dual Fuel Review' },
  { file: 'reviews/durostar-ds13000mx/index.html', url: 'https://garagereviews.us/reviews/durostar-ds13000mx/', title: 'DuroStar DS13000MX Review' },
  { file: 'reviews/pulsar-gl760bn/index.html', url: 'https://garagereviews.us/reviews/pulsar-gl760bn/', title: 'Pulsar GL760BN Review' },
  { file: 'reviews/champion-8000w-wireless-remote-start/index.html', url: 'https://garagereviews.us/reviews/champion-8000w-wireless-remote-start/', title: 'Champion 8000W Wireless Remote Start Review' },
  { file: 'reviews/westinghouse-igen4000-remote-start/index.html', url: 'https://garagereviews.us/reviews/westinghouse-igen4000-remote-start/', title: 'Westinghouse iGen4000 Remote Start Review' },
  { file: 'reviews/stealth-cam-fusion-max-3-0-2-pack/index.html', url: 'https://garagereviews.us/reviews/stealth-cam-fusion-max-3-0-2-pack/', title: 'Stealth Cam Fusion Max 3.0 2-Pack Review' },
  { file: 'reviews/plunge-chill-pro-tub/index.html', url: 'https://garagereviews.us/reviews/plunge-chill-pro-tub/', title: 'Plunge Chill Pro Tub Review' },
  { file: 'reviews/clouddwell-2-person-infrared-sauna/index.html', url: 'https://garagereviews.us/reviews/clouddwell-2-person-infrared-sauna/', title: 'Clouddwell 2-Person Infrared Sauna Review' },
  { file: 'reviews/workpro-60-workbench/index.html', url: 'https://garagereviews.us/reviews/workpro-60-workbench/', title: 'WORKPRO 60-Inch Workbench Review' },
  { file: 'reviews/firman-p08008/index.html', url: 'https://garagereviews.us/reviews/firman-p08008/', title: 'Firman P08008 Review' },
  { file: 'reviews/muchant-12x20-metal-carport/index.html', url: 'https://garagereviews.us/reviews/muchant-12x20-metal-carport/', title: 'MUCHANT 12x20 Metal Carport Review' },
  { file: 'reviews/dateyes-12x20-metal-carport/index.html', url: 'https://garagereviews.us/reviews/dateyes-12x20-metal-carport/', title: 'Dateyes 12x20 Metal Carport Review' },
  { file: 'reviews/jackery-e2000ac/index.html', url: 'https://garagereviews.us/reviews/jackery-e2000ac/', title: 'Jackery E2000AC Review' },
  { file: 'reviews/powersmart-4800w-inverter-generator/index.html', url: 'https://garagereviews.us/reviews/powersmart-4800w-inverter-generator/', title: 'PowerSmart PS5045 4800W Inverter Generator Review' },
  { file: 'reviews/champion-2500w-dual-fuel-inverter/index.html', url: 'https://garagereviews.us/reviews/champion-2500w-dual-fuel-inverter/', title: 'Champion 2500W Dual-Fuel Inverter Generator (201323) Review' },
  { file: 'reviews/generac-gp2200i/index.html', url: 'https://garagereviews.us/reviews/generac-gp2200i/', title: 'Generac GP2200i (7117) Inverter Generator Review' },
  { file: 'reviews/plunge-chill-pro-tub-only/index.html', url: 'https://garagereviews.us/reviews/plunge-chill-pro-tub-only/', title: 'PLUNGE CHILL PRO Tub Only Review' },
  { file: 'reviews/hart-42-tool-chest/index.html', url: 'https://garagereviews.us/reviews/hart-42-tool-chest/', title: 'HART 42-Inch 4-Drawer Steel Tool Chest Review' },
  { file: 'reviews/kingchii-4500w-inverter-generator/index.html', url: 'https://garagereviews.us/reviews/kingchii-4500w-inverter-generator/', title: 'KingChii 4500W Inverter Generator Review' },
  { file: 'reviews/duromax-xp16000iht/index.html', url: 'https://garagereviews.us/reviews/duromax-xp16000iht/', title: 'DuroMax XP16000iHT Review' },
  { file: 'reviews/pulsar-gs95tisco/index.html', url: 'https://garagereviews.us/reviews/pulsar-gs95tisco/', title: 'Pulsar GS95TiSCO Review' },
  { file: 'reviews/efurden-24-two-stage-snow-blower/index.html', url: 'https://garagereviews.us/reviews/efurden-24-two-stage-snow-blower/', title: 'Efurden 24-Inch Two-Stage Snow Blower Review' },
  { file: 'reviews/novus-nv24dsgl/index.html', url: 'https://garagereviews.us/reviews/novus-nv24dsgl/', title: 'NOVUS NV24DSGL Review' },
  { file: 'reviews/generac-9854-homelink/index.html', url: 'https://garagereviews.us/reviews/generac-9854-homelink/', title: 'Generac 9854 HomeLink Review' },
  { file: 'reviews/heat-hog-18000-btu/index.html', url: 'https://garagereviews.us/reviews/heat-hog-18000-btu/', title: 'Heat Hog 18,000 BTU Propane Radiant Heater Review' },
  { file: 'reviews/moultrie-edge-3-2-pack/index.html', url: 'https://garagereviews.us/reviews/moultrie-edge-3-2-pack/', title: 'Moultrie Edge 3 Cellular Trail Camera 2-Pack Review' },
  { file: 'reviews/pabimia-12x20-metal-carport/index.html', url: 'https://garagereviews.us/reviews/pabimia-12x20-metal-carport/', title: 'PABIMIA 12x20 Metal Carport Review' },
  { file: 'reviews/amerisun-26-two-stage-snow-blower/index.html', url: 'https://garagereviews.us/reviews/amerisun-26-two-stage-snow-blower/', title: 'Amerisun 26-Inch Two-Stage Snow Blower Review' },
  { file: 'reviews/liberty-257-sump-pump/index.html', url: 'https://garagereviews.us/reviews/liberty-257-sump-pump/', title: 'Liberty 257 Sump Pump Review' },  { file: 'reviews/tmg-gdi105/index.html', url: 'https://garagereviews.us/reviews/tmg-gdi105/', title: 'TMG GDI105 Review' },
  { file: 'reviews/reliance-510c/index.html', url: 'https://garagereviews.us/reviews/reliance-510c/', title: 'Reliance 510C Review' },
  { file: 'reviews/vevor-2500w-sump-backup/index.html', url: 'https://garagereviews.us/reviews/vevor-2500w-sump-backup/', title: 'VEVOR 2500W Sump Pump Battery Backup Review' },
  { file: 'reviews/ariens-deluxe-24-snow-blower/index.html', url: 'https://garagereviews.us/reviews/ariens-deluxe-24-snow-blower/', title: 'Ariens Deluxe 24 Snow Blower Review' },
  { file: 'reviews/nexpow-2250w-inverter-generator/index.html', url: 'https://garagereviews.us/reviews/nexpow-2250w-inverter-generator/', title: 'NEXPOW 2250W Inverter Generator Review' },
  { file: 'reviews/dyna-glo-ra18lpdg/index.html', url: 'https://garagereviews.us/reviews/dyna-glo-ra18lpdg/', title: 'Dyna-Glo RA18LPDG Review' },
  { file: 'reviews/vevor-60000-btu-forced-air-heater/index.html', url: 'https://garagereviews.us/reviews/vevor-60000-btu-forced-air-heater/', title: 'VEVOR 60,000 BTU Forced-Air Propane Heater Review' },
  { file: 'reviews/patiowell-10x8-metal-shed/index.html', url: 'https://garagereviews.us/reviews/patiowell-10x8-metal-shed/', title: 'Patiowell 10x8 Metal Shed Review' },
  { file: 'reviews/ion-alpha-plus-8-gen3/index.html', url: 'https://garagereviews.us/reviews/ion-alpha-plus-8-gen3/', title: 'ION Alpha Plus 8 Gen 3 Review' },
  { file: 'reviews/ecojoy-pro-cold-plunge-chiller/index.html', url: 'https://garagereviews.us/reviews/ecojoy-pro-cold-plunge-chiller/', title: 'Ecojoy Pro Cold Plunge Chiller Review' },
  { file: 'reviews/champion-201438-tri-fuel/index.html', url: 'https://garagereviews.us/reviews/champion-201438-tri-fuel/', title: 'Champion 201438 Tri-Fuel Generator Review' },
  { file: 'reviews/champion-201494/index.html', url: 'https://garagereviews.us/reviews/champion-201494/', title: 'Champion 201494 Generator Review' },
  { file: 'reviews/vevor-50a-transfer-switch/index.html', url: 'https://garagereviews.us/reviews/vevor-50a-transfer-switch/', title: 'VEVOR 50-Amp Transfer Switch Review' },
  { file: 'reviews/efurden-5800w-inverter-generator/index.html', url: 'https://garagereviews.us/reviews/efurden-5800w-inverter-generator/', title: 'Efurden 5800W Inverter Generator Review' },
  { file: 'reviews/ariens-classic-24-snow-blower/index.html', url: 'https://garagereviews.us/reviews/ariens-classic-24-snow-blower/', title: 'Ariens Classic 24 Snow Blower Review' },
  { file: 'reviews/heat-hog-9000-btu/index.html', url: 'https://garagereviews.us/reviews/heat-hog-9000-btu/', title: 'Heat Hog 9,000 BTU Heater Review' },
  { file: 'reviews/procom-mn180tpa-b/index.html', url: 'https://garagereviews.us/reviews/procom-mn180tpa-b/', title: 'ProCom MN180TPA-B Heater Review' },
  { file: 'reviews/patiowell-10x12-metal-shed/index.html', url: 'https://garagereviews.us/reviews/patiowell-10x12-metal-shed/', title: 'Patiowell 10x12 Metal Shed Review' },
  { file: 'reviews/plunge-chill-chiller/index.html', url: 'https://garagereviews.us/reviews/plunge-chill-chiller/', title: 'Plunge Chill Chiller Review' },
  { file: 'reviews/eskimo-e40-8-ice-auger/index.html', url: 'https://garagereviews.us/reviews/eskimo-e40-8-ice-auger/', title: 'Eskimo E40 Ice Auger Review' },
  { file: 'reviews/plunge-chill-xxl-chiller-tub/index.html', url: 'https://garagereviews.us/reviews/plunge-chill-xxl-chiller-tub/', title: 'Plunge Chill XXL Chiller with Tub Review' },
  { file: 'reviews/lifepro-nordpod-xl/index.html', url: 'https://garagereviews.us/reviews/lifepro-nordpod-xl/', title: 'LifePro NordPod XL Review' },
  { file: 'reviews/plunge-chill-max-tub/index.html', url: 'https://garagereviews.us/reviews/plunge-chill-max-tub/', title: 'Plunge Chill Max Tub Review' },
  { file: 'reviews/plunge-chill-pod/index.html', url: 'https://garagereviews.us/reviews/plunge-chill-pod/', title: 'Plunge Chill Pod Review' },
  { file: 'reviews/jugrfit-121-gallon-cold-plunge/index.html', url: 'https://garagereviews.us/reviews/jugrfit-121-gallon-cold-plunge/', title: 'JUGRFIT 121-Gallon Tub + Chiller Review' },
  { file: 'reviews/as-coldplunge-148-gallon-kit/index.html', url: 'https://garagereviews.us/reviews/as-coldplunge-148-gallon-kit/', title: 'AS ColdPlunge 148-Gallon Kit Review' },
  { file: 'reviews/serenelife-slcptbov50-cold-plunge/index.html', url: 'https://garagereviews.us/reviews/serenelife-slcptbov50-cold-plunge/', title: 'SereneLife SLCPTBOV50 Review' },
  { file: 'reviews/ecojoy-1-2hp-cold-plunge-chiller/index.html', url: 'https://garagereviews.us/reviews/ecojoy-1-2hp-cold-plunge-chiller/', title: 'Ecojoy 1/2 HP Chiller Review' },
  { file: 'reviews/the-cold-pod-ice-bath/index.html', url: 'https://garagereviews.us/reviews/the-cold-pod-ice-bath/', title: 'The Cold Pod Ice Bath Review' },
  { file: 'reviews/as-coldplunge-148-gallon-tub/index.html', url: 'https://garagereviews.us/reviews/as-coldplunge-148-gallon-tub/', title: 'AS ColdPlunge 148-Gallon Tub Review' },
  { file: 'best-cold-plunge-tub/index.html', url: 'https://garagereviews.us/best-cold-plunge-tub/', title: 'Best Cold Plunge Tub' },
  { file: 'best-2-person-infrared-sauna/index.html', url: 'https://garagereviews.us/best-2-person-infrared-sauna/', title: 'Best 2-Person Infrared Sauna' },
  { file: 'compare/cold-plunges/index.html', url: 'https://garagereviews.us/compare/cold-plunges/', title: 'Compare Cold Plunges' },
  { file: 'videos/champion-201438-review/index.html', url: 'https://garagereviews.us/videos/champion-201438-review/', title: 'Champion 201438 Video Review' },
  { file: 'videos/plunge-chill-xxl-review/index.html', url: 'https://garagereviews.us/videos/plunge-chill-xxl-review/', title: 'Plunge Chill XXL Video Review' },
  { file: 'videos/westinghouse-wgen10500tfc-review/index.html', url: 'https://garagereviews.us/videos/westinghouse-wgen10500tfc-review/', title: 'Westinghouse WGen10500TFc Video Review' },
  { file: 'reviews/as-coldplunge-148-gallon-external-pump-kit/index.html', url: 'https://garagereviews.us/reviews/as-coldplunge-148-gallon-external-pump-kit/', title: 'AS ColdPlunge 148-Gallon External-Pump Kit Review' },
  { file: 'reviews/sharper-image-1017908-cold-plunge/index.html', url: 'https://garagereviews.us/reviews/sharper-image-1017908-cold-plunge/', title: 'Sharper Image Ice Bath 1017908 Review' },
  { file: 'reviews/as-coldplunge-216-gallon-tub/index.html', url: 'https://garagereviews.us/reviews/as-coldplunge-216-gallon-tub/', title: 'AS ColdPlunge 216-Gallon Tub Review' },
  { file: 'reviews/as-coldplunge-120-gallon-round-tub/index.html', url: 'https://garagereviews.us/reviews/as-coldplunge-120-gallon-round-tub/', title: 'AS ColdPlunge 120-Gallon Round Tub Review' },
  { file: 'reviews/ecojoy-105-gallon-ice-bath-tub/index.html', url: 'https://garagereviews.us/reviews/ecojoy-105-gallon-ice-bath-tub/', title: 'Ecojoy 105-Gallon XL Ice Bath Tub Review' },
  { file: 'reviews/enroslu-large-ice-bath-tub/index.html', url: 'https://garagereviews.us/reviews/enroslu-large-ice-bath-tub/', title: 'Enroslu Large Ice Bath Tub Review' },
  { file: 'reviews/mr-heater-f299820/index.html', url: 'https://garagereviews.us/reviews/mr-heater-f299820/', title: 'Mr. Heater F299820 18,000 BTU Vent-Free Radiant Propane Heater Review' },
  { file: 'reviews/efurden-4200w-inverter-generator/index.html', url: 'https://garagereviews.us/reviews/efurden-4200w-inverter-generator/', title: 'Efurden EDOG12-MM 4200W Inverter Generator Review' },
  { file: 'reviews/ariens-platinum-24-sho-snow-blower/index.html', url: 'https://garagereviews.us/reviews/ariens-platinum-24-sho-snow-blower/', title: 'Ariens Platinum 24 SHO 921074 Snow Blower Review' },
  { file: 'reviews/gewna-3450w-dual-fuel-inverter-generator/index.html', url: 'https://garagereviews.us/reviews/gewna-3450w-dual-fuel-inverter-generator/', title: 'Gewna 3450W Dual-Fuel Inverter Generator Review' },
  { file: 'reviews/westinghouse-wgen10500tfc/index.html', url: 'https://garagereviews.us/reviews/westinghouse-wgen10500tfc/', title: 'Westinghouse WGen10500TFc Tri-Fuel Generator Review' },
  { file: 'reviews/westinghouse-wgen10500dfc/index.html', url: 'https://garagereviews.us/reviews/westinghouse-wgen10500dfc/', title: 'Westinghouse WGen10500DFc Dual Fuel Generator Review' },
  { file: 'reviews/champion-201193-transfer-switch/index.html', url: 'https://garagereviews.us/reviews/champion-201193-transfer-switch/', title: 'Champion 201193 50A Manual Transfer Switch Kit Review' },
  { file: 'reviews/sportsman-gen4000tri/index.html', url: 'https://garagereviews.us/reviews/sportsman-gen4000tri/', title: 'Sportsman GEN4000TRI Tri-Fuel Generator Review' },
  { file: 'reviews/pulsar-gx230n/index.html', url: 'https://garagereviews.us/reviews/pulsar-gx230n/', title: 'Pulsar GX230N Inverter Generator Review' },
  { file: 'reviews/greenworks-80v-22-maximus-snow-thrower/index.html', url: 'https://garagereviews.us/reviews/greenworks-80v-22-maximus-snow-thrower/', title: 'Greenworks 80V 22 MAXIMUS MSN220SA2 Snow Thrower Review' },
  { file: 'reviews/ariens-deluxe-30-snow-blower/index.html', url: 'https://garagereviews.us/reviews/ariens-deluxe-30-snow-blower/', title: 'Ariens Deluxe 30 921071 Snow Blower Review' },
  { file: 'reviews/sengoku-keroheat-cv-23k/index.html', url: 'https://garagereviews.us/reviews/sengoku-keroheat-cv-23k/', title: 'Sengoku KeroHeat CV-23K Kerosene Heater Review' },
  { file: 'reviews/pleasant-hearth-vfs2-ph30dt/index.html', url: 'https://garagereviews.us/reviews/pleasant-hearth-vfs2-ph30dt/', title: 'Pleasant Hearth VFS2-PH30DT Vent-Free Gas Stove Review' },
  { file: 'reviews/muddy-method-2-pack/index.html', url: 'https://garagereviews.us/reviews/muddy-method-2-pack/', title: 'Muddy Method Cellular Trail Camera 2-Pack Review' },
  { file: 'reviews/champion-201509/index.html', url: 'https://garagereviews.us/reviews/champion-201509/', title: 'Champion 201509 Enclosed Inverter Generator Review' },
  { file: 'reviews/champion-201299/index.html', url: 'https://garagereviews.us/reviews/champion-201299/', title: 'Champion 201299 Portable Generator Review' },
  { file: 'reviews/powerhorse-6075716/index.html', url: 'https://garagereviews.us/reviews/powerhorse-6075716/', title: 'Powerhorse 6075716 Dual Fuel Generator Review' },
  { file: 'reviews/oupes-mega-1-lite/index.html', url: 'https://garagereviews.us/reviews/oupes-mega-1-lite/', title: 'OUPES Mega 1 Lite Portable Power Station Review' },
  { file: 'reviews/liberty-sj10-sumpjet/index.html', url: 'https://garagereviews.us/reviews/liberty-sj10-sumpjet/', title: 'Liberty SJ10 SumpJet Water-Powered Backup Review' },
  { file: 'reviews/sengoku-keroheat-ctn-110/index.html', url: 'https://garagereviews.us/reviews/sengoku-keroheat-ctn-110/', title: 'Sengoku KeroHeat CTN-110 Kerosene Heater Review' },
  { file: 'reviews/greenworks-40v-16-snow-blower/index.html', url: 'https://garagereviews.us/reviews/greenworks-40v-16-snow-blower/', title: 'Greenworks 40V 16-Inch Gen 2 Snow Blower 2620402 Review' },
  { file: 'reviews/backyard-discovery-paxton-sauna/index.html', url: 'https://garagereviews.us/reviews/backyard-discovery-paxton-sauna/', title: 'Backyard Discovery Paxton Barrel Sauna Review' },
  { file: 'reviews/backyard-discovery-henley-sauna/index.html', url: 'https://garagereviews.us/reviews/backyard-discovery-henley-sauna/', title: 'Backyard Discovery Henley Cabin Sauna Review' },
  { file: 'reviews/newage-bold-7-piece-54871/index.html', url: 'https://garagereviews.us/reviews/newage-bold-7-piece-54871/', title: 'NewAge Bold 7-Piece Garage Cabinet Set 54871 Review' },
  { file: 'reviews/champion-201286/index.html', url: 'https://garagereviews.us/reviews/champion-201286/', title: 'Champion 201286 Portable Generator Review' },
  { file: 'reviews/a-ipower-gxs11300r/index.html', url: 'https://garagereviews.us/reviews/a-ipower-gxs11300r/', title: 'A-iPower GXS11300R Portable Generator Review' },
  { file: 'reviews/duromax-xp15000hx/index.html', url: 'https://garagereviews.us/reviews/duromax-xp15000hx/', title: 'DuroMax XP15000HX Portable Generator Review' },
  { file: 'reviews/champion-201297/index.html', url: 'https://garagereviews.us/reviews/champion-201297/', title: 'Champion 201297 Portable Generator Review' },
];


const DROP_SECTION = /^(Additional Details|Product Offer|More from the roster|More video reviews coming)$/i;
const DROP_LINE = /^(Links on this page are paid links|As a Walmart Creator|Prices checked|← Back to Garage Reviews|Compare all generators|Best dual-fuel|Find your generator)/i;

function decodeEntities(s) {
  return s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘').replace(/&rdquo;/g, '”').replace(/&ldquo;/g, '“')
    .replace(/&middot;/g, '·').replace(/&hellip;/g, '…').replace(/&[a-z]+;/g, ' ');
}

function blocksFromMain(html) {
  const main = html.match(/<main>([\s\S]*?)<\/main>/);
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
        id: `${page.file.split('/')[0] === 'reviews' ? page.file.split('/')[1] : page.file.split('/').slice(0,-1).join('-')}-${n}`, // Dec 18: full dir, else compare/cold-plunges collides with compare/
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

async function cfApi(path, accountId, token, method = 'GET', body) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!data.success) throw new Error(`${method} ${path} failed: ${JSON.stringify(data.errors)}`);
  return data.result;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const useLocal = args.has('--local');
  const useVectorize = args.has('--vectorize');
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !token) {
    throw new Error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN in the environment.');
  }

  // 1-2. Fetch/extract + chunk.
  const chunks = [];
  for (const page of PAGES) {
    const html = useLocal
      ? readFileSync(join(ROOT, page.file), 'utf8')
      : await (await fetch(page.url)).text();
    const pageChunks = chunkPage(page, html);
    console.log(`${page.url}: ${pageChunks.length} chunks`);
    chunks.push(...pageChunks);
  }
  console.log(`total: ${chunks.length} chunks`);

  // 3. Embed in batches of 10.
  const vectors = [];
  for (let i = 0; i < chunks.length; i += 10) {
    const batch = chunks.slice(i, i + 10);
    const result = await cfApi(`/ai/run/${EMBED_MODEL}`, accountId, token, 'POST', {
      text: batch.map(c => c.text),
    });
    vectors.push(...result.data.map(v => v.map(x => Math.round(x * 1000) / 1000)));
    console.log(`embedded ${Math.min(i + 10, chunks.length)}/${chunks.length}`);
  }

  // 4. Write the bundled KB.
  const kb = {
    model: EMBED_MODEL,
    dimensions: INDEX_DIMS,
    metric: 'cosine',
    generated_at: new Date().toISOString().slice(0, 10),
    sources: [...new Set(chunks.map(c => c.url))],
    chunks: chunks.map((c, i) => ({ ...c, values: vectors[i] })),
  };
  writeFileSync(join(ROOT, 'ask/kb.json'), JSON.stringify(kb));
  console.log(`wrote ask/kb.json (${Math.round(Buffer.byteLength(JSON.stringify(kb)) / 1024)} KB)`);

  // 5. Optional Vectorize upsert (needs Vectorize Read + Write on the token).
  if (useVectorize) {
    const indexes = await cfApi('/vectorize/v2/indexes', accountId, token);
    if (!indexes.some(ix => ix.name === INDEX_NAME)) {
      await cfApi('/vectorize/v2/indexes', accountId, token, 'POST', {
        name: INDEX_NAME,
        config: { dimensions: INDEX_DIMS, metric: 'cosine' },
        description: 'Garage Reviews knowledge base: generator reviews, comparisons and guides from garagereviews.us',
      });
      console.log(`created Vectorize index ${INDEX_NAME}`);
    }
    for (let i = 0; i < chunks.length; i += 100) {
      const batch = chunks.slice(i, i + 100);
      await cfApi(`/vectorize/v2/indexes/${INDEX_NAME}/upsert`, accountId, token, 'POST', {
        vectors: batch.map((c, j) => ({
          id: c.id,
          values: vectors[i + j],
          metadata: { id: c.id, url: c.url, title: c.title, section: c.section, text: c.text },
        })),
      });
      console.log(`upserted ${Math.min(i + 100, chunks.length)}/${chunks.length} vectors`);
    }
    console.log('Vectorize upsert complete. Bind it to the Pages project as VECTORIZE, then redeploy.');
  }
}

main().catch((err) => { console.error(err.message); process.exit(1); });
