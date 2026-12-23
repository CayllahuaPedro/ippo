const NATIVE_HIDE_ATTR = 'data-mjp-native-hide';

/** Toggles a stylesheet that hides the site's own captions. */
export function nativeCaptionsHider(css: string): (hidden: boolean) => void {
  return (hidden) => {
    const existing = document.head.querySelector(`style[${NATIVE_HIDE_ATTR}]`);
    if (!hidden) {
      existing?.remove();
      return;
    }
    if (existing) return;
    const style = document.createElement('style');
    style.setAttribute(NATIVE_HIDE_ATTR, '');
    style.textContent = css;
    document.head.append(style);
  };
}
