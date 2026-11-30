type EmojiName =
  | "arrow-right"
  | "check"
  | "close"
  | "copy"
  | "document"
  | "download"
  | "history"
  | "info"
  | "lock"
  | "mustache"
  | "retry"
  | "search"
  | "shield"
  | "sparkles"
  | "trash"
  | "upload"
  | "waiting"
  | "warning";

export function EmojiIcon({ name, size }: { name: EmojiName; size: number }) {
  const asset = `${import.meta.env.BASE_URL}emojis/${name}`;
  return (
    <picture className="emoji-icon" aria-hidden="true">
      <source
        media="(prefers-reduced-motion: no-preference)"
        srcSet={`${asset}-loop.webp`}
      />
      <img
        src={`${asset}.webp`}
        width={size}
        height={size}
        decoding="async"
        alt=""
        draggable={false}
      />
    </picture>
  );
}
