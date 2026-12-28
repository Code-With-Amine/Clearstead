import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Vercel provides the live domain at build time; link previews need a full address.
declare const process: { env: Record<string, string | undefined> };
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? 'clearstead-nine.vercel.app';

export default defineConfig({
  plugins: [
    react(), tailwindcss(),
    { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE%', `https://${domain}`) },
  ],
});
