const token = "[\\p{L}\\p{M}\\p{N}_]";
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bounded = (pattern: string) => `(?<!${token})(?:${pattern})(?!${token})`;

function normalize(text: string) {
  return (
    text
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[\u061c\u200e\u200f]/g, "")
      .replace(/\p{Zs}/gu, " ")
      // Some PDF fonts expose accented letters as separate glyph runs.
      .replace(/(?<=\p{L}) +([ąćęłńóśźż]) +(?=\p{L})/gu, "$1")
      // A date introduction distinguishes a wrapped sentence from a preceding table row.
      .replace(
        /(?<!\p{L})((?:z dniem|z dnia|w dniu|dnia|od|do) \d{1,2}) *\r?\n *(?=\p{L}{3,} \d{4}(?!\d))/gu,
        "$1 ",
      )
  );
}

const digits = (n: number) => (n < 10 ? `0?${n}` : String(n));

function englishOrdinal(day: number) {
  if (day % 100 >= 11 && day % 100 <= 13) return "th";
  return { 1: "st", 2: "nd", 3: "rd" }[day % 10] ?? "th";
}

export function createDateEvidenceChecker(
  source: string,
  language: string | null,
) {
  const text = normalize(source);
  const locales = language === "en" ? ["en", "en-GB"] : [language ?? "pl"];
  const formats = locales.flatMap((locale) =>
    (["long", "short", "numeric"] as const).map(
      (month) =>
        new Intl.DateTimeFormat(locale, {
          day: "numeric",
          month,
          year: "numeric",
          calendar: "gregory",
          numberingSystem: "latn",
          timeZone: "UTC",
        }),
    ),
  );
  const cache = new Map<string, RegExp>();

  function patternFor(iso: string) {
    const cached = cache.get(iso);
    if (cached) return cached;
    const date = new Date(iso + "T00:00:00Z");
    if (
      !/^\d{4}-\d\d-\d\d$/.test(iso) ||
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== iso
    )
      return;

    const year = iso.slice(0, 4);
    const day = date.getUTCDate();
    const d = digits(day);
    const m = digits(date.getUTCMonth() + 1);
    const candidates = new Set<string>();
    for (const separator of ["-", "/", "\\."]) {
      candidates.add([year, m, d].join(separator));
    }

    for (const format of formats) {
      const parts = format.formatToParts(date);
      const numeric = parts.some(
        ({ type, value }) => type === "month" && /^\d+$/.test(value),
      );
      if (numeric) {
        // Without a regional convention, accept numeric D/M or M/D only when unambiguous.
        const ambiguous = day <= 12 && day !== date.getUTCMonth() + 1;
        if (!language && ambiguous) continue;
        const order = parts
          .filter((part) => part.type !== "literal")
          .map((part) => part.type)
          .join("-");
        const orders = new Set([order]);
        if (!ambiguous) {
          orders.add("day-month-year");
          orders.add("month-day-year");
        }
        // Bare 'en' does not distinguish US and UK numeric conventions.
        if (language === "en" && ambiguous) continue;
        for (const order of orders) {
          const fields = order
            .split("-")
            .map((part) => (part === "day" ? d : part === "month" ? m : year));
          for (const separator of ["-", "/", "\\."])
            candidates.add(fields.join(separator));
        }
      }
      candidates.add(
        parts
          .map(({ type, value }) => {
            if (type === "day") {
              if (!numeric && language === "en")
                return `${d}(?:${englishOrdinal(day)})?`;
              if (!numeric && language === "fr" && day === 1)
                return `${d}(?:er)?`;
              return d;
            }
            if (type === "month" && /^\d+$/.test(value)) return m;
            if (type === "year") return year;
            return escape(normalize(value)).replace(/,/g, ",?");
          })
          .join(""),
      );
    }
    const pattern = new RegExp(bounded([...candidates].join("|")), "u");
    cache.set(iso, pattern);
    return pattern;
  }

  return (iso: string, quote: string) => {
    const value = normalize(quote).trim();
    if (!value) return false;
    const pattern = patternFor(iso);
    if (!pattern || !pattern.test(value.replace(/\s+/gu, " "))) return false;
    // Permit different wrapping around a date, but never join rows or columns to invent one.
    const literal = value.split(/\s+/u).map(escape).join("\\s+");
    const occurrences = text.matchAll(new RegExp(bounded(literal), "gu"));
    for (const [occurrence] of occurrences)
      if (pattern.test(occurrence)) return true;
    return false;
  };
}
