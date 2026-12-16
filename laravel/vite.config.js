import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import react from '@vitejs/plugin-react';

export default defineConfig({
    css: {
        postcss: {
            plugins: [],
        },
    },
    plugins: [
        react(),
        laravel({
            input: ['resources/css/admin.css', 'resources/js/admin.tsx'],
            refresh: true,
        }),
    ],
    server: {
        watch: {
            ignored: ['**/storage/framework/views/**'],
        },
    },
});
