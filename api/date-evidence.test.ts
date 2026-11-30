import { describe, expect, it } from "vitest";
import { createDateEvidenceChecker } from "./date-evidence";

describe("daty potwierdzone cytatem ze źródła", () => {
  it("rozróżnia pełną datę od okresu tego samego miesiąca", () => {
    const check = createDateEvidenceChecker(
      "Dane SLA: wrzesień 2025.\nUmowę podpisano 1 września 2025 r.",
      "pl",
    );
    expect(check("2025-09-01", "Dane SLA: wrzesień 2025")).toBe(false);
    expect(check("2025-09-01", "Umowę podpisano 1 września 2025 r.")).toBe(
      true,
    );
    expect(check("2025-09-01", "Dane SLA: 1 września 2025")).toBe(false);
  });

  it("nie łączy liczb z różnych pól, wierszy ani stron", () => {
    const check = createDateEvidenceChecker(
      "1. kwartał 2026\nIncidents: 1\nApril 2026\n[Strona 1]\nAugust 2026 (1 incident)",
      "en",
    );
    expect(check("2026-01-01", "1. kwartał 2026")).toBe(false);
    expect(check("2026-04-01", "1 April 2026")).toBe(false);
    expect(check("2026-08-01", "August 2026 (1 incident)")).toBe(false);
  });

  it("przywraca przełamaną datę pisaną w zdaniu i zachowuje granice komórek tabeli", () => {
    const check = createDateEvidenceChecker(
      "rozwiązana z dniem 31\ngrudnia 2025 r. Pełnomocnictwo z dnia 2\nmarca 2026 r.",
      "pl",
    );
    expect(check("2025-12-31", "31 grudnia 2025")).toBe(true);
    expect(check("2026-03-02", "2 marca 2026")).toBe(true);
    expect(check("2026-03-02", "2\nmarca 2026")).toBe(true);
    const table = createDateEvidenceChecker(
      "1    April 2026\n1\tMay 2026\n1\n[Strona 2]\nJune 2026",
      "en",
    );
    expect(table("2026-04-01", "1 April 2026")).toBe(false);
    expect(table("2026-05-01", "1 May 2026")).toBe(false);
    expect(table("2026-06-01", "1 June 2026")).toBe(false);
  });

  it("wymaga tego samego dnia i granic wyrazu oraz liczby", () => {
    const check = createDateEvidenceChecker("Termin: 21 maja 2026.", "pl");
    expect(check("2026-05-01", "1 maja 2026")).toBe(false);
    expect(check("2026-05-01", "21 maja 2026")).toBe(false);
    expect(check("2026-05-21", "21 maja 2026")).toBe(true);
    expect(check("2026-05-21", "in: 21 maja 2026")).toBe(false);
  });

  it.each([
    ["pl", "Zmiana od 1 kwietnia 2027 r.", "2027-04-01"],
    ["pl", "Zamknięcie: 31.03.2027.", "2027-03-31"],
    ["en", "Survey issued May 1st, 2028.", "2028-05-01"],
    ["en", "Bird count on 1 May 2028.", "2028-05-01"],
    ["fr", "Échéance le 1er avril 2028.", "2028-04-01"],
    ["es", "El pago vence el 1 de abril de 2028.", "2028-04-01"],
    ["pl", "Data rozliczenia: 2028-04-01.", "2028-04-01"],
  ])("przyjmuje pełną datę (%s, %s)", (lang, quote, date) => {
    expect(createDateEvidenceChecker(quote, lang)(date, quote)).toBe(true);
  });

  it("akceptuje znaki PDF i twardą spację w rzeczywistej dacie", () => {
    const check = createDateEvidenceChecker(
      "Start: 12 pa ź dziernika\u00a02026 r.",
      "pl",
    );
    expect(check("2026-10-12", "12 października 2026")).toBe(true);
  });

  it("rozróżnia daty liczbowe i zachowuje ostrożność przy niejasnej kolejności", () => {
    const usOrUk = createDateEvidenceChecker(
      "04/01/2028, 04/28/2028 i 28/04/2028.",
      "en",
    );
    expect(usOrUk("2028-04-01", "04/01/2028")).toBe(false);
    expect(usOrUk("2028-01-04", "04/01/2028")).toBe(false);
    expect(usOrUk("2028-04-28", "04/28/2028")).toBe(true);
    expect(usOrUk("2028-04-28", "28/04/2028")).toBe(true);
    const pl = createDateEvidenceChecker("02.07.2028", "pl");
    expect(pl("2028-07-02", "02.07.2028")).toBe(true);
    expect(pl("2028-02-07", "02.07.2028")).toBe(false);
  });
});
