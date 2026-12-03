export type Language = "en" | "mr";

export function language(value: unknown): Language {
  return value === "mr" ? "mr" : "en";
}

export function translator(lang: Language) {
  return (english: string, marathi: string) => lang === "mr" ? marathi : english;
}

export function money(paise: number | string, lang: Language) {
  const amount = BigInt(paise);
  const whole = amount / 100n;
  const fraction = amount % 100n;
  const locale = lang === "mr" ? "mr-IN" : "en-IN";
  const digits = fraction ? "." + new Intl.NumberFormat(locale, {minimumIntegerDigits: 2}).format(fraction) : "";
  return "₹" + new Intl.NumberFormat(locale).format(whole) + digits;
}

export function date(value: string, lang: Language, time = false) {
  return new Intl.DateTimeFormat(lang === "mr" ? "mr-IN" : "en-IN", {
    timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric",
    ...(time ? {hour: "2-digit", minute: "2-digit"} : {}),
  }).format(new Date(value));
}

// Only the local claim route or the opaque token printed by the counter is valid.
export function claimToken(input: string, origin: string) {
  const raw = input.trim();
  const pattern = /^[a-f0-9]{64}$/;
  if (pattern.test(raw)) return raw;
  try {
    const url = new URL(raw, origin);
    const match = /^\/claim\/([a-f0-9]{64})\/?$/.exec(url.pathname);
    return url.origin === origin && match && !url.search && !url.hash ? match[1] : null;
  } catch {
    return null;
  }
}

export function pageNumber(value: unknown) {
  return typeof value === "string" && /^\d{1,6}$/.test(value) ? Math.max(1, Number(value)) : 1;
}
