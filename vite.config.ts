import { defineConfig } from 'vitest/config';

export default defineConfig({
  build: {
    // Phaser va en su propio chunk: cambia poco y el navegador lo mantiene en caché entre versiones.
    // Pesa ~1,5 MB minificado (~410 kB gzip), así que el aviso se sube por encima de ese tamaño.
    chunkSizeWarningLimit: 1600,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{ name: 'phaser', test: /node_modules[\\/]phaser[\\/]/ }],
        },
      },
    },
  },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
