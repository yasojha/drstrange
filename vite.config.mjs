import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';

const projectPath = path => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
 root: projectPath('./src/'),
 base: './',
 server: {port: 3000},
 build: {
  outDir: projectPath('./dist/'),
  emptyOutDir: true,
  rolldownOptions: {
   input: {
    index: projectPath('./src/index.html'),
    prasna: projectPath('./src/prasna.html'),
    about: projectPath('./src/about.html')
   }
  }
 }
});
