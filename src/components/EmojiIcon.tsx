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

export function EmojiIcon({
  name,
  size,
  className = "",
}: {
  name: EmojiName;
  size: number;
  className?: string;
}) {
  return (
    <img
      className={`emoji-icon ${className}`}
      src={`${import.meta.env.BASE_URL}emojis/${name}.webp`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      draggable={false}
    />
  );
}
