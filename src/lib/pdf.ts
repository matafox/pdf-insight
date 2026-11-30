import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { MAX_DOCUMENT_CHARACTERS, type AnalysisRequest } from "./schema";

GlobalWorkerOptions.workerSrc = workerUrl;

export type ExtractedPdf = AnalysisRequest & { unreadablePages: number[] };

export async function extractPdf(file: File): Promise<ExtractedPdf> {
  const data = new Uint8Array(await file.arrayBuffer());
  const header = new TextDecoder().decode(data.subarray(0, 1024));
  if (!header.includes("%PDF-"))
    throw new Error("Plik nie jest prawidłowym dokumentem PDF.");

  const task = getDocument({ data });
  const unreadablePages: number[] = [];
  const sections: string[] = [];
  let length = 0;

  try {
    const pdf = await task.promise;
    if (pdf.numPages > 10_000) throw new Error("Dokument ma zbyt wiele stron.");

    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      try {
        const content = await page.getTextContent();
        const text = content.items
          .map((item) =>
            "str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "",
          )
          .join("")
          .replace(/[^\S\n]+/g, " ")
          .replace(/ *\n */g, "\n")
          .trim();

        if (!/[\p{L}\p{N}]/u.test(text)) {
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
        "PDF nie ma warstwy tekstowej. Wybierz plik z tekstem, który można zaznaczyć.",
      );
    }
    return {
      fileName: file.name,
      pages: pdf.numPages,
      text: sections.join("\n\n"),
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
    await task.destroy();
  }
}
