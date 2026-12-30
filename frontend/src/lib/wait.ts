/** How long until something works again, rounded up: "in 6 hours". */
export function waitText(seconds: number): string {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  const [amount, unit] = minutes < 60 ? [minutes, "minute"] : [Math.ceil(seconds / 3600), "hour"];
  return `in ${amount} ${unit}${amount === 1 ? "" : "s"}`;
}
