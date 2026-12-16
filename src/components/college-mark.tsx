import { collegeLogo } from "@/lib/college-logos";

/**
 * A college's own logo, bare, on a ticket or a photo: says which campus at a glance. `onPhoto` keeps it
 * light in both themes. Colleges without a logo show their short name. The name is always there for
 * screen readers and on hover (the three BITS campuses share one logo).
 */
export function CollegeMark({ shortName, onPhoto = false, className = "h-11" }: { shortName: string; onPhoto?: boolean; className?: string }) {
  const logo = collegeLogo(shortName);
  if (!logo) return <span className={`inline-grid flex-none place-items-center font-display text-[15px] leading-none font-extrabold tracking-[-0.02em] ${onPhoto ? "text-white" : "text-ink"} ${className}`}>{shortName}</span>;
  return (
    <span title={shortName} className={`inline-flex flex-none items-center justify-center ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- small, already sized and compressed */}
      <img src={logo.src} width={logo.width} height={logo.height} alt={shortName} loading="lazy" decoding="async" className={`${onPhoto ? "college-logo-light" : "college-logo"} h-full w-auto object-contain ${logo.hasName ? "max-w-[5.25rem]" : "max-w-[4.5rem]"}`} />
    </span>
  );
}
