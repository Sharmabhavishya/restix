import type { CSSProperties } from "react";

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * A number drawn as odometer drums: each digit is a 0-9 strip moved by transform, so a change
 * rolls instead of blinking. No hooks or script, so it works in server and client components;
 * the roll comes from a CSS transition when the text changes. `rollIn` also rolls up from zero
 * when it first appears (@starting-style). Screen readers get the plain text.
 */
export function NumberRoll({ text, rollIn = false, className = "" }: { text: string; rollIn?: boolean; className?: string }) {
  const chars = [...text];
  let digitIndex = 0;
  return (
    <span className={`roll ${rollIn ? "roll-in" : ""} ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden className="roll-row">
        {chars.map((ch, i) => {
          // Keyed from the right, so units stay units when the number grows a digit.
          const key = chars.length - i;
          if (!/\d/.test(ch)) return <span key={`c${key}`} className="roll-char">{ch}</span>;
          const n = digitIndex++;
          return (
            <span key={`d${key}`} className="roll-col">
              <span className="roll-strip" style={{ "--d": ch, "--n": n } as CSSProperties}>
                {DIGITS.map((d) => <span key={d}>{d}</span>)}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
