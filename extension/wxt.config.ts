import { defineConfig } from 'wxt';
import { fileURLToPath } from 'node:url';

// Public half of the key that pins the unpacked extension id to
// ibeglecogkkpkmmgjmaoomcmajkoedgd on every machine, so the web app knows where
// to hand the session. The Chrome Web Store assigns its own key on upload.
const EXTENSION_PUBLIC_KEY =
  'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAiZ93NkuHMSgjGqe5kq6rZ+wdcXsQ6OYoayQ3mlp4YD2RgtdlohFYNPdghWYLl++1mlnPDczSvooE9egYXPM2pk6B5Iy6HtWPhVUcqtctsZXG9DonLBombMmw2Fwf88pGhvuNY/4qbLXN1GXh0gj9qhjOU8IXj17hh3Gsvmdz8KWBCNMj+fM7xMan6zsJ3Db5d2MSiKZ29Ld2/oumd6kCasw1OReF0mcBiIxizHQDntdiKnbCifnhueZXDZMXp4L0BxG5oMVRYtsl6YvDfkP0SIwwVH1bF2NoGwENCoKLTJv+U4hnYzRO0bU9OYHRU2eu2u3BV5UcsFZWmMmTwO1cdQIDAQAB';

const webOrigin = process.env.WXT_WEB_ORIGIN ?? 'http://localhost:3000';

export default defineConfig({
  vite: () => ({
    resolve: {
      alias: {
        path: fileURLToPath(new URL('./src/shims/path.ts', import.meta.url)),
      },
    },
  }),
  manifest: {
    key: EXTENSION_PUBLIC_KEY,
    externally_connectable: { matches: [`${webOrigin}/*`] },
    name: 'Ippo for Chrome',
    description: 'Japanese furigana, pitch accent colouring and an offline dictionary; mined cards sync with your Ippo account',
    permissions: ['activeTab', 'storage'],
    host_permissions: ['*://www.youtube.com/*'],
    web_accessible_resources: [
      { resources: ['kuromoji/*', 'dict/*', 'fonts/*'], matches: ['<all_urls>'] },
    ],
  },
});
