/**
 * Formats an in-game amount in Moroccan Dirhams (DH) using ASCII space grouping:
 * e.g. 200 -> "200 DH", 1500 -> "1 500 DH", 12000 -> "12 000 DH"
 * With signed=true: +500 -> "+500 DH", -150 -> "-150 DH"
 */
export function formatDH(amount: number, opts?: { signed?: boolean }): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0
  const abs = Math.abs(safe)
  const grouped = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  if (safe < 0) {
    return `-${grouped} DH`
  }
  if (opts?.signed && safe > 0) {
    return `+${grouped} DH`
  }
  return `${grouped} DH`
}

export function formatSignedDH(amount: number): string {
  return formatDH(amount, { signed: true })
}
