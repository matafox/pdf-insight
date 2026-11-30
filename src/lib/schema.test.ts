import { describe, expect, it } from "vitest";
import { example } from "./example";
import { analysisRequestSchema, analysisSchema } from "./schema";

describe("format wyniku z briefu", () => {
  it("akceptuje kompletny wynik", () => {
    expect(analysisSchema.parse(example)).toEqual(example);
  });

  it("liczy polskie zdania z adresami i zachowuje tekst podsumowania", () => {
    const summary =
      "Biuro mieści się przy ul. Portowej 18 i al. Solidarności 3. Usługę świadczy Forma S.A. Umowę podpisano w 2026 r. Oferta obejmuje szkolenie. Koszt ustalono w umowie.";
    expect(analysisSchema.parse({ ...example, summary }).summary).toBe(summary);
    expect(
      analysisSchema.safeParse({
        ...example,
        summary: `${summary} Termin minął.`,
      }).success,
    ).toBe(false);
    expect(
      analysisSchema.safeParse({
        ...example,
        summary:
          "Biuro mieści się przy ul. Portowej 18. Usługę świadczy Forma S.A.",
      }).success,
    ).toBe(false);
  });

  it("liczy zdania z tytułami, odsyłaczami i numerem telefonu", () => {
    const sentences = [
      "Komisja omówiła raport z dr. Nowakiem.",
      "Opinię wydał prof. Kowalski.",
      "Projekt sprawdzili inż. Łukasz Wilk oraz mgr. Anna Lis.",
      "Wynik podano w załączniku (zob. Tabela 2).",
      "Dyżur zaczyna się ok. godz. 8 rano pod nr tel. +48 555 000 111.",
    ];
    const summary = sentences.join(" ");
    expect(analysisSchema.parse({ ...example, summary }).summary).toBe(summary);
    expect(
      analysisSchema.safeParse({
        ...example,
        summary: sentences.slice(0, 2).join(" "),
      }).success,
    ).toBe(false);
    expect(
      analysisSchema.safeParse({
        ...example,
        summary: `${summary} Raport przyjęto.`,
      }).success,
    ).toBe(false);
  });

  it("zachowuje granice zdań po końcowym skrócie i między akapitami", () => {
    const summary =
      "W piśmie pominięto nr tel. Wymieniono tytuł prof.\nNastępny akapit dotyczy umowy.";
    expect(analysisSchema.parse({ ...example, summary }).summary).toBe(summary);
  });

  it("akceptuje brakujące dane jako null i puste tablice", () => {
    expect(
      analysisSchema.safeParse({
        ...example,
        document: {
          ...example.document,
          title: null,
          date: null,
          language: null,
        },
        entities: { organizations: [], people: [] },
        amounts: [],
        dates: [],
        keywords: [],
      }).success,
    ).toBe(true);
  });

  it.each([
    { ...example, summary: "To jedno zdanie." },
    {
      ...example,
      summary:
        "Zdanie pierwsze. Zdanie drugie. Zdanie trzecie. Zdanie czwarte. Zdanie piąte. Zdanie szóste.",
    },
    { ...example, keyPoints: ["Tylko jeden punkt."] },
    { ...example, document: { ...example.document, pages: 0 } },
    { ...example, document: { ...example.document, language: "eng" } },
    { ...example, document: { ...example.document, type: "contract" } },
    { ...example, document: { ...example.document, date: "2026-02-30" } },
    {
      ...example,
      amounts: [{ value: 8900, currency: "XYZ", context: "Koszt" }],
    },
    { ...example, dates: [{ date: "20.11.2026", context: "Oferta" }] },
    { ...example, entities: { organizations: [] } },
  ])("odrzuca błędny wynik %#", (invalid) => {
    expect(analysisSchema.safeParse(invalid).success).toBe(false);
  });

  it("waliduje metadane i odrzuca tekst bez treści", () => {
    expect(
      analysisRequestSchema.safeParse({
        fileName: "dokument.pdf",
        pages: 1,
        text: "Oferta",
      }).success,
    ).toBe(true);
    expect(
      analysisRequestSchema.safeParse({
        fileName: "dokument.pdf",
        pages: 1,
        text: " \n",
      }).success,
    ).toBe(false);
    expect(
      analysisRequestSchema.safeParse({
        fileName: "../../dokument.pdf",
        pages: 1,
        text: "Oferta",
      }).success,
    ).toBe(false);
  });
});
