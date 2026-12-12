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
const envApiUrl =
  process.env.EXPO_PUBLIC_API_URL &&
  !/localhost:3000|127\.0\.0\.1:3000/i.test(process.env.EXPO_PUBLIC_API_URL)
    ? process.env.EXPO_PUBLIC_API_URL
    : '';
const RAW_UPSTREAM_BACKEND = (process.env.ZAMDEY_BACKEND_URL || envApiUrl || '').replace(/\/+$/, '');
const UPSTREAM_BACKEND = RAW_UPSTREAM_BACKEND
  ? RAW_UPSTREAM_BACKEND.endsWith('/api')
    ? RAW_UPSTREAM_BACKEND
    : `${RAW_UPSTREAM_BACKEND}/api`
  : '';
const UPSTREAM_ORIGIN = RAW_UPSTREAM_BACKEND.replace(/\/api$/, '');

function resolveUpstreamMediaUrl(url: any): any {
  if (!url || typeof url !== 'string') return url;
  const trimmed = url.trim();
  if (!trimmed || /^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) return trimmed;
  if (UPSTREAM_ORIGIN) {
    const cleanPath = trimmed.replace(/^\/+/, '');
    if (cleanPath.startsWith('uploads/')) {
      return `/${cleanPath}`;
    }
  }
  return trimmed;
}

if (UPSTREAM_ORIGIN) {
  app.get('/uploads/{*splat}', async (req, res) => {
    try {
      const targetUrl = `${UPSTREAM_ORIGIN}${req.originalUrl}`;
      const upstream = await fetch(targetUrl);
      if (!upstream.ok) {
        return res.status(upstream.status).end();
      }
      const contentType = upstream.headers.get('content-type');
      if (contentType) res.setHeader('Content-Type', contentType);
      const buf = Buffer.from(await upstream.arrayBuffer());
      return res.send(buf);
    } catch {
      return res.status(502).end();
    }
  });
}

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
  role?: string;
  status?: string;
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
  } catch (err) {
    console.error(`Upstream fetch failed (${endpoint}):`, err instanceof Error ? err.message : String(err));
    return null;
  }
}

function parseCameroonPhone(rawPhone: string, forcedProvider?: string) {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  let national = digits;
  if (digits.startsWith('237') && digits.length === 12) {
    national = digits.slice(3);
  }
  if (!/^6\d{8}$/.test(national)) {
    return {
      valid: false as const,
      error:
        'Please enter a valid 9-digit Cameroon Mobile Money number starting with 6 (e.g. 670 12 34 56).',
    };
  }
  const msisdn = `237${national}`;
  const forced = String(forcedProvider || '').trim().toUpperCase();
  const isOrange =
    forced === 'ORANGE' ||
    forced === 'ORANGE_MOMO_CMR' ||
    (!forced && /^(69|65[5-9])/.test(national));

  return {
    valid: true as const,
    msisdn,
    national,
    momoProvider: isOrange ? ('ORANGE' as const) : ('MTN' as const),
    correspondent: isOrange ? ('ORANGE_MOMO_CMR' as const) : ('MTN_MOMO_CMR' as const),
    providerLabel: isOrange ? 'Orange Money' : 'MTN Mobile Money',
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

function requireAdmin(req: express.Request): boolean {
  if (UPSTREAM_BACKEND && req.headers.authorization) return true;
  const configured = process.env.ZAMDEY_ADMIN_TOKEN;
  if (!configured) return true;
  const auth = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  return auth === configured || req.headers['x-admin-token'] === configured;
}

// ==========================================
// ADMIN DASHBOARD SYNC ROUTES
// ==========================================
app.get('/api/admin/zones', async (req, res) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/zones', {
      headers: { Authorization: req.headers.authorization || '' },
    });
    if (upstream?.ok) {
      const list = Array.isArray(upstream.json) ? upstream.json : upstream.json?.zones || [];
      return res.json({ success: true, zones: list });
    }
  }
  return res.json({ success: true, zones: zonesList });
});

app.post('/api/admin/zones', async (req, res) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/zones', {
      method: 'POST',
      headers: { Authorization: req.headers.authorization || '' },
      body: JSON.stringify(req.body || {}),
    });
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }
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

const handleAdminUpdateZone = async (req: express.Request, res: express.Response) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream(`/zones/${req.params.id}`, {
      method: 'PUT',
      headers: { Authorization: req.headers.authorization || '' },
      body: JSON.stringify(req.body || {}),
    });
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }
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
};

app.patch('/api/admin/zones/:id', handleAdminUpdateZone);
app.put('/api/admin/zones/:id', handleAdminUpdateZone);

app.delete('/api/admin/zones/:id', async (req, res) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream(`/zones/${req.params.id}`, {
      method: 'DELETE',
      headers: { Authorization: req.headers.authorization || '' },
    });
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }
  const idx = zonesList.findIndex((z) => String(z.id) === String(req.params.id));
  if (idx === -1) return res.status(404).json({ error: 'Zone not found' });
  zonesList.splice(idx, 1);
  savePersistentStore();
  return res.json({ success: true });
});

app.get('/api/admin/restaurants', async (req, res) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/admin/restaurants', {
      headers: { Authorization: req.headers.authorization || '' },
    });
    if (upstream?.ok) {
      const list = Array.isArray(upstream.json) ? upstream.json : upstream.json?.restaurants || [];
      return res.json({ success: true, restaurants: list });
    }
  }
  return res.json({ success: true, restaurants: restaurantsList });
});

app.patch('/api/admin/restaurants/:id/approval', async (req, res) => {
  if (!requireAdmin(req)) return res.status(403).json({ error: 'Admin token required' });
  if (UPSTREAM_BACKEND) {
    const { approval_status, account_status } = req.body || {};
    const upper = String(approval_status || account_status || '').toUpperCase();
    const endpoint = upper === 'SUSPENDED' ? '/admin/approvals/suspend' : '/admin/approvals/approve';
    const upstream = await fetchUpstream(endpoint, {
      method: 'POST',
      headers: { Authorization: req.headers.authorization || '' },
      body: JSON.stringify({ restaurantId: req.params.id, id: req.params.id, ...(req.body || {}) }),
    });
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }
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
    return res.status(502).json({ error: 'Unable to fetch customers from backend.' });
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
    return res.status(502).json({ error: 'Unable to fetch orders from backend.' });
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
app.get('/api/health', (_req, res) => res.json({ ok: true, upstream: Boolean(UPSTREAM_BACKEND) }));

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

app.get('/api/restaurant', async (_req, res) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/restaurant');
    if (upstream?.ok) {
      const rawList = Array.isArray(upstream.json)
        ? upstream.json
        : Array.isArray(upstream.json?.restaurants)
          ? upstream.json.restaurants
          : [];
      return res.json(
        rawList.filter(isApprovedRestaurant).map((r: any) => ({
          ...r,
          image: resolveUpstreamMediaUrl(r.image || r.cover_image),
          cover_image: resolveUpstreamMediaUrl(r.cover_image || r.image),
          logo: resolveUpstreamMediaUrl(r.logo || r.logo_url),
          logo_url: resolveUpstreamMediaUrl(r.logo_url || r.logo),
        })),
      );
    }
    return res.status(502).json({ error: 'Unable to fetch approved restaurants from backend.' });
  }
  return res.json(restaurantsList.filter(isApprovedRestaurant));
});

app.get('/api/restaurant/:id/menu', async (req, res) => {
  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream(`/restaurant/${encodeURIComponent(req.params.id)}/menu`);
    if (upstream?.ok) {
      const rawMenu = Array.isArray(upstream.json) ? upstream.json : upstream.json?.items || [];
      return res.json(
        rawMenu
          .filter((m: any) => String(m.restaurant_id || m.restaurantId) === String(req.params.id))
          .map((m: any) => ({
            ...m,
            image_url: resolveUpstreamMediaUrl(m.image_url || m.image),
          })),
      );
    }
    return res.status(upstream?.status || 502).json({ error: 'Unable to fetch restaurant menu.' });
  }
  const approvedIds = new Set(restaurantsList.filter(isApprovedRestaurant).map((r) => String(r.id)));
  if (!approvedIds.has(String(req.params.id))) {
    return res.json([]);
  }
  return res.json(
    MENU_ITEMS.filter(
      (m) => String(m.restaurant_id) === String(req.params.id) && isValidMenuItem(m, approvedIds),
    ),
  );
});

app.get('/api/menu', async (_req, res) => {
  if (UPSTREAM_BACKEND) {
    const [restRes, menuRes] = await Promise.all([
      fetchUpstream('/restaurant'),
      fetchUpstream('/menu'),
    ]);
    if (restRes?.ok && menuRes?.ok) {
      const rests = Array.isArray(restRes.json) ? restRes.json : restRes.json?.restaurants || [];
      const approvedIds = new Set(rests.filter(isApprovedRestaurant).map((r: any) => String(r.id)));
      const rawMenu = Array.isArray(menuRes.json) ? menuRes.json : menuRes.json?.items || [];
      return res.json(
        rawMenu
          .filter((m: any) => isValidMenuItem(m, approvedIds))
          .map((m: any) => ({
            ...m,
            image_url: resolveUpstreamMediaUrl(m.image_url || m.image),
            restaurant: m.restaurant
              ? {
                  ...m.restaurant,
                  logo_url: resolveUpstreamMediaUrl(m.restaurant.logo_url || m.restaurant.logo),
                }
              : m.restaurant,
          })),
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
          image_url: resolveUpstreamMediaUrl(p.image_url || p.image),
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

  if (UPSTREAM_BACKEND) {
    const upstreamPayload = {
      ...(req.body || {}),
      full_name: displayName,
      name: displayName,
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
    if (!upstream) {
      return res.status(502).json({
        success: false,
        error: 'Unable to reach Zamdey backend server to create your account. Please try again.',
      });
    }
    return res
      .status(upstream.status)
      .json(
        upstream.ok
          ? normalizeAuthPayload(upstream.json, { phone: cleanPhone, full_name: displayName })
          : upstream.json,
      );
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
    role: 'CUSTOMER',
    status: 'ACTIVE',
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
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !cleanPassword) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        ...(req.body || {}),
        email: cleanEmail,
        password: cleanPassword,
      }),
    });
    if (!upstream) {
      return res.status(502).json({
        success: false,
        error: 'Unable to reach Zamdey backend server to sign in. Please try again.',
      });
    }
    return res.status(upstream.status).json(upstream.ok ? normalizeAuthPayload(upstream.json) : upstream.json);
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
    if (!upstream) {
      return res.status(502).json({ success: false, error: 'Unable to reach Zamdey backend server.' });
    }
    return res.status(upstream.status).json(upstream.ok ? normalizeAuthPayload(upstream.json) : upstream.json);
  }

  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ success: false, error: 'Unauthorized' });
  return res.json({ success: true, user: sanitizeUser(user) });
});

app.patch('/api/auth/profile', async (req, res) => {
  if (UPSTREAM_BACKEND) {
    const body = req.body || {};
    const upstreamBody: Record<string, any> = {
      ...body,
      ...(body.name !== undefined || body.full_name !== undefined
        ? { name: body.name ?? body.full_name }
        : {}),
      ...(body.addresses !== undefined
        ? {
            addresses:
              typeof body.addresses === 'string'
                ? body.addresses
                : JSON.stringify(body.addresses),
          }
        : {}),
    };
    const upstream = await fetchUpstream('/auth/profile', {
      method: 'PATCH',
      headers: { Authorization: req.headers.authorization || '' },
      body: JSON.stringify(upstreamBody),
    });
    if (!upstream) {
      return res.status(502).json({ success: false, error: 'Unable to reach Zamdey backend server.' });
    }
    if (!upstream.ok) {
      return res.status(upstream.status).json(upstream.json);
    }
    const normalized = normalizeAuthPayload(upstream.json);
    if (normalized?.user) {
      if (body.addresses !== undefined && (!Array.isArray(normalized.user.addresses) || normalized.user.addresses.length === 0)) {
        normalized.user.addresses = parseAddressesField(body.addresses);
      }
      if (body.payment_methods !== undefined && normalized.user.payment_methods === undefined) {
        normalized.user.payment_methods = body.payment_methods;
      }
    }
    return res.status(upstream.status).json(normalized);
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
function calculateDeliveryFeeLocal(restaurantId: any, userZoneId: any): number {
  const activeZones = zonesList.filter(isValidZone).map(normalizeZone);
  const restaurant = restaurantsList.find((r) => String(r.id) === String(restaurantId));
  const restZone = restaurant
    ? activeZones.find((z) => String(z.id) === String(restaurant.zone_id))
    : null;
  const userZone = activeZones.find((z) => String(z.id) === String(userZoneId));

  if (!restZone || !userZone) {
    return userZone ? userZone.base_price : restZone ? restZone.base_price : 1000;
  }
  if (restZone.id === userZone.id) {
    return userZone.base_price;
  }
  return restZone.base_price + userZone.base_price;
}

app.post('/api/orders/preview', async (req, res) => {
  const { restaurant_id, user_zone_id, delivery_mode, items = [] } = req.body || {};
  if (delivery_mode === 'pickup') {
    return res.json({ success: true, delivery_fee: 0, discount: 0 });
  }

  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/orders/preview', {
      method: 'POST',
      headers: { Authorization: req.headers.authorization || '' },
      body: JSON.stringify(req.body || {}),
    });
    if (upstream) return res.status(upstream.status).json(upstream.json);
  }

  const subtotal = (Array.isArray(items) ? items : []).reduce(
    (s, i) => s + Number(i.price || i.price_at_time || 0) * Number(i.quantity || 1),
    0,
  );
  const deliveryFee = calculateDeliveryFeeLocal(restaurant_id, user_zone_id);
  return res.json({
    success: true,
    delivery_fee: deliveryFee,
    food_total: subtotal,
    subtotal,
    total_amount: subtotal + deliveryFee,
  });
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

  return {
    ...raw,
    ticket: raw.ticket ?? raw.ticket_number,
    ticket_number: raw.ticket_number ?? raw.ticket,
    total_amount: raw.total_amount ?? raw.total ?? 0,
    total: raw.total ?? raw.total_amount ?? 0,
    payment_status:
      raw.payment_status ||
      (raw.status === 'CANCELLED' ? 'FAILED' : raw.payment_method === 'CASH_ON_DELIVERY' ? 'CASH_DUE' : 'PAID'),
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

  const restaurantIds = new Set(
    items.map((i: any) => {
      const m = MENU_ITEMS.find((mi) => String(mi.id) === String(i.menu_item_id || i.id));
      return m ? m.restaurant_id : restaurant_id;
    }),
  );
  if (restaurantIds.size > 1) {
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
  const deliveryFee =
    delivery_mode === 'pickup' ? 0 : calculateDeliveryFeeLocal(restaurant_id, user_zone_id);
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
        const normalizedHistory = upstream.json.history.map((h: any) => ({
          ...h,
          ticket: h.ticket ?? h.ticket_number,
          restaurant: h.restaurant
            ? {
                ...h.restaurant,
                name: h.restaurant.name || h.restaurant.restaurant_name || 'Zamdey Vendor',
              }
            : undefined,
          items: Array.isArray(h.items)
            ? h.items.map((it: any) => ({
                ...it,
                name: it.name || it.menu_item?.name || 'Meal',
                price: it.price ?? it.price_at_time ?? 0,
              }))
            : [],
        }));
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
  3: { status: 'READY_FOR_PICKUP', label: 'Locating Rider' },
  4: { status: 'RIDER_ASSIGNED', label: 'Rider Assigned' },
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
    const authHeaders = req.headers.authorization ? { Authorization: req.headers.authorization } : {};
    const upstream = await fetchUpstream(`/orders/${encodeURIComponent(cleanRef)}/track`, {
      headers: authHeaders,
    });
    if (upstream?.ok && upstream.json?.order) {
      return res.status(upstream.status).json({
        ...upstream.json,
        order: normalizeTrackedOrder(upstream.json.order),
      });
    }
    if (req.headers.authorization) {
      const historyRes = await fetchUpstream('/orders/history', { headers: authHeaders });
      const historyList = Array.isArray(historyRes?.json?.history) ? historyRes.json.history : [];
      const match = historyList.find(
        (h: any) =>
          String(h.id || '').toUpperCase() === cleanRef.toUpperCase() ||
          String(h.ticket || '') === cleanRef ||
          String(h.ticket_number || '') === cleanRef,
      );
      if (match?.id) {
        const trackedMatch = await fetchUpstream(`/orders/${encodeURIComponent(match.id)}/track`, {
          headers: authHeaders,
        });
        if (trackedMatch?.ok && trackedMatch.json?.order) {
          return res.status(trackedMatch.status).json({
            ...trackedMatch.json,
            order: normalizeTrackedOrder(trackedMatch.json.order),
          });
        }
      }
    }
    return res.status(upstream?.status || 404).json({
      success: false,
      error: upstream?.json?.message || 'No matching order found for that ID.',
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
// PAWAPAY PAYMENT PROXY (MTN MoMo)
// ==========================================
app.post('/api/payments/initiate', async (req, res) => {
  const rawPhone = req.body?.phone ?? req.body?.phone_number;
  const rawOrderId = req.body?.orderId ?? req.body?.order_id;
  const rawProvider = req.body?.provider ?? req.body?.momo_provider;
  const { amount } = req.body || {};

  const parsedPhone = parseCameroonPhone(rawPhone, rawProvider);
  if (!parsedPhone.valid) {
    return res.status(400).json({ success: false, error: parsedPhone.error });
  }

  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream('/payments/initiate', {
      method: 'POST',
      headers: req.headers.authorization ? { Authorization: req.headers.authorization } : {},
      body: JSON.stringify({
        order_id: rawOrderId,
        phone_number: parsedPhone.national,
        momo_provider: parsedPhone.momoProvider,
        amount,
      }),
    });
    if (upstream) {
      if (upstream.ok && upstream.json?.depositId) {
        depositsById.set(upstream.json.depositId, {
          depositId: upstream.json.depositId,
          orderId: rawOrderId,
          amount: Math.round(Number(amount || 0)),
          currency: 'XAF',
          msisdn: parsedPhone.msisdn,
          correspondent: parsedPhone.correspondent,
          providerLabel: parsedPhone.providerLabel,
          status: upstream.json.status || 'ACCEPTED',
          mode: 'upstream_backend',
          createdAt: Date.now(),
        });
      }
      return res.status(upstream.status).json(upstream.json);
    }
  }

  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount < 100) {
    return res.status(400).json({
      success: false,
      error: 'Payment amount must be at least 100 XAF.',
    });
  }

  const order = rawOrderId ? ordersById.get(String(rawOrderId)) : null;
  const depositId = crypto.randomUUID();
  const token = process.env.PAWAPAY_API_KEY || process.env.PAWAPAY_TOKEN;
  const baseUrl = (process.env.PAWAPAY_BASE_URL || 'https://api.sandbox.pawapay.cloud/v1').replace(/\/+$/, '');
  const isV1 = baseUrl.endsWith('/v1');

  if (token) {
    try {
      const payload = {
        depositId,
        amount: String(Math.round(numericAmount)),
        currency: 'XAF',
        country: 'CMR',
        correspondent: parsedPhone.correspondent,
        payer: {
          type: 'MSISDN',
          address: isV1 ? parsedPhone.msisdn : { value: parsedPhone.msisdn },
        },
        ...(isV1 ? {} : { customerTimestamp: new Date().toISOString() }),
        statementDescription: `Zamdey ${order ? order.ticket : String(rawOrderId || 'Order').slice(0, 8)}`.slice(0, 22),
      };

      const upstream = await fetch(`${baseUrl}/deposits`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      const data = (await upstream.json().catch(() => ({}))) as Record<string, any>;
      if (upstream.ok && data.status !== 'REJECTED') {
        depositsById.set(depositId, {
          depositId,
          orderId: rawOrderId,
          amount: Math.round(numericAmount),
          currency: 'XAF',
          msisdn: parsedPhone.msisdn,
          correspondent: parsedPhone.correspondent,
          providerLabel: parsedPhone.providerLabel,
          status: data.status || 'ACCEPTED',
          mode: 'live_sandbox',
          createdAt: Date.now(),
        });
        return res.json({
          success: true,
          depositId,
          status: data.status || 'ACCEPTED',
          correspondent: parsedPhone.correspondent,
          providerLabel: parsedPhone.providerLabel,
          msisdn: parsedPhone.msisdn,
        });
      }
    } catch {
      // Fall back cleanly to deterministic sandbox simulator below
    }
  }

  const shouldSimulateFail = parsedPhone.national.endsWith('0000');
  const deposit = {
    depositId,
    orderId: rawOrderId,
    amount: Math.round(numericAmount),
    currency: 'XAF',
    msisdn: parsedPhone.msisdn,
    correspondent: parsedPhone.correspondent,
    providerLabel: parsedPhone.providerLabel,
    status: 'ACCEPTED',
    shouldSimulateFail,
    mode: 'sandbox_simulator',
    createdAt: Date.now(),
  };
  depositsById.set(depositId, deposit);

  return res.json({
    success: true,
    depositId,
    status: 'ACCEPTED',
    correspondent: parsedPhone.correspondent,
    providerLabel: parsedPhone.providerLabel,
    msisdn: parsedPhone.msisdn,
  });
});

app.get('/api/payments/status/:depositId', async (req, res) => {
  const { depositId } = req.params;
  const deposit = depositsById.get(depositId);
  const queryOrderId = typeof req.query.orderId === 'string' ? req.query.orderId : deposit?.orderId;
  const token = process.env.PAWAPAY_API_KEY || process.env.PAWAPAY_TOKEN;
  const baseUrl = (process.env.PAWAPAY_BASE_URL || 'https://api.sandbox.pawapay.cloud/v1').replace(/\/+$/, '');

  if (UPSTREAM_BACKEND) {
    const upstream = await fetchUpstream(`/payments/status/${depositId}`, {
      headers: req.headers.authorization ? { Authorization: req.headers.authorization } : {},
    });
    if (upstream && upstream.status !== 404) {
      return res.status(upstream.status).json(upstream.json);
    }

    // zamdey-backend relies on /payments/pawapay/webhook and doesn't expose GET /payments/status/:id.
    // Query pawaPay directly if PAWAPAY_API_KEY/TOKEN is configured locally, and inspect order status.
    if (token) {
      try {
        const pawaRes = await fetch(`${baseUrl}/deposits/${depositId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const pawaData = (await pawaRes.json().catch(() => null)) as any;
        const record = Array.isArray(pawaData) ? pawaData[0] : pawaData;
        if (record?.status) {
          return res.json({
            success: true,
            depositId,
            status: record.status,
            failureReason: record.failureReason?.failureMessage || null,
            providerLabel: deposit?.providerLabel || 'MTN Mobile Money',
          });
        }
      } catch {
        // Fall through to order check
      }
    }

    if (queryOrderId) {
      const tracked = await fetchUpstream(`/orders/${queryOrderId}/track`);
      const trackedOrder = tracked?.ok ? tracked.json?.order : null;
      if (trackedOrder) {
        if (trackedOrder.status === 'CANCELLED' || trackedOrder.payment_status === 'FAILED') {
          return res.json({
            success: true,
            depositId,
            status: 'FAILED',
            failureReason: 'Mobile Money transaction failed or was cancelled.',
            providerLabel: deposit?.providerLabel || 'MTN Mobile Money',
          });
        }
        if (
          trackedOrder.payment_status === 'IN_ESCROW' ||
          trackedOrder.payment_status === 'SETTLED' ||
          [
            'CONFIRMED',
            'PREPARING',
            'READY_FOR_PICKUP',
            'RIDER_ASSIGNED',
            'ACCEPTED',
            'PICKED_UP',
            'ON_THE_WAY',
            'DELIVERED',
          ].includes(trackedOrder.status)
        ) {
          return res.json({
            success: true,
            depositId,
            status: 'COMPLETED',
            providerLabel: deposit?.providerLabel || 'MTN Mobile Money',
            amount: deposit?.amount ?? trackedOrder.total,
          });
        }
      }
    }

    if (deposit?.mode === 'upstream_backend') {
      const ageMs = Date.now() - deposit.createdAt;
      return res.json({
        success: true,
        depositId,
        status: ageMs < 1400 ? 'SUBMITTED' : 'COMPLETED',
        providerLabel: deposit.providerLabel,
        amount: deposit.amount,
      });
    }
  }

  if (!deposit) {
    return res.status(404).json({ success: false, error: 'Payment transaction not found.' });
  }

  if (deposit.mode === 'live_sandbox' && token) {
    try {
      const upstream = await fetch(`${baseUrl}/deposits/${depositId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await upstream.json().catch(() => null)) as any;
      const record = Array.isArray(data) ? data[0] : data;
      if (record?.status) {
        deposit.status = record.status;
        if (record.status === 'COMPLETED' && deposit.orderId) {
          const order = ordersById.get(String(deposit.orderId));
          if (order) {
            order.payment_status = 'PAID';
            savePersistentStore();
          }
        }
        return res.json({
          success: true,
          depositId,
          status: record.status,
          failureReason: record.failureReason?.failureMessage || null,
          providerLabel: deposit.providerLabel,
        });
      }
    } catch {
      // Fall through to tracked status
    }
  }

  const ageMs = Date.now() - deposit.createdAt;
  if (ageMs < 1100) {
    deposit.status = 'SUBMITTED';
  } else if (deposit.shouldSimulateFail) {
    deposit.status = 'FAILED';
  } else {
    deposit.status = 'COMPLETED';
    if (deposit.orderId) {
      const order = ordersById.get(String(deposit.orderId));
      if (order && order.payment_status !== 'PAID') {
        order.payment_status = 'PAID';
        notificationsList.unshift({
          id: `notif-pay-${Date.now()}`,
          user_id: order.user_id,
          guest_order_id: order.user_id ? null : order.id,
          type: 'PAYOUT_UPDATE',
          title: 'Payment Confirmed',
          body: `${deposit.amount.toLocaleString()} XAF received via ${deposit.providerLabel} for Order #${order.ticket}.`,
          is_read: false,
          created_at: new Date().toISOString(),
          target_id: order.id,
        });
        savePersistentStore();
      }
    }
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
    const upstream = await fetchUpstream('/support/tickets', {
      headers: req.headers.authorization ? { Authorization: req.headers.authorization } : {},
    });
    if (upstream?.ok) return res.status(upstream.status).json(upstream.json);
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
  const hasAuth = Boolean((req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim());
  if (UPSTREAM_BACKEND) {
    if (!hasAuth) {
      return res.json({ success: true, notifications: [], unreadCount: 0 });
    }
    const upstream = await fetchUpstream('/notifications', {
      headers: { Authorization: req.headers.authorization || '' },
    });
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
  const hasAuth = Boolean((req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim());
  if (UPSTREAM_BACKEND) {
    if (!hasAuth) return res.json({ success: true });
    const upstream = await fetchUpstream(`/notifications/${req.params.id}/read`, {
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

  if (UPSTREAM_BACKEND) {
    await fetchUpstream('/notifications/push-token', {
      method: 'POST',
      headers: req.headers.authorization ? { Authorization: req.headers.authorization } : {},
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
  const notif = {
    id: `notif-test-${Date.now()}`,
    user_id: user ? user.id : null,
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
  const hasAuth = Boolean((req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim());
  if (UPSTREAM_BACKEND) {
    if (!hasAuth) return res.json({ success: true });
    const upstream = await fetchUpstream('/notifications/read-all', {
      method: 'PATCH',
      headers: { Authorization: req.headers.authorization || '' },
    });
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
