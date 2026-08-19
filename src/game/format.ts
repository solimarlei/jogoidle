const SUFFIXES = ["", " mil", " mi", " bi", " tri", " qd", " qq", " sx", " sp"];

/** Formata números grandes no estilo pt-BR: 12,3 mil / 4,56 mi / 1,2 bi */
export function fmt(n: number): string {
  if (!isFinite(n)) return "∞";
  if (n < 0) return "-" + fmt(-n);
  if (n < 1000) {
    return n < 10 && n % 1 !== 0 ? n.toFixed(1).replace(".", ",") : Math.floor(n).toString();
  }
  let tier = Math.floor(Math.log10(n) / 3);
  tier = Math.min(tier, SUFFIXES.length - 1);
  const scaled = n / Math.pow(10, tier * 3);
  const digits = scaled >= 100 ? 0 : scaled >= 10 ? 1 : 2;
  return scaled.toFixed(digits).replace(".", ",").replace(/,?0+$/, "") + SUFFIXES[tier];
}

/** Dinheiro com prefixo */
export function money(n: number): string {
  return "§" + fmt(n);
}

/** Duração em formato humano */
export function fmtDuration(sec: number): string {
  sec = Math.floor(sec);
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m}min`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ${m % 60}min`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}
