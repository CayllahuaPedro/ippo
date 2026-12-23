import { defineConfig } from 'wxt';
import { fileURLToPath } from 'node:url';
import { variantFor } from './src/core/variant';

export default defineConfig({
  vite: () => ({
    resolve: {
      alias: {
        path: fileURLToPath(new URL('./src/shims/path.ts', import.meta.url)),
      },
    },
  }),
  // Each variant pins its own id through `key`, so the web app knows where to hand the
  // session. The Chrome Web Store assigns its own key on upload.
  manifest: ({ mode }) => {
    const { name, publicKey, webOrigin } = variantFor(mode, process.env);
    return {
      key: publicKey,
      externally_connectable: { matches: [`${webOrigin}/*`] },
      name,
      description: 'Japanese furigana, pitch accent colouring and an offline dictionary; mined cards sync with your Ippo account',
      permissions: ['activeTab', 'storage'],
      host_permissions: ['*://www.youtube.com/*', '*://www.netflix.com/*'],
      web_accessible_resources: [
        { resources: ['kuromoji/*', 'dict/*', 'fonts/*'], matches: ['<all_urls>'] },
      ],
    };
  },
});
