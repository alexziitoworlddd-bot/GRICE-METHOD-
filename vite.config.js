import { defineConfig } from 'vite';
export default defineConfig({
  // Relative asset paths also work when deployed under a project subdirectory.
  base: './',
  build: { target: 'es2022' }
});
