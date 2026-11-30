import { afterEach, describe, expect, it, vi } from "vitest";
import { example } from "../src/lib/example";
import { handleAnalysis, splitDocument } from "./analyze";
import { createAnalysisRateLimiter } from "./rate-limit";

const origin = "https://test.example";
const settings = { key: "fake-test-key", origin };
const source = "[Strona 1]\nOfertę przygotowano 20 listopada 2026 roku.";
const input = { fileName: "inny-dokument.pdf", pages: 3, text: source };

function request(body: unknown = input, from = origin) {
  return new Request("https://api.example/api/analyze", {
    method: "POST",
    headers: { origin: from, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
function providerResponse(text: string) {
  return Response.json({
    candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }],
  });
}

const {
  document: { fileName, pages, ...document },
  ...resultFields
} = example;
const modelResult = { ...resultFields, document };

afterEach(() => vi.unstubAllGlobals());

describe("API analizy", () => {
  it("oddziela dokument od polecenia i używa rzeczywistych metadanych pliku", async () => {
    const fetch = vi
      .fn<typeof globalThis.fetch>()
      .mockResolvedValue(providerResponse(JSON.stringify(modelResult)));
    vi.stubGlobal("fetch", fetch);
    const response = await handleAnalysis(request(), settings);
    const call = JSON.parse(String(fetch.mock.calls[0][1]?.body));
    expect(call.contents[0].parts[0].text).toBe(source);
    expect(call.systemInstruction.parts[0].text).not.toContain(source);
    expect(response.headers.get("access-control-allow-origin")).toBe(origin);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ...modelResult,
      document: { ...document, fileName: input.fileName, pages: input.pages },
    });
    expect(input.fileName).not.toBe(fileName);
    expect(input.pages).not.toBe(pages);
  });

  it.each([
    "niepoprawny JSON",
    JSON.stringify({
      ...modelResult,
      document: { ...document, language: "język polski" },
    }),
  ])("ponawia błędny wynik dokładnie raz (przypadek %#)", async (invalid) => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(providerResponse(invalid))
      .mockResolvedValueOnce(providerResponse(JSON.stringify(modelResult)));
    vi.stubGlobal("fetch", fetch);
    expect((await handleAnalysis(request(), settings)).status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("odrzuca wynik, gdy obie próby naruszają schemat", async () => {
    const fetch = vi.fn(() => Promise.resolve(providerResponse("{}")));
    vi.stubGlobal("fetch", fetch);
    expect((await handleAnalysis(request(), settings)).status).toBe(502);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("blokuje obce domeny i nieprawidłowy format przed połączeniem z AI", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const denied = await handleAnalysis(
      request(input, "https://other.example"),
      settings,
    );
    expect(denied.status).toBe(403);
    expect(denied.headers.has("access-control-allow-origin")).toBe(false);
    expect(
      (await handleAnalysis(request({ ...input, text: "" }), settings)).status,
    ).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("dzieli długi dokument przy granicach stron bez utraty treści", () => {
    const first = "[Strona 1]\n" + "a".repeat(48_000);
    const second = "\n\n[Strona 2]\n" + "b".repeat(23_000);
    expect(splitDocument(first + second)).toEqual([first, second]);
  });

  it("ogranicza liczbę żądań przed wywołaniem modelu i zachowuje CORS", async () => {
    const consume = createAnalysisRateLimiter();
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const limited = { ...settings, rateLimit: () => consume("client", 0) };

    const responses = await Promise.all(
      Array.from({ length: 8 }, () => handleAnalysis(request({}), limited)),
    );
    expect(responses.every((response) => response.status === 400)).toBe(true);
    const response = await handleAnalysis(request(), limited);

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(response.headers.get("access-control-allow-origin")).toBe(origin);
    expect(fetch).not.toHaveBeenCalled();
    expect(consume("another-client", 0)).toBe(0);
    expect(consume("client", 59_900)).toBe(1);
    expect(consume("client", 60_000)).toBe(0);
  });
});
