const DEFAULT_API_URL = 'https://api.zamdey.com/api';

const hostname =
  typeof window !== 'undefined' && window.location
    ? String(window.location.hostname || '').toLowerCase()
    : '';
const port =
  typeof window !== 'undefined' && window.location
    ? String(window.location.port || '')
    : '';

const isLocalDevProxy =
  (hostname === 'localhost' || hostname === '127.0.0.1') && port === '3000';
const isCloudflareProxyHost =
  Boolean(hostname) &&
  hostname !== 'api.zamdey.com' &&
  (hostname === 'zamdey.com' ||
    hostname === 'www.zamdey.com' ||
    hostname.endsWith('.zamdey.com') ||
    hostname.endsWith('.pages.dev') ||
    hostname.endsWith('.workers.dev'));

export const API_BASE_URL =
  isLocalDevProxy || isCloudflareProxyHost ? '/api' : DEFAULT_API_URL;
