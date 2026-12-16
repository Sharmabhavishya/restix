import { useId, type ReactNode } from "react";
import { Search } from "lucide-react";

/**
 * A search that rests as a small round button and opens into a field when it's tapped or tabbed to.
 * It stays open while it holds words. All CSS (:focus-within and :placeholder-shown), so it works
 * before any script and the field is a real one from the start. `rest="wide"` starts as a short field,
 * for the page where search is the main thing.
 */
export function SearchExpand({ action, q, label, placeholder, rest = "icon", children, className = "" }: { action: string; q?: string; label: string; placeholder: string; rest?: "icon" | "wide"; /** Hidden inputs that must travel along. */ children?: ReactNode; className?: string }) {
  const id = useId();
  return (
    <form method="get" action={action} role="search" data-rest={rest} className={`sx ${className}`}>
      {children}
      <label htmlFor={id} className="sx-icon"><Search className="size-[18px]" aria-hidden /><span className="sr-only">{label}</span></label>
      <input id={id} name="q" type="search" defaultValue={q} placeholder={placeholder} autoComplete="off" enterKeyHint="search" className="sx-field" />
    </form>
  );
}
