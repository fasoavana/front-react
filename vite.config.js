import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from "@cloudflare/vite-plugin";
export default defineConfig({
  plugins:[react(), cloudflare()],
  server:{proxy:{'/api':'http://127.0.0.1:8000','/django-admin':'http://127.0.0.1:8000','/media/catalog':'http://127.0.0.1:8000'}},
});
