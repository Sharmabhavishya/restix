import { collegeLogo } from "@/lib/college-logos";

const BOX = { sm: 34, md: 48 } as const;

/**
 * A college's logo on a small tile, for lists and next to names. Logos that are only lettering
 * (SNU) can't be read this small, and later colleges may have no logo: those show the short name.
 */
export function CollegeBadge({ shortName, size = "md", className = "", label = true }: {
  shortName: string;
  size?: keyof typeof BOX;
  className?: string;
  /** false when the college's name is written right next to it (avoids reading it twice). */
  label?: boolean;
}) {
  const logo = collegeLogo(shortName);
  const box = BOX[size];
  const letters = !logo || logo.hasName;
  return (
    <span
      role={label ? "img" : undefined}
      aria-label={label ? shortName : undefined}
      aria-hidden={label ? undefined : true}
      style={{ width: box, height: box }}
      className={`inline-grid flex-none place-items-center overflow-hidden rounded-[8px] bg-raised text-ink ring-1 ring-border ring-inset ${className}`}
    >
      {letters ? (
        <span className={`font-display leading-none font-extrabold tracking-[-0.02em] ${size === "sm" ? "text-[11px]" : "text-[14px]"}`}>
          {shortName.length <= 4 ? shortName : shortName.split(/\s+/).map((w) => w[0]).join("").slice(0, 4)}
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- small, already sized and compressed
        <img src={logo.src} alt="" width={logo.width} height={logo.height} loading="lazy" decoding="async" className="college-logo h-auto max-h-[86%] w-auto max-w-[86%]" />
      )}
    </span>
  );
}
