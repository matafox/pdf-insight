import { z } from "zod";
import { analysisSchema, type AnalysisRequest } from "../lib/schema";

const apiUrl = import.meta.env.VITE_API_URL?.trim() || "/api/analyze";
const apiError = z.object({ error: z.string().max(300) });

export async function requestAnalysis(input: AnalysisRequest) {
  let response: Response;
  try {
    response = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(29_000),
    });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error("Upłynął czas analizy. Spróbuj ponownie.");
    }
    throw new Error(
      "Nie udało się połączyć z usługą analizy. Spróbuj ponownie.",
    );
  }

  const raw: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = apiError.safeParse(raw);
    throw new Error(
      parsed.success
        ? parsed.data.error
        : response.status === 429
          ? "Zbyt wiele prób. Odczekaj minutę i spróbuj ponownie."
          : "Usługa analizy jest chwilowo niedostępna. Spróbuj ponownie.",
    );
  }
  const parsed = analysisSchema.safeParse(raw);
  if (!parsed.success)
    throw new Error(
      "Otrzymane dane mają nieprawidłowy format. Spróbuj ponownie.",
    );
  return parsed.data;
}
