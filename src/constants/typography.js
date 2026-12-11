import { Platform } from 'react-native';

export const JAKARTA_FONT = Platform.select({
  web: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
  default: 'Plus Jakarta Sans',
});
