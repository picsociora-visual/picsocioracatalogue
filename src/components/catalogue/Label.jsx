// Small bracketed label, e.g. "[  CATALOGUE  ]".
export default function Label({ children }) {
  return <span className="whitespace-nowrap">[&nbsp;&nbsp;{children}&nbsp;&nbsp;]</span>;
}
