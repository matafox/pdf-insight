import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { MAX_DOCUMENT_CHARACTERS, type AnalysisRequest } from "./schema";

GlobalWorkerOptions.workerSrc = workerUrl;

export type ExtractedPdf = AnalysisRequest & {
  ocrPages: number[];
  unreadablePages: number[];
};

function normalizeText(text: string) {
  return text
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .trim();
}

const hasText = (text: string) => /[\p{L}\p{N}]/u.test(text);

export async function extractPdf(
  file: File,
  onOcrPage?: (ocr: { page: number; total: number }) => void,
): Promise<ExtractedPdf> {
  const data = new Uint8Array(await file.arrayBuffer());
  const header = new TextDecoder().decode(data.subarray(0, 1024));
  if (!header.includes("%PDF-"))
    throw new Error("Plik nie jest prawidłowym dokumentem PDF.");

  const wasmUrl = new URL(
    `${import.meta.env.BASE_URL}pdf-wasm/`,
    window.location.href,
  ).href;
  const task = getDocument({ data, wasmUrl });
  const unreadablePages: number[] = [];
  const ocrPages: number[] = [];
  const sections: string[] = [];
  let length = 0;
  let ocr: ReturnType<typeof import("./ocr").createPageOcr> | undefined;
  let ocrFailed = false;

  try {
    const pdf = await task.promise;
    if (pdf.numPages > 10_000) throw new Error("Dokument ma zbyt wiele stron.");

    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      try {
        const content = await page.getTextContent();
        let text = normalizeText(
          content.items
            .map((item) =>
              "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
            )
            .join(""),
        );

        if (!hasText(text)) {
          onOcrPage?.({ page: number, total: pdf.numPages });
          try {
            ocr ??= import("./ocr").then(({ createPageOcr }) =>
              createPageOcr(),
            );
            text = normalizeText(await (await ocr).recognize(page));
            if (hasText(text)) ocrPages.push(number);
          } catch {
            ocrFailed = true;
          }
        }

        if (!hasText(text)) {
          unreadablePages.push(number);
          continue;
        }

        const marked = `[Strona ${number}]\n${text}`;
        length += marked.length + 2;
        if (length > MAX_DOCUMENT_CHARACTERS) {
          throw new Error(
            "Tekst przekracza limit analizy. Podziel PDF na mniejsze pliki.",
          );
        }
        sections.push(marked);
      } finally {
        page.cleanup();
      }
    }
    if (sections.length === 0) {
      throw new Error(
        ocrFailed
          ? "Nie udało się odczytać skanu przez OCR. Spróbuj ponownie lub wybierz wyraźniejszy PDF."
          : "Nie znaleziono czytelnego tekstu. Wybierz wyraźniejszy skan lub PDF z warstwą tekstową.",
      );
    }
    return {
      fileName: file.name,
      pages: pdf.numPages,
      text: sections.join("\n\n"),
      ocrPages,
      unreadablePages,
    };
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException")
      throw new Error("Ten PDF jest zabezpieczony hasłem.");
    if (error instanceof Error && error.name.endsWith("Exception")) {
      throw new Error(
        "Nie udało się odczytać tego PDF. Sprawdź, czy plik nie jest uszkodzony.",
      );
    }
    throw error;
  } finally {
    if (ocr) await ocr.then((worker) => worker.stop()).catch(() => undefined);
    await task.destroy();
  }
}
