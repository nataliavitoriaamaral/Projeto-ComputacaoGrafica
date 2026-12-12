import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// No GitHub Pages o site fica em https://<usuario>.github.io/Projeto-ComputacaoGrafica/,
// então os arquivos precisam ser servidos a partir desse subcaminho.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/Projeto-ComputacaoGrafica/' : '/',
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        obstaculos: resolve(import.meta.dirname, 'obstaculos.html'),
      },
    },
  },
}));
