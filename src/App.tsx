import { useId, useRef, useState } from "react";
import { requestAnalysis } from "./api/analysis";
import {
  AnalysisPanel,
  type AnalysisStatus,
  type Outcome,
} from "./components/AnalysisPanel";
import { EmojiIcon } from "./components/EmojiIcon";
import { HistoryPanel } from "./components/HistoryPanel";
import { UploadPanel } from "./components/UploadPanel";
import { example } from "./lib/example";
import { readHistory, writeHistory, type History } from "./lib/history";
import { MAX_FILE_BYTES, type Analysis } from "./lib/schema";

export function App() {
  const [file, setFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [status, setStatus] = useState<AnalysisStatus>({ kind: "idle" });
  const [history, setHistory] = useState(readHistory);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const historyId = useId();
  const historyButton = useRef<HTMLButtonElement>(null);
  const busy = status.kind === "reading" || status.kind === "analyzing";

  function closeHistory() {
    setHistoryOpen(false);
    historyButton.current?.focus();
  }

  function updateHistory(next: History) {
    setHistory(next);
    setStorageError(!writeHistory(next));
  }

  function selectFile(selected: File) {
    setUploadError("");
    if (!selected.name.toLowerCase().endsWith(".pdf") || selected.size === 0) {
      setUploadError("Wybierz niepusty plik w formacie PDF.");
      return;
    }
    if (selected.size > MAX_FILE_BYTES) {
      setUploadError("Plik przekracza limit 10 MB.");
      return;
    }
    setFile(selected);
    setStatus({ kind: "idle" });
  }

  async function analyze() {
    if (!file || busy) return;
    setHistoryOpen(false);
    setUploadError("");
    setStatus({ kind: "reading" });

    try {
      const { extractPdf } = await import("./lib/pdf");
      const { unreadablePages, ...input } = await extractPdf(file);
      setStatus({ kind: "analyzing" });
      const result = await requestAnalysis(input);
      const outcome: Outcome = { result, unreadablePages };
      setStatus({ kind: "success", outcome });
      if (history.enabled) {
        updateHistory({
          enabled: true,
          entries: [
            {
              ...outcome,
              id: crypto.randomUUID(),
              savedAt: new Date().toISOString(),
            },
            ...history.entries,
          ].slice(0, 5),
        });
      }
    } catch (cause) {
      setStatus({
        kind: "error",
        message:
          cause instanceof Error
            ? cause.message
            : "Wystąpił błąd. Spróbuj ponownie.",
      });
    }
  }

  function download(result: Analysis) {
    const url = URL.createObjectURL(
      new Blob([`${JSON.stringify(result, null, 2)}\n`], {
        type: "application/json",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = result.document.fileName.replace(/\.pdf$/i, "") + ".json";
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copy(result: Analysis) {
    try {
      await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
      return true;
    } catch {
      return false;
    }
  }

  return (
    <>
      <header
        className="site-header"
        onKeyDown={(event) => {
          if (event.key === "Escape" && historyOpen) {
            event.preventDefault();
            closeHistory();
          }
        }}
      >
        <div className="shell site-header-inner">
          <div className="brand">
            <picture className="brand-icon" aria-hidden="true">
              <source
                media="(prefers-reduced-motion: no-preference)"
                srcSet={`${import.meta.env.BASE_URL}emojis/mustache-loop.webp`}
              />
              <EmojiIcon name="mustache" size={33} />
            </picture>
            PDF Insight
          </div>
          <button
            type="button"
            ref={historyButton}
            className="button history-button"
            disabled={busy}
            aria-expanded={historyOpen}
            aria-controls={historyId}
            onClick={() => setHistoryOpen((open) => !open)}
          >
            <EmojiIcon name="history" size={17} /> Historia
          </button>
        </div>
        <div className="shell">
          <HistoryPanel
            id={historyId}
            open={historyOpen}
            history={history}
            onClose={closeHistory}
            onToggle={(enabled) =>
              updateHistory({
                enabled,
                entries: enabled ? history.entries : [],
              })
            }
            onClear={() =>
              updateHistory({ enabled: history.enabled, entries: [] })
            }
            onOpen={(entry) => {
              setStatus({ kind: "success", outcome: entry });
              closeHistory();
            }}
          />
        </div>
      </header>
      <main className="shell">
        <div className="intro">
          <h1>Analiza dokumentów PDF</h1>
          <p>
            Podsumowanie, kluczowe informacje i dane gotowe do pobrania jako
            JSON.
          </p>
        </div>
        <div className="workspace">
          <div>
            <UploadPanel
              file={file}
              busy={busy}
              onSelect={selectFile}
              onClear={() => {
                setFile(null);
                setStatus({ kind: "idle" });
                setUploadError("");
              }}
              onAnalyze={() => void analyze()}
              onExample={() =>
                setStatus({
                  kind: "success",
                  outcome: {
                    result: example,
                    unreadablePages: [],
                    sample: true,
                  },
                })
              }
            />
            {uploadError && (
              <p className="upload-error" role="alert">
                {uploadError}
              </p>
            )}
          </div>
          <AnalysisPanel
            status={status}
            onRetry={() => void analyze()}
            onCopy={copy}
            onDownload={download}
          />
        </div>
        {storageError && (
          <p className="upload-error" role="status">
            Przeglądarka blokuje zapis historii.
          </p>
        )}
        <footer className="shell-footer">
          <EmojiIcon name="shield" size={16} /> Plik źródłowy pozostaje w Twojej
          przeglądarce.
        </footer>
      </main>
    </>
  );
}
