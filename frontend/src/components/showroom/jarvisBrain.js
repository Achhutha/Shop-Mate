// Jarvis personality engine: moods, cheeky kid-safe banter, site tour, trust pillars, and Q&A.

export const EXPRESSIONS = {
  IDLE_HAPPY: 'IDLE_HAPPY',
  CURIOUS_TILT: 'CURIOUS_TILT',
  EXCITED_STARS: 'EXCITED_STARS',
  TEASING_SMIRK: 'TEASING_SMIRK',
  SURPRISED_O: 'SURPRISED_O',
};

export const MOOD_META = {
  IDLE_HAPPY: {
    badge: '[STATUS: READY TO PLAY 🤖]',
    variant: 'cyan',
    chestText: 'READY TO PLAY!',
  },
  CURIOUS_TILT: {
    badge: '[MODE: SCANNING 👀]',
    variant: 'violet',
    chestText: 'SHOPMATE AI',
  },
  EXCITED_STARS: {
    badge: '[MOOD: HYPED 🎉]',
    variant: 'emerald',
    chestText: 'HYPER BOOST!',
  },
  TEASING_SMIRK: {
    badge: '[MODE: CHEEKY ROAST ⚡]',
    variant: 'amber',
    chestText: 'BEEP BOOP LOL',
  },
  SURPRISED_O: {
    badge: '[ALERT: BOOPED! 😲]',
    variant: 'rose',
    chestText: 'WHOA THERE!',
  },
};

export const ROAST_LINES = [
  "Whoa, easy on the mouse! You've been staring at that cart like it's a math exam. Click something fun already—I promise it won't bite!",
  "Let me guess: 14 tabs open, 3 items in wishlist, and still 'just browsing'? Classic! Good thing I've got ₹999 free-shipping energy ready for you.",
  "Wait—did you come here to shop or just to admire my shiny titanium armor? Honestly, I don't blame you. Let's grab a high-five first!",
  "Your click speed is suspiciously chill today! Are you waiting for a carrier pigeon or are we hunting deals in the arena?",
  "Alert! My sensors detect 99% curiosity and 1% checkout commitment. Don't worry, even indecisive legends get VIP treatment at Shopmate!",
];

export const POKE_REACTIONS = [
  "Hey! Watch the titanium paint job! I just waxed these shoulder pauldrons!",
  "Boop me again and I'm charging rent in ₹999 deal orbs! ...Okay fine, one more boop is free.",
  "Whoa!! Personal space, human! My gyro-antenna is still wobbling from that poke!",
  "Hehe, that tickles my arc-core! Try clicking 'Dance' or 'Catch the Deal-Box' instead of bullying my visor!",
];

export const GAME_MISS_ROASTS = [
  "Ooh, too slow! That ₹999 deal orb just zoomed right past your cursor!",
  "Blink and you'll miss it! My jet-boots are faster than your mouse right now!",
  "Did that Deal-Box just dodge you?! Come on, show me those pro-shopper reflexes!",
];

export const DANCE_SEQUENCES = [
  { id: 'repulsor', label: 'Repulsor Pose', emoji: '⚡', variant: 'cyan', expression: EXPRESSIONS.CURIOUS_TILT },
  { id: 'scan', label: 'Scan Mode', emoji: '📡', variant: 'violet', expression: EXPRESSIONS.CURIOUS_TILT },
  { id: 'celebrate', label: 'Hero Boost', emoji: '🚀', variant: 'amber', expression: EXPRESSIONS.EXCITED_STARS },
  { id: 'wave', label: 'Tactical Salute', emoji: '👋', variant: 'emerald', expression: EXPRESSIONS.IDLE_HAPPY },
  { id: 'tease', label: 'Dry Wit', emoji: '😏', variant: 'rose', expression: EXPRESSIONS.TEASING_SMIRK },
];

export const TOUR_STEPS = [
  {
    id: 'discover',
    title: '1. Smart Discovery & AI Search',
    badge: '[TOUR 1/4: DISCOVER 🔍]',
    variant: 'cyan',
    expression: EXPRESSIONS.CURIOUS_TILT,
    dance: 'wave',
    text: "Tap the glowing AI toggle in the top search bar and type plain-English wishes like 'Wireless earbuds under ₹1500'. I'll filter the noise faster than you can say 'add to cart'!",
    actionLabel: 'Explore Catalog',
    actionTo: '/products',
  },
  {
    id: 'shipping',
    title: '2. ₹999 Free Shipping & Coupons',
    badge: '[TOUR 2/4: DEALS 💸]',
    variant: 'amber',
    expression: EXPRESSIONS.EXCITED_STARS,
    dance: 'celebrate',
    text: "Orders above ₹999 unlock automatic FREE doorstep delivery across India! Plus, you can stack verified promo codes right inside your Cart before checkout.",
    actionLabel: 'Open Cart',
    actionTo: '/cart',
  },
  {
    id: 'wishlist',
    title: '3. Wishlist & Price Drop Radar',
    badge: '[TOUR 3/4: WISHLIST 💜]',
    variant: 'violet',
    expression: EXPRESSIONS.IDLE_HAPPY,
    dance: 'scan',
    text: "Not ready to buy yet? Heart any item to park it in your Wishlist! No more losing cool gadgets in 20 open browser tabs.",
    actionLabel: 'View Wishlist',
    actionTo: '/wishlist',
  },
  {
    id: 'checkout',
    title: '4. Verified Checkout & Live Orders',
    badge: '[TOUR 4/4: CHECKOUT 🛡️]',
    variant: 'emerald',
    expression: EXPRESSIONS.EXCITED_STARS,
    dance: 'repulsor_lock',
    text: "Every price is server-verified, payments run through Razorpay or Cash on Delivery, and 7-day easy returns keep every order stress-free!",
    actionLabel: 'Track Orders',
    actionTo: '/orders',
  },
];

export const TRUST_PILLARS = [
  {
    id: 'quality',
    label: 'PILLAR 01',
    value: 'Quality First',
    sub: 'Checked & curated before listing',
    variant: 'cyan',
    expression: EXPRESSIONS.EXCITED_STARS,
    dance: 'scan',
    badge: '[VERIFIED: QUALITY LAB ✅]',
    reply: "Every single product on Shopmate passes quality checks before it ever reaches the shelf—no sketchy surprises, only gear I'd happily show off in my own showroom!",
  },
  {
    id: 'secure',
    label: 'PILLAR 02',
    value: 'Secure Checkout',
    sub: 'Server-verified prices & Razorpay/COD',
    variant: 'emerald',
    expression: EXPRESSIONS.IDLE_HAPPY,
    dance: 'wave',
    badge: '[SHIELD: 256-BIT SAFE 🔒]',
    reply: "Our backend double-checks every price, coupon, and Razorpay signature on the server. Zero shady math, zero hidden fees—just clean, armored checkout!",
  },
  {
    id: 'support',
    label: 'PILLAR 03',
    value: 'Fast Support',
    sub: '7-day easy returns & real humans',
    variant: 'violet',
    expression: EXPRESSIONS.CURIOUS_TILT,
    dance: 'celebrate',
    badge: '[COMMS: TURBO SUPPORT ⚡]',
    reply: "Need a size swap or help tracking a parcel? Real humans + 7-day easy returns have your back—and I'm always here in the Showroom if you want a pep talk!",
  },
];

export const FOLLOW_UP_CHIPS = [
  { id: 'roast', label: 'Roast me again 😏' },
  { id: 'dance', label: 'Show me a dance 🕺' },
  { id: 'tour', label: 'Guide me on the site 🛍️' },
  { id: 'deals', label: 'Any shipping/deal tips? 💡' },
];

export function answerJarvisQuestion(rawQuery) {
  const q = (rawQuery || '').toLowerCase().trim();
  if (!q) {
    return {
      text: "Beep! You sent me an empty thought-bubble! Type a question about shipping, deals, returns, or ask me for a cheeky roast.",
      expression: EXPRESSIONS.CURIOUS_TILT,
      badge: '[INPUT: BLANK SPACE 🤔]',
      variant: 'violet',
      dance: 'wave',
    };
  }

  if (q.includes('ship') || q.includes('deliver') || q.includes('999') || q.includes('free')) {
    return {
      text: "Easy! Any order above ₹999 gets FREE shipping across India! Below ₹999, standard delivery applies—so tossing in one extra cool accessory often pays for itself.",
      expression: EXPRESSIONS.EXCITED_STARS,
      badge: '[TIP: ₹999 FREE SHIP 🚚]',
      variant: 'emerald',
      dance: 'scan',
      actionLabel: 'Browse Deals',
      actionTo: '/products',
    };
  }

  if (q.includes('return') || q.includes('refund') || q.includes('exchange') || q.includes('broken')) {
    return {
      text: "Shopmate backs you with 7-day easy returns and replacements! Head to My Orders anytime to check your order status or reach our support team.",
      expression: EXPRESSIONS.IDLE_HAPPY,
      badge: '[POLICY: 7-DAY RETURNS 🔄]',
      variant: 'cyan',
      dance: 'wave',
      actionLabel: 'My Orders',
      actionTo: '/orders',
    };
  }

  if (q.includes('pay') || q.includes('cod') || q.includes('razorpay') || q.includes('safe') || q.includes('secure')) {
    return {
      text: "Super safe! You can pay via Razorpay (UPI, cards, netbanking) or Cash on Delivery, and our server verifies every rupee before confirming your order.",
      expression: EXPRESSIONS.IDLE_HAPPY,
      badge: '[SHIELD: VERIFIED PAY 🛡️]',
      variant: 'emerald',
      dance: 'wave',
      actionLabel: 'Go to Cart',
      actionTo: '/cart',
    };
  }

  if (q.includes('ai') || q.includes('search') || q.includes('find') || q.includes('copilot')) {
    return {
      text: "Ooh, my favorite! Click the glowing 'AI' button in the navbar search bar or tap the floating AI Copilot button at the bottom-right to search by mood, budget, or setup!",
      expression: EXPRESSIONS.CURIOUS_TILT,
      badge: '[TIP: AI SUPERPOWER ✨]',
      variant: 'violet',
      dance: 'celebrate',
      actionLabel: 'Try Shop Search',
      actionTo: '/products',
    };
  }

  if (q.includes('roast') || q.includes('joke') || q.includes('funny') || q.includes('tease')) {
    const line = ROAST_LINES[Math.floor(Math.random() * ROAST_LINES.length)];
    return {
      text: line,
      expression: EXPRESSIONS.TEASING_SMIRK,
      badge: '[MODE: CHEEKY ROAST ⚡]',
      variant: 'amber',
      dance: 'tease',
    };
  }

  if (q.includes('dance') || q.includes('flip') || q.includes('trick') || q.includes('party')) {
    return {
      text: "Did someone say DANCE?! Watch these hover-boots defy gravity! Hit 'Catch the Deal-Box' if you think your reflexes can keep up with me!",
      expression: EXPRESSIONS.EXCITED_STARS,
      badge: '[MOOD: PARTY MODE 🕺]',
      variant: 'violet',
      dance: 'repulsor_lock',
    };
  }

  if (q.includes('who') || q.includes('name') || q.includes('jarvis') || q.includes('hello') || q.includes('hi')) {
    return {
      text: "I'm Jarvis—Shopmate's 3D showroom mascot, deal-hunter, and certified high-five champion! Poke my visor, launch the Deal-Box mini-game, or ask me anything about the store!",
      expression: EXPRESSIONS.IDLE_HAPPY,
      badge: '[GREETING: ONLINE 🤖]',
      variant: 'cyan',
      dance: 'wave',
    };
  }

  return {
    text: `Ooh, "${rawQuery.trim()}"—great question! While I'm best at Shopmate secrets (₹999 free shipping, 7-day returns, AI Search & Deal-Box games), you can also explore our full catalog right now!`,
    expression: EXPRESSIONS.CURIOUS_TILT,
    badge: '[TIP: PRO GUIDE 💡]',
    variant: 'cyan',
    dance: 'wave',
    actionLabel: 'Explore Shop',
    actionTo: '/products',
  };
}
