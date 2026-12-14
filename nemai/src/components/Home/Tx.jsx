import { useContext } from "react";
import { LangContext } from "./langContext";

/*
 * Thai is written without spaces between words, so browsers may break a line inside a
 * compound word (ส่วน|ตัว). In Thai, the spaces in the copy mark phrase boundaries:
 * each phrase becomes an inline-block that stays on one line whenever it fits.
 */
export default function Tx({ children }) {
  const lang = useContext(LangContext);
  if (lang !== "th" || typeof children !== "string" || !children.includes(" ")) return children;
  const parts = children.split(" ");
  return parts.map((part, i) => (
    <span key={i}>
      <span className="th-phrase">{part}</span>
      {i < parts.length - 1 ? " " : null}
    </span>
  ));
}
