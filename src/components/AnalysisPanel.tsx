import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { type Analysis } from "../lib/schema";
import { EmojiIcon } from "./EmojiIcon";

export type Outcome = {
  result: Analysis;
  ocrPages: number[];
  unreadablePages: number[];
  sample?: boolean;
};
export type AnalysisStatus =
  | { kind: "idle" }
  | { kind: "reading"; ocr?: { page: number; total: number } }
  | { kind: "analyzing" }
  | { kind: "error"; message: string }
  | { kind: "success"; outcome: Outcome };

const typeNames = {
  faktura: "Faktura",
  umowa: "Umowa",
  oferta: "Oferta",
  raport: "Raport",
  inne: "Inny dokument",
};

const dateFormatter = new Intl.DateTimeFormat("pl-PL", {
  dateStyle: "medium",
  timeZone: "UTC",
});
const languageNames = new Intl.DisplayNames(["pl"], { type: "language" });

function LineList({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="detail-section">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function ResultDetails({ result }: { result: Analysis }) {
  return (
    <div className="result-details">
      <LineList title="Podsumowanie">
        <p className="summary">{result.summary}</p>
      </LineList>
      <LineList title="Kluczowe informacje">
        <ul className="key-points">
          {result.keyPoints.map((point, index) => (
            <li key={index}>{point}</li>
          ))}
        </ul>
      </LineList>
      {result.amounts.length > 0 && (
        <LineList title="Kwoty">
          <dl className="detail-list">
            {result.amounts.map((amount, index) => (
              <div key={index}>
                <dt>{amount.context}</dt>
                <dd>
                  {new Intl.NumberFormat("pl-PL", {
                    style: "currency",
                    currency: amount.currency,
                    currencyDisplay: "code",
                  }).format(amount.value)}
                </dd>
              </div>
            ))}
          </dl>
        </LineList>
      )}
      {result.dates.length > 0 && (
        <LineList title="Daty">
          <dl className="detail-list">
            {result.dates.map((item, index) => (
              <div key={index}>
                <dt>{item.context}</dt>
                <dd>{dateFormatter.format(new Date(item.date))}</dd>
              </div>
            ))}
          </dl>
        </LineList>
      )}
      {result.entities.organizations.length > 0 && (
        <LineList title="Organizacje">
          <p>{result.entities.organizations.join(" · ")}</p>
        </LineList>
      )}
      {result.entities.people.length > 0 && (
        <LineList title="Osoby">
          <p>{result.entities.people.join(" · ")}</p>
        </LineList>
      )}
      {result.keywords.length > 0 && (
        <LineList title="Słowa kluczowe">
          <ul className="keywords">
            {result.keywords.map((word, index) => (
              <li key={index}>{word}</li>
            ))}
          </ul>
        </LineList>
      )}
    </div>
  );
}

function ResultView({
  outcome,
  onCopy,
  onDownload,
}: {
  outcome: Outcome;
  onCopy: (result: Analysis) => Promise<boolean>;
  onDownload: (result: Analysis) => void;
}) {
  const [tab, setTab] = useState<"summary" | "json">("summary");
  const [copy, setCopy] = useState<"idle" | "copied" | "error">("idle");
  const tabsId = useId();
  const { result, ocrPages, unreadablePages, sample } = outcome;
  const document = result.document;
  const json = JSON.stringify(result, null, 2);

  function handleTabs(event: KeyboardEvent) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next =
      event.key === "Home" || (event.key.startsWith("Arrow") && tab === "json")
        ? "summary"
        : "json";
    setTab(next);
    window.document.getElementById(`${tabsId}-${next}`)?.focus();
  }

  return (
    <div className="result-content">
      {sample && (
        <p className="inline-note">
          <EmojiIcon name="info" size={16} /> Przykładowy wynik fikcyjnej
          oferty.
        </p>
      )}
      <div className="document-heading">
        <EmojiIcon name="document" size={20} animated={false} />
        <div>
          <h3>{document.title ?? document.fileName}</h3>
          <p>
            {[
              typeNames[document.type],
              `${document.pages} ${document.pages === 1 ? "strona" : "str."}`,
              document.language && languageNames.of(document.language),
              document.date && dateFormatter.format(new Date(document.date)),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>
      {ocrPages.length > 0 && (
        <p className="inline-note">
          <EmojiIcon name="search" size={17} />
          <span>
            {ocrPages.length === 1
              ? `OCR odczytał skan na stronie ${ocrPages[0]}.`
              : `OCR odczytał skany na stronach ${ocrPages.slice(0, 12).join(", ")}${ocrPages.length > 12 ? "…" : ""}.`}
          </span>
        </p>
      )}
      {unreadablePages.length > 0 && (
        <p className="inline-note scan-note">
          <EmojiIcon name="warning" size={17} />
          <span>
            Pominięto strony, których tekstu nie udało się odczytać (
            {unreadablePages.slice(0, 12).join(", ")}
            {unreadablePages.length > 12 ? "…" : ""}).
          </span>
        </p>
      )}
      <div className="result-toolbar">
        <div
          className="tabs"
          role="tablist"
          aria-label="Format wyniku"
          onKeyDown={handleTabs}
        >
          <button
            type="button"
            role="tab"
            id={`${tabsId}-summary`}
            aria-selected={tab === "summary"}
            aria-controls={`${tabsId}-panel`}
            tabIndex={tab === "summary" ? 0 : -1}
            onClick={() => setTab("summary")}
          >
            Podsumowanie
          </button>
          <button
            type="button"
            role="tab"
            id={`${tabsId}-json`}
            aria-selected={tab === "json"}
            aria-controls={`${tabsId}-panel`}
            tabIndex={tab === "json" ? 0 : -1}
            onClick={() => setTab("json")}
          >
            JSON
          </button>
        </div>
        <button
          type="button"
          className="button button-white button-compact"
          onClick={() => onDownload(result)}
        >
          <EmojiIcon name="download" size={15} /> Pobierz JSON
        </button>
      </div>
      <div
        key={tab}
        className="result-scroll"
        id={`${tabsId}-panel`}
        role="tabpanel"
        aria-labelledby={`${tabsId}-${tab}`}
        tabIndex={0}
      >
        {tab === "summary" ? (
          <ResultDetails result={result} />
        ) : (
          <div className="json-container">
            <div className="json-toolbar">
              <button
                type="button"
                className="button button-white button-compact"
                onClick={async () =>
                  setCopy((await onCopy(result)) ? "copied" : "error")
                }
              >
                <EmojiIcon
                  name={copy === "copied" ? "check" : "copy"}
                  size={15}
                />{" "}
                {copy === "copied" ? "Skopiowano" : "Kopiuj JSON"}
              </button>
              {copy === "error" && (
                <span role="status">
                  Kopiowanie niedostępne. Pobierz plik JSON.
                </span>
              )}
            </div>
            <pre tabIndex={0} aria-label="Kod JSON">
              <code>{json}</code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}

export function AnalysisPanel({
  status,
  onRetry,
  onCopy,
  onDownload,
}: {
  status: AnalysisStatus;
  onRetry: () => void;
  onCopy: (result: Analysis) => Promise<boolean>;
  onDownload: (result: Analysis) => void;
}) {
  const pending = status.kind === "reading" || status.kind === "analyzing";
  const ocr = status.kind === "reading" ? status.ocr : undefined;
  return (
    <section
      className="card results-card"
      aria-labelledby="results-heading"
      aria-busy={pending}
    >
      <div className="card-heading results-heading">
        <span className="square-icon" aria-hidden="true">
          <EmojiIcon name="search" size={22} />
        </span>
        <div>
          <h2 id="results-heading">Wynik analizy</h2>
          <p>Podsumowanie i dane w formacie JSON.</p>
        </div>
      </div>
      {status.kind === "success" ? (
        <ResultView
          key={status.outcome.result.document.fileName}
          outcome={status.outcome}
          onCopy={onCopy}
          onDownload={onDownload}
        />
      ) : status.kind === "error" ? (
        <div className="result-state error-state" role="alert">
          <span className="state-icon" aria-hidden="true">
            <EmojiIcon name="warning" size={29} />
          </span>
          <h3>Nie udało się przeanalizować PDF</h3>
          <p>{status.message}</p>
          <button
            type="button"
            className="button button-white"
            onClick={onRetry}
          >
            <EmojiIcon name="retry" size={16} /> Spróbuj ponownie
          </button>
        </div>
      ) : (
        <div className="result-state" role="status" aria-live="polite">
          <span className="state-icon" aria-hidden="true">
            {pending ? (
              <EmojiIcon name="waiting" size={29} />
            ) : (
              <EmojiIcon name="document" size={31} />
            )}
          </span>
          <h3>
            {ocr
              ? "Rozpoznajemy tekst ze skanu"
              : status.kind === "reading"
                ? "Odczytujemy PDF"
                : status.kind === "analyzing"
                  ? "Analizujemy treść"
                  : "Tutaj pojawi się wynik"}
          </h3>
          <p>
            {ocr
              ? `OCR odczytuje stronę ${ocr.page} z ${ocr.total} w przeglądarce.`
              : status.kind === "reading"
                ? "Trwa odczyt warstwy tekstowej dokumentu."
                : status.kind === "analyzing"
                  ? "Gemini przygotowuje podsumowanie i dane."
                  : "Wybierz PDF i uruchom analizę, aby zobaczyć podsumowanie i dane do pobrania."}
          </p>
        </div>
      )}
    </section>
  );
}
