import { defineConfig, Plugin } from 'vite';
import path from 'path';
import fs from 'fs/promises';
import typescriptPlugin from '@rollup/plugin-typescript';
import { minify } from 'terser';
import { ModuleKind, ScriptTarget, transpile } from 'typescript';

const VIRTUAL_WORKLET_ID = 'virtual:music-worklet';
const RESOLVED_WORKLET_ID = '\0' + VIRTUAL_WORKLET_ID;

async function compileWorkletCode(minifyCode: boolean): Promise<string> {
  const workletPath = path.resolve(__dirname, 'worklet/music-worklet.ts');
  const workletContent = await fs.readFile(workletPath, 'utf-8');
  const jsCode = transpile(workletContent, {
    target: ScriptTarget.ES2022,
    module: ModuleKind.ES2022,
    removeComments: minifyCode,
    strict: true,
  });
  if (!minifyCode) return jsCode;
  const minified = await minify(jsCode, { compress: true, mangle: true });
  return minified.code || jsCode;
}

/**
 * Inlines the transpiled AudioWorklet processor as a string module so it can be loaded
 * from a Blob URL inside opaque-origin sandboxed iframes (zero external file fetch).
 */
function inlineWorkletPlugin(isBuild: boolean): Plugin {
  return {
    name: 'vite:inline-music-worklet',
    resolveId(id) {
      if (id === VIRTUAL_WORKLET_ID) return RESOLVED_WORKLET_ID;
      return null;
    },
    async load(id) {
      if (id !== RESOLVED_WORKLET_ID) return null;
      const code = await compileWorkletCode(isBuild);
      return `export default ${JSON.stringify(code)};`;
    },
  };
}

export default defineConfig(({ command }) => {
  const isBuild = command === 'build';
  return {
    base: './',
    server: {
      port: 3000,
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    plugins: [
      inlineWorkletPlugin(isBuild),
      typescriptPlugin(),
    ],
    ...(isBuild
      ? {
          build: {
            emptyOutDir: true,
            minify: 'esbuild' as const,
            target: 'es2022',
            modulePreload: { polyfill: false },
            assetsInlineLimit: 800,
            assetsDir: '',
            sourcemap: false,
            rollupOptions: {
              output: {
                inlineDynamicImports: true,
                manualChunks: undefined,
                entryFileNames: 'game.js',
                assetFileNames: '[name].[ext]',
              },
            },
          },
        }
      : {}),
  };
});
