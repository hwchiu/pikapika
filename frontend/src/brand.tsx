import letters from "./pikadex.svg";

export function Brand() {
  return (
    <span className="brand">
      <img src="/book.svg" alt="" width="36" height="42" />
      <img src={letters} width="129" height="30" alt="Pikadex" />
    </span>
  );
}

const icons = [
  <>
    <path d="M2 8Q2 6 4 5L3.5 1.8Q6.5 2.3 9 5Q11 5.4 12 7Q13 5.4 15 5Q17.5 2.3 20.5 1.8L20 5Q22 6 22 8V21Q17 19 12 22Q7 19 2 21Z" />
    <path d="M12 7V22M2 19Q7 17 12 20Q17 17 22 19" fill="none" />
  </>,
  <>
    <rect x="2.5" y="4" width="19" height="18" rx="3" />
    <path d="M3 9H21" />
    <g fill="white">
      <rect x="6.5" y="1.5" width="3" height="5" rx="1.5" />
      <rect x="14.5" y="1.5" width="3" height="5" rx="1.5" />
    </g>
    <path
      className="inset"
      strokeWidth="1"
      d="M12 11H16L13 14.5H15.5L10 20L11.5 16H9Z"
    />
  </>,
  <>
    <path d="M12 21.5C9 19 1.5 14 1.5 8.7C1.5 2.8 8 .5 12 6C16 .5 22.5 2.8 22.5 8.7C22.5 14 15 19 12 21.5Z" />
    <path
      className="inset"
      strokeWidth="1.1"
      d="M16 5.8Q16.6 8.6 19.2 9Q16.6 9.5 16 12.2Q15.4 9.5 12.8 9Q15.4 8.6 16 5.8Z"
    />
  </>,
  <>
    <path d="M3 9V19Q3 21 5 21H19Q21 21 21 19V9Z" />
    <path d="M1.6 7L5 3H19L22.4 7Q23 9.5 21 9.5H3Q1 9.5 1.6 7Z" />
    <path fill="none" d="M9 15L11 17L15.5 12.5" />
  </>,
  <>
    <path d="M21 49L12 46L14 40L6 39L2 24L14 21L15 32L21 32L18 42L24 43Z" />
    <path d="M59 49L68 46L66 40L74 39L78 25Q78 18 71 23Q65 17 65 25L65 32L59 32L62 42L56 43Z" />
    <path d="M39 48Q36 54 22 52Q11 51 18 36L21 31Q14 26 19 18Q11 12 9 4Q18 5 25 13L31 12Q32 6 38 2Q40 8 37 15Q43 20 40 28L36 32Q43 38 39 48Z" />
    <path d="M40 48Q45 54 58 52Q69 51 62 36L59 31Q66 26 61 18Q69 12 71 4Q62 5 55 13L49 12Q48 6 42 2Q40 8 43 15Q37 21 40 28L44 32Q37 39 40 48Z" />
    <path
      d="M10 5L16 7L13 11ZM38 3L34 8L38 9ZM70 5L64 7L67 11ZM42 3L46 8L42 9Z"
      strokeWidth="2"
      fill="#081435"
    />
    <path d="M18 38L25 39M62 38L55 39" />
  </>,
];
export function TabIcon({ index }: { index: number }) {
  return (
    <svg
      className="tab-icon"
      aria-hidden="true"
      viewBox={index === 4 ? "0 0 80 56" : "0 0 24 24"}
      width={index === 4 ? 34 : 24}
      height="24"
      stroke="#081435"
      strokeWidth={index === 4 ? 3.6 : 1.9}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      {icons[index]}
    </svg>
  );
}
