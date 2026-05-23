import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api/claude': {
        target: 'https://claude.ai',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/claude/, '/api'),
        headers: {
          'Origin': 'https://claude.ai',
          'Referer': 'https://claude.ai/chats',
        },
        configure: (proxy, _options) => {
          proxy.on('proxyReq', (proxyReq, req, _res) => {
            // Intercept custom x-session-key header and map it to sessionKey cookie
            const sessionKey = req.headers['x-session-key'];
            if (sessionKey) {
              const sessionKeyStr = typeof sessionKey === 'string' ? sessionKey : String(sessionKey);
              const cookieValue = sessionKeyStr.startsWith('sessionKey=') 
                ? sessionKeyStr 
                : `sessionKey=${sessionKeyStr}`;
              proxyReq.setHeader('Cookie', cookieValue);
            }
            // Use standard browser User-Agent
            proxyReq.setHeader('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
          });
        }
      },
      '/api/google': {
        target: 'https://generativelanguage.googleapis.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/google/, ''),
      },
      '/api/anthropic-api': {
        target: 'https://api.anthropic.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/anthropic-api/, ''),
        headers: {
          'Origin': 'https://api.anthropic.com',
        }
      },
      '/api/openai': {
        target: 'https://api.openai.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/openai/, ''),
      }
    }
  },
})
