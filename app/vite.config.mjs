import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({root:resolve('app'),base:'./',build:{outDir:resolve('app/dist'),emptyOutDir:true}});
