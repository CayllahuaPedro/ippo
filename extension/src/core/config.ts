import { variantFor } from './variant';

const variant = variantFor(import.meta.env.MODE, import.meta.env);

export const WEB_ORIGIN = variant.webOrigin;

export const API_URL = variant.apiUrl;
