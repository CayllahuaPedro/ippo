/** The two builds of the extension. Their ids differ, so both load in one Chrome profile. */
export interface Variant {
  name: string;
  /** Follows from `publicKey`: Chrome derives an unpacked extension's id from it. */
  id: string;
  publicKey: string;
  webOrigin: string;
  apiUrl: string;
}

const PRODUCTION_ORIGIN = 'https://ippo-blond.vercel.app';

export const PRODUCTION: Variant = {
  name: 'Ippo for Chrome',
  id: 'ibeglecogkkpkmmgjmaoomcmajkoedgd',
  publicKey:
    'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAiZ93NkuHMSgjGqe5kq6rZ+wdcXsQ6OYoayQ3mlp4YD2RgtdlohFYNPdghWYLl++1mlnPDczSvooE9egYXPM2pk6B5Iy6HtWPhVUcqtctsZXG9DonLBombMmw2Fwf88pGhvuNY/4qbLXN1GXh0gj9qhjOU8IXj17hh3Gsvmdz8KWBCNMj+fM7xMan6zsJ3Db5d2MSiKZ29Ld2/oumd6kCasw1OReF0mcBiIxizHQDntdiKnbCifnhueZXDZMXp4L0BxG5oMVRYtsl6YvDfkP0SIwwVH1bF2NoGwENCoKLTJv+U4hnYzRO0bU9OYHRU2eu2u3BV5UcsFZWmMmTwO1cdQIDAQAB',
  webOrigin: PRODUCTION_ORIGIN,
  apiUrl: PRODUCTION_ORIGIN,
};

export const DEVELOPMENT: Variant = {
  name: 'Ippo for Chrome (dev)',
  id: 'gefjiofhffojfdnlieagklmjaembaolh',
  publicKey:
    'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAzFAcSynbp0Hq0KVW+2JkdP1Oxy3IoQf3nK+KNHmPGb51dTYimgdc7gvXV4mHzrWFF6psbrQSkwn4mnTNUk4ODr8FKC/XOC9ik3xR7RT7DroERRpuAwIQQx46tadN82On41dqv6tde5r9kjrVFJde8Ayp1vMDNaBnN7EkMZBZB6kZGMWL5o8UAJr/YpLqMcGO3J8K9t36zlqjgG0l13Q5I8jThlIKvPehIjsp2qMt66AyuopF5ee0FuPs0Q3+a0puiFew5F1SVOjcl6wGo4yiT1dhW3dHX4gT6M3+U4YIF13yxIsWuFG2KxcftdegX6Jtryykn8na0hoysCwXWohvMwIDAQAB',
  webOrigin: 'http://localhost:3000',
  apiUrl: 'http://localhost:3001',
};

interface VariantEnv {
  WXT_WEB_ORIGIN?: string;
  WXT_API_URL?: string;
  [name: string]: unknown;
}

/** Only a production build is the production variant; `wxt`, tests and other modes are dev. */
export function variantFor(mode: string, env: VariantEnv = {}): Variant {
  const variant = mode === 'production' ? PRODUCTION : DEVELOPMENT;
  return {
    ...variant,
    webOrigin: env.WXT_WEB_ORIGIN || variant.webOrigin,
    apiUrl: env.WXT_API_URL || variant.apiUrl,
  };
}
