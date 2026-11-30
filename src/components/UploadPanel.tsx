import { useRef, useState, type DragEvent } from "react";
import { EmojiIcon } from "./EmojiIcon";

type Props = {
  file: File | null;
  busy: boolean;
  error: string;
  onSelect: (file: File) => void;
  onClear: () => void;
  onAnalyze: () => void;
  onExample: () => void;
};

export function UploadPanel({
  file,
  busy,
  error,
  onSelect,
  onClear,
  onAnalyze,
  onExample,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);

  function handleDrag(event: DragEvent<HTMLElement>, entering: boolean) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current + (entering ? 1 : -1));
    setDragging(dragDepth.current > 0);
  }

  return (
    <section className="card upload-card" aria-labelledby="upload-heading">
      <div className="card-heading">
        <span className="square-icon" aria-hidden="true">
          <EmojiIcon name="upload" size={21} animated={false} />
        </span>
        <div>
          <h2 id="upload-heading">Wgraj dokument</h2>
          <p>Wybierz plik PDF do analizy.</p>
        </div>
      </div>

      <div
        className={dragging ? "dropzone dropzone-active" : "dropzone"}
        onDragEnter={(event) => handleDrag(event, true)}
        onDragLeave={(event) => handleDrag(event, false)}
        onDragOver={(event) => {
          if (event.dataTransfer.types.includes("Files"))
            event.preventDefault();
        }}
        onDrop={(event) => {
          event.preventDefault();
          dragDepth.current = 0;
          setDragging(false);
          const dropped = event.dataTransfer.files.item(0);
          if (dropped && !busy) onSelect(dropped);
        }}
      >
        <span className="drop-icon" aria-hidden="true">
          <EmojiIcon name="upload" size={26} />
        </span>
        <strong>Przeciągnij i upuść PDF</strong>
        <span className="drop-hint">lub wybierz plik z urządzenia</span>
        <input
          ref={input}
          type="file"
          accept=".pdf,application/pdf"
          hidden
          onChange={(event) => {
            const picked = event.currentTarget.files?.item(0);
            if (picked) onSelect(picked);
            event.currentTarget.value = "";
          }}
        />
        <button
          type="button"
          className="button button-white"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          Wybierz plik
        </button>
        <span className="file-limit">PDF · maks. 10 MB</span>
      </div>

      {file && (
        <div className="selected-file">
          <EmojiIcon name="document" size={18} animated={false} />
          <div>
            <strong title={file.name}>{file.name}</strong>
            <span>
              {new Intl.NumberFormat("pl-PL", {
                maximumFractionDigits: 2,
              }).format(file.size / 1024 / 1024)}{" "}
              MB
            </span>
          </div>
          <button
            type="button"
            className="icon-button"
            disabled={busy}
            onClick={onClear}
            aria-label="Usuń wybrany plik"
          >
            <EmojiIcon name="close" size={17} animated={false} />
          </button>
        </div>
      )}

      {error && (
        <p className="upload-error" role="alert">
          {error}
        </p>
      )}

      <p className="privacy-note">
        <EmojiIcon name="lock" size={16} animated={false} />
        <span>
          PDF jest odczytywany w przeglądarce. Po rozpoczęciu analizy jego tekst
          trafia do Google Gemini.
        </span>
      </p>

      <button
        type="button"
        className="button button-primary"
        disabled={!file || busy}
        onClick={onAnalyze}
      >
        <EmojiIcon name="sparkles" size={17} />{" "}
        {busy ? "Analiza w toku…" : "Analizuj dokument"}
      </button>
      <button
        type="button"
        className="example-link"
        disabled={busy}
        onClick={onExample}
      >
        Zobacz przykładowy wynik <EmojiIcon name="arrow-right" size={15} />
      </button>
    </section>
  );
}
