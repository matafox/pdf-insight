import type { PDFPageProxy } from "pdfjs-dist";
import { createWorker, OEM, PSM, type Worker } from "tesseract.js";

const MAX_SCAN_SIDE = 2_400;
const OCR_TIMEOUT = 40_000;

class OcrTimeout extends Error {}

async function withOcrTimeout<T>(work: Promise<T>): Promise<T> {
  let timer: number | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new OcrTimeout()), OCR_TIMEOUT);
      }),
    ]);
  } finally {
    window.clearTimeout(timer);
  }
}

export async function createPageOcr() {
  const assets = new URL(
    `${import.meta.env.BASE_URL}ocr/`,
    window.location.href,
  );
  let rejectStartup: (error: unknown) => void = () => undefined;
  const startupError = new Promise<never>((_, reject) => {
    rejectStartup = reject;
  });
  const startup = createWorker(["pol", "eng"], OEM.LSTM_ONLY, {
    workerPath: new URL("worker.min.js", assets).href,
    corePath: assets.href,
    langPath: assets.href,
    cachePath: "pdf-insight-ocr-7",
    workerBlobURL: false,
    errorHandler: rejectStartup,
  });

  let worker: Worker;
  try {
    worker = await withOcrTimeout(Promise.race([startup, startupError]));
  } catch (error) {
    void startup.then((loaded) => loaded.terminate()).catch(() => undefined);
    throw error;
  }

  try {
    await withOcrTimeout(
      worker.setParameters({ tessedit_pageseg_mode: PSM.AUTO }),
    );
  } catch (error) {
    await worker.terminate();
    throw error;
  }

  let stopped = false;
  async function stop() {
    stopped = true;
    await worker.terminate();
  }

  return {
    stop,
    async recognize(page: PDFPageProxy): Promise<string> {
      if (stopped) throw new Error("OCR worker stopped.");
      const baseViewport = page.getViewport({ scale: 1 });
      const scale =
        MAX_SCAN_SIDE / Math.max(baseViewport.width, baseViewport.height);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));

      try {
        await page.render({ canvas, viewport, background: "#ffffff" }).promise;
        const { data } = await withOcrTimeout(worker.recognize(canvas));
        return data.text;
      } catch (error) {
        if (error instanceof OcrTimeout) await stop();
        throw error;
      } finally {
        canvas.width = 0;
        canvas.height = 0;
      }
    },
  };
}
