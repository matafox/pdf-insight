import {
  analysisRequestSchema,
  analysisSchema,
  MAX_DOCUMENT_CHARACTERS,
  type AnalysisRequest,
  type ModelAnalysis,
} from "../src/lib/schema";
import { createGeminiAnalyzer, ProviderError } from "./gemini";
import { createDateEvidenceChecker } from "./date-evidence";

const CHUNK_SIZE = 60_000;
const MAX_BODY_BYTES = MAX_DOCUMENT_CHARACTERS * 6 + 4_096;

type Settings = {
  key?: string;
  model?: string;
  origin?: string;
  rateLimit?: () => number;
};
type Analyzer = ReturnType<typeof createGeminiAnalyzer>;

export function splitDocument(text: string) {
  const chunks: string[] = [];
  let offset = 0;
  while (text.length - offset > CHUNK_SIZE) {
    const limit = offset + CHUNK_SIZE;
    const nearbyPage = text.lastIndexOf("\n\n[Strona ", limit);
    const nearbyLine = text.lastIndexOf("\n", limit);
    const end =
      nearbyPage > offset + CHUNK_SIZE * 0.6
        ? nearbyPage
        : nearbyLine > offset + CHUNK_SIZE * 0.6
          ? nearbyLine + 1
          : limit;
    const safeEnd = /[\uD800-\uDBFF]/.test(text[end - 1]) ? end - 1 : end;
    chunks.push(text.slice(offset, safeEnd));
    offset = safeEnd;
  }
  chunks.push(text.slice(offset));
  return chunks;
}

async function analyzeDocument(
  input: AnalysisRequest,
  analyze: Analyzer,
  signal: AbortSignal,
) {
  const chunks = splitDocument(input.text);
  const directGuidance =
    "Analyze the document whose extracted text is in the user message. Page markers indicate location only.";
  let result: ModelAnalysis;

  if (chunks.length === 1) {
    result = await analyze(chunks[0], directGuidance, signal);
  } else {
    const extracted = await Promise.all(
      chunks.map((chunk, index) =>
        analyze(
          chunk,
          `${directGuidance} This is fragment ${index + 1} of ${chunks.length}. Focus on facts in this fragment.`,
          signal,
        ),
      ),
    );
    result = await analyze(
      JSON.stringify(extracted),
      "The user data contains partial extractions from one document, in page order. Merge the facts, remove duplicate entries and prefer evidence from the main document or explicit amendments. Carry the original date excerpts over verbatim. Use a single summary for the entire document.",
      signal,
    );
  }

  const { date, dateEvidence, ...document } = result.document;
  const supportsDate = createDateEvidenceChecker(input.text, document.language);
  return analysisSchema.parse({
    ...result,
    document: {
      fileName: input.fileName,
      pages: input.pages,
      ...document,
      date:
        date && dateEvidence && supportsDate(date, dateEvidence) ? date : null,
    },
    dates: result.dates
      .filter((entry) => supportsDate(entry.date, entry.evidence))
      .map(({ date, context }) => ({ date, context })),
  });
}

class BodyLimitError extends Error {}

async function readJson(request: Request) {
  const length = Number(request.headers.get("content-length"));
  if (length > MAX_BODY_BYTES) throw new BodyLimitError();
  if (!request.body) throw new SyntaxError("Missing request body");

  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let bytes = 0;
  let json = "";

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_BODY_BYTES) {
        await reader.cancel().catch(() => undefined);
        throw new BodyLimitError();
      }
      json += decoder.decode(value, { stream: true });
    }
    json += decoder.decode();
  } finally {
    reader.releaseLock();
  }

  return JSON.parse(json) as unknown;
}

export async function handleAnalysis(request: Request, settings: Settings) {
  const origin = request.headers.get("origin");
  const cors = new Headers({
    "Cache-Control": "no-store",
    Vary: "Origin",
    "X-Content-Type-Options": "nosniff",
  });
  const error = (status: number, message: string) =>
    Response.json({ error: message }, { status, headers: cors });

  if (!origin || origin !== settings.origin) {
    return error(403, "Żądanie pochodzi z niedozwolonej domeny.");
  }

  cors.set("Access-Control-Allow-Origin", origin);
  if (request.method === "OPTIONS") {
    cors.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    cors.set("Access-Control-Allow-Headers", "Content-Type");
    cors.set("Access-Control-Max-Age", "600");
    return new Response(null, { status: 204, headers: cors });
  }

  if (request.method !== "POST") {
    cors.set("Allow", "POST, OPTIONS");
    return error(405, "Ta metoda jest niedostępna.");
  }

  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  ) {
    return error(415, "Wymagany jest format application/json.");
  }

  const retryAfter = settings.rateLimit?.() ?? 0;
  if (retryAfter > 0) {
    cors.set("Retry-After", String(retryAfter));
    return error(429, "Zbyt wiele żądań. Spróbuj ponownie za chwilę.");
  }

  let raw: unknown;
  try {
    raw = await readJson(request);
  } catch (cause) {
    return cause instanceof BodyLimitError
      ? error(413, "Tekst dokumentu przekracza limit analizy.")
      : error(400, "Nie udało się odczytać żądania.");
  }

  const input = analysisRequestSchema.safeParse(raw);
  if (!input.success)
    return error(400, "Brak tekstu dokumentu lub przekroczony limit analizy.");
  if (!settings.key) return error(503, "Usługa AI czeka na konfigurację.");

  const controller = new AbortController();
  const timeout = AbortSignal.timeout(26_000);
  const signal = AbortSignal.any([request.signal, timeout, controller.signal]);

  try {
    const analyze = createGeminiAnalyzer(
      settings.key,
      settings.model || "gemini-3.5-flash-lite",
    );
    const result = await analyzeDocument(input.data, analyze, signal);
    return Response.json(result, { headers: cors });
  } catch (cause) {
    if (timeout.aborted)
      return error(
        504,
        "Analiza trwała zbyt długo. Spróbuj ponownie lub wybierz krótszy dokument.",
      );
    if (cause instanceof ProviderError && cause.status === 429) {
      return error(
        429,
        "Limit usługi AI został osiągnięty. Spróbuj ponownie za chwilę.",
      );
    }
    if (cause instanceof ProviderError) {
      if (cause.problem === "credentials") {
        return error(
          503,
          "Google Gemini odrzucił konfigurację dostępu do API.",
        );
      }
      if (cause.problem === "model") {
        return error(503, "Wybrany model Google Gemini jest niedostępny.");
      }
      if (cause.problem === "request") {
        return error(502, "Google Gemini odrzucił format zapytania.");
      }
    }
    return error(
      502,
      "Nie udało się uzyskać poprawnego wyniku analizy. Spróbuj ponownie.",
    );
  } finally {
    controller.abort();
  }
}
