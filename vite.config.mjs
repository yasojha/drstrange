import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';

const projectPath = path => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
 root: projectPath('./src/'),
 base: './',
 server: {port: 3000, proxy: {'/api': 'http://127.0.0.1:3001'}},
 build: {
  outDir: projectPath('./dist/'),
  emptyOutDir: true,
  rolldownOptions: {
   input: {
    index: projectPath('./src/index.html'),
    prasna: projectPath('./src/prasna.html'),
    about: projectPath('./src/about.html'),
    signin: projectPath('./src/signin.html'),
    explore: projectPath('./src/explore.html')
   }
  }
 }
});
