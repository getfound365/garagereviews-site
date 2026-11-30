const site = 'https://garagereviews.us';
const catalog = [
  {
    id: 'dynamic-barcelona', name: 'Dynamic Barcelona DYN-6106-01',
    location: 'indoor', heat: 'infrared', capacity: '1–2, manufacturer describes it as ideal for 1',
    dimensionsIn: { width: 39, depth: 38, height: 73 },
    cabinetDepthIn: 36,
    dimensionsNote: 'Overall depth is 38 inches including the roof overhang.',
    clearanceChecks: { assembly: 'Confirm required assembly clearance with the manufacturer.', doorSwing: 'Measure unobstructed door swing separately.' },
    manufacturer: 'https://goldendesigninc.com/products/dyn-6106-01-dynamic-low-emf-far-infrared-sauna-barcelona-edition',
    review: site + '/reviews/dynamic-barcelona-sauna/',
    offer: { url: 'https://mysaunaworld.com/products/golden-designs-dynamic-barcelona-1-2-person-low-emf-far-ir-sauna-dyn-6106-01', retailer: 'My Sauna World', price: null, affiliate: false }
  },
  {
    id: 'lifepro-rejuvacure-standard', name: 'LifePro RejuvaCure Standard',
    location: 'indoor', heat: 'infrared', capacity: '1',
    dimensionsIn: { width: 35.5, depth: 35.4, height: 74.6 },
    installationSpaceIn: { width: 43.5, depth: 43.4, height: 80 },
    dimensionsNote: 'LifePro recommends 4–5 inches per side and about 80 inches total height. The fit check uses the low end of the side-clearance range and still requires room for the door and assembly.',
    electricalNote: 'The manual calls for a dedicated, properly grounded outlet. Confirm the exact model and site requirements before buying.',
    manufacturer: 'https://lifeprofitness.com/products/rejuvacure',
    installationGuide: 'https://lifeprofitness.com/pages/rejuvacure-indoor-sauna',
    manual: 'https://m.media-amazon.com/images/I/A1n5zRHswWL.pdf',
    review: site + '/reviews/lifepro-rejuvacure-sauna/',
    offer: { url: 'https://walmrt.us/4fexeZ9', retailer: 'Walmart', price: null, affiliate: true }
  },
  {
    id: 'sweaty-yeti-sauna', name: 'Sweaty Yeti Sauna',
    location: 'outdoor', heat: 'electric', capacity: '4–6',
    dimensionsIn: { width: 96, depth: 108, height: null },
    manufacturer: 'https://sweatyyetisauna.com/sweaty-yeti-sauna/',
    manual: 'https://sweatyyetisauna.com/wp-content/uploads/2026/08/SY-V1-Manual.pdf',
    electricalNote: 'The FAQ lists 50 A for the base Sauna and the V1 manual lists 60 A. Have a licensed electrician confirm service from the model supplement for the exact configuration.',
    review: site + '/reviews/sweaty-yeti-sauna/',
    offer: { url: 'https://sweatyyetisauna.com/?sld=141', retailer: 'Sweaty Yeti', price: 29700, priceType: 'Manufacturer starting price', checkedOn: '2026-11-26', coupon: 'getfound3655', couponNote: 'Confirm eligibility before relying on 5% savings.' },
    deliveryNote: 'Manufacturer states delivery within 250 miles is included. On-site equipment rental is excluded. Request a ZIP-specific quote.'
  }
];

const positive = { type: 'number', exclusiveMinimum: 0, maximum: 1000000 };
const amount = { type: 'number', minimum: 0, maximum: 1000000 };
const costKeys = ['unit', 'freight', 'tax', 'sitePrep', 'installation'];
const dimensions = { widthIn: positive, depthIn: positive, heightIn: positive };
const tools = [
  {
    name: 'match_saunas',
    description: 'Find Garage Reviews catalog candidates by installation location, heating type, available inches and all-in USD budget. Reports footprint checks and unknown costs.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['location', 'heat'], properties: {
      location: { enum: ['indoor', 'outdoor', 'covered-patio'] },
      heat: { enum: ['any', 'electric', 'wood-fired', 'infrared'] },
      budgetUsd: positive, ...dimensions
    }},
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: 'calculate_sauna_budget',
    description: 'Add known sauna costs in USD. Omit unknown inputs and enter zero only for a confirmed included or inapplicable cost. Returns the known subtotal, remaining budget, and missing costs.',
    inputSchema: { type: 'object', additionalProperties: false, required: ['budgetUsd'], properties: {
      budgetUsd: positive, ...Object.fromEntries(costKeys.map(key => [key, amount]))
    }},
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }
];

function validate(schema, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return false;
  if (schema.required.some(key => !Object.hasOwn(input, key))) return false;
  return Object.entries(input).every(([key, value]) => {
    if (!Object.hasOwn(schema.properties, key)) return false;
    const rule = schema.properties[key];
    if (rule.enum) return rule.enum.includes(value);
    return typeof value === 'number' && Number.isFinite(value) && value <= rule.maximum &&
      (rule.minimum === undefined ? value > rule.exclusiveMinimum : value >= rule.minimum);
  });
}

const name = 'garage-reviews-sauna-finder';
const version = '1.0.1';
const protocols = ['2025-11-25', '2025-06-18', '2025-03-26'];
const limit = 16_384;

async function boundedJSON(request) {
  if (!request.body) throw new SyntaxError('Missing body');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let total = 0;
  let text = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      throw new RangeError('Body too large');
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

const toolError = text => ({ isError: true, content: [{ type: 'text', text }] });

function match(input) {
  const location = input.location === 'covered-patio' ? 'outdoor' : input.location;
  const candidates = catalog.filter(item => item.location === location &&
    (input.heat === 'any' || item.heat === input.heat));
  const quoteOptions = ['any', 'infrared'].includes(input.heat) ? [{
    name: 'SaunaCloud', heat: 'infrared', retailer: 'SaunaCloud',
    url: 'https://saunacloud.com/?ref=8d49f09eb1c97dc1', affiliate: true,
    historicalProductPriceUsd: { low: 11000, high: 24000, period: 'Nov 2025–Oct 2026' },
    publishedFreightUsd: 999,
    shippingPolicyUrl: 'https://saunacloud.com/shipping-and-return-policy/',
    note: 'Historical product prices exclude freight and tax. Wood freight is curbside. Confirm fit and quote inside handling, site prep, electrical work, assembly and tax separately.'
  }] : [];
  const displayOffers = location === 'outdoor' && ['any', 'electric'].includes(input.heat) &&
    (input.budgetUsd ?? 0) >= 60000 ? [{
      name: 'Sweaty Yeti Sauna Plunge display unit',
      url: 'https://sweatyyetisauna.com/v2-ready-to-ship/', affiliate: false,
      price: 60000, priceType: 'Manufacturer display-unit asking price', checkedOn: '2026-11-30',
      availability: 'Confirm with manufacturer',
      unknownCosts: ['transport', 'tax', 'site prep', 'placement', 'electrical work'],
      couponNote: 'Confirm eligibility with the seller. No discount included in the price.'
    }] : [];
  return {
    ...(displayOffers.length ? { displayOffers } : {}),
    ...(quoteOptions.length ? { quoteOptions } : {}),
    candidates: candidates.map(item => {
      const fitDimensions = item.installationSpaceIn ?? item.dimensionsIn;
      const pairs = ['width', 'depth', 'height'].map(key => [fitDimensions[key], input[key + 'In']]);
      const footprint = pairs.some(([need, space]) => need != null && space != null && need > space)
        ? 'Exceeds entered dimensions in the listed orientation'
        : pairs.every(([need, space]) => need != null && space != null)
          ? item.installationSpaceIn
            ? 'Meets the lower end of published planning space in the listed orientation'
            : 'Outer dimensions fit in the listed orientation'
          : 'More dimensions needed';
      return { ...item, footprint,
        budgetStatus: item.offer.price == null || input.budgetUsd == null
          ? 'Model price or budget unavailable'
          : item.offer.price > input.budgetUsd ? 'Starting price exceeds budget' : 'Installed total requires a quote' };
    }),
    ...(candidates.length || quoteOptions.length ? { affiliateDisclosure: 'Garage Reviews may earn a commission from qualifying purchases. Prices and stock can change.' } : {}),
    ...(candidates.length ? {} : { message: 'No verified catalog match for these choices.' }),
    guidance: input.location === 'covered-patio'
      ? 'Confirm overhead clearance, ventilation, access, and whether the manufacturer permits covered placement before buying.'
      : 'Confirm required clearances, door swing, delivery access, site prep, and installation with the manufacturer and installer.',
    compareUrl: site + '/compare/saunas/'
  };
}

function calculate(input) {
  const missing = costKeys.filter(key => !Object.hasOwn(input, key));
  const cents = costKeys.reduce((total, key) => total + Math.round((input[key] ?? 0) * 100), 0);
  return {
    budgetUsd: input.budgetUsd, knownSubtotalUsd: cents / 100,
    remainingBeforeUnknownCostsUsd: (Math.round(input.budgetUsd * 100) - cents) / 100,
    unknownCosts: missing,
    status: cents > Math.round(input.budgetUsd * 100) ? 'Known costs exceed budget' :
      missing.length ? 'Installed total is incomplete' : 'Entered total is within budget'
  };
}

const result = value => ({ content: [{ type: 'text', text: JSON.stringify(value) }], structuredContent: value });
function invoke(tool, args) {
  if (!validate(tool.inputSchema, args)) {
    return toolError('Invalid tool input. Use the documented choices and numeric USD or inch values.');
  }
  return result(tool.name === 'match_saunas' ? match(args) : calculate(args));
}

function handle(message) {
  const id = message?.id ?? null;
  const respond = result => Response.json({ jsonrpc: '2.0', id, result });
  const fail = (code, message) => Response.json({ jsonrpc: '2.0', id, error: { code, message } });
  if (message?.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    return fail(-32600, 'Invalid request');
  }
  if (!Object.hasOwn(message, 'id')) return new Response(null, { status: 202 });

  const params = message.params ?? {};
  switch (message.method) {
    case 'initialize':
      return respond({
        protocolVersion: protocols.includes(params.protocolVersion) ? params.protocolVersion : protocols[0],
        capabilities: { tools: {} },
        serverInfo: { name, version },
      });
    case 'ping':
      return respond({});
    case 'tools/list':
      return respond({ tools });
    case 'tools/call': {
      const tool = tools.find(entry => entry.name === params.name);
      if (!tool) return fail(-32602, 'Unknown tool');
      return respond(invoke(tool, params.arguments));
    }
    default:
      return fail(-32601, 'Method not found');
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/.well-known/openai-apps-challenge' &&
        request.method === 'GET' && env.OPENAI_APPS_CHALLENGE) {
      return new Response(env.OPENAI_APPS_CHALLENGE, {
        headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
      });
    }
    if (pathname !== '/mcp') return new Response(null, { status: 404 });
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
    if (request.headers.get('origin') && request.headers.get('origin') !== 'https://chatgpt.com') {
      return new Response(null, { status: 403 });
    }
    let message;
    try {
      message = await boundedJSON(request);
    } catch (error) {
      if (error instanceof RangeError) return new Response(null, { status: 413 });
      return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Invalid JSON' } }, { status: 400 });
    }
    return handle(message);
  },
};
