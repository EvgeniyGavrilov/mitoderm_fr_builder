import { defineConfig } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import tsconfig from './tsconfig.json'
import { sceneMedia } from './vite-scene-media'


function figmaAssetResolver() {
  return {
    name: 'figma-asset-resolver',
    resolveId(id: string) {
      if (id.startsWith('figma:asset/')) {
        const filename = id.replace('figma:asset/', '')
        return path.resolve(__dirname, 'src/assets', filename)
      }
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [
    sceneMedia(),
    figmaAssetResolver(),
    // The React and Tailwind plugins are both required for Make, even if
    // Tailwind is not being actively used – do not remove them
    react(),
    tailwindcss(),
  ],
  resolve: {
    // Keep Vite, Vitest and editor imports aligned with TypeScript paths.
    alias: Object.fromEntries(
      Object.entries(tsconfig.compilerOptions.paths).map(([alias, [target]]) => [
        alias.replace(/\/\*$/, ''),
        path.resolve(__dirname, target.replace(/\/\*$/, '')),
      ]),
    ),
  },

  // File types to support raw imports. Never add .css, .tsx, or .ts files to this.
  assetsInclude: ['**/*.svg', '**/*.csv'],
  server: {
    ...(process.env.MITODERM_WORKSPACE_CLOUD === '1' ? {
      host: '127.0.0.1', port: 5173, strictPort: true,
      hmr: { protocol: 'wss' as const, clientPort: 443 },
    } : {}),
    proxy: mode === "versions" ? {
      "/ui-builder": {
        target: process.env.MITODERM_GATEWAY_URL || "http://localhost:8080",
        changeOrigin: true,
        rewrite: (requestPath) => requestPath.replace(/^\/ui-builder(?=\/|$)/, '/api'),
      },
    } : undefined,
  },
}))
