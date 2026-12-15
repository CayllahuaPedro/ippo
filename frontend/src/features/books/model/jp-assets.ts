export const jpAssetUrl = (path: string, base = process.env.NEXT_PUBLIC_JP_ASSETS_URL ?? "/jp") =>
  `${base.replace(/\/$/, "")}${path}`;
