// The colleges' official logos (from each college's own site or its Wikipedia page, 15 Dec 2026) in
// public/colleges, with one change: the main colour is our ink and second colours our raspberry. The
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
};

/** The logo for a college's short name, or null for a college added later without one. */
export function collegeLogo(shortName: string): { src: string; width: number; height: number; dy: number; hasName: boolean } | null {
  const slug = shortName.trim().toLowerCase().replace(/\s+/g, "-");
  const id = slug.startsWith("bits-") ? "bits" : slug; // the three BITS campuses share one logo
  const size = SIZES[id];
  return size ? { src: `/colleges/${id}.webp`, width: size[0], height: size[1], dy: size[2] ?? 0, hasName: id === "snu" } : null;
}
