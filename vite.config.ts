import { defineConfig, transformWithOxc } from 'vite';
import react from '@vitejs/plugin-react';

function reactNativeJsxPlugin() {
  return {
    name: 'react-native-js-jsx',
    enforce: 'pre',
    async transform(code, id) {
      if (id.includes('node_modules')) return null;
      const cleanId = id.split('?')[0];
      if (!cleanId.endsWith('.js')) return null;
      if (!code.includes('<')) return null;

      const result = await transformWithOxc(code, id, {
        lang: 'jsx',
        jsx: {
          runtime: 'automatic',
          importSource: 'react',
        },
        sourcemap: true,
      });
      return {
        code: result.code,
        map: result.map,
      };
    },
  };
}

export default defineConfig({
  plugins: [reactNativeJsxPlugin(), react()],
  define: {
    __DEV__: JSON.stringify(process.env.NODE_ENV !== 'production'),
    global: 'window',
  },
  resolve: {
    alias: {
      'react-native': 'react-native-web',
    },
    extensions: ['.web.tsx', '.web.ts', '.web.jsx', '.web.js', '.tsx', '.ts', '.jsx', '.js'],
  },
  optimizeDeps: {
    include: [
      'react-native-web',
      '@react-native-async-storage/async-storage',
      'react-native-safe-area-context',
      'lucide-react',
    ],
    rolldownOptions: {
      moduleTypes: {
        '.js': 'jsx',
      },
      resolve: {
        extensions: ['.web.tsx', '.web.ts', '.web.jsx', '.web.js', '.tsx', '.ts', '.jsx', '.js'],
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
});
