import { useEffect, useRef } from "react";
import { type History } from "../lib/history";
import { EmojiIcon } from "./EmojiIcon";

export function HistoryDialog({
  history,
  onToggle,
  onClear,
  onOpen,
}: {
  history: History;
  onToggle: (enabled: boolean) => void;
  onClear: () => void;
  onOpen: (entry: History["entries"][number]) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="history-dialog"
      aria-labelledby="history-title"
    >
      <div className="history-head">
        <h2 id="history-title">
          <EmojiIcon name="history" size={20} /> Historia analiz
        </h2>
        <form method="dialog">
          <button
            type="submit"
            className="icon-button"
            aria-label="Zamknij historię"
          >
            <EmojiIcon name="close" size={20} />
          </button>
        </form>
      </div>
      <label className="history-toggle">
        <input
          type="checkbox"
          checked={history.enabled}
          onChange={(event) => onToggle(event.currentTarget.checked)}
        />
        Zapisuj wyniki w tej przeglądarce
      </label>
      <p>
        Lokalnie zapisujemy do pięciu wyników. Wyłączenie historii usuwa
        zapisane wpisy.
      </p>
      {history.entries.length > 0 && (
        <>
          <ul className="history-list">
            {history.entries.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => {
                    onOpen(entry);
                    dialog.current?.close();
                  }}
                >
                  <EmojiIcon name="document" size={17} />
                  <span>
                    {entry.result.document.title ??
                      entry.result.document.fileName}
                  </span>
                  <time dateTime={entry.savedAt}>
                    {new Date(entry.savedAt).toLocaleDateString("pl-PL")}
                  </time>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="button button-white button-compact"
            onClick={onClear}
          >
            <EmojiIcon name="trash" size={15} /> Wyczyść historię
          </button>
        </>
      )}
    </dialog>
  );
}
