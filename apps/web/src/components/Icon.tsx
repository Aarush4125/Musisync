type IconName =
  | "play"
  | "pause"
  | "next"
  | "previous"
  | "forward"
  | "rewind"
  | "volume"
  | "mute"
  | "fullscreen"
  | "music"
  | "party"
  | "plus"
  | "trash"
  | "close"
  | "link";

const paths: Record<IconName, string> = {
  play: "M8 6.5L18 12L8 17.5V6.5Z",
  pause: "M8 6H11V18H8V6ZM13 6H16V18H13V6Z",
  next: "M7 7L14 12L7 17V7ZM15 7H17V17H15V7Z",
  previous: "M17 7V17L10 12L17 7ZM7 7H9V17H7V7Z",
  forward: "M5 8L12 12L5 16V8ZM12 8L19 12L12 16V8Z",
  rewind: "M19 8V16L12 12L19 8ZM12 8V16L5 12L12 8Z",
  volume: "M4 10H8L13 6V18L8 14H4V10ZM16 9C17.2 10 18 11.4 18 12.9C18 14.4 17.2 15.8 16 16.8",
  mute: "M4 10H8L13 6V18L8 14H4V10ZM16 9L20 17M20 9L16 17",
  fullscreen: "M7 4H4V7M17 4H20V7M4 17V20H7M20 17V20H17",
  music: "M14 5V14.5A2.5 2.5 0 1 1 12 12.1V7H19V12.5A2.5 2.5 0 1 1 17 10.1V5H14Z",
  party: "M5 7H19M7 4V10M17 4V10M8 13C8 15.2 9.8 17 12 17C14.2 17 16 15.2 16 13",
  plus: "M12 5V19M5 12H19",
  trash: "M6 7H18M9 7V5H15V7M9 10V17M12 10V17M15 10V17",
  close: "M7 7L17 17M17 7L7 17",
  link: "M10 14L14 10M9 17H7C5.3 17 4 15.7 4 14C4 12.3 5.3 11 7 11H9M15 13H17C18.7 13 20 11.7 20 10C20 8.3 18.7 7 17 7H15"
};

export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
