import { type History } from "../lib/history";
import { EmojiIcon } from "./EmojiIcon";

export function HistoryPanel({
  id,
  open,
  history,
  onClose,
  onToggle,
  onClear,
  onOpen,
}: {
  id: string;
  open: boolean;
  history: History;
  onClose: () => void;
  onToggle: (enabled: boolean) => void;
  onClear: () => void;
  onOpen: (entry: History["entries"][number]) => void;
}) {
  return (
    <div id={id} className="history-reveal" data-open={open} inert={!open}>
      <div className="history-clip">
        <section className="history-panel" aria-labelledby={`${id}-title`}>
          <div className="history-head">
            <h2 id={`${id}-title`}>
              <EmojiIcon name="history" size={25} /> Historia analiz
            </h2>
            <button
              type="button"
              className="icon-button"
              aria-label="Zamknij historię"
              onClick={onClose}
            >
              <EmojiIcon name="close" size={18} animated={false} />
            </button>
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
                    <button type="button" onClick={() => onOpen(entry)}>
                      <EmojiIcon name="document" size={17} animated={false} />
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
        </section>
      </div>
    </div>
  );
}
