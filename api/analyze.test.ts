import { afterEach, describe, expect, it, vi } from "vitest";
import { example } from "../src/lib/example";
import { handleAnalysis, splitDocument } from "./analyze";
import { createAnalysisRateLimiter } from "./rate-limit";

const origin = "https://test.example";
const settings = { key: "fake-test-key", origin };
const offerDate = "Ofertę przygotowano 20 listopada 2026 roku.";
const offerExpiry = "Oferta jest ważna do 4 grudnia 2026 roku.";
const deliveryDate = "Planowany koniec wdrożenia to 18 stycznia 2027 roku.";
const source = ["[Strona 1]", offerDate, offerExpiry, deliveryDate].join("\n");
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
const modelResult = {
  ...resultFields,
  document: { ...document, dateEvidence: offerDate },
  dates: [
    { ...example.dates[0], evidence: offerExpiry },
    { ...example.dates[1], evidence: deliveryDate },
  ],
};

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
      ...example,
      document: { ...document, fileName: input.fileName, pages: input.pages },
    });
    expect(input.fileName).not.toBe(fileName);
    expect(input.pages).not.toBe(pages);
  });

  it.each([
    "niepoprawny JSON",
    JSON.stringify({
      ...modelResult,
      document: { ...modelResult.document, language: "język polski" },
    }),
    ...["", "a".repeat(241)].map((evidence) =>
      JSON.stringify({
        ...modelResult,
        dates: [{ ...modelResult.dates[0], evidence }],
      }),
    ),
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

  it("zachowuje jawny pierwszy dzień miesiąca i pomija daty dopowiedziane przez model bez ponawiania żądania", async () => {
    const publication = "Raport wydano we wrześniu 2028 roku.";
    const review = "Przegląd zaplanowano na 1 listopada 2028 roku.";
    const month = "Tabela obejmuje styczeń 2028.";
    const reviewDate = { date: "2028-11-01", context: "przegląd" };
    const provider = {
      ...modelResult,
      document: {
        ...document,
        date: "2028-09-01",
        dateEvidence: publication,
      },
      dates: [
        { ...reviewDate, evidence: review },
        { date: "2028-01-01", context: "okres pomiarów", evidence: month },
      ],
    };
    const fetch = vi
      .fn()
      .mockResolvedValue(providerResponse(JSON.stringify(provider)));
    vi.stubGlobal("fetch", fetch);
    const response = await handleAnalysis(
      request({ ...input, text: [publication, review, month].join("\n") }),
      settings,
    );
    expect(response.status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(1);
    const result = await response.json();
    expect(result.document.date).toBeNull();
    expect(result.document).not.toHaveProperty("dateEvidence");
    expect(result.dates).toEqual([reviewDate]);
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

  it("po scaleniu fragmentów sprawdza daty w oryginalnym tekście", async () => {
    const inspection = "Kontrolę zaplanowano na 1 listopada 2028 roku.";
    const first = "[Strona 1]\n" + inspection + "\n" + "a".repeat(45_000);
    const second =
      "\n\n[Strona 2]\nOkres pomiarów: styczeń 2028.\n" + "b".repeat(22_000);
    const supported = { date: "2028-11-01", context: "kontrola" };
    const fabricated = {
      date: "2028-01-01",
      context: "początek pomiarów",
      evidence: "Pomiary rozpoczęto 1 stycznia 2028 roku.",
    };
    const base = {
      ...modelResult,
      document: { ...document, date: null, dateEvidence: null },
    };
    const firstResult = {
      ...base,
      dates: [{ ...supported, evidence: inspection }],
    };
    const secondResult = { ...base, dates: [fabricated] };
    const merged = {
      ...base,
      dates: [...firstResult.dates, ...secondResult.dates],
    };
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(providerResponse(JSON.stringify(firstResult)))
      .mockResolvedValueOnce(providerResponse(JSON.stringify(secondResult)))
      .mockResolvedValueOnce(providerResponse(JSON.stringify(merged)));
    vi.stubGlobal("fetch", fetch);
    const response = await handleAnalysis(
      request({ ...input, pages: 2, text: first + second }),
      settings,
    );
    expect(response.status).toBe(200);
    expect(fetch).toHaveBeenCalledTimes(3);
    expect((await response.json()).dates).toEqual([supported]);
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
