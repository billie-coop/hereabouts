import { defineConfig } from 'vite-plus';

export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/*'],
    reporters: ['verbose'],
    coverage: {
      reporter: ['text', 'html'],
      include: ['packages/hereabouts/src/**/*.ts'],
      exclude: ['packages/hereabouts/src/types/**'],
      provider: 'istanbul',
    },
  },
});
