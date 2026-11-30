import { z } from "zod";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_DOCUMENT_CHARACTERS = 320_000;

const names = new Intl.DisplayNames(["en"], {
  type: "language",
  fallback: "none",
});
const currencies = new Set([
  ...Intl.supportedValuesOf("currency"),
  "XXX",
  "XTS",
]);
const languageCode = z
  .string()
  .regex(/^[a-z]{2}$/, { abort: true })
  .refine((code) => names.of(code) !== undefined);
const currencyCode = z
  .string()
  .regex(/^[A-Z]{3}$/)
  .refine((code) => currencies.has(code));
const shortText = z
  .string()
  .min(1)
  .max(240)
  .refine((value) => value.trim().length > 0);
const values = z.array(shortText).max(40);
const maxDates = 60;

const modelDocumentSchema = z.strictObject({
  language: languageCode.nullable(),
  type: z.enum(["faktura", "umowa", "oferta", "raport", "inne"]),
  title: shortText.nullable(),
  date: z.iso.date().nullable(),
});

const modelFields = {
  summary: z.string().min(1).max(2400),
  keyPoints: z.array(shortText).min(3).max(7),
  entities: z.strictObject({
    organizations: values,
    people: values,
  }),
  amounts: z
    .array(
      z.strictObject({
        value: z.number(),
        currency: currencyCode,
        context: shortText,
      }),
    )
    .max(60),
  dates: z
    .array(
      z.strictObject({
        date: z.iso.date(),
        context: shortText,
      }),
    )
    .max(maxDates),
  keywords: values,
};

// Polish titles and references can precede a capitalized name on the same line.
const polishPrefixes =
  /(?<!\p{L})(ul|al|pl|im|art|ust|pkt|poz|np|m\.in|tj|tzw|dr|prof|inż|mgr|zob)\.(?=[\p{Zs}\t]+\S)/giu;
const polishNumberPrefixes = /(?<!\p{L})(tel|ok|godz)\.(?=[\p{Zs}\t]+\+?\d)/giu;

const hasValidSummary = (analysis: {
  document: { language: string | null };
  summary: string;
}) => {
  const language = analysis.document.language ?? "pl";
  const text =
    language === "pl"
      ? analysis.summary
          .replace(polishPrefixes, "$1")
          .replace(polishNumberPrefixes, "$1")
      : analysis.summary;
  const segmenter = new Intl.Segmenter(language, { granularity: "sentence" });
  const sentences = Array.from(segmenter.segment(text), ({ segment }) =>
    segment.trim(),
  );
  const writtenSentences = sentences.filter((sentence) =>
    /\p{L}/u.test(sentence),
  );
  return writtenSentences.length >= 3 && writtenSentences.length <= 5;
};

export const modelSchema = z
  .strictObject({
    ...modelFields,
    document: modelDocumentSchema.extend({
      dateEvidence: shortText.nullable(),
    }),
    dates: z
      .array(modelFields.dates.element.extend({ evidence: shortText }))
      .max(maxDates),
  })
  .refine(hasValidSummary, {
    path: ["summary"],
    message: "Expected 3–5 sentences.",
  });

const fileName = z
  .string()
  .min(5)
  .max(255)
  .regex(/^[^/\\\p{Cc}]+\.pdf$/iu);
const pageCount = z.number().int().positive().max(10_000);

export const analysisSchema = z
  .strictObject({
    document: modelDocumentSchema.extend({ fileName, pages: pageCount }),
    ...modelFields,
  })
  .refine(hasValidSummary, {
    path: ["summary"],
    message: "Expected 3–5 sentences.",
  });

export const analysisRequestSchema = z.strictObject({
  fileName,
  pages: pageCount,
  text: z
    .string()
    .min(1)
    .max(MAX_DOCUMENT_CHARACTERS)
    .refine((value) => /[\p{L}\p{N}]/u.test(value)),
});

export type Analysis = z.infer<typeof analysisSchema>;
export type AnalysisRequest = z.infer<typeof analysisRequestSchema>;
export type ModelAnalysis = z.infer<typeof modelSchema>;
