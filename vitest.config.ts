import { defineConfig } from 'vitest/config';

export default defineConfig({
    resolve: {
        tsconfigPaths: true,
    },
    test: {
        environment: 'node',
        include: ['src/**/*.test.ts'],
        setupFiles: ['./vitest.setup.ts'],
        coverage: {                               
            provider: 'v8',
            reporter: ['text', 'html'],
            include: ['src/modules/**'],
        },
    },
});