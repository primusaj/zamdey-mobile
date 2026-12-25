import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json());

const DATA_DIR = path.join(__dirname, '.data');
const LEGACY_TMP_STORE = path.join('/tmp', 'zamdey-persistent-store.json');
const STORE_FILE = process.env.ZAMDEY_STORE_FILE || path.join(DATA_DIR, 'zamdey-store.json');
const RAW_UPSTREAM_BACKEND = (process.env.ZAMDEY_BACKEND_URL || 'https://api.zamdey.com').replace(/\/+$/, '');
const UPSTREAM_BACKEND = RAW_UPSTREAM_BACKEND
  ? RAW_UPSTREAM_BACKEND.endsWith('/api')
    ? RAW_UPSTREAM_BACKEND
    : `${RAW_UPSTREAM_BACKEND}/api`
  : '';
const UPSTREAM_ORIGIN = UPSTREAM_BACKEND.replace(/\/api$/, '');

// ==========================================
// SEED CATALOG DATA (Acts as local backend + admin state when ZAMDEY_BACKEND_URL is unset)
// ==========================================
const DEFAULT_ZONES = [
  { id: '1', name: 'Commercial Avenue, Bamenda', delivery_fee: 1000, is_active: true },
  { id: '2', name: 'Bambilli (Student Area)', delivery_fee: 1200, is_active: true },
  { id: '3', name: 'Nkwen (Foncha Street)', delivery_fee: 1000, is_active: true },
  { id: '4', name: 'Up Station, Bamenda', delivery_fee: 1000, is_active: true },
  { id: '5', name: 'Mile 3 Nkwen', delivery_fee: 1000, is_active: true },
  { id: '6', name: 'Mile 4 Nkwen', delivery_fee: 1200, is_active: true },
  { id: '7', name: 'Mendankwe', delivery_fee: 1200, is_active: true },
  { id: '8', name: 'City Chemist Roundabout', delivery_fee: 800, is_active: true },
];

const CATEGORIES = [
  { id: 'trad', name: 'Traditional', icon: 'pot-steam', color: '#FFF8E1', icon_color: '#FFB300' },
  { id: 'rice', name: 'Rice & Stew', icon: 'bowl-rice', color: '#FFF3E0', icon_color: '#F57C00' },
  { id: 'grills', name: 'Grills & Suya', icon: 'grill', color: '#FFEBEE', icon_color: '#D32F2F' },
  { id: 'fast', name: 'Fast Food', icon: 'hamburger', color: '#E3F2FD', icon_color: '#1976D2' },
  { id: 'drinks', name: 'Drinks', icon: 'cup', color: '#F3E5F5', icon_color: '#7B1FA2' },
];

const DEFAULT_RESTAURANTS = [
  {
    id: 'res-1',
    name: 'Mama Nkwen Kitchen',
    restaurant_name: 'Mama Nkwen Kitchen',
    cover_image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=900&auto=format&fit=crop',
    logo_url: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=200&auto=format&fit=crop',
    slogan: 'Authentic Grassfields Heritage Cuisine',
    description: 'Slow-cooked Cameroonian classics made fresh daily with farm-sourced cocoyams, palm oil, and spices.',
    location: 'Commercial Avenue, Bamenda',
    rating: 4.9,
    prep_time: '20-35 min',
    deliveryFee: '1000 XAF',
    tags: ['Traditional', 'Local'],
    zone_id: '1',
    phone: '+237 671 23 45 67',
    approval_status: 'APPROVED',
    is_approved: true,
    is_active: true,
    is_open: true,
  },
  {
    id: 'res-2',
    name: 'Bamenda Grill House',
    restaurant_name: 'Bamenda Grill House',
    cover_image: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=900&auto=format&fit=crop',
    logo_url: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=200&auto=format&fit=crop',
    slogan: 'Smoky Suya, Charcoal Fish & Plantains',
    description: 'Charcoal-grilled meats, peppered fish, and golden fried plantains seasoned with signature Bamenda spice blends.',
    location: 'Nkwen (Foncha Street)',
    rating: 4.8,
    prep_time: '25-40 min',
    deliveryFee: '1000 XAF',
    tags: ['Grills & Suya', 'Fast Food', 'Drinks'],
    zone_id: '3',
    phone: '+237 677 44 55 66',
    approval_status: 'APPROVED',
    is_approved: true,
    is_active: true,
    is_open: true,
  },
  {
    id: 'res-3',
    name: 'Bambilli Chop Box',
    restaurant_name: 'Bambilli Chop Box',
    cover_image: 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=900&auto=format&fit=crop',
    logo_url: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=200&auto=format&fit=crop',
    slogan: 'Hot Rice Bowls, Shawarma & Student Combos',
    description: 'Fast, generous portions crafted for busy students and professionals around Bambilli and Mile 4.',
    location: 'Bambilli (Student Area)',
    rating: 4.7,
    prep_time: '15-30 min',
    deliveryFee: '1200 XAF',
    tags: ['Rice & Stew', 'Fast Food', 'Drinks'],
    zone_id: '2',
    phone: '+237 651 88 99 00',
    approval_status: 'APPROVED',
    is_approved: true,
    is_active: true,
    is_open: true,
  },
  {
    id: 'res-4',
    name: 'Up Station Bistro',
    restaurant_name: 'Up Station Bistro',
    cover_image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=900&auto=format&fit=crop',
    logo_url: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=200&auto=format&fit=crop',
    slogan: 'Refined Cameroonian & Continental Dining',
    description: 'Hearty Ndole platters, grilled chicken, and chilled natural fruit juices prepared to order.',
    location: 'Up Station, Bamenda',
    rating: 4.8,
    prep_time: '25-45 min',
    deliveryFee: '1000 XAF',
    tags: ['Traditional', 'Rice & Stew', 'Grills & Suya'],
    zone_id: '4',
    phone: '+237 680 22 33 44',
    approval_status: 'APPROVED',
    is_approved: true,
    is_active: true,
    is_open: true,
  },
  {
    id: 'res-pending-demo',
    name: 'Unverified Kitchen Draft',
    restaurant_name: 'Unverified Kitchen Draft',
    cover_image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=900&auto=format&fit=crop',
    logo_url: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=200&auto=format&fit=crop',
    slogan: 'Awaiting Admin Approval',
    description: 'Pending vendor onboarding',
    location: 'Mile 3 Nkwen',
    rating: 4.0,
    prep_time: '20-30 min',
    deliveryFee: '1000 XAF',
    tags: ['Traditional'],
    zone_id: '5',
    phone: '+237 670 00 00 00',
    approval_status: 'PENDING',
    is_approved: false,
    is_active: true,
    is_open: true,
  },
];

const PROMOTIONS = [
  {
    id: 'promo-1',
    title: '20% Off Traditional Specials',
    subtitle: 'Fresh Achu, Eru & Kati Kati delivered hot',
    color: '#00B14F',
    restaurant_id: 'res-1',
    restaurant: { restaurant_name: 'Mama Nkwen Kitchen' },
    image_url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&auto=format&fit=crop',
  },
  {
    id: 'promo-2',
    title: 'Weekend Grill Combo',
    subtitle: 'Free ginger drink on orders over 5,000 XAF',
    color: '#0A2533',
    restaurant_id: 'res-2',
    restaurant: { restaurant_name: 'Bamenda Grill House' },
    image_url: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400&auto=format&fit=crop',
  },
  {
    id: 'promo-3',
    title: 'Bambilli Student Deal',
    subtitle: 'Quick Jollof bowls from 1,500 XAF',
    color: '#D97706',
    restaurant_id: 'res-3',
    restaurant: { restaurant_name: 'Bambilli Chop Box' },
    image_url: 'https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?w=400&auto=format&fit=crop',
  },
];

const MENU_ITEMS = [
  {
    id: 'meal-1',
    restaurant_id: 'res-1',
    restaurant_name: 'Mama Nkwen Kitchen',
    name: 'Achu & Yellow Soup',
    price: 3500,
    category: 'Traditional',
    image_url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=700&auto=format&fit=crop',
    rating: 4.9,
    prep_time: '20-30 min',
    description: 'Smooth pounded taro served with rich spiced yellow soup, tender beef, cow skin (kanda), and garden eggs.',
    is_available: true,
  },
  {
    id: 'meal-2',
    restaurant_id: 'res-1',
    restaurant_name: 'Mama Nkwen Kitchen',
    name: 'Eru & Water Fufu',
    price: 3000,
    category: 'Traditional',
    image_url: 'https://images.unsplash.com/photo-1512058564366-18510be2db19?w=700&auto=format&fit=crop',
    rating: 4.8,
    prep_time: '20-30 min',
    description: 'Richly simmered wild eru and waterleaf with palm oil, smoked fish, beef, and soft water fufu.',
    is_available: true,
  },
  {
    id: 'meal-3',
    restaurant_id: 'res-1',
    restaurant_name: 'Mama Nkwen Kitchen',
    name: 'Kati Kati & Fufu Corn',
    price: 3500,
    category: 'Traditional',
    image_url: 'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?w=700&auto=format&fit=crop',
    rating: 4.9,
    prep_time: '25-35 min',
    description: 'Charcoal-grilled chicken braised in traditional palm oil spice sauce paired with warm fufu corn and njama njama.',
    is_available: true,
  },
  {
    id: 'meal-4',
    restaurant_id: 'res-2',
    restaurant_name: 'Bamenda Grill House',
    name: 'Spiced Beef Suya Platter',
    price: 2500,
    category: 'Grills & Suya',
    image_url: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=700&auto=format&fit=crop',
    rating: 4.8,
    prep_time: '15-25 min',
    description: 'Flame-roasted marinated beef skewers dusted in kankankan peanut spice with sliced onions, tomatoes, and ripe plantains.',
    is_available: true,
  },
  {
    id: 'meal-5',
    restaurant_id: 'res-2',
    restaurant_name: 'Bamenda Grill House',
    name: 'Charcoal Braised Fish',
    price: 4500,
    category: 'Grills & Suya',
    image_url: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=700&auto=format&fit=crop',
    rating: 4.9,
    prep_time: '25-35 min',
    description: 'Whole marinated tilapia grilled over open coals with herb butter, served with crispy plantain chips and pepper sauce.',
    is_available: true,
  },
  {
    id: 'meal-6',
    restaurant_id: 'res-2',
    restaurant_name: 'Bamenda Grill House',
    name: 'Fresh Ginger Pineapple Juice',
    price: 1000,
    category: 'Drinks',
    image_url: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=700&auto=format&fit=crop',
    rating: 4.7,
    prep_time: '5-10 min',
    description: 'Cold-pressed sweet Cameroonian pineapple blended with fresh ginger root and mint. 500ml chilled bottle.',
    is_available: true,
  },
  {
    id: 'meal-7',
    restaurant_id: 'res-3',
    restaurant_name: 'Bambilli Chop Box',
    name: 'Smoky Jollof Rice & Chicken',
    price: 2500,
    category: 'Rice & Stew',
    image_url: 'https://images.unsplash.com/photo-1604329760661-e71dc83f8f26?w=700&auto=format&fit=crop',
    rating: 4.8,
    prep_time: '15-20 min',
    description: 'Fragrant tomato-pepper party jollof rice topped with crispy spiced chicken quarter, dodo plantains, and coleslaw.',
    is_available: true,
  },
  {
    id: 'meal-8',
    restaurant_id: 'res-3',
    restaurant_name: 'Bambilli Chop Box',
    name: 'Loaded Chicken Shawarma',
    price: 2000,
    category: 'Fast Food',
    image_url: 'https://images.unsplash.com/photo-1529006557810-274b9b2fc783?w=700&auto=format&fit=crop',
    rating: 4.6,
    prep_time: '10-15 min',
    description: 'Warm flatbread stuffed with marinated grilled chicken strips, garlic mayo, crisp cabbage, and fries.',
    is_available: true,
  },
  {
    id: 'meal-9',
    restaurant_id: 'res-3',
    restaurant_name: 'Bambilli Chop Box',
    name: 'Fried Rice & Peppered Beef',
    price: 2800,
    category: 'Rice & Stew',
    image_url: 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?w=700&auto=format&fit=crop',
    rating: 4.7,
    prep_time: '15-25 min',
    description: 'Wok-tossed vegetable fried rice served with tender peppered beef strips and sweet fried plantains.',
    is_available: true,
  },
  {
    id: 'meal-10',
    restaurant_id: 'res-4',
    restaurant_name: 'Up Station Bistro',
    name: 'Ndole Royal & Plantains',
    price: 4000,
    category: 'Traditional',
    image_url: 'https://images.unsplash.com/photo-1547592180-85f173990554?w=700&auto=format&fit=crop',
    rating: 4.9,
    prep_time: '25-35 min',
    description: 'Creamy bitterleaf and roasted groundnut stew cooked with prawns, beef, and sweet boiled or fried plantains.',
    is_available: true,
  },
  {
    id: 'meal-11',
    restaurant_id: 'res-4',
    restaurant_name: 'Up Station Bistro',
    name: 'Double Smash Burger & Fries',
    price: 3500,
    category: 'Fast Food',
    image_url: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=700&auto=format&fit=crop',
    rating: 4.7,
    prep_time: '15-25 min',
    description: 'Juicy double beef patty with melted cheddar, caramelized onions, house sauce, and seasoned potato fries.',
    is_available: true,
  },
  {
    id: 'meal-12',
    restaurant_id: 'res-4',
    restaurant_name: 'Up Station Bistro',
    name: 'Hibiscus Folere Cooler',
    price: 800,
    category: 'Drinks',
    image_url: 'https://images.unsplash.com/photo-1544145945-f90425340c7e?w=700&auto=format&fit=crop',
    rating: 4.8,
    prep_time: '5 min',
    description: 'Refreshing spiced hibiscus flower drink infused with cloves, pineapple peel, and fresh citrus.',
    is_available: false,
  },
  {
    id: 'meal-pending-1',
    restaurant_id: 'res-pending-demo',
    restaurant_name: 'Unverified Kitchen Draft',
    name: 'Hidden Pending Dish',
    price: 2000,
    category: 'Traditional',
    image_url: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=700&auto=format&fit=crop',
    rating: 4.0,
    prep_time: '20 min',
    description: 'Should never appear while restaurant is pending approval.',
    is_available: true,
  },
];

interface UserRecord {
  id: string;
  full_name: string;
  name: string;
  email: string;
  phone: string;
  password_hash: string;
  password_salt: string;
  created_at: string;
  addresses: Array<{ id: string; label: string; address: string; icon: string }>;
  payment_methods: Array<{ id: string; label: string; provider: string; phone: string; is_default: boolean }>;
}

const zonesList: Array<Record<string, any>> = [...DEFAULT_ZONES];
const restaurantsList: Array<Record<string, any>> = [...DEFAULT_RESTAURANTS];
const usersById = new Map<string, UserRecord>();
const tokenToUserId = new Map<string, string>();
const ordersById = new Map<string, Record<string, any>>();
const depositsById = new Map<string, Record<string, any>>();
const refundsById = new Map<string, Record<string, any>>();
const idempotencyMap = new Map<string, string>();
const notificationsList: Array<Record<string, any>> = [
  {
    id: 'notif-1',
    user_id: null,
    type: 'PROMO',
    title: 'Welcome to Zamdey!',
    body: 'Get 20% off Traditional Specials from Mama Nkwen Kitchen today.',
    is_read: false,
    created_at: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
  },
  {
    id: 'notif-2',
    user_id: null,
    type: 'SYSTEM_ALERT',
    title: 'Fast Delivery Across Bamenda',
    body: 'Riders are active across all approved delivery zones.',
    is_read: false,
    created_at: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
  },
];

function hashPassword(password: string, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, expectedHash: string) {
  const { hash } = hashPassword(password, salt);
  const bufA = Buffer.from(hash, 'hex');
  const bufB = Buffer.from(expectedHash, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function loadPersistentStore() {
  try {
    let sourceFile = STORE_FILE;
    if (!fs.existsSync(STORE_FILE)) {
      if (fs.existsSync(LEGACY_TMP_STORE)) {
        sourceFile = LEGACY_TMP_STORE;
      } else {
        return;
      }
    }
    const raw = JSON.parse(fs.readFileSync(sourceFile, 'utf8'));
    if (Array.isArray(raw.zones) && raw.zones.length > 0) {
      zonesList.splice(0, zonesList.length, ...raw.zones);
    }
    if (Array.isArray(raw.restaurants) && raw.restaurants.length > 0) {
      const migrated = raw.restaurants.map((r: any) =>
        String(r?.id) === 'res-1' && String(r?.phone || '').trim() === '+237 670 11 22 33'
          ? { ...r, phone: '+237 671 23 45 67' }
          : r,
      );
      restaurantsList.splice(0, restaurantsList.length, ...migrated);
    }
    if (Array.isArray(raw.users)) {
      for (const u of raw.users) {
        if (u?.id) usersById.set(u.id, u);
      }
    }
    if (Array.isArray(raw.tokens)) {
      for (const [tok, uid] of raw.tokens) {
        if (usersById.has(uid)) tokenToUserId.set(tok, uid);
      }
    }
    if (Array.isArray(raw.orders)) {
      for (const o of raw.orders) {
        if (o?.id) ordersById.set(o.id, o);
      }
    }
    if (Array.isArray(raw.deposits)) {
      for (const d of raw.deposits) {
        if (d?.depositId) depositsById.set(d.depositId, d);
      }
    }
    if (Array.isArray(raw.refunds)) {
      for (const r of raw.refunds) {
        if (r?.refundId) refundsById.set(r.refundId, r);
      }
    }
    if (Array.isArray(raw.idempotencyKeys)) {
      for (const [k, v] of raw.idempotencyKeys) {
        if (k && v) idempotencyMap.set(String(k), String(v));
      }
    }
    if (Array.isArray(raw.notifications)) {
      notificationsList.splice(0, notificationsList.length, ...raw.notifications);
    }
    if (Array.isArray(raw.supportTickets)) {
      supportTicketsList.splice(0, supportTicketsList.length, ...raw.supportTickets);
    }
    if (Array.isArray(raw.pushTokens)) {
      pushTokensList.splice(0, pushTokensList.length, ...raw.pushTokens);
    }
    if (raw.supportSettings) {
      supportSettings.support_phone = raw.supportSettings.support_phone || supportSettings.support_phone;
      supportSettings.support_whatsapp = raw.supportSettings.support_whatsapp || supportSettings.support_whatsapp;
    }
    if (sourceFile === LEGACY_TMP_STORE) {
      savePersistentStore();
    }
  } catch (err) {
    console.warn('Could not load store file:', err);
  }
}

function savePersistentStore() {
  try {
    fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true });
    const payload = {
      zones: zonesList,
      restaurants: restaurantsList,
      users: Array.from(usersById.values()),
      tokens: Array.from(tokenToUserId.entries()),
      orders: Array.from(ordersById.values()),
      deposits: Array.from(depositsById.values()),
      refunds: Array.from(refundsById.values()),
      idempotencyKeys: Array.from(idempotencyMap.entries()).slice(-500),
      notifications: notificationsList,
      supportTickets: supportTicketsList,
      pushTokens: pushTokensList,
      supportSettings,
    };
    fs.writeFileSync(STORE_FILE, JSON.stringify(payload, null, 2), 'utf8');
  } catch (err) {
    console.warn('Could not persist store file:', err);
  }
}

const supportSettings = {
  support_phone: '+237670112233',
  support_whatsapp: '237670112233',
};
const supportTicketsList: Array<Record<string, any>> = [];
const pushTokensList: Array<{ token: string; user_id: string | null; platform: string; updated_at: string }> = [];

loadPersistentStore();

// Strict validation helpers so only valid, approved data reaches the client
function isValidZone(z: any): boolean {
  if (!z || typeof z !== 'object') return false;
  const id = z.id ?? z.zone_id;
  const name = String(z.name || z.zone_name || '').trim();
  if (!id || !name) return false;
  if (z.is_active === false || z.is_active === 0) return false;
  return true;
}

function normalizeZone(z: any) {
  const rawPrice = z.base_price ?? z.delivery_fee;
  const fee = rawPrice !== undefined && rawPrice !== null && Number.isFinite(Number(rawPrice))
    ? Number(rawPrice)
    : 1000;
  return {
    id: String(z.id ?? z.zone_id),
    name: String(z.name || z.zone_name).trim(),
    base_price: fee,
    delivery_fee: fee,
    is_active: true,
  };
}

function isApprovedRestaurant(r: any): boolean {
  if (!r || typeof r !== 'object') return false;
  const id = r.id ?? r.restaurant_id;
  const name = String(r.name || r.restaurant_name || '').trim();
  if (!id || !name) return false;
  if (r.is_active === false || r.is_active === 0) return false;
  if (r.is_open === false) return false;
  if (r.is_approved === false || r.is_approved === 0) return false;

  const statusVal = String(r.account_status || r.approval_status || r.status || '').toUpperCase();
  if (statusVal) {
    return statusVal === 'APPROVED' || statusVal === 'ACTIVE';
  }
  return true;
}

function isValidMenuItem(m: any, approvedIds: Set<string>): boolean {
  if (!m || typeof m !== 'object') return false;
  const id = m.id ?? m.menu_item_id;
  const name = String(m.name || '').trim();
  const resId = String(m.restaurant_id || m.restaurantId || '');
  const price = Number(m.price);
  if (!id || !name || !resId || !Number.isFinite(price) || price <= 0) return false;
  return approvedIds.has(resId);
}

// Helper: Fetch from configured external Zamdey backend & admin dashboard if set
async function fetchUpstream(endpoint: string, init?: RequestInit) {
  if (!UPSTREAM_BACKEND) return null;
  try {
    const res = await fetch(`${UPSTREAM_BACKEND}${endpoint}`, {
      ...init,
      signal: init?.signal ?? AbortSignal.timeout(12000),
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: res.status, ok: res.ok, json };
  } catch {
    return null;
  }
}

function rewriteUploadUrl(raw: any) {
  if (!raw || typeof raw !== 'string') return raw;
  let trimmed = raw.trim().replace(/\\/g, '/');
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return null;
  if (trimmed.startsWith('http://api.zamdey.com/')) {
    trimmed = `https://${trimmed.slice('http://'.length)}`;
  }
  if (trimmed.startsWith('data:') || trimmed.startsWith('/uploads/')) return trimmed;
  if (trimmed.startsWith('uploads/')) return `/${trimmed}`;
  if (trimmed.startsWith('public/uploads/') || trimmed.startsWith('/public/uploads/')) {
    return `/${trimmed.replace(/^\/?public\//, '')}`;
  }
  if (trimmed.startsWith('api/uploads/') || trimmed.startsWith('/api/uploads/')) {
    return `/${trimmed.replace(/^\/?api\//, '')}`;
  }
  if (UPSTREAM_ORIGIN && trimmed.startsWith(`${UPSTREAM_ORIGIN}/uploads/`)) {
    return `/${trimmed.slice(UPSTREAM_ORIGIN.length).replace(/^\/+/, '')}`;
  }
  if (UPSTREAM_ORIGIN && trimmed.startsWith(`${UPSTREAM_ORIGIN}/api/uploads/`)) {
    return `/${trimmed.slice(UPSTREAM_ORIGIN.length).replace(/^\/?api\//, '').replace(/^\/+/, '')}`;
  }
  return trimmed;
}

function normalizeRestaurantMedia(r: any) {
  if (!r || typeof r !== 'object') return r;
  return {
    ...r,
    image: rewriteUploadUrl(r.image),
    logo: rewriteUploadUrl(r.logo),
    cover_image: rewriteUploadUrl(r.cover_image),
    logo_url: rewriteUploadUrl(r.logo_url),
    banner_url: rewriteUploadUrl(r.banner_url),
    photo_url: rewriteUploadUrl(r.photo_url),
  };
}

function normalizeMenuMedia(m: any) {
  if (!m || typeof m !== 'object') return m;
  return {
    ...m,
    image_url: rewriteUploadUrl(m.image_url),
    image: rewriteUploadUrl(m.image),
    photo_url: rewriteUploadUrl(m.photo_url),
    restaurant:
      m.restaurant && typeof m.restaurant === 'object'
        ? {
            ...m.restaurant,
            logo_url: rewriteUploadUrl(m.restaurant.logo_url),
            logo: rewriteUploadUrl(m.restaurant.logo),
          }
        : m.restaurant,
  };
}

function detectImageMimeType(buf: Buffer, headerContentType: string): string | null {
  const ct = String(headerContentType || '').split(';')[0].trim().toLowerCase();
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return 'image/png';
  }
  if (buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === 'GIF8') {
    return 'image/gif';
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  const headText = buf.subarray(0, 128).toString('utf8').trimStart().toLowerCase();
  if (headText.startsWith('<svg') || (headText.startsWith('<?xml') && headText.includes('<svg'))) {
    return 'image/svg+xml';
  }
  if (ct.startsWith('image/')) {
    return ct;
  }
  if (ct === 'application/octet-stream' && buf.length > 0) {
    return 'image/jpeg';
  }
  return null;
}

function hasBearerToken(req: express.Request): boolean {
  const auth = String(req.headers.authorization || '').trim();
  return /^Bearer\s+\S+/i.test(auth);
}

function getBearerHash(req: express.Request): string | null {
  const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  if (!auth) return null;
  return crypto.createHash('sha256').update(auth).digest('hex').slice(0, 24);
}

app.get('/uploads/{*splat}', async (req, res) => {
  const rawParam = Array.isArray(req.params.splat)
    ? req.params.splat.join('/')
    : String(req.params.splat || '');
  const cleanRel = path.posix
    .normalize(rawParam.replace(/\\/g, '/'))
    .replace(/^(\.\.\/)+/, '')
    .replace(/^\/+/, '');
  if (!cleanRel || cleanRel.includes('..')) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).json({ error: 'Invalid upload path' });
  }

  const proxyOrigins = Array.from(
    new Set(
      [
        UPSTREAM_ORIGIN,
        'https://zamdey.com',
        'https://api.zamdey.com',
        'https://zamdey-backend-1.onrender.com',
      ].filter(Boolean),
    ),
  );
  const candidateUrls = [];
  for (const origin of proxyOrigins) {
    candidateUrls.push(`${origin}/uploads/${encodeURI(cleanRel)}`);
    candidateUrls.push(`${origin}/api/uploads/${encodeURI(cleanRel)}`);
  }

  for (const targetUrl of candidateUrls) {
    try {
      const upstream = await fetch(targetUrl, {
        signal: AbortSignal.timeout(6000),
      });
      if (!upstream.ok) continue;
      const ct = String(upstream.headers.get('content-type') || '');
      const buf = Buffer.from(await upstream.arrayBuffer());
      const detectedMime = detectImageMimeType(buf, ct);
      if (detectedMime) {
        res.setHeader('Content-Type', detectedMime);
        res.setHeader('Cache-Control', 'public, max-age=3600');
        return res.status(200).send(buf);
      }
    } catch {
      // Try next candidate or return 404
    }
  }

  res.setHeader('Cache-Control', 'no-store');
  return res.status(404).json({ error: 'Image file not available on upstream storage' });
});

function parseCameroonPhone(rawPhone: string, _forcedProvider?: string) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  let national = digits;
  if (digits.startsWith('237') && digits.length === 12) {
    national = digits.slice(3);
  }
  if (!/^6\d{8}$/.test(national)) {
    return {
      valid: false as const,
      error:
        'Please enter a valid 9-digit Cameroon MTN MoMo number starting with 6 (e.g. 670 12 34 56).',
    };
  }
  const msisdn = `237${national}`;
  return {
    valid: true as const,
    msisdn,
    national,
    correspondent: 'MTN_MOMO_CMR',
    providerLabel: 'MTN Mobile Money',
  };
}

function sanitizeUser(user: UserRecord) {
  const { password_hash: _h, password_salt: _s, ...safe } = user;
  return safe;
}

function getAuthUser(req: express.Request): UserRecord | null {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  const uid = tokenToUserId.get(token);
  return uid ? usersById.get(uid) || null : null;
}

function safeTokenEquals(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const bufA = Buffer.from(provided, 'utf8');
  const bufB = Buffer.from(expected, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function requireAdmin(req: express.Request): boolean {
  const configured = process.env.ZAMDEY_ADMIN_TOKEN;
  if (!configured) return true;
  const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const headerToken = String(req.headers['x-admin-token'] || '').trim();
  return safeTokenEquals(auth, configured) || safeTokenEquals(headerToken, configured);
}

function requireStrictAdmin(req: express.Request): boolean {
  const configured = String(process.env.ZAMDEY_ADMIN_TOKEN || '').trim();
  if (!configured) return false;
  const auth = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const headerToken = String(req.headers['x-admin-token'] || '').trim();
  return safeTokenEquals(auth, configured) || safeTokenEquals(headerToken, configured);
}

// ==========================================
// ADMIN DASHBOARD SYNC ROUTES
// ==========================================
app.get('/api/admin/zones', (req, res) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  return res.json({ success: true, zones: zonesList });
});

app.post('/api/admin/zones', (req, res) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  const { name, base_price, delivery_fee, is_active = true } = req.body || {};
  const cleanName = String(name || '').trim();
  if (!cleanName) return res.status(400).json({ error: 'Zone name is required.' });
  const rawPrice = base_price ?? delivery_fee;
  const price = rawPrice !== undefined && Number.isFinite(Number(rawPrice)) ? Math.max(0, Number(rawPrice)) : 1000;
  const zone = {
    id: `zone-${Date.now().toString(36)}`,
    name: cleanName,
    base_price: price,
    delivery_fee: price,
    is_active: Boolean(is_active),
  };
  zonesList.push(zone);
  savePersistentStore();
  return res.json({ success: true, zone });
});

app.patch('/api/admin/zones/:id', (req, res) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  const zone = zonesList.find((z) => String(z.id) === String(req.params.id));
  if (!zone) return res.status(404).json({ error: 'Zone not found' });
  const { name, base_price, delivery_fee, is_active } = req.body || {};
  if (name !== undefined && String(name).trim()) zone.name = String(name).trim();
  const rawPrice = base_price ?? delivery_fee;
  if (rawPrice !== undefined && Number.isFinite(Number(rawPrice))) {
    const price = Math.max(0, Number(rawPrice));
    zone.base_price = price;
    zone.delivery_fee = price;
  }
  if (is_active !== undefined) zone.is_active = Boolean(is_active);
  savePersistentStore();
  return res.json({ success: true, zone });
});

app.delete('/api/admin/zones/:id', (req, res) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  const idx = zonesList.findIndex((z) => String(z.id) === String(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Zone not found' });
  zonesList.splice(idx, 1);
  savePersistentStore();
  return res.json({ success: true });
});

app.get('/api/admin/restaurants', (req, res) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  return res.json({ success: true, restaurants: restaurantsList });
});

app.patch('/api/admin/restaurants/:id/approval', (req, res) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  const rest = restaurantsList.find((r) => String(r.id) === String(req.params.id));
  if (!rest) return res.status(404).json({ error: 'Restaurant not found' });
  const { approval_status, account_status, is_active } = req.body || {};
  const nextStatus = approval_status || account_status;
  if (nextStatus) {
    const upper = String(nextStatus).toUpperCase();
    rest.approval_status = upper;
    rest.account_status = upper === 'APPROVED' ? 'ACTIVE' : upper;
    rest.is_approved = upper === 'APPROVED' || upper === 'ACTIVE';
  }
  if (is_active !== undefined) {
    rest.is_active = Boolean(is_active);
  }
  savePersistentStore();
  return res.json({ success: true, restaurant: rest });
});

app.get('/api/admin/customers', async (req, res) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/admin/customers', {
      headers: { Authorization: req.headers.authorization || '' },
    });
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }

  const allOrders = Array.from(ordersById.values());
  const customers = Array.from(usersById.values())
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .map((u) => {
      const userOrders = allOrders
        .filter((o) => o.user_id === u.id)
        .sort((a, b) => (b.created_ts || 0) - (a.created_ts || 0));
      const ltv = userOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
      return {
        id: u.id,
        user_id: u.id,
        name: u.full_name || u.name || 'Customer',
        phone: u.phone || 'No Phone',
        email: u.email,
        status: 'Active',
        orders: userOrders.length,
        ltv,
        created_at: u.created_at,
        history: userOrders.map((o) => ({
          id: o.id,
          ticket: o.ticket,
          date: new Date(o.created_at).toLocaleDateString(),
          total: `${Number(o.total_amount || 0).toLocaleString()} XAF`,
          status: o.status,
        })),
      };
    });

  return res.json(customers);
});

app.get('/api/admin/orders', async (req, res) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/admin/orders', {
      headers: { Authorization: req.headers.authorization || '' },
    });
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }

  const orders = Array.from(ordersById.values())
    .sort((a, b) => (b.created_ts || 0) - (a.created_ts || 0))
    .map((o) => {
      const owner = o.user_id ? usersById.get(o.user_id) : null;
      return {
        ...o,
        customer_type: owner ? 'REGISTERED' : 'GUEST',
        customer: owner
          ? { user: { full_name: owner.full_name, phone: owner.phone, email: owner.email } }
          : null,
        guest_name: o.customer_name,
        guest_phone: o.customer_phone,
      };
    });

  return res.json(orders);
});

// ==========================================
// CATALOG ROUTES (Strictly Validated & Approved Only)
// ==========================================
app.get('/api/health', (_req, res) =>
  res.json({ ok: true, upstream: Boolean(UPSTREAM_BACKEND), backend: UPSTREAM_BACKEND || null }),
);

app.get('/api/zones', async (_req, res) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/zones?active=true');
    if (upstream?.ok) {
      const rawList = Array.isArray(upstream.json)
        ? upstream.json
        : Array.isArray(upstream.json?.zones)
          ? upstream.json.zones
          : [];
      return res.json(rawList.filter(isValidZone).map(normalizeZone));
    }
    return res.status(502).json({ error: 'Unable to fetch zones from backend.' });
  }
  return res.json(zonesList.filter(isValidZone).map(normalizeZone));
});

app.get('/api/restaurant', async (req, res) => {
  if (UPSTREAM_BACKEND) {
    const rawZoneId = typeof req.query.user_zone_id === 'string' ? req.query.user_zone_id.trim() : '';
    const upstreamPath = rawZoneId
      ? `/restaurant?user_zone_id=${encodeURIComponent(rawZoneId)}`
      : '/restaurant';
    const upstream = await fetchUpstream(upstreamPath);
    if (upstream?.ok) {
      const rawList = Array.isArray(upstream.json)
        ? upstream.json
        : Array.isArray(upstream.json?.restaurants)
          ? upstream.json.restaurants
          : [];
      return res.json(rawList.filter(isApprovedRestaurant).map(normalizeRestaurantMedia));
    }
    return res.status(502).json({ error: 'Unable to fetch approved restaurants from backend.' });
  }
  return res.json(restaurantsList.filter(isApprovedRestaurant));
});

app.get('/api/menu', async (_req, res) => {
  if (UPSTREAM_BACKEND) {
    const [restRes, menuRes] = await Promise.all([
      fetchUpstream('/restaurant'),
      fetchUpstream('/menu'),
    ]);
    if (restRes?.ok && menuRes?.ok) {
      const rests = Array.isArray(restRes.json) ? restRes.json : restRes.json?.restaurants || [];
      const approvedRests = rests.filter(isApprovedRestaurant);
      const approvedIds = new Set(approvedRests.map((r: any) => String(r.id)));
      const restMap = new Map(approvedRests.map((r: any) => [String(r.id), r]));
      const rawMenu = Array.isArray(menuRes.json) ? menuRes.json : menuRes.json?.items || [];
      return res.json(
        rawMenu
          .filter((m: any) => isValidMenuItem(m, approvedIds))
          .map((m: any) => {
            const norm = normalizeMenuMedia(m);
            const r = restMap.get(String(m.restaurant_id || m.restaurantId));
            return {
              ...norm,
              restaurant_name: norm.restaurant_name || r?.name || r?.restaurant_name || '',
            };
          }),
      );
    }
    return res.status(502).json({ error: 'Unable to fetch menu from backend.' });
  }

  const approvedIds = new Set(restaurantsList.filter(isApprovedRestaurant).map((r) => String(r.id)));
  return res.json(MENU_ITEMS.filter((m) => isValidMenuItem(m, approvedIds)));
});

app.get('/api/content/home', async (_req, res) => {
  if (UPSTREAM_BACKEND) {
    const [contentRes, restRes] = await Promise.all([
      fetchUpstream('/content/home'),
      fetchUpstream('/restaurant'),
    ]);
    if (contentRes?.ok) {
      const rests = restRes?.ok
        ? Array.isArray(restRes.json)
          ? restRes.json
          : restRes.json?.restaurants || []
        : [];
      const approvedIds = new Set(rests.filter(isApprovedRestaurant).map((r: any) => String(r.id)));
      const promos = (contentRes.json?.promotions || [])
        .filter((p: any) => !p.restaurant_id || approvedIds.has(String(p.restaurant_id)))
        .map((p: any) => ({
          ...p,
          image_url: rewriteUploadUrl(p.image_url),
          image: rewriteUploadUrl(p.image),
          banner_url: rewriteUploadUrl(p.banner_url),
          photo_url: rewriteUploadUrl(p.photo_url),
        }));
      return res.json({
        success: true,
        categories: contentRes.json?.categories || [],
        promotions: promos,
      });
    }
    return res.status(502).json({ success: false, categories: [], promotions: [] });
  }

  const approvedIds = new Set(restaurantsList.filter(isApprovedRestaurant).map((r) => String(r.id)));
  const validPromos = PROMOTIONS.filter(
    (p) => !p.restaurant_id || approvedIds.has(String(p.restaurant_id)),
  );
  return res.json({ success: true, categories: CATEGORIES, promotions: validPromos });
});

// ==========================================
// AUTH & PROFILE ROUTES (Seamless Create, Persist & Full Delete)
// ==========================================
function parseAddressesField(raw: any) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function normalizeAuthPayload(raw: any, extras: { phone?: string; full_name?: string } = {}) {
  if (!raw || typeof raw !== 'object') return raw;
  if (raw.user && typeof raw.user === 'object') {
    const fullName = raw.user.full_name || raw.user.name || extras.full_name || '';
    const phone = raw.user.phone || extras.phone || '';
    return {
      ...raw,
      success: raw.success ?? true,
      user: {
        ...raw.user,
        full_name: fullName,
        name: raw.user.name || fullName,
        phone,
        addresses: parseAddressesField(raw.user.addresses),
      },
    };
  }
  const { token, success, message, error, ...rest } = raw;
  if (rest.id || rest._id || rest.email) {
    const fullName = rest.full_name || rest.name || extras.full_name || '';
    const phone = rest.phone || extras.phone || '';
    return {
      success: success ?? true,
      token,
      message,
      error,
      user: {
        ...rest,
        id: rest.id ?? rest._id,
        full_name: fullName,
        name: rest.name || fullName,
        phone,
        addresses: parseAddressesField(rest.addresses ?? rest.customer_profile?.saved_addresses),
      },
    };
  }
  return raw;
}

app.post('/api/auth/register', async (req, res) => {
  const { full_name, name, email, phone, password, push_token } = req.body || {};
  const displayName = String(full_name || name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = String(phone || '').trim();
  const cleanPassword = String(password || '');

  if (UPSTREAM_BACKEND) {
    const upstreamPayload = {
      ...(req.body || {}),
      full_name: displayName,
      email: cleanEmail,
      phone: cleanPhone || undefined,
      password: cleanPassword,
      role: 'CUSTOMER',
      ...(push_token ? { push_token } : {}),
    };
    const upstream = await fetchUpstream('/auth/register', {
      method: 'POST',
      body: JSON.stringify(upstreamPayload),
    });
    if (upstream) {
      return res
        .status(upstream.status)
        .json(
          upstream.ok
            ? normalizeAuthPayload(upstream.json, { phone: cleanPhone, full_name: displayName })
            : upstream.json,
        );
    }
  }

  if (!displayName || displayName.length < 2) {
    return res.status(400).json({ error: 'Please enter your full name.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (cleanPassword.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  let parsedPhone = null;
  if (cleanPhone) {
    const check = parseCameroonPhone(cleanPhone);
    if (!check.valid) {
      return res.status(400).json({ error: check.error });
    }
    parsedPhone = check;
  }

  for (const existing of usersById.values()) {
    if (existing.email === cleanEmail) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
  }

  const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
  const token = `tok-${crypto.randomUUID()}`;
  const { salt, hash } = hashPassword(cleanPassword);

  const user: UserRecord = {
    id,
    full_name: displayName,
    name: displayName,
    email: cleanEmail,
    phone: cleanPhone,
    password_hash: hash,
    password_salt: salt,
    created_at: new Date().toISOString(),
    addresses: [],
    payment_methods: parsedPhone
      ? [
          {
            id: `pm-${Date.now()}`,
            label: 'MTN Mobile Money',
            provider: 'MTN',
            phone: cleanPhone,
            is_default: true,
          },
        ]
      : [],
  };

  usersById.set(id, user);
  tokenToUserId.set(token, id);
  savePersistentStore();

  return res.status(201).json({ success: true, token, user: sanitizeUser(user) });
});

app.post('/api/auth/login', async (req, res) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/auth/login', {
      method: 'POST',
      body: JSON.stringify(req.body || {}),
    });
    if (upstream) {
      return res.status(upstream.status).json(upstream.ok ? normalizeAuthPayload(upstream.json) : upstream.json);
    }
  }

  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !cleanPassword) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  let matchedUser: UserRecord | undefined;
  for (const u of usersById.values()) {
    if (u.email === cleanEmail) {
      matchedUser = u;
      break;
    }
  }

  if (!matchedUser || !verifyPassword(cleanPassword, matchedUser.password_salt, matchedUser.password_hash)) {
    return res.status(401).json({ error: 'Incorrect email or password. Please create an account if you are new.' });
  }

  const token = `tok-${crypto.randomUUID()}`;
  tokenToUserId.set(token, matchedUser.id);
  savePersistentStore();

  return res.json({ success: true, token, user: sanitizeUser(matchedUser) });
});

app.get('/api/auth/profile', async (req, res) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/auth/profile', {
      headers: { Authorization: req.headers.authorization || '' },
    });
    if (upstream) {
      return res.status(upstream.status).json(upstream.ok ? normalizeAuthPayload(upstream.json) : upstream.json);
    }
  }

  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
  return res.json({ success: true, user: sanitizeUser(user) });
});

app.patch('/api/auth/profile', async (req, res) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/auth/profile', {
      method: 'PATCH',
      headers: { Authorization: req.headers.authorization || '' },
      body: JSON.stringify(req.body || {}),
    });
    if (upstream) {
      return res.status(upstream.status).json(upstream.ok ? normalizeAuthPayload(upstream.json) : upstream.json);
    }
  }

  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

  const { name, full_name, email, phone, addresses, payment_methods } = req.body || {};

  if (name !== undefined || full_name !== undefined) {
    const updatedName = String(name || full_name || '').trim();
    if (!updatedName) return res.status(400).json({ error: 'Name cannot be empty.' });
    user.name = updatedName;
    user.full_name = updatedName;
  }
  if (email !== undefined) {
    const cleanEmail = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Invalid email format.' });
    }
    for (const other of usersById.values()) {
      if (other.id !== user.id && other.email === cleanEmail) {
        return res.status(409).json({ error: 'This email is already used by another account.' });
      }
    }
    user.email = cleanEmail;
  }
  if (phone !== undefined) {
    const cleanPhone = String(phone).trim();
    if (cleanPhone) {
      const check = parseCameroonPhone(cleanPhone);
      if (!check.valid) return res.status(400).json({ error: check.error });
    }
    user.phone = cleanPhone;
  }
  if (addresses !== undefined) {
    const parsedAddresses = typeof addresses === 'string' ? JSON.parse(addresses) : addresses;
    if (!Array.isArray(parsedAddresses)) {
      return res.status(400).json({ error: 'Invalid addresses payload.' });
    }
    user.addresses = parsedAddresses.filter((a) => a && a.id && a.address);
  }
  if (payment_methods !== undefined) {
    const parsedMethods =
      typeof payment_methods === 'string' ? JSON.parse(payment_methods) : payment_methods;
    if (!Array.isArray(parsedMethods)) {
      return res.status(400).json({ error: 'Invalid payment methods payload.' });
    }
    user.payment_methods = parsedMethods.filter((m) => m && m.id && m.phone);
  }

  savePersistentStore();
  return res.json({ success: true, user: sanitizeUser(user) });
});

const handleDeleteAccount = async (req: express.Request, res: express.Response) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/auth/profile', {
      method: 'DELETE',
      headers: { Authorization: req.headers.authorization || '' },
    });
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }

  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });

  // 1. Delete user profile & credentials
  usersById.delete(user.id);

  // 2. Revoke all active session tokens for this user
  for (const [tok, uid] of tokenToUserId.entries()) {
    if (uid === user.id) tokenToUserId.delete(tok);
  }

  // 3. Purge all orders owned by this user
  for (const [ordId, ord] of ordersById.entries()) {
    if (ord.user_id === user.id) {
      ordersById.delete(ordId);
    }
  }

  // 4. Purge all user-specific notifications
  for (let i = notificationsList.length - 1; i >= 0; i--) {
    if (notificationsList[i].user_id === user.id) {
      notificationsList.splice(i, 1);
    }
  }

  // 5. Purge all user-submitted support tickets/complaints
  for (let i = supportTicketsList.length - 1; i >= 0; i--) {
    if (supportTicketsList[i].user_id === user.id) {
      supportTicketsList.splice(i, 1);
    }
  }

  // 6. Purge registered push tokens for this user
  for (let i = pushTokensList.length - 1; i >= 0; i--) {
    if (pushTokensList[i].user_id === user.id) {
      pushTokensList.splice(i, 1);
    }
  }

  savePersistentStore();
  return res.json({ success: true, message: 'Account and all associated user data permanently deleted.' });
};

app.delete('/api/auth/profile', handleDeleteAccount);
app.delete('/api/customer/account', handleDeleteAccount);

// ==========================================
// ORDER PREVIEW & ORDERS
// ==========================================
app.post('/api/orders/preview', async (req, res) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/orders/preview', {
      method: 'POST',
      headers: { Authorization: req.headers.authorization || '' },
      body: JSON.stringify(req.body || {}),
    });
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }

  const { user_zone_id, delivery_mode, items = [] } = req.body || {};
  if (delivery_mode === 'pickup') {
    return res.json({ delivery_fee: 0, discount: 0 });
  }
  const subtotal = (Array.isArray(items) ? items : []).reduce(
    (s, i) => s + Number(i.price || 0) * Number(i.quantity || 1),
    0,
  );
  const activeZones = zonesList.filter(isValidZone).map(normalizeZone);
  const zone = activeZones.find((z) => String(z.id) === String(user_zone_id));
  const baseFee = zone ? zone.delivery_fee : activeZones[0] ? activeZones[0].delivery_fee : 1000;
  const deliveryFee = subtotal >= 15000 ? 0 : baseFee;
  return res.json({ delivery_fee: deliveryFee, subtotal });
});

function normalizeTrackedOrder(raw: any) {
  if (!raw || typeof raw !== 'object') return raw;
  const parsedItems = Array.isArray(raw.items)
    ? raw.items.map((it: any) => {
        if (typeof it === 'string') {
          const m = it.match(/^(\d+)\s*x\s+(.+)$/i);
          return {
            name: m ? m[2].trim() : it,
            quantity: m ? Number(m[1]) : 1,
            price: null,
          };
        }
        return {
          ...it,
          name: it?.name || it?.menu_item?.name || 'Meal',
          quantity: Number(it?.quantity || 1),
          price: it?.price ?? it?.price_at_time ?? null,
        };
      })
    : [];

  const rawPaymentStatus = String(raw.payment_status || '').trim().toUpperCase();
  const rawRefundStatus = String(raw.refund_status || '').trim().toUpperCase();
  const computedPaymentStatus =
    rawRefundStatus === 'REFUNDED' || rawRefundStatus === 'COMPLETED'
      ? 'REFUNDED'
      : rawRefundStatus === 'PARTIALLY_REFUNDED'
        ? 'PARTIALLY_REFUNDED'
        : rawPaymentStatus ||
          (raw.status === 'CANCELLED'
            ? 'CANCELLED'
            : raw.payment_method === 'CASH_ON_DELIVERY'
              ? 'CASH_DUE'
              : 'AWAITING_PAYMENT');

  return {
    ...raw,
    ticket: raw.ticket ?? raw.ticket_number,
    ticket_number: raw.ticket_number ?? raw.ticket,
    total_amount: raw.total_amount ?? raw.total ?? 0,
    total: raw.total ?? raw.total_amount ?? 0,
    payment_status: computedPaymentStatus,
    refund_status: raw.refund_status || null,
    refund_amount: raw.refund_amount !== undefined && raw.refund_amount !== null ? Number(raw.refund_amount) : 0,
    deposit_id: raw.deposit_id || raw.depositId || raw.payment_reference || null,
    restaurant: raw.restaurant
      ? {
          ...raw.restaurant,
          name: raw.restaurant.name || raw.restaurant.restaurant_name || 'Zamdey Vendor',
        }
      : undefined,
    items: parsedItems,
  };
}

app.post('/api/orders', async (req, res) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/orders', {
      method: 'POST',
      headers: req.headers.authorization ? { Authorization: req.headers.authorization } : {},
      body: JSON.stringify(req.body || {}),
    });
    if (upstream) {
      if (upstream.ok && upstream.json?.orderId) {
        const jsonOut = { ...upstream.json };
        if (!jsonOut.verificationCode || !jsonOut.totalAmount) {
          const tracked = await fetchUpstream(`/orders/${jsonOut.orderId}/track`);
          if (tracked?.ok && tracked.json?.order) {
            const norm = normalizeTrackedOrder(tracked.json.order);
            jsonOut.verificationCode = jsonOut.verificationCode || norm.delivery_otp;
            jsonOut.totalAmount = jsonOut.totalAmount || norm.total_amount;
            jsonOut.ticket = jsonOut.ticket || norm.ticket;
            jsonOut.order = jsonOut.order || norm;
          }
        }
        return res.status(upstream.status).json(jsonOut);
      }
      return res.status(upstream.status).json(upstream.json);
    }
  }

  const user = getAuthUser(req);
  const {
    restaurant_id,
    items,
    customer_phone,
    customer_name,
    delivery_address,
    delivery_mode = 'delivery',
    user_zone_id,
    payment_method = 'PAWAPAY_MOMO',
    idempotency_key,
  } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, error: 'Your cart is empty.' });
  }
  if (!customer_name || !String(customer_name).trim()) {
    return res.status(400).json({ success: false, error: 'Customer name is required.' });
  }

  const approvedRestaurants = restaurantsList.filter(isApprovedRestaurant);
  const restaurant = approvedRestaurants.find((r) => String(r.id) === String(restaurant_id));
  if (!restaurant) {
    return res.status(400).json({
      success: false,
      error: 'This restaurant is currently unavailable or awaiting approval.',
    });
  }

  const targetResId = String(restaurant.id);
  const hasMismatchedVendor = items.some((i: any) => {
    const m = MENU_ITEMS.find((mi) => String(mi.id) === String(i.menu_item_id || i.id));
    const itemResId = m ? m.restaurant_id : (i.restaurant_id ?? i.restaurantId ?? restaurant.id);
    return String(itemResId) !== targetResId;
  });
  if (hasMismatchedVendor) {
    return res.status(400).json({
      success: false,
      error: 'Please order from one restaurant at a time.',
    });
  }

  if (idempotency_key && idempotencyMap.has(idempotency_key)) {
    const existingId = idempotencyMap.get(idempotency_key)!;
    const existingOrder = ordersById.get(existingId);
    if (existingOrder) {
      return res.json({
        success: true,
        orderId: existingOrder.id,
        verificationCode: existingOrder.delivery_otp,
        totalAmount: existingOrder.total_amount,
        order: existingOrder,
      });
    }
  }

  const enrichedItems = items.map((i: any) => {
    const menuMatch = MENU_ITEMS.find((m) => String(m.id) === String(i.menu_item_id || i.id));
    const unitPrice = menuMatch ? menuMatch.price : Number(i.price || 0);
    return {
      menu_item_id: i.menu_item_id || i.id,
      name: menuMatch ? menuMatch.name : i.name || 'Meal',
      price: unitPrice,
      quantity: Math.max(1, Number(i.quantity || 1)),
    };
  });

  const subtotal = enrichedItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const activeZones = zonesList.filter(isValidZone).map(normalizeZone);
  const zone = activeZones.find((z) => String(z.id) === String(user_zone_id));
  const deliveryFee =
    delivery_mode === 'pickup'
      ? 0
      : subtotal >= 15000
        ? 0
        : zone
          ? zone.delivery_fee
          : 1000;
  const totalAmount = subtotal + deliveryFee;

  const orderId = `ORD-${Date.now().toString(36).toUpperCase()}`;
  const ticket = String(Math.floor(1000 + Math.random() * 9000));
  const otp = String(Math.floor(1000 + Math.random() * 9000));

  const order = {
    id: orderId,
    user_id: user ? user.id : null,
    ticket,
    ticket_number: ticket,
    restaurant_id: restaurant.id,
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      restaurant_name: restaurant.name,
      phone: restaurant.phone,
      location: restaurant.location,
    },
    items: enrichedItems,
    subtotal,
    delivery_fee: deliveryFee,
    total_amount: totalAmount,
    customer_name: String(customer_name).trim(),
    customer_phone: String(customer_phone || '').trim(),
    delivery_address: delivery_mode === 'pickup' ? 'PICKUP' : String(delivery_address || '').trim(),
    delivery_mode,
    payment_method,
    payment_status: payment_method === 'CASH_ON_DELIVERY' ? 'CASH_DUE' : 'AWAITING_PAYMENT',
    status: 'PENDING',
    currentStep: 1,
    statusLabel: 'Order Received',
    delivery_otp: otp,
    created_at: new Date().toISOString(),
    created_ts: Date.now(),
    manual_step: 1,
    rider: {
      name: 'Emmanuel Fru',
      plate: 'NW-482-ZM • ZAMDEY FLEET',
      phone: '+237 678 55 44 11',
      whatsapp: 'https://wa.me/237678554411',
    },
  };

  ordersById.set(orderId, order);
  if (idempotency_key) idempotencyMap.set(idempotency_key, orderId);

  notificationsList.unshift({
    id: `notif-${Date.now()}`,
    user_id: user ? user.id : null,
    guest_order_id: user ? null : orderId,
    type: 'ORDER_UPDATE',
    title: `Order #${ticket} Created`,
    body: `${restaurant.name} received your order (${totalAmount.toLocaleString()} XAF).`,
    is_read: false,
    created_at: new Date().toISOString(),
    target_id: orderId,
  });

  savePersistentStore();

  return res.json({
    success: true,
    orderId,
    ticket,
    verificationCode: otp,
    totalAmount,
    order,
  });
});

app.put('/api/orders/:id/assign-user', async (req, res) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream(`/orders/${req.params.id}/assign-user`, {
      method: 'PUT',
      body: JSON.stringify(req.body || {}),
    });
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }
  const order = ordersById.get(req.params.id);
  if (!order) return res.status(404).json({ ok: false });
  if (req.body?.user_id && usersById.has(req.body.user_id)) {
    order.user_id = req.body.user_id;
    for (const n of notificationsList) {
      if (n.guest_order_id === order.id && !n.user_id) {
        n.user_id = req.body.user_id;
      }
    }
    savePersistentStore();
  }
  return res.json({ success: true });
});

app.get('/api/orders/history', async (req, res) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/orders/history', {
      headers: { Authorization: req.headers.authorization || '' },
    });
    if (upstream) {
      if (upstream.ok && Array.isArray(upstream.json?.history)) {
        const normalizedHistory = upstream.json.history.map((h: any) => {
          const norm = normalizeTrackedOrder(h);
          return {
            ...norm,
            items: Array.isArray(norm.items)
              ? norm.items.map((it: any) => ({
                  ...it,
                  name: it.name || it.menu_item?.name || 'Meal',
                  price: it.price ?? it.price_at_time ?? 0,
                }))
              : [],
          };
        });
        return res.status(upstream.status).json({ ...upstream.json, history: normalizedHistory });
      }
      return res.status(upstream.status).json(upstream.json);
    }
  }
  const user = getAuthUser(req);
  if (!user) {
    return res.json({ success: true, history: [] });
  }
  const userOrders = Array.from(ordersById.values())
    .filter((o) => o.user_id === user.id)
    .sort((a, b) => b.created_ts - a.created_ts);
  return res.json({ success: true, history: userOrders });
});

const STEP_LABELS: Record<number, { status: string; label: string }> = {
  1: { status: 'PENDING', label: 'Order Received' },
  2: { status: 'PREPARING', label: 'Kitchen Preparing' },
  3: { status: 'FINDING_RIDER', label: 'Locating Rider' },
  4: { status: 'ACCEPTED', label: 'Rider Assigned' },
  5: { status: 'ON_THE_WAY', label: 'Out for Delivery' },
  6: { status: 'DELIVERED', label: 'Order Delivered' },
};

function emitOrderStepNotification(order: Record<string, any>, step: number, label: string) {
  if ((order.last_notified_step || 1) >= step) return;
  order.last_notified_step = step;
  const isPickup = order.delivery_mode === 'pickup' || order.delivery_address === 'PICKUP';
  const displayLabel = isPickup && step === 5 ? 'Ready for Pick Up' : label;
  notificationsList.unshift({
    id: `notif-ord-${order.id}-${step}-${Date.now()}`,
    user_id: order.user_id || null,
    guest_order_id: order.user_id ? null : order.id,
    type: 'ORDER_UPDATE',
    title: `Order #${order.ticket}: ${displayLabel}`,
    body:
      step === 6
        ? `Your order from ${order.restaurant?.name || 'Zamdey'} has been delivered. Enjoy!`
        : `Update from ${order.restaurant?.name || 'your kitchen'}: ${displayLabel}.`,
    is_read: false,
    created_at: new Date().toISOString(),
    target_id: order.id,
  });
  savePersistentStore();
}

function findLocalOrderByRef(ref: string): Record<string, any> | undefined {
  const clean = String(ref || '').trim().replace(/^#/, '');
  if (!clean) return undefined;
  if (ordersById.has(clean)) return ordersById.get(clean);
  const upper = clean.toUpperCase();
  const candidates = Array.from(ordersById.values()).sort((a, b) => (b.created_ts || 0) - (a.created_ts || 0));
  return candidates.find(
    (o) =>
      String(o.id || '').toUpperCase() === upper ||
      String(o.ticket || '') === clean ||
      String(o.ticket_number || '') === clean,
  );
}

function advanceSimulatedClock(order: Record<string, any>) {
  const elapsedSec = Math.floor((Date.now() - order.created_ts) / 1000);
  const timeStep = Math.min(6, 1 + Math.floor(elapsedSec / 12));
  const step = Math.max(order.manual_step || 1, timeStep);
  const meta = STEP_LABELS[step] || STEP_LABELS[1];

  order.currentStep = step;
  order.status = meta.status;
  order.statusLabel = meta.label;
  emitOrderStepNotification(order, step, meta.label);
  return order;
}

app.get('/api/orders/lookup/:ref', async (req, res) => {
  const cleanRef = String(req.params.ref || '').trim().replace(/^#/, '');
  if (!cleanRef) {
    return res.status(400).json({ success: false, error: 'Order reference or ticket number is required.' });
  }

  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream(`/orders/${encodeURIComponent(cleanRef)}/track`, {
      headers: req.headers.authorization ? { Authorization: req.headers.authorization } : {},
    });
    if (upstream?.ok && upstream.json?.order) {
      return res.status(upstream.status).json({
        ...upstream.json,
        order: normalizeTrackedOrder(upstream.json.order),
      });
    }

    if (hasBearerToken(req)) {
      const hist = await fetchUpstream('/orders/history', {
        headers: { Authorization: req.headers.authorization || '' },
      });
      const historyList = Array.isArray(hist?.json?.history) ? hist.json.history : [];
      const matched = historyList.find(
        (o: any) =>
          String(o.id || '').toLowerCase() === cleanRef.toLowerCase() ||
          String(o.ticket || '') === cleanRef ||
          String(o.ticket_number || '') === cleanRef,
      );
      if (matched) {
        const tracked = await fetchUpstream(`/orders/${encodeURIComponent(matched.id)}/track`);
        const fullOrder = tracked?.ok && tracked.json?.order ? tracked.json.order : matched;
        return res.json({ success: true, order: normalizeTrackedOrder(fullOrder) });
      }
    }

    return res.status(upstream?.status || 404).json({
      success: false,
      error: upstream?.json?.message || 'No matching order found. Enter your full Order ID from your receipt.',
    });
  }

  const order = findLocalOrderByRef(cleanRef);
  if (!order) {
    return res.status(404).json({ success: false, error: 'No matching order found for that reference or ticket number.' });
  }
  return res.json({ success: true, order: advanceSimulatedClock(order) });
});

app.get('/api/orders/:id/track', async (req, res) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream(`/orders/${req.params.id}/track`, {
      headers: req.headers.authorization ? { Authorization: req.headers.authorization } : {},
    });
    if (upstream) {
      if (upstream.ok && upstream.json?.order) {
        return res.status(upstream.status).json({
          ...upstream.json,
          order: normalizeTrackedOrder(upstream.json.order),
        });
      }
      return res.status(upstream.status).json(upstream.json);
    }
  }
  const order = findLocalOrderByRef(req.params.id);
  if (!order) return res.status(404).json({ success: false, error: 'Order not found' });
  return res.json({ success: true, order: advanceSimulatedClock(order) });
});

app.post('/api/orders/:id/advance', (req, res) => {
  const order = ordersById.get(req.params.id);
  if (!order) return res.status(404).json({ success: false, error: 'Order not found' });
  const nextStep = Math.min(6, (order.currentStep || 1) + 1);
  order.manual_step = nextStep;
  const meta = STEP_LABELS[nextStep] || STEP_LABELS[6];
  order.currentStep = nextStep;
  order.status = meta.status;
  order.statusLabel = meta.label;
  emitOrderStepNotification(order, nextStep, meta.label);
  savePersistentStore();
  return res.json({ success: true, order });
});

// ==========================================
// PAWAPAY PAYMENTS, WEBHOOKS & REFUNDS (MTN MoMo)
// ==========================================
const SAFE_TX_ID_RE = /^[A-Za-z0-9_-]{6,100}$/;

function getPawaPayConfig() {
  const token = String(process.env.PAWAPAY_API_KEY || process.env.PAWAPAY_TOKEN || '').trim();
  const baseUrl = String(process.env.PAWAPAY_BASE_URL || 'https://api.sandbox.pawapay.cloud/v1')
    .trim()
    .replace(/\/+$/, '');
  const isV1 = baseUrl.endsWith('/v1');
  const webhookSecret = String(process.env.PAWAPAY_WEBHOOK_SECRET || '').trim();
  return { token, baseUrl, isV1, webhookSecret };
}

function normalizePawaPayStatus(rawStatus: any): string {
  const upper = String(rawStatus || '').trim().toUpperCase();
  if (upper === 'PAID' || upper === 'SUCCESS' || upper === 'SUCCESSFUL') return 'COMPLETED';
  if (upper === 'CANCELLED' || upper === 'CANCELED' || upper === 'EXPIRED') return 'FAILED';
  return upper || 'PENDING';
}

function extractPawaPayRecord(data: any): Record<string, any> | null {
  if (!data) return null;
  if (Array.isArray(data)) return data[0] && typeof data[0] === 'object' ? data[0] : null;
  if (data.data && typeof data.data === 'object') {
    return Array.isArray(data.data) ? data.data[0] || null : data.data;
  }
  return typeof data === 'object' ? data : null;
}

function extractFailureMessage(record: any): string | null {
  if (!record) return null;
  const reason = record.failureReason;
  if (typeof reason === 'string' && reason.trim()) return reason.trim();
  if (reason && typeof reason === 'object') {
    const msg = reason.failureMessage || reason.message || reason.failureCode;
    if (msg) return String(msg);
  }
  if (record.rejectionReason) {
    return typeof record.rejectionReason === 'string'
      ? record.rejectionReason
      : record.rejectionReason.rejectionMessage || record.rejectionReason.rejectionCode || null;
  }
  if (record.error && typeof record.error === 'string') return record.error;
  return null;
}

function getRefundedTotalForDeposit(depositId: string): number {
  let total = 0;
  for (const r of refundsById.values()) {
    if (
      String(r.depositId) === String(depositId) &&
      !['FAILED', 'REJECTED'].includes(String(r.status || '').toUpperCase())
    ) {
      total += Number(r.amount || 0);
    }
  }
  return total;
}

function applyDepositStatusToLocalOrder(deposit: Record<string, any>, nextStatus: string) {
  const status = normalizePawaPayStatus(nextStatus);
  deposit.status = status;
  deposit.updatedAt = Date.now();
  if (!deposit.orderId) {
    savePersistentStore();
    return;
  }
  const order = ordersById.get(String(deposit.orderId));
  if (!order) {
    savePersistentStore();
    return;
  }
  order.deposit_id = deposit.depositId;
  if (status === 'COMPLETED' && order.payment_status !== 'PAID' && order.payment_status !== 'REFUNDED') {
    order.payment_status = 'PAID';
    notificationsList.unshift({
      id: `notif-pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      user_id: order.user_id,
      guest_order_id: order.user_id ? null : order.id,
      type: 'PAYOUT_UPDATE',
      title: 'Payment Confirmed',
      body: `${Number(deposit.amount || 0).toLocaleString()} XAF received via ${deposit.providerLabel || 'MTN Mobile Money'} for Order #${order.ticket}.`,
      is_read: false,
      created_at: new Date().toISOString(),
      target_id: order.id,
    });
  } else if ((status === 'FAILED' || status === 'REJECTED') && order.payment_status !== 'PAID' && order.payment_status !== 'REFUNDED') {
    order.payment_status = 'FAILED';
  }
  savePersistentStore();
}

function applyRefundStatusToLocalRecords(refund: Record<string, any>, nextStatus: string) {
  const status = normalizePawaPayStatus(nextStatus);
  refund.status = status;
  refund.updatedAt = Date.now();
  const order = refund.orderId ? ordersById.get(String(refund.orderId)) : null;
  const deposit = refund.depositId ? depositsById.get(String(refund.depositId)) : null;
  if (order) {
    if (status === 'COMPLETED') {
      const refundedTotal = deposit ? getRefundedTotalForDeposit(deposit.depositId) : Number(refund.amount || 0);
      const originalTotal = Number(deposit?.amount || order.total_amount || 0);
      const isFull = originalTotal > 0 && refundedTotal >= originalTotal;
      order.refund_status = isFull ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
      order.payment_status = isFull ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
      order.refund_amount = refundedTotal;
      notificationsList.unshift({
        id: `notif-ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        user_id: order.user_id,
        guest_order_id: order.user_id ? null : order.id,
        type: 'PAYOUT_UPDATE',
        title: isFull ? 'Refund Completed' : 'Partial Refund Completed',
        body: `${Number(refund.amount || 0).toLocaleString()} XAF has been refunded to your Mobile Money account for Order #${order.ticket}.`,
        is_read: false,
        created_at: new Date().toISOString(),
        target_id: order.id,
      });
    } else if (status === 'FAILED' || status === 'REJECTED') {
      order.refund_status = 'FAILED';
    } else {
      order.refund_status = 'REFUND_PENDING';
    }
  }
  savePersistentStore();
}

app.post('/api/payments/initiate', async (req, res) => {
  const rawPhone = req.body?.phone ?? req.body?.phone_number;
  const rawOrderId = req.body?.orderId ?? req.body?.order_id;
  const rawProvider = req.body?.provider ?? req.body?.momo_provider;
  const { amount, forceNew = false } = req.body || {};

  const parsedPhone = parseCameroonPhone(rawPhone, rawProvider);
  if (!parsedPhone.valid) {
    return res.status(400).json({ success: false, error: parsedPhone.error });
  }

  const cleanOrderId = rawOrderId ? String(rawOrderId).trim() : '';
  const localOrder = cleanOrderId ? ordersById.get(cleanOrderId) : null;

  // Prevent double charging if this order already has a COMPLETED or fresh in-flight deposit
  if (cleanOrderId) {
    for (const existing of depositsById.values()) {
      if (String(existing.orderId || '') !== cleanOrderId) continue;
      const existingStatus = normalizePawaPayStatus(existing.status);
      if (existingStatus === 'COMPLETED') {
        return res.status(409).json({
          success: true,
          alreadyPaid: true,
          next_step: 'WAIT_FOR_KITCHEN',
          depositId: existing.depositId,
          status: 'COMPLETED',
          correspondent: existing.correspondent,
          providerLabel: existing.providerLabel,
          msisdn: existing.msisdn,
          amount: existing.amount,
        });
      }
      const ageMs = Date.now() - Number(existing.createdAt || 0);
      if (
        !forceNew &&
        ['ACCEPTED', 'ENQUEUED', 'SUBMITTED', 'PROCESSING', 'PENDING'].includes(existingStatus) &&
        ageMs < 45_000
      ) {
        return res.status(409).json({
          success: true,
          inFlight: true,
          reused: true,
          next_step: 'CONFIRM_MOMO_PIN',
          depositId: existing.depositId,
          status: existingStatus,
          correspondent: existing.correspondent,
          providerLabel: existing.providerLabel,
          msisdn: existing.msisdn,
          amount: existing.amount,
        });
      }
    }
  }

  // Always prefer authoritative order amount when available locally
  const numericAmount = localOrder ? Math.round(Number(localOrder.total_amount || 0)) : Math.round(Number(amount));
  if (!Number.isFinite(numericAmount) || numericAmount < 100) {
    return res.status(400).json({
      success: false,
      error: 'Payment amount must be at least 100 XAF.',
    });
  }

  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/payments/initiate', {
      method: 'POST',
      headers: req.headers.authorization ? { Authorization: req.headers.authorization } : {},
      body: JSON.stringify({
        order_id: cleanOrderId,
        phone_number: parsedPhone.national,
        momo_provider: 'MTN_MOMO_CMR',
        amount: numericAmount,
      }),
    });
    if (!upstream) {
      return res.status(502).json({
        success: false,
        error: 'Unable to reach the payment server right now. Please try again shortly.',
      });
    }
    const rawJson = (upstream.json && typeof upstream.json === 'object') ? upstream.json : {};
    const record = extractPawaPayRecord(rawJson) || rawJson;
    const resolvedDepositId =
      rawJson.depositId || rawJson.deposit_id || record.depositId || record.deposit_id || null;
    const resolvedStatus = normalizePawaPayStatus(rawJson.status || record.status || 'PENDING');

    // Pass through 409 conflicts (alreadyPaid / inFlight) with original fields intact
    if (upstream.status === 409) {
      if (resolvedDepositId && rawJson.inFlight) {
        depositsById.set(String(resolvedDepositId), {
          depositId: String(resolvedDepositId),
          orderId: cleanOrderId,
          amount: numericAmount,
          currency: 'XAF',
          msisdn: parsedPhone.msisdn,
          correspondent: parsedPhone.correspondent,
          providerLabel: parsedPhone.providerLabel,
          status: resolvedStatus,
          mode: 'upstream_backend',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        });
        savePersistentStore();
      }
      return res.status(409).json({
        ...rawJson,
        ...(resolvedDepositId ? { depositId: String(resolvedDepositId) } : {}),
        next_step:
          rawJson.next_step ||
          (rawJson.alreadyPaid ? 'WAIT_FOR_KITCHEN' : rawJson.inFlight ? 'CONFIRM_MOMO_PIN' : undefined),
      });
    }

    if (upstream.ok && resolvedDepositId && rawJson.success !== false && resolvedStatus !== 'REJECTED') {
      const depRecord = {
        depositId: String(resolvedDepositId),
        orderId: cleanOrderId,
        amount: numericAmount,
        currency: 'XAF',
        msisdn: parsedPhone.msisdn,
        correspondent: parsedPhone.correspondent,
        providerLabel: parsedPhone.providerLabel,
        status: resolvedStatus,
        mode: 'upstream_backend',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      depositsById.set(String(resolvedDepositId), depRecord);
      savePersistentStore();
      return res.status(upstream.status).json({
        ...rawJson,
        success: true,
        depositId: String(resolvedDepositId),
        status: resolvedStatus,
        next_step: rawJson.next_step || 'CONFIRM_MOMO_PIN',
        correspondent: parsedPhone.correspondent,
        providerLabel: parsedPhone.providerLabel,
        msisdn: parsedPhone.msisdn,
        amount: numericAmount,
      });
    }

    const failMsg = extractFailureMessage(rawJson) || rawJson.message || 'Could not initiate Mobile Money payment.';
    return res.status(upstream.ok ? 400 : upstream.status).json({
      ...rawJson,
      success: false,
      next_step: rawJson.next_step || 'RETRY_PAYMENT',
      failure_message: rawJson.failure_message || failMsg,
      error: failMsg,
    });
  }

  const { token, baseUrl, isV1 } = getPawaPayConfig();
  const depositId = crypto.randomUUID();

  if (token) {
    try {
      const payload = {
        depositId,
        amount: String(numericAmount),
        currency: 'XAF',
        country: 'CMR',
        correspondent: parsedPhone.correspondent,
        payer: {
          type: 'MSISDN',
          address: isV1 ? parsedPhone.msisdn : { value: parsedPhone.msisdn },
        },
        ...(isV1 ? {} : { customerTimestamp: new Date().toISOString() }),
        statementDescription: `Zamdey ${localOrder ? localOrder.ticket : (cleanOrderId || 'Order').slice(0, 8)}`.slice(0, 22),
      };

      const pawaRes = await fetch(`${baseUrl}/deposits`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify(payload),
      });

      const data = (await pawaRes.json().catch(() => ({}))) as Record<string, any>;
      const record = extractPawaPayRecord(data) || data;
      const status = normalizePawaPayStatus(record.status || data.status);

      if (!pawaRes.ok || status === 'REJECTED' || status === 'FAILED') {
        return res.status(pawaRes.ok ? 400 : pawaRes.status).json({
          success: false,
          depositId,
          status: status || 'REJECTED',
          error:
            extractFailureMessage(record) ||
            extractFailureMessage(data) ||
            'Mobile Money provider declined the payment request. Please verify your number and try again.',
        });
      }

      const depRecord = {
        depositId,
        orderId: cleanOrderId,
        amount: numericAmount,
        currency: 'XAF',
        msisdn: parsedPhone.msisdn,
        correspondent: parsedPhone.correspondent,
        providerLabel: parsedPhone.providerLabel,
        status: status || 'ACCEPTED',
        mode: 'live_pawapay',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      depositsById.set(depositId, depRecord);
      if (localOrder) {
        localOrder.deposit_id = depositId;
        localOrder.payment_status = 'AWAITING_PAYMENT';
      }
      savePersistentStore();

      return res.json({
        success: true,
        depositId,
        status: depRecord.status,
        correspondent: parsedPhone.correspondent,
        providerLabel: parsedPhone.providerLabel,
        msisdn: parsedPhone.msisdn,
        amount: numericAmount,
      });
    } catch {
      return res.status(502).json({
        success: false,
        error: 'Could not reach MTN Mobile Money right now. Please check your connection and retry.',
      });
    }
  }

  // Local simulator ONLY when neither UPSTREAM_BACKEND nor pawaPay API credentials are configured
  const shouldSimulateFail = parsedPhone.national.endsWith('0000');
  const deposit = {
    depositId,
    orderId: cleanOrderId,
    amount: numericAmount,
    currency: 'XAF',
    msisdn: parsedPhone.msisdn,
    correspondent: parsedPhone.correspondent,
    providerLabel: parsedPhone.providerLabel,
    status: 'ACCEPTED',
    shouldSimulateFail,
    mode: 'sandbox_simulator',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  depositsById.set(depositId, deposit);
  if (localOrder) {
    localOrder.deposit_id = depositId;
    localOrder.payment_status = 'AWAITING_PAYMENT';
  }
  savePersistentStore();

  return res.json({
    success: true,
    depositId,
    status: 'ACCEPTED',
    correspondent: parsedPhone.correspondent,
    providerLabel: parsedPhone.providerLabel,
    msisdn: parsedPhone.msisdn,
    amount: numericAmount,
  });
});

app.get('/api/payments/status/:depositId', async (req, res) => {
  const depositId = String(req.params.depositId || '').trim();
  if (!SAFE_TX_ID_RE.test(depositId)) {
    return res.status(400).json({ success: false, error: 'Invalid payment reference.' });
  }

  const deposit = depositsById.get(depositId);
  const queryOrderId = typeof req.query.orderId === 'string' ? req.query.orderId.trim() : deposit?.orderId;
  const { token, baseUrl } = getPawaPayConfig();

  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream(`/payments/status/${encodeURIComponent(depositId)}`, {
      headers: req.headers.authorization ? { Authorization: req.headers.authorization } : {},
    });
    if (upstream && upstream.json && typeof upstream.json === 'object') {
      if (upstream.ok) {
        const record = extractPawaPayRecord(upstream.json) || upstream.json;
        const normalizedStatus = normalizePawaPayStatus(record.status || upstream.json.status);
        if (deposit && normalizedStatus) {
          deposit.status = normalizedStatus;
          deposit.updatedAt = Date.now();
          savePersistentStore();
        }
        return res.status(upstream.status).json({
          ...upstream.json,
          success: upstream.json.success !== false,
          depositId,
          status: normalizedStatus,
          failureReason: extractFailureMessage(record) || extractFailureMessage(upstream.json) || null,
          providerLabel: deposit?.providerLabel || 'MTN Mobile Money',
          amount: deposit?.amount ?? record.amount ?? undefined,
        });
      }
      if (upstream.status !== 404) {
        return res.status(upstream.status).json({
          ...upstream.json,
          success: false,
          error: upstream.json.error || upstream.json.message || 'Could not verify payment status.',
        });
      }
    }

    // Fallback check against pawaPay directly ONLY if local server holds pawaPay API credentials
    if (token) {
      try {
        const pawaRes = await fetch(`${baseUrl}/deposits/${encodeURIComponent(depositId)}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(10000),
        });
        const pawaData = await pawaRes.json().catch(() => null);
        const record = extractPawaPayRecord(pawaData);
        if (record?.status) {
          const normalizedStatus = normalizePawaPayStatus(record.status);
          if (deposit) {
            deposit.status = normalizedStatus;
            deposit.updatedAt = Date.now();
            savePersistentStore();
          }
          return res.json({
            success: true,
            depositId,
            status: normalizedStatus,
            failureReason: extractFailureMessage(record),
            providerLabel: deposit?.providerLabel || 'MTN Mobile Money',
            amount: deposit?.amount ?? record.amount ?? undefined,
          });
        }
      } catch {
        // Fall through to order status check
      }
    }

    // Check order status on upstream backend so webhook updates are reflected accurately
    if (queryOrderId && SAFE_TX_ID_RE.test(String(queryOrderId))) {
      const tracked = await fetchUpstream(`/orders/${encodeURIComponent(String(queryOrderId))}/track`, {
        headers: req.headers.authorization ? { Authorization: req.headers.authorization } : {},
      });
      const ord = tracked?.ok ? tracked.json?.order : null;
      if (ord) {
        const payStatus = String(ord.payment_status || '').toUpperCase();
        if (payStatus === 'PAID' || payStatus === 'IN_ESCROW' || payStatus === 'COMPLETED') {
          if (deposit) {
            deposit.status = 'COMPLETED';
            deposit.updatedAt = Date.now();
            savePersistentStore();
          }
          return res.json({
            success: true,
            depositId,
            status: 'COMPLETED',
            providerLabel: deposit?.providerLabel || 'MTN Mobile Money',
            amount: deposit?.amount ?? ord.total_amount ?? undefined,
          });
        }
        if (ord.status === 'CANCELLED' || payStatus === 'FAILED' || payStatus === 'REJECTED') {
          if (deposit) {
            deposit.status = 'FAILED';
            deposit.updatedAt = Date.now();
            savePersistentStore();
          }
          return res.json({
            success: true,
            depositId,
            status: 'FAILED',
            failureReason: 'Mobile Money transaction failed or was cancelled.',
            providerLabel: deposit?.providerLabel || 'MTN Mobile Money',
          });
        }
      }
    }

    // NEVER fabricate COMPLETED when connected to the real upstream backend!
    if (deposit?.mode === 'upstream_backend') {
      return res.json({
        success: true,
        depositId,
        status: normalizePawaPayStatus(deposit.status || 'SUBMITTED'),
        providerLabel: deposit.providerLabel,
        amount: deposit.amount,
      });
    }

    return res.status(upstream?.status || 404).json({
      success: false,
      error: upstream?.json?.message || upstream?.json?.error || 'Payment transaction not found.',
    });
  }

  if (!deposit) {
    return res.status(404).json({ success: false, error: 'Payment transaction not found.' });
  }

  if ((deposit.mode === 'live_pawapay' || deposit.mode === 'live_sandbox') && token) {
    try {
      const pawaRes = await fetch(`${baseUrl}/deposits/${encodeURIComponent(depositId)}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10000),
      });
      const data = await pawaRes.json().catch(() => null);
      const record = extractPawaPayRecord(data);
      if (record?.status) {
        const normalizedStatus = normalizePawaPayStatus(record.status);
        applyDepositStatusToLocalOrder(deposit, normalizedStatus);
        return res.json({
          success: true,
          depositId,
          status: normalizedStatus,
          failureReason: extractFailureMessage(record),
          providerLabel: deposit.providerLabel,
          amount: deposit.amount,
        });
      }
      // Return last known non-fabricated status if pawaPay is still indexing the deposit
      return res.json({
        success: true,
        depositId,
        status: normalizePawaPayStatus(deposit.status || 'SUBMITTED'),
        providerLabel: deposit.providerLabel,
        amount: deposit.amount,
      });
    } catch {
      return res.json({
        success: true,
        depositId,
        status: normalizePawaPayStatus(deposit.status || 'SUBMITTED'),
        providerLabel: deposit.providerLabel,
        amount: deposit.amount,
      });
    }
  }

  // Local simulator ONLY
  const ageMs = Date.now() - Number(deposit.createdAt || 0);
  if (ageMs < 1200) {
    deposit.status = 'SUBMITTED';
  } else if (deposit.shouldSimulateFail) {
    applyDepositStatusToLocalOrder(deposit, 'FAILED');
  } else {
    applyDepositStatusToLocalOrder(deposit, 'COMPLETED');
  }

  return res.json({
    success: true,
    depositId,
    status: deposit.status,
    failureReason:
      deposit.status === 'FAILED'
        ? 'Payment authorization timed out or insufficient mobile money balance. Please retry.'
        : null,
    providerLabel: deposit.providerLabel,
    amount: deposit.amount,
  });
});

// pawaPay callback webhook (deposits & refunds)
app.post('/api/payments/pawapay/webhook', async (req, res) => {
  const { token, baseUrl, webhookSecret } = getPawaPayConfig();
  if (webhookSecret) {
    const sig = String(
      req.headers['x-pawapay-signature'] ||
        req.headers['x-webhook-secret'] ||
        String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''),
    ).trim();
    if (!safeTokenEquals(sig, webhookSecret)) {
      return res.status(401).json({ success: false, error: 'Invalid webhook signature.' });
    }
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const depositId = body.depositId ? String(body.depositId).trim() : null;
  const refundId = body.refundId ? String(body.refundId).trim() : null;

  if (depositId && SAFE_TX_ID_RE.test(depositId)) {
    const deposit = depositsById.get(depositId);
    if (deposit) {
      let verifiedStatus = normalizePawaPayStatus(body.status);
      if (token) {
        try {
          const check = await fetch(`${baseUrl}/deposits/${encodeURIComponent(depositId)}`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(8000),
          });
          const checkData = extractPawaPayRecord(await check.json().catch(() => null));
          if (checkData?.status) {
            verifiedStatus = normalizePawaPayStatus(checkData.status);
          }
        } catch {
          // Wait for next poll/retry if verification call fails
          return res.status(503).json({ success: false, error: 'Verification deferred' });
        }
      } else if (!webhookSecret) {
        // Without a webhook secret or pawaPay token, acknowledge without mutating state
        return res.status(200).json({ ok: true, ignored: true });
      }
      applyDepositStatusToLocalOrder(deposit, verifiedStatus);
    }
  }

  if (refundId && SAFE_TX_ID_RE.test(refundId)) {
    const refund = refundsById.get(refundId);
    if (refund) {
      let verifiedStatus = normalizePawaPayStatus(body.status);
      if (token) {
        try {
          const check = await fetch(`${baseUrl}/refunds/${encodeURIComponent(refundId)}`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(8000),
          });
          const checkData = extractPawaPayRecord(await check.json().catch(() => null));
          if (checkData?.status) {
            verifiedStatus = normalizePawaPayStatus(checkData.status);
          }
        } catch {
          return res.status(503).json({ success: false, error: 'Verification deferred' });
        }
      } else if (!webhookSecret) {
        return res.status(200).json({ ok: true, ignored: true });
      }
      applyRefundStatusToLocalRecords(refund, verifiedStatus);
    }
  }

  return res.status(200).json({ ok: true });
});

// Admin-authorized pawaPay Refund initiation (fails closed if ZAMDEY_ADMIN_TOKEN is unset)
const handleAdminRefund = async (req: express.Request, res: express.Response) => {
  if (!requireStrictAdmin(req)) {
    return res.status(403).json({
      success: false,
      error: 'Admin authorization is required to issue refunds.',
    });
  }

  const rawOrderId = req.body?.orderId ?? req.body?.order_id ?? req.params?.id;
  const rawDepositId = req.body?.depositId ?? req.body?.deposit_id;
  const requestedAmount = req.body?.amount !== undefined ? Math.round(Number(req.body.amount)) : null;
  const reason = String(req.body?.reason || 'Customer refund').trim().slice(0, 200);

  if (UPSTREAM_BACKEND) {
    const upstreamPath = rawOrderId
      ? `/admin/orders/${encodeURIComponent(String(rawOrderId))}/refund`
      : '/admin/payments/refund';
    const upstream = await fetchUpstream(upstreamPath, {
      method: 'POST',
      headers: { Authorization: req.headers.authorization || '' },
      body: JSON.stringify({
        order_id: rawOrderId,
        deposit_id: rawDepositId,
        amount: requestedAmount ?? undefined,
        reason,
      }),
    });
    if (upstream) return res.status(upstream.status).json(upstream.json);
    return res.status(502).json({ success: false, error: 'Unable to reach upstream refund endpoint.' });
  }

  const order = rawOrderId ? ordersById.get(String(rawOrderId)) : null;
  const deposit = rawDepositId
    ? depositsById.get(String(rawDepositId))
    : Array.from(depositsById.values()).find(
        (d) =>
          String(d.orderId) === String(rawOrderId) &&
          normalizePawaPayStatus(d.status) === 'COMPLETED',
      );

  if (!deposit) {
    return res.status(404).json({ success: false, error: 'No completed deposit found for this refund.' });
  }
  if (normalizePawaPayStatus(deposit.status) !== 'COMPLETED') {
    return res.status(400).json({ success: false, error: 'Only completed payments can be refunded.' });
  }

  const alreadyRefunded = getRefundedTotalForDeposit(deposit.depositId);
  const remaining = Math.round(Number(deposit.amount || 0)) - alreadyRefunded;
  if (remaining <= 0) {
    return res.status(409).json({ success: false, error: 'This payment has already been fully refunded.' });
  }

  const refundAmount = requestedAmount === null ? remaining : requestedAmount;
  if (!Number.isFinite(refundAmount) || refundAmount <= 0 || refundAmount > remaining) {
    return res.status(400).json({
      success: false,
      error: `Refund amount must be between 1 and ${remaining.toLocaleString()} XAF.`,
    });
  }

  const refundId = crypto.randomUUID();
  const { token, baseUrl, isV1 } = getPawaPayConfig();

  if (token) {
    try {
      const payload = {
        refundId,
        depositId: deposit.depositId,
        amount: String(refundAmount),
        ...(isV1 ? {} : { currency: 'XAF' }),
      };
      const pawaRes = await fetch(`${baseUrl}/refunds`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify(payload),
      });
      const data = (await pawaRes.json().catch(() => ({}))) as Record<string, any>;
      const record = extractPawaPayRecord(data) || data;
      const status = normalizePawaPayStatus(record.status || data.status || 'ACCEPTED');
      if (!pawaRes.ok || status === 'REJECTED' || status === 'FAILED') {
        return res.status(pawaRes.ok ? 400 : pawaRes.status).json({
          success: false,
          refundId,
          status: status || 'REJECTED',
          error: extractFailureMessage(record) || extractFailureMessage(data) || 'Refund was rejected by pawaPay.',
        });
      }
      const refundRecord = {
        refundId,
        depositId: deposit.depositId,
        orderId: order?.id || deposit.orderId || null,
        amount: refundAmount,
        currency: 'XAF',
        reason,
        status,
        mode: 'live_pawapay',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      refundsById.set(refundId, refundRecord);
      applyRefundStatusToLocalRecords(refundRecord, status);
      return res.json({ success: true, refund: refundRecord });
    } catch {
      return res.status(502).json({ success: false, error: 'Could not reach pawaPay refunds API.' });
    }
  }

  const refundRecord = {
    refundId,
    depositId: deposit.depositId,
    orderId: order?.id || deposit.orderId || null,
    amount: refundAmount,
    currency: 'XAF',
    reason,
    status: 'ACCEPTED',
    mode: 'sandbox_simulator',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  refundsById.set(refundId, refundRecord);
  applyRefundStatusToLocalRecords(refundRecord, 'ACCEPTED');
  return res.json({ success: true, refund: refundRecord });
};

app.post('/api/payments/refund', handleAdminRefund);
app.post('/api/admin/payments/refund', handleAdminRefund);
app.post('/api/admin/orders/:id/refund', handleAdminRefund);

app.get('/api/payments/refunds/:refundId', async (req, res) => {
  const refundId = String(req.params.refundId || '').trim();
  if (!SAFE_TX_ID_RE.test(refundId)) {
    return res.status(400).json({ success: false, error: 'Invalid refund reference.' });
  }
  const refund = refundsById.get(refundId);
  if (!refund) {
    return res.status(404).json({ success: false, error: 'Refund record not found.' });
  }

  const { token, baseUrl } = getPawaPayConfig();
  if (refund.mode === 'live_pawapay' && token) {
    try {
      const pawaRes = await fetch(`${baseUrl}/refunds/${encodeURIComponent(refundId)}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(10000),
      });
      const data = await pawaRes.json().catch(() => null);
      const record = extractPawaPayRecord(data);
      if (record?.status) {
        applyRefundStatusToLocalRecords(refund, record.status);
        return res.json({
          success: true,
          refundId,
          status: refund.status,
          amount: refund.amount,
          failureReason: extractFailureMessage(record),
        });
      }
    } catch {
      // Return last known status
    }
  } else if (refund.mode === 'sandbox_simulator') {
    const ageMs = Date.now() - Number(refund.createdAt || 0);
    if (ageMs >= 1500 && refund.status !== 'COMPLETED') {
      applyRefundStatusToLocalRecords(refund, 'COMPLETED');
    }
  }

  return res.json({
    success: true,
    refundId,
    status: refund.status,
    amount: refund.amount,
    orderId: refund.orderId,
    depositId: refund.depositId,
  });
});

// Customer-initiated refund request (forwards to Support queue so admin approves & triggers pawaPay refund)
app.post('/api/orders/:id/refund-request', async (req, res) => {
  const cleanOrderId = String(req.params.id || '').trim();
  if (!cleanOrderId || !SAFE_TX_ID_RE.test(cleanOrderId)) {
    return res.status(400).json({ success: false, error: 'Invalid order reference.' });
  }

  const { reason, phone, name, email } = req.body || {};
  const cleanReason = String(reason || '').trim();
  if (cleanReason.length < 5) {
    return res.status(400).json({
      success: false,
      error: 'Please briefly describe why you are requesting a refund.',
    });
  }

  const user = getAuthUser(req);
  let orderMeta: Record<string, any> | null = ordersById.get(cleanOrderId) || null;

  if (UPSTREAM_BACKEND) {
    const tracked = await fetchUpstream(`/orders/${encodeURIComponent(cleanOrderId)}/track`, {
      headers: req.headers.authorization ? { Authorization: req.headers.authorization } : {},
    });
    if (tracked?.ok && tracked.json?.order) {
      orderMeta = normalizeTrackedOrder(tracked.json.order);
    }
    if (!orderMeta) {
      return res.status(404).json({ success: false, error: 'Order not found.' });
    }
    const payStatus = String(orderMeta.payment_status || '').toUpperCase();
    if (!['PAID', 'IN_ESCROW', 'COMPLETED', 'PARTIALLY_REFUNDED'].includes(payStatus)) {
      return res.status(400).json({
        success: false,
        error: 'Only paid Mobile Money orders are eligible for a refund request.',
      });
    }
    const supportMessage = [
      `REFUND REQUEST`,
      `Order ID: ${orderMeta.id} (Ticket #${orderMeta.ticket || orderMeta.id})`,
      `Amount: ${Number(orderMeta.total_amount || 0).toLocaleString()} XAF`,
      orderMeta.deposit_id ? `Deposit ID: ${orderMeta.deposit_id}` : null,
      `Reason: ${cleanReason}`,
    ]
      .filter(Boolean)
      .join('\n');

    const upstreamSupport = await fetchUpstream('/support', {
      method: 'POST',
      headers: req.headers.authorization ? { Authorization: req.headers.authorization } : {},
      body: JSON.stringify({
        category: 'Payment Issue',
        subject: `Refund Request · Order #${orderMeta.ticket || orderMeta.id}`,
        message: supportMessage,
        name: String(name || orderMeta.customer_name || 'Zamdey Customer').trim(),
        phone: String(phone || orderMeta.customer_phone || '').trim(),
        email: String(email || '').trim() || undefined,
        order_id: orderMeta.id,
        ticket: orderMeta.ticket,
      }),
    });

    if (!upstreamSupport || !upstreamSupport.ok) {
      return res.status(upstreamSupport?.status || 502).json({
        success: false,
        error:
          upstreamSupport?.json?.message ||
          upstreamSupport?.json?.error ||
          'Could not submit your refund request right now.',
      });
    }

    return res.status(201).json({
      success: true,
      status: 'REFUND_REQUESTED',
      message: 'Your refund request has been sent to Zamdey Support for review.',
      ticket: upstreamSupport.json?.ticket || null,
    });
  }

  if (!orderMeta) {
    return res.status(404).json({ success: false, error: 'Order not found.' });
  }
  const payStatus = String(orderMeta.payment_status || '').toUpperCase();
  if (!['PAID', 'IN_ESCROW', 'COMPLETED', 'PARTIALLY_REFUNDED'].includes(payStatus)) {
    return res.status(400).json({
      success: false,
      error: 'Only paid Mobile Money orders are eligible for a refund request.',
    });
  }
  if (orderMeta.refund_status === 'REFUND_PENDING' || orderMeta.refund_status === 'REFUND_REQUESTED') {
    return res.status(409).json({
      success: false,
      error: 'A refund request is already under review for this order.',
    });
  }

  const refId = `RFD-${Date.now().toString(36).toUpperCase()}`;
  const ticketRecord = {
    id: refId,
    user_id: user ? user.id : orderMeta.user_id || null,
    category: 'Payment Issue',
    subject: `Refund Request · Order #${orderMeta.ticket || orderMeta.id}`,
    message: cleanReason,
    name: String(name || user?.full_name || orderMeta.customer_name || 'Customer').trim(),
    phone: String(phone || user?.phone || orderMeta.customer_phone || '').trim(),
    email: String(email || user?.email || '').trim(),
    order_id: orderMeta.id,
    order_ticket: orderMeta.ticket ? String(orderMeta.ticket) : null,
    status: 'OPEN',
    created_at: new Date().toISOString(),
  };

  supportTicketsList.unshift(ticketRecord);
  orderMeta.refund_status = 'REFUND_REQUESTED';
  notificationsList.unshift({
    id: `notif-rfd-${Date.now()}`,
    user_id: user ? user.id : orderMeta.user_id || null,
    guest_order_id: user || orderMeta.user_id ? null : orderMeta.id,
    type: 'PAYOUT_UPDATE',
    title: `Refund Requested · Order #${orderMeta.ticket}`,
    body: `Our team is reviewing your refund request (${refId}) and will send an update shortly.`,
    is_read: false,
    created_at: new Date().toISOString(),
    target_id: orderMeta.id,
  });
  savePersistentStore();

  return res.status(201).json({
    success: true,
    status: 'REFUND_REQUESTED',
    message: 'Your refund request has been submitted for review.',
    ticket: ticketRecord,
  });
});

// ==========================================
// SUPPORT & COMPLAINTS ROUTES (Aligned with zamdey-backend)
// ==========================================
app.get('/api/support', async (_req, res) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/support');
    if (upstream?.ok) return res.status(upstream.status).json(upstream.json);
  }
  return res.json({
    success: true,
    support_phone: supportSettings.support_phone,
    support_whatsapp: supportSettings.support_whatsapp,
    contacts: {
      phone: supportSettings.support_phone,
      whatsapp: supportSettings.support_whatsapp,
    },
  });
});

const handleUpdateSupportSettings = (req: express.Request, res: express.Response) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  const { support_phone, support_whatsapp } = req.body || {};
  if (support_phone && String(support_phone).trim()) {
    supportSettings.support_phone = String(support_phone).trim();
  }
  if (support_whatsapp && String(support_whatsapp).trim()) {
    supportSettings.support_whatsapp = String(support_whatsapp).replace(/\D/g, '') || supportSettings.support_whatsapp;
  }
  savePersistentStore();
  return res.json({ success: true, ...supportSettings });
};

app.put('/api/support', handleUpdateSupportSettings);
app.patch('/api/support', handleUpdateSupportSettings);
app.put('/api/admin/support', handleUpdateSupportSettings);

app.post('/api/support', async (req, res) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/support', {
      method: 'POST',
      headers: req.headers.authorization ? { Authorization: req.headers.authorization } : {},
      body: JSON.stringify(req.body || {}),
    });
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }

  const user = getAuthUser(req);
  const {
    category = 'General Support',
    subject,
    message,
    name,
    phone,
    email,
    orderId,
    order_id,
    ticket,
  } = req.body || {};

  const cleanSubject = String(subject || category || '').trim();
  const cleanMessage = String(message || '').trim();
  const contactName = String(name || user?.full_name || user?.name || '').trim();
  const contactPhone = String(phone || user?.phone || '').trim();
  const contactEmail = String(email || user?.email || '').trim();
  const linkedOrderId = order_id || orderId || null;

  if (!cleanSubject || cleanSubject.length < 3) {
    return res.status(400).json({ success: false, error: 'Please select or enter a complaint subject.' });
  }
  if (!cleanMessage || cleanMessage.length < 5) {
    return res.status(400).json({
      success: false,
      error: 'Please describe your issue in at least a few words.',
    });
  }
  if (!contactName) {
    return res.status(400).json({ success: false, error: 'Please provide your name.' });
  }
  if (!contactPhone && !contactEmail) {
    return res.status(400).json({
      success: false,
      error: 'Please provide a phone number or email so our team can follow up.',
    });
  }
  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
  }

  const reference = `TKT-${Date.now().toString(36).toUpperCase()}`;
  const ticketRecord = {
    id: reference,
    user_id: user ? user.id : null,
    category: String(category || 'General Support').trim(),
    subject: cleanSubject,
    message: cleanMessage,
    name: contactName,
    phone: contactPhone,
    email: contactEmail,
    order_id: linkedOrderId,
    order_ticket: ticket ? String(ticket) : null,
    status: 'OPEN',
    created_at: new Date().toISOString(),
  };

  supportTicketsList.unshift(ticketRecord);

  notificationsList.unshift({
    id: `notif-sup-${Date.now()}`,
    user_id: user ? user.id : null,
    type: 'SYSTEM_ALERT',
    title: `Support Ticket ${reference} Received`,
    body: `Our support team received "${cleanSubject}" and will reach out shortly.`,
    is_read: false,
    created_at: new Date().toISOString(),
    target_id: reference,
  });

  savePersistentStore();

  return res.status(201).json({
    success: true,
    message: 'Support request submitted.',
    ticket: ticketRecord,
  });
});

app.get('/api/support/tickets', async (req, res) => {
  if (UPSTREAM_BACKEND) {
    if (!hasBearerToken(req)) {
      return res.json({ success: true, tickets: [] });
    }
    const upstream = await fetchUpstream('/support/tickets', {
      headers: { Authorization: req.headers.authorization || '' },
    });
    if (upstream?.ok) return res.status(upstream.status).json(upstream.json);
    return res.status(upstream?.status || 502).json(upstream?.json || { success: false, tickets: [] });
  }

  const user = getAuthUser(req);
  const configuredAdmin = process.env.ZAMDEY_ADMIN_TOKEN;
  const authToken = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const isAdmin = Boolean(configuredAdmin && (authToken === configuredAdmin || req.headers['x-admin-token'] === configuredAdmin));

  if (isAdmin) {
    return res.json({ success: true, tickets: supportTicketsList });
  }
  if (!user) {
    return res.json({ success: true, tickets: [] });
  }
  const userTickets = supportTicketsList.filter((t) => t.user_id === user.id);
  return res.json({ success: true, tickets: userTickets });
});

// ==========================================
// NOTIFICATIONS ROUTES
// ==========================================
app.get('/api/notifications', async (req, res) => {
  const tokenHash = getBearerHash(req);
  if (UPSTREAM_BACKEND && tokenHash) {
    const upstream = await fetchUpstream('/notifications', {
      headers: { Authorization: req.headers.authorization || '' },
    });
    if (upstream?.ok) {
      const upstreamNotifs = Array.isArray(upstream.json?.notifications)
        ? upstream.json.notifications.filter((n: any) => !String(n?.id || '').startsWith('notif-test-'))
        : [];
      const unreadCount = upstreamNotifs.filter((n: any) => !n.is_read).length;
      return res.json({ ...upstream.json, notifications: upstreamNotifs, unreadCount });
    }
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }

  const user = getAuthUser(req);
  const rawOrderIds = typeof req.query.orderIds === 'string' ? req.query.orderIds : '';
  const deviceOrderIds = new Set(
    rawOrderIds
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );

  const relevant = notificationsList.filter((n) => {
    if (String(n.id || '').startsWith('notif-test-')) {
      return false;
    }
    if (UPSTREAM_BACKEND && (n.id === 'notif-1' || n.id === 'notif-2')) {
      return false;
    }
    if (n.auth_hash) {
      return Boolean(tokenHash && n.auth_hash === tokenHash);
    }
    if (n.user_id) {
      return Boolean(user && n.user_id === user.id);
    }
    if (n.guest_order_id) {
      return deviceOrderIds.has(String(n.guest_order_id));
    }
    return true;
  });
  const unreadCount = relevant.filter((n) => !n.is_read).length;
  return res.json({ success: true, notifications: relevant, unreadCount });
});

app.patch('/api/notifications/:id/read', async (req, res) => {
  if (
    UPSTREAM_BACKEND &&
    hasBearerToken(req) &&
    !String(req.params.id).startsWith('notif-test-')
  ) {
    const upstream = await fetchUpstream(`/notifications/${encodeURIComponent(req.params.id)}/read`, {
      method: 'PATCH',
      headers: { Authorization: req.headers.authorization || '' },
    });
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }
  const n = notificationsList.find((item) => item.id === req.params.id);
  if (n) {
    n.is_read = true;
    savePersistentStore();
  }
  return res.json({ success: true });
});

app.post('/api/notifications/push-token', async (req, res) => {
  const user = getAuthUser(req);
  const { token, platform = 'web' } = req.body || {};
  const cleanToken = String(token || '').trim();
  if (!cleanToken) {
    return res.status(400).json({ success: false, error: 'Push token is required.' });
  }

  if (UPSTREAM_BACKEND && hasBearerToken(req)) {
    await fetchUpstream('/notifications/push-token', {
      method: 'POST',
      headers: { Authorization: req.headers.authorization || '' },
      body: JSON.stringify({ token: cleanToken, platform }),
    });
  }

  const existing = pushTokensList.find((p) => p.token === cleanToken);
  if (existing) {
    existing.user_id = user ? user.id : existing.user_id;
    existing.platform = String(platform || 'web');
    existing.updated_at = new Date().toISOString();
  } else {
    pushTokensList.push({
      token: cleanToken,
      user_id: user ? user.id : null,
      platform: String(platform || 'web'),
      updated_at: new Date().toISOString(),
    });
  }
  savePersistentStore();
  return res.json({ success: true, registered: true });
});

app.delete('/api/notifications/push-token', async (req, res) => {
  const { token } = req.body || {};
  const cleanToken = String(token || '').trim();
  if (cleanToken) {
    for (let i = pushTokensList.length - 1; i >= 0; i--) {
      if (pushTokensList[i].token === cleanToken) pushTokensList.splice(i, 1);
    }
    savePersistentStore();
  }
  return res.json({ success: true });
});

app.post('/api/notifications/test', (req, res) => {
  const user = getAuthUser(req);
  const tokenHash = getBearerHash(req);
  const notif = {
    id: `notif-test-${Date.now()}`,
    user_id: user ? user.id : null,
    auth_hash: UPSTREAM_BACKEND && tokenHash ? tokenHash : null,
    type: 'SYSTEM_ALERT',
    title: 'Push Alerts Active',
    body: 'You will now receive instant alerts when your order status or payment updates.',
    is_read: false,
    created_at: new Date().toISOString(),
  };
  notificationsList.unshift(notif);
  savePersistentStore();
  return res.status(201).json({ success: true, notification: notif });
});

app.patch('/api/notifications/read-all', async (req, res) => {
  const tokenHash = getBearerHash(req);
  if (UPSTREAM_BACKEND && tokenHash) {
    const upstream = await fetchUpstream('/notifications/read-all', {
      method: 'PATCH',
      headers: { Authorization: req.headers.authorization || '' },
    });
    for (const n of notificationsList) {
      if (n.auth_hash === tokenHash) n.is_read = true;
    }
    savePersistentStore();
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }
  const user = getAuthUser(req);
  for (const n of notificationsList) {
    if (!n.user_id || (user && n.user_id === user.id)) {
      n.is_read = true;
    }
  }
  savePersistentStore();
  return res.json({ success: true });
});

// ==========================================
// VITE / STATIC SERVING ON PORT 3000
// ==========================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Zamdey server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
