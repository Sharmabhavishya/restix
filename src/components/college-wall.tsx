import { collegeLogo } from "@/lib/college-logos";

type College = { slug: string; name: string; shortName: string };

/**
 * The colleges as a wall of small cards in three columns that drift past each other, each card the
 * official logo with the short name. Holds still under a cursor and with reduced motion (then it
 * simply shows the first rows). Decoration: the names are read out once, as one sentence.
 */
export function CollegeWall({ colleges }: { colleges: College[] }) {
  const columns = [0, 1, 2].map((n) => colleges.filter((_, i) => i % 3 === n));
  return (
    <div className="relative">
      <p className="sr-only">Colleges on ResTix: {colleges.map((c) => c.name).join(", ")}.</p>
      <div aria-hidden className="college-wall grid h-[23rem] grid-cols-3 gap-2.5 overflow-hidden sm:h-[28rem] sm:gap-4 lg:h-[34rem]">
        {columns.map((col, n) => (
          <div key={n} className={`wall-col wall-col-${n} flex flex-col`}>
            {[0, 1].map((copy) => (
              <div key={copy} className="flex flex-none flex-col">
                {col.map((c) => {
                  const logo = collegeLogo(c.shortName);
                  return (
                    <div key={c.slug} className="mb-2.5 flex aspect-[6/5] flex-col items-center justify-center gap-2 rounded-[18px] border border-border bg-surface px-2 text-ink sm:mb-4 sm:gap-3 sm:rounded-[22px]">
                      {logo && (
                        // eslint-disable-next-line @next/next/no-img-element -- small, already sized and compressed
                        <img src={logo.src} width={logo.width} height={logo.height} alt="" decoding="async" className={`college-logo ${logo.hasName ? "h-auto w-[70%]" : "h-[46%] w-auto max-w-[70%] object-contain"}`} />
                      )}
                      {!logo?.hasName && <span className="text-center text-[12px] leading-tight font-semibold sm:text-[15px]">{c.shortName}</span>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
