// The colleges' official logos (from each college's own site or its Wikipedia page, 15 Dec 2026) in
// public/colleges, with one change: the main colour is our ink and second colours our raspberry. On the site they
// are drawn in one colour (globals.css, .college-logo: grayscale), so the raspberry only survives in email pictures. The
// shapes are untouched. They say where ResTix works and nothing more, so never put one next to
// "official", "partner" or "trusted by". [width, height] is the display size in the strip, set by eye
// so round seals and wide wordmarks carry the same weight; files are three times the base height. A
// seal with a ribbon under it is drawn a little larger and moved down (third number, px), so its
// round part is the size of a plain seal and lines up with the names.
const SIZES: Record<string, [number, number, number?]> = {
  "snu": [160, 55],
  "bits": [60, 60],
  "iit-bombay": [62, 60],
  "iit-delhi": [60, 60],
  "iit-madras": [60, 60],
  "iit-kanpur": [60, 60],
  "iit-kharagpur": [54, 60],
  "iit-roorkee": [60, 60],
  "iit-guwahati": [59, 60],
  "iit-hyderabad": [58, 60],
  "iit-bhu": [65, 67, 4],
  "iit-dhanbad": [60, 69, 4],
  "iit-indore": [60, 65, 3],
  "iit-ropar": [61, 67, 4],
  "iit-bhubaneswar": [65, 60],
  "iit-gandhinagar": [60, 60],
  "iit-jodhpur": [60, 66, 3],
  "iit-patna": [60, 60],
  "iit-mandi": [82, 56],
  "iit-tirupati": [86, 52],
  "iit-palakkad": [54, 54],
  "iit-dharwad": [70, 52],
  "iit-bhilai": [58, 60],
  "iit-jammu": [66, 54],
  "iit-goa": [65, 67, 4],
  // 18 Dec 2026: emblems cut from each college's own website logo, in one ink colour (NIT Trichy, NIT Durgapur, VNIT
  // and NSUT from files the owner gave).
  "amity": [52, 60],
  "iiit-allahabad": [59, 60],
  "iiit-bangalore": [72, 60],
  "mahe-manipal": [52, 60],
  "mnit-jaipur": [61, 60],
  "mnnit-allahabad": [46, 60],
  "muj": [52, 60],
  "nit-kurukshetra": [59, 60],
  "nit-rourkela": [62, 60],
  "nit-warangal": [53, 60],
  "thapar": [43, 60],
  "vit": [58, 60],
  "nit-trichy": [60, 60],
  "nit-durgapur": [60, 60],
  "nsut": [60, 60], // short name "NSUT"
  "vnit-nagpur": [54, 60],
  "iiit-delhi": [90, 45],
  "iiit-hyderabad": [90, 53],
  "manit-bhopal": [55, 60],
  "nit-calicut": [51, 60],
  "nitk-surathkal": [65, 60],
  "svnit-surat": [62, 60],
};

/** A square-ish version of a lettering logo, for small tiles where the full lettering can't be read (SNU's own
 *  "SHIV NADAR", stacked). */
const MARKS: Record<string, { src: string; width: number; height: number }> = {
  snu: { src: "/colleges/snu-mark.webp", width: 49, height: 23 },
};
export const collegeMark = (shortName: string) => MARKS[shortName.trim().toLowerCase().replace(/\s+/g, "-")] ?? null;

/** The logo for a college's short name, or null for a college added later without one. */
export function collegeLogo(shortName: string): { src: string; width: number; height: number; dy: number; hasName: boolean } | null {
  const slug = shortName.trim().toLowerCase().replace(/\s+/g, "-");
  const id = slug.startsWith("bits-") ? "bits" : slug; // the three BITS campuses share one logo
  const size = SIZES[id];
  return size ? { src: `/colleges/${id}.webp`, width: size[0], height: size[1], dy: size[2] ?? 0, hasName: id === "snu" } : null;
}
