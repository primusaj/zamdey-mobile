import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const ENV_API_URL =
  typeof process !== 'undefined' && process?.env?.EXPO_PUBLIC_API_URL
    ? process.env.EXPO_PUBLIC_API_URL
    : '';

const DEFAULT_BACKEND_ORIGIN = 'https://zamdey.com';
const DEFAULT_API_URL = `${DEFAULT_BACKEND_ORIGIN}/api`;

const webHostname =
  Platform.OS === 'web' && typeof window !== 'undefined' && window.location
    ? String(window.location.hostname || '').toLowerCase()
    : '';
const webPort =
  Platform.OS === 'web' && typeof window !== 'undefined' && window.location
    ? String(window.location.port || '')
    : '';

// Only use same-origin /api when running on the local Vite+Express proxy (port 3000)
// or on Cloudflare-hosted zamdey.com domains (where the Worker proxies /api/*).
// Everywhere else (AI Studio ais-dev/ais-pre *.run.app, Expo Web on :8081, native apps),
// talk directly to https://zamdey.com/api (proxied cleanly via Cloudflare Worker, avoiding
// mobile ISP timeouts/SSL failures seen on api.zamdey.com).
const isLocalDevProxy =
  Platform.OS === 'web' &&
  (webHostname === 'localhost' || webHostname === '127.0.0.1') &&
  webPort === '3000';
const isCloudflareProxyHost =
  Platform.OS === 'web' &&
  Boolean(webHostname) &&
  webHostname !== 'api.zamdey.com' &&
  (webHostname === 'zamdey.com' ||
    webHostname === 'www.zamdey.com' ||
    webHostname.endsWith('.zamdey.com') ||
    webHostname.endsWith('.pages.dev') ||
    webHostname.endsWith('.workers.dev'));
const useSameOriginApiProxy = !ENV_API_URL && (isLocalDevProxy || isCloudflareProxyHost);
const useSameOriginUploadsProxy = isLocalDevProxy;

const RAW_CONFIGURED_URL =
  ENV_API_URL || (useSameOriginApiProxy ? '/api' : DEFAULT_API_URL);

const BASE_URL = String(RAW_CONFIGURED_URL).replace(/\/+$/, '');

const FALLBACK_API_BASES =
  useSameOriginApiProxy || ENV_API_URL
    ? [BASE_URL]
    : Array.from(
        new Set([
          BASE_URL,
          'https://api.zamdey.com/api',
          'https://zamdey-backend-1.onrender.com/api',
        ]),
      );

const MEDIA_SERVING_BASES = new Set([
  'https://zamdey.com/api',
  'https://api.zamdey.com/api',
  'https://zamdey-backend-1.onrender.com/api',
]);

let activeBaseUrl = BASE_URL;

const ORIGIN_URL = useSameOriginUploadsProxy
  ? ''
  : (ENV_API_URL ? BASE_URL : DEFAULT_API_URL).replace(/\/api\/?$/, '');

let activeMediaOrigin = ORIGIN_URL;
let lastApiError = null;

export const getLastApiError = () => lastApiError;

const getErrorMessage = (error) => String(error?.message || error || '');

const isPreConnectTransportError = (error) => {
  const msg = getErrorMessage(error).toLowerCase();
  return (
    msg.includes('ssl') ||
    msg.includes('tls') ||
    msg.includes('certificate') ||
    msg.includes('certpath') ||
    msg.includes('handshake') ||
    msg.includes('secure connection') ||
    msg.includes('trust anchor') ||
    msg.includes('could not resolve') ||
    msg.includes('unable to resolve') ||
    msg.includes('enotfound') ||
    msg.includes('econnrefused') ||
    msg.includes('host unreachable')
  );
};

const isRetryableTransportError = (error, method = 'GET') => {
  if (isPreConnectTransportError(error)) return true;
  const upperMethod = String(method || 'GET').toUpperCase();
  if (upperMethod !== 'GET' && upperMethod !== 'HEAD') return false;
  const msg = getErrorMessage(error).toLowerCase();
  return (
    msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('fetch failed') ||
    msg.includes('econnreset') ||
    msg.includes('timed out') ||
    msg.includes('timeout')
  );
};

const rememberWorkingBase = (base) => {
  activeBaseUrl = base;
  if (!useSameOriginUploadsProxy && MEDIA_SERVING_BASES.has(base)) {
    activeMediaOrigin = base.replace(/\/api\/?$/, '');
  }
};

export const fetchWithApiFallback = async (path, options = {}) => {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const method = String(options?.method || 'GET').toUpperCase();
  const isSafeRead = method === 'GET' || method === 'HEAD';
  const candidates =
    FALLBACK_API_BASES.length <= 1
      ? [BASE_URL]
      : [activeBaseUrl, ...FALLBACK_API_BASES.filter((b) => b !== activeBaseUrl)];

  let lastError = null;
  let lastBadResponse = null;

  for (let i = 0; i < candidates.length; i += 1) {
    const candidate = candidates[i];
    const url = `${candidate}${cleanPath}`;
    const hasCallerSignal = Boolean(options?.signal);
    const controller =
      !hasCallerSignal && typeof AbortController !== 'undefined'
        ? new AbortController()
        : null;
    const timeoutMs = i < candidates.length - 1 && isSafeRead ? 10000 : 25000;
    const timeoutId = controller
      ? setTimeout(() => {
          try {
            controller.abort();
          } catch {
            // ignore
          }
        }, timeoutMs)
      : null;

    try {
      const response = await fetch(
        url,
        controller ? { ...options, signal: controller.signal } : options,
      );
      if (timeoutId) clearTimeout(timeoutId);

      const contentType = String(response.headers?.get?.('content-type') || '').toLowerCase();
      const isUnexpectedHtml = isSafeRead && contentType.includes('text/html');
      const shouldRetryResponse =
        i < candidates.length - 1 &&
        isSafeRead &&
        (response.status >= 500 || isUnexpectedHtml);

      if (shouldRetryResponse) {
        lastBadResponse = response;
        console.warn(
          `[Zamdey API] ${method} ${url} returned HTTP ${response.status} (${contentType || 'no content-type'}); trying fallback...`,
        );
        continue;
      }

      lastApiError = null;
      if (candidate !== activeBaseUrl) {
        rememberWorkingBase(candidate);
        console.warn(`[Zamdey API] Switched active backend to ${candidate}`);
      }
      return response;
    } catch (err) {
      if (timeoutId) clearTimeout(timeoutId);
      const isAbort = err?.name === 'AbortError';
      const normalizedErr = isAbort ? new Error('Request timed out.') : err;
      lastError = normalizedErr;
      const canRetry =
        i < candidates.length - 1 &&
        (isAbort ? isSafeRead : isRetryableTransportError(normalizedErr, method));
      if (!canRetry) {
        lastApiError = getErrorMessage(normalizedErr);
        throw normalizedErr;
      }
      console.warn(
        `[Zamdey API] ${method} ${url} failed (${getErrorMessage(normalizedErr)}); trying fallback...`,
      );
    }
  }

  if (lastBadResponse) {
    lastApiError = `Server returned HTTP ${lastBadResponse.status}`;
    return lastBadResponse;
  }

  const finalErr = lastError || new Error('Connection failed.');
  lastApiError = getErrorMessage(finalErr);
  throw finalErr;
};

const apiFetch = fetchWithApiFallback;

const MEDIA_MIRROR_ORIGINS = [
  'https://zamdey.com',
  'https://api.zamdey.com',
  'https://zamdey-backend-1.onrender.com',
];

export const getMediaFallbackUrls = (url) => {
  if (!url || typeof url !== 'string') return [];
  const trimmed = url.trim();
  const fallbacks = [];

  if (trimmed.startsWith('/uploads/')) {
    for (const origin of MEDIA_MIRROR_ORIGINS) {
      fallbacks.push(`${origin}${trimmed}`);
    }
    return fallbacks;
  }

  const matchedOrigin = MEDIA_MIRROR_ORIGINS.find((origin) =>
    trimmed.startsWith(`${origin}/uploads/`),
  );
  if (!matchedOrigin) return [];
  const relPath = trimmed.slice(matchedOrigin.length);

  for (const origin of MEDIA_MIRROR_ORIGINS) {
    if (origin !== matchedOrigin) {
      fallbacks.push(`${origin}${relPath}`);
    }
  }

  if (
    Platform.OS === 'web' &&
    webHostname &&
    (isLocalDevProxy || webHostname.endsWith('.run.app') || webHostname.endsWith('.googleusercontent.com'))
  ) {
    fallbacks.push(relPath);
  }

  return fallbacks;
};

export const getMediaFallbackUrl = (url) => {
  const list = getMediaFallbackUrls(url);
  return list.length > 0 ? list[0] : null;
};

export const normalizeMediaUrl = (url, fallback = null) => {
  if (!url || typeof url !== 'string') return fallback;
  const trimmed = url.trim().replace(/\\/g, '/');
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return fallback;

  if (trimmed.startsWith('data:')) {
    return trimmed;
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    const httpsUrl = trimmed.startsWith('http://api.zamdey.com')
      ? `https://${trimmed.slice('http://'.length)}`
      : trimmed;
    if (useSameOriginUploadsProxy) {
      const webPrefixes = [
        'https://api.zamdey.com/api/uploads/',
        'https://api.zamdey.com/uploads/',
        'https://zamdey.com/api/uploads/',
        'https://zamdey.com/uploads/',
        'https://zamdey-backend-1.onrender.com/api/uploads/',
        'https://zamdey-backend-1.onrender.com/uploads/',
      ];
      for (const prefix of webPrefixes) {
        if (httpsUrl.startsWith(prefix)) {
          const rest = httpsUrl.slice(prefix.length);
          return `/uploads/${rest}`;
        }
      }
    }
    if (!useSameOriginUploadsProxy && activeMediaOrigin) {
      for (const mirrorOrigin of MEDIA_MIRROR_ORIGINS) {
        if (mirrorOrigin === activeMediaOrigin) continue;
        if (httpsUrl.startsWith(`${mirrorOrigin}/uploads/`)) {
          return `${activeMediaOrigin}${httpsUrl.slice(mirrorOrigin.length)}`;
        }
        if (httpsUrl.startsWith(`${mirrorOrigin}/api/uploads/`)) {
          return `${activeMediaOrigin}/uploads/${httpsUrl.slice(`${mirrorOrigin}/api/uploads/`.length)}`;
        }
      }
    }
    return httpsUrl;
  }

  let cleanPath = trimmed.replace(/^\/+/, '');
  if (cleanPath.startsWith('public/uploads/')) {
    cleanPath = cleanPath.slice('public/'.length);
  }
  if (cleanPath.startsWith('api/uploads/')) {
    cleanPath = cleanPath.slice('api/'.length);
  }

  const normalizedPath = `/${cleanPath}`;
  return useSameOriginUploadsProxy
    ? normalizedPath
    : `${activeMediaOrigin || DEFAULT_BACKEND_ORIGIN}${normalizedPath}`;
};

export const pickMediaUrl = (record, keys = [], fallback = null) => {
  if (!record || typeof record !== 'object') return fallback;
  for (const key of keys) {
    const candidate = record[key];
    const resolved = normalizeMediaUrl(candidate, null);
    if (resolved) return resolved;
  }
  return fallback;
};

const handleNetworkError = (error) => {
  const msg = getErrorMessage(error);
  const lower = msg.toLowerCase();
  if (
    lower.includes('ssl') ||
    lower.includes('tls') ||
    lower.includes('certificate') ||
    lower.includes('secure connection') ||
    lower.includes('handshake')
  ) {
    throw new Error(
      'Secure connection (SSL) failed. Check your device date/time, VPN, or try switching networks (Wi-Fi / mobile data).',
    );
  }
  if (msg.includes('Network request failed') || lower.includes('failed to fetch')) {
    throw new Error('Connection failed. Please check your internet connection.');
  }
  throw error;
};

const parseAddressesField = (raw) => {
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
};

export const isApprovedRestaurant = (r) => {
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
};

export const testConnection = async () => {
  try {
    const response = await apiFetch('/health');
    if (response.ok) return true;
    if (response.status === 404) {
      const fallback = await apiFetch('/zones');
      return fallback.ok;
    }
    return false;
  } catch {
    return false;
  }
};

export const getRestaurants = async (explicitZoneId) => {
  try {
    const userZoneId = explicitZoneId
      ? String(explicitZoneId)
      : await resolveUserZoneId(null);
    const endpoint = userZoneId
      ? `/restaurant?user_zone_id=${encodeURIComponent(userZoneId)}`
      : '/restaurant';
    const response = await apiFetch(endpoint);
    if (!response.ok) {
      lastApiError = `Server returned HTTP ${response.status} for restaurants.`;
      console.warn(`[Zamdey API] GET ${activeBaseUrl}${endpoint} returned HTTP ${response.status}`);
      return [];
    }
    const json = await response.json();
    const list = Array.isArray(json)
      ? json
      : Array.isArray(json?.restaurants)
        ? json.restaurants
        : Array.isArray(json?.data)
          ? json.data
          : [];
    return list.filter(isApprovedRestaurant);
  } catch (err) {
    lastApiError = getErrorMessage(err);
    console.warn(`[Zamdey API] GET ${activeBaseUrl}/restaurant failed:`, err?.message || err);
    return [];
  }
};

export const getMenu = async () => {
  try {
    const response = await apiFetch('/menu');
    if (!response.ok) {
      lastApiError = `Server returned HTTP ${response.status} for menu.`;
      console.warn(`[Zamdey API] GET ${activeBaseUrl}/menu returned HTTP ${response.status}`);
      return [];
    }
    const json = await response.json();
    const list = Array.isArray(json)
      ? json
      : Array.isArray(json?.items)
        ? json.items
        : Array.isArray(json?.menu)
          ? json.menu
          : Array.isArray(json?.data)
            ? json.data
            : [];
    return list.filter(
      (m) =>
        m &&
        (m.id || m.menu_item_id) &&
        String(m.name || '').trim() &&
        Number(m.price) > 0 &&
        (m.restaurant_id || m.restaurantId),
    );
  } catch (err) {
    lastApiError = getErrorMessage(err);
    console.warn(`[Zamdey API] GET ${activeBaseUrl}/menu failed:`, err?.message || err);
    return [];
  }
};

export const getZones = async () => {
  try {
    const response = await apiFetch('/zones');
    if (!response.ok) {
      lastApiError = `Server returned HTTP ${response.status} for delivery zones.`;
      console.warn(`[Zamdey API] GET ${activeBaseUrl}/zones returned HTTP ${response.status}`);
      return [];
    }
    const json = await response.json();
    const list = Array.isArray(json) ? json : Array.isArray(json?.zones) ? json.zones : [];
    return list
      .filter(
        (z) =>
          z &&
          (z.id || z.zone_id) &&
          String(z.name || z.zone_name || '').trim() &&
          z.is_active !== false &&
          z.is_active !== 0,
      )
      .map((z) => {
        const rawPrice = z.base_price ?? z.delivery_fee;
        const fee =
          rawPrice !== undefined && rawPrice !== null && Number.isFinite(Number(rawPrice))
            ? Number(rawPrice)
            : 1000;
        return {
          id: String(z.id ?? z.zone_id),
          name: String(z.name || z.zone_name).trim(),
          base_price: fee,
          delivery_fee: fee,
          is_active: true,
        };
      });
  } catch (err) {
    console.warn(`[Zamdey API] GET ${activeBaseUrl}/zones failed:`, err?.message || err);
    return [];
  }
};

export const getHomeContent = async () => {
  try {
    const response = await apiFetch('/content/home');
    if (!response.ok) {
      console.warn(`[Zamdey API] GET ${activeBaseUrl}/content/home returned HTTP ${response.status}`);
      return { success: false, categories: [], promotions: [] };
    }
    const json = await response.json();
    return {
      success: Boolean(json?.success),
      categories: Array.isArray(json?.categories)
        ? json.categories.filter((c) => c && c.id && c.name)
        : [],
      promotions: Array.isArray(json?.promotions)
        ? json.promotions.filter((p) => p && p.id && p.title)
        : [],
    };
  } catch (err) {
    console.warn(`[Zamdey API] GET ${activeBaseUrl}/content/home failed:`, err?.message || err);
    return { success: false, categories: [], promotions: [] };
  }
};

const GUEST_ORDERS_KEY = 'guest_order_ids';

export const getGuestOrderRecords = async () => {
  try {
    const raw = await AsyncStorage.getItem(GUEST_ORDERS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((r) => r && r.orderId) : [];
  } catch {
    return [];
  }
};

export const saveGuestOrderRecord = async (orderId, meta = {}) => {
  if (!orderId) return;
  try {
    const existing = await getGuestOrderRecords();
    const idStr = String(orderId);
    const filtered = existing.filter((r) => String(r.orderId) !== idStr);
    const next = [
      {
        orderId: idStr,
        ticket: meta.ticket || null,
        restaurantName: meta.restaurantName || 'Zamdey Vendor',
        totalAmount: meta.totalAmount || 0,
        created_at: meta.created_at || new Date().toISOString(),
      },
      ...filtered,
    ].slice(0, 25);
    await AsyncStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
};

export const linkAllGuestOrdersToUser = async (userId) => {
  if (!userId) return;
  try {
    const activeId = await AsyncStorage.getItem('activeOrderId');
    const records = await getGuestOrderRecords();
    const uniqueIds = Array.from(
      new Set([
        ...(activeId ? [String(activeId)] : []),
        ...records.map((r) => String(r.orderId)),
      ]),
    );
    await Promise.all(uniqueIds.map((id) => linkOrderToUser(id, userId)));
  } catch {
    // ignore
  }
};

const resolveUserZoneId = async (explicitZoneId) => {
  try {
    const [locData, zones] = await Promise.all([
      AsyncStorage.getItem('userLocation').catch(() => null),
      getZones(),
    ]);
    let savedId = null;
    if (locData) {
      try {
        savedId = JSON.parse(locData)?.zone_id || null;
      } catch {
        savedId = null;
      }
    }

    const candidateId = explicitZoneId || savedId;
    if (Array.isArray(zones) && zones.length > 0) {
      const matched = candidateId
        ? zones.find((z) => String(z.id) === String(candidateId))
        : null;
      if (matched) return String(matched.id);

      const firstZone = zones[0];
      await AsyncStorage.setItem(
        'userLocation',
        JSON.stringify({
          address: firstZone.name,
          zone_id: String(firstZone.id),
          delivery_fee: firstZone.delivery_fee,
        }),
      ).catch(() => {});
      return String(firstZone.id);
    }

    if (candidateId) return String(candidateId);
  } catch {
    // ignore
  }
  return null;
};

export const getOrderPreview = async (previewData) => {
  try {
    const userZoneId = await resolveUserZoneId(previewData?.user_zone_id);
    const response = await apiFetch('/orders/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...previewData, user_zone_id: userZoneId }),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
};

export const createOrder = async (orderData) => {
  try {
    const userZoneId = await resolveUserZoneId(orderData?.user_zone_id);
    const token = await AsyncStorage.getItem('token');

    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await apiFetch('/orders', {
      method: 'POST',
      headers,
      body: JSON.stringify({ ...orderData, user_zone_id: userZoneId }),
    });

    const json = await response.json();
    if (!response.ok) throw new Error(json.error || json.message || "We couldn't process your order.");
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

export const linkOrderToUser = async (orderId, userId) => {
  try {
    const response = await apiFetch(`/orders/${orderId}/assign-user`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId }),
    });
    return response.ok;
  } catch {
    return false;
  }
};

export const trackOrderStatus = async (orderId) => {
  try {
    const response = await apiFetch(`/orders/${orderId}/track`);
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
};

export const lookupOrderByReference = async (ref) => {
  const cleanRef = String(ref || '').trim().replace(/^#/, '');
  if (!cleanRef) return null;
  try {
    const token = await AsyncStorage.getItem('token');
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await apiFetch(`/orders/lookup/${encodeURIComponent(cleanRef)}`, {
      headers,
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
};

export const advanceOrderStep = async (orderId) => {
  try {
    const response = await apiFetch(`/orders/${orderId}/advance`, {
      method: 'POST',
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
};

const fetchGuestTrackedOrders = async () => {
  const records = await getGuestOrderRecords();
  const activeId = await AsyncStorage.getItem('activeOrderId');
  const mergedRefs = [...records];
  if (activeId && !mergedRefs.some((r) => String(r.orderId) === String(activeId))) {
    mergedRefs.unshift({
      orderId: String(activeId),
      created_at: new Date().toISOString(),
    });
  }
  if (mergedRefs.length === 0) return [];

  const tracked = await Promise.all(
    mergedRefs.map(async (rec) => {
      const data = await trackOrderStatus(rec.orderId);
      if (data?.order) {
        return {
          ...data.order,
          created_at: data.order.created_at || rec.created_at,
        };
      }
      return null;
    }),
  );

  return tracked.filter(Boolean);
};

export const getOrderHistory = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    const guestOrders = await fetchGuestTrackedOrders();

    if (!token) {
      return guestOrders;
    }

    const response = await apiFetch('/orders/history', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    const data = response.ok ? await response.json() : null;
    const accountOrders = data?.success && Array.isArray(data.history) ? data.history : [];

    const seen = new Set(accountOrders.map((o) => String(o.id)));
    const combined = [...accountOrders];
    for (const g of guestOrders) {
      if (!seen.has(String(g.id))) {
        seen.add(String(g.id));
        combined.push(g);
      }
    }
    return combined;
  } catch {
    return [];
  }
};

export const getUserProfile = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (!token) return { user: null, unauthorized: false };

    const response = await apiFetch('/auth/profile', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    if (response.status === 401 || response.status === 404) {
      return { user: null, unauthorized: true };
    }
    const json = await response.json();
    const rawUser = response.ok ? json.user || (json.id || json.email ? json : null) : null;
    if (!rawUser) {
      return { user: null, unauthorized: false };
    }
    return {
      user: {
        ...rawUser,
        id: rawUser.id ?? rawUser._id,
        addresses: parseAddressesField(rawUser.addresses),
      },
      unauthorized: false,
    };
  } catch {
    return { user: null, unauthorized: false };
  }
};

export const updateUserProfile = async (userId, userData) => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (!token) throw new Error('Please log in again to save your profile.');

    const response = await apiFetch('/auth/profile', {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(userData),
    });
    const json = await response.json();
    if (!response.ok) throw new Error(json.error || json.message || 'Could not save profile.');
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

export const registerUser = async (userData) => {
  try {
    const response = await apiFetch('/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || json.error || 'Registration failed.');
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

export const loginUser = async (credentials) => {
  try {
    const response = await apiFetch('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || json.error || 'Incorrect email or password.');
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

export const deleteUserAccount = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (!token) throw new Error('Authentication required to delete account.');

    let response = await apiFetch('/auth/profile', {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    if (response.status === 404) {
      response = await apiFetch('/customer/account', {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });
    }
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(json.message || json.error || 'Failed to delete account.');
    }
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

export const getSupportInfo = async () => {
  try {
    const response = await apiFetch('/support');
    if (!response.ok) {
      return { success: false, support_phone: '', support_whatsapp: '' };
    }
    const json = await response.json();
    return {
      success: Boolean(json?.success ?? true),
      support_phone: json?.support_phone || json?.contacts?.phone || '',
      support_whatsapp: json?.support_whatsapp || json?.contacts?.whatsapp || '',
    };
  } catch {
    return { success: false, support_phone: '', support_whatsapp: '' };
  }
};

export const submitSupportTicket = async (ticketData) => {
  try {
    const token = await AsyncStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await apiFetch('/support', {
      method: 'POST',
      headers,
      body: JSON.stringify(ticketData),
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(json.message || json.error || 'Could not submit your complaint right now.');
    }
    return json;
  } catch (error) {
    return handleNetworkError(error);
  }
};

export const getMySupportTickets = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    if (!token) return [];
    const response = await apiFetch('/support/tickets', {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });
    if (!response.ok) return [];
    const json = await response.json();
    return Array.isArray(json?.tickets) ? json.tickets : [];
  } catch {
    return [];
  }
};

export const getUserNotifications = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const guestRecords = await getGuestOrderRecords();
    const orderIdsParam = guestRecords.map((r) => r.orderId).filter(Boolean).join(',');
    const path =
      !token && orderIdsParam
        ? `/notifications?orderIds=${encodeURIComponent(orderIdsParam)}`
        : '/notifications';

    const response = await apiFetch(path, { method: 'GET', headers });
    if (!response.ok) return { success: false, notifications: [], unreadCount: 0 };
    return await response.json();
  } catch {
    return { success: false, notifications: [], unreadCount: 0 };
  }
};

export const markNotificationAsRead = async (notificationId) => {
  try {
    const token = await AsyncStorage.getItem('token');
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await apiFetch(`/notifications/${notificationId}/read`, {
      method: 'PATCH',
      headers,
    });
    return response.ok;
  } catch {
    return false;
  }
};

export const markAllNotificationsAsRead = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await apiFetch('/notifications/read-all', {
      method: 'PATCH',
      headers,
    });
    return response.ok;
  } catch {
    return false;
  }
};

export const registerPushToken = async ({ token: pushToken, platform }) => {
  try {
    const authToken = await AsyncStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json' };
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    const response = await apiFetch('/notifications/push-token', {
      method: 'POST',
      headers,
      body: JSON.stringify({ token: pushToken, platform }),
    });
    return response.ok;
  } catch {
    return false;
  }
};

export const unregisterPushToken = async (pushToken) => {
  try {
    const response = await apiFetch('/notifications/push-token', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: pushToken }),
    });
    return response.ok;
  } catch {
    return false;
  }
};

export const sendTestNotification = async () => {
  try {
    const token = await AsyncStorage.getItem('token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await apiFetch('/notifications/test', {
      method: 'POST',
      headers,
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
};
