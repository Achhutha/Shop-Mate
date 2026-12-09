// Curated dynamic copy pools for the Home Command Showroom.
// Each page mount/refresh samples fresh combinations so the storefront feels alive.

export const HERO_EYEBROWS = [
  'COMMAND SHOWROOM // AI-CURATED COMMERCE',
  'QUANTUM RETAIL ENGINE // LIVE DROP TELEMETRY',
  'NEURAL DISCOVERY DECK // VERIFIED DEALS',
  'FLAGSHIP ATELIER // SMART BUNDLE ARCHITECT',
  'NEXT-GEN CATALOG // PRECISION PRICING',
];

export const HERO_HEADLINES = [
  'Curated hardware & essentials, calibrated for you.',
  'Where precision tech meets effortless daily upgrades.',
  'Smart bundles, verified drops, zero guesswork.',
  'Elevate every desk, pocket, and living space.',
  'Intelligent shopping, engineered for instant clarity.',
];

export const HERO_SUBHEADLINES = [
  'Explore 12+ curated categories with real-time AI bundle matching, transparent price-tier analytics, and verified doorstep delivery.',
  'From studio-grade audio to everyday home essentials—compare specs, unlock hidden savings, and let AI Copilot build your setup.',
  'Live inventory intelligence, dynamic deal tracking, and instant setup recommendations tailored to your exact budget in ₹.',
  'Discover flagship gadgets, creator gear, and daily staples backed by 7-day easy returns and smart price-drop insights.',
];

export const PRIMARY_CTA_LABELS = [
  'Explore Full Catalog',
  'Enter Showroom Grid',
  'Browse Live Drops',
  'Launch Product Matrix',
];

export const SECONDARY_CTA_LABELS = [
  'Summon AI Copilot',
  'Build My Setup',
  'Ask Smart Concierge',
  'Run AI Price Check',
];

export const EDITORIAL_CALLOUTS = [
  { tag: 'LIVE SIGNAL', text: 'Flash markdowns active across Audio, Electronics & Desk Gear' },
  { tag: 'AI TELEMETRY', text: 'Bundle 2+ essentials to maximize value under ₹5,000' },
  { tag: 'VERIFIED STOCK', text: 'Same-day dispatch ready on top-rated flagship picks' },
  { tag: 'PRICE RADAR', text: 'Under-₹999 power picks refreshed for today’s session' },
];

export const AI_SHORTCUT_POOL = [
  { label: 'Under ₹999 Deals', prompt: 'Show me the best products under ₹999.', accent: 'cyan' },
  { label: 'College Tech Setup', prompt: 'Build a complete college tech setup under ₹15,000.', accent: 'violet' },
  { label: 'Top Rated Gadgets', prompt: 'Find the top-rated electronics and audio gadgets.', accent: 'amber' },
  { label: 'Everyday Essentials', prompt: 'Recommend everyday grocery and home essentials.', accent: 'emerald' },
  { label: 'Creator Desk Upgrade', prompt: 'Suggest a sleek creator desk upgrade with audio and accessories.', accent: 'rose' },
  { label: 'Travel & Carry Kit', prompt: 'Curate a smart travel & backpack kit for daily commute.', accent: 'cyan' },
  { label: 'Gaming Loadout', prompt: 'Build a high-value gaming gear loadout under ₹10,000.', accent: 'violet' },
  { label: 'Fitness & Recovery', prompt: 'Find top sports, fitness, and wearable essentials.', accent: 'emerald' },
];

export const SHOWCASE_SPOTLIGHTS = [
  {
    badge: '3D STUDIO STAGE',
    title: 'Interactive Object Telemetry',
    desc: 'Drag to orbit, hover to shift rim lighting, or switch sculptural cores in real time.',
  },
  {
    badge: 'SPATIAL PREVIEW',
    title: 'Precision Form & Materiality',
    desc: 'Inspect faceted metallic and glass-grade geometry inspired by our flagship hardware.',
  },
  {
    badge: 'COMMAND DECK',
    title: 'Live Showroom Core',
    desc: 'Pointer-reactive 3D centerpiece engineered for tactile exploration.',
  },
];

export const ANALYTICS_SPOTLIGHTS = [
  {
    badge: 'LIVE STORE & DEAL ANALYTICS',
    title: 'Catalog Velocity & Savings Matrix',
    desc: 'Click any category bar to inspect stock depth or scrub the price-tier curve for deal density.',
  },
  {
    badge: 'REAL-TIME MARKET TELEMETRY',
    title: 'Category Index & Price-Tier Curve',
    desc: 'Interactive breakdown of active inventory distribution and average savings across brackets.',
  },
];

export const PORTAL_COPY = {
  budget: [
    { title: 'Sub-₹999 Vault', desc: 'High-utility picks sorted by lowest price' },
    { title: 'Value Velocity', desc: 'Maximum utility per rupee, verified daily' },
    { title: 'Smart Budget Picks', desc: 'Best deals sorted from lowest price up' },
  ],
  trending: [
    { title: 'High-Demand Radar', desc: 'Most-added gear across the store right now' },
    { title: 'Trending Flagships', desc: 'What shoppers are locking into their carts' },
    { title: 'Momentum Leaders', desc: 'Top-velocity items sorted by popularity' },
  ],
};

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffleSample(arr, count) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export function generateHomeCopy() {
  return {
    eyebrow: pickRandom(HERO_EYEBROWS),
    headline: pickRandom(HERO_HEADLINES),
    subheadline: pickRandom(HERO_SUBHEADLINES),
    primaryCta: pickRandom(PRIMARY_CTA_LABELS),
    secondaryCta: pickRandom(SECONDARY_CTA_LABELS),
    callout: pickRandom(EDITORIAL_CALLOUTS),
    shortcuts: shuffleSample(AI_SHORTCUT_POOL, 5),
    showcase: pickRandom(SHOWCASE_SPOTLIGHTS),
    analytics: pickRandom(ANALYTICS_SPOTLIGHTS),
    budgetPortal: pickRandom(PORTAL_COPY.budget),
    trendingPortal: pickRandom(PORTAL_COPY.trending),
  };
}
