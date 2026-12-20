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
  // 20 Dec 2026: remaining NITs, top IIITs, IIMs/management schools, and universities (verified portals/Wikimedia).
  "nit-silchar": [59, 60],
  "nit-hamirpur": [61, 60],
  "nit-jalandhar": [57, 60],
  "nit-jamshedpur": [50, 60],
  "nit-raipur": [54, 60],
  "nit-patna": [60, 60],
  "nit-goa": [60, 60],
  "nit-delhi": [60, 60],
  "nit-agartala": [52, 60],
  "iiitdm-kancheepuram": [60, 60],
  "iiit-lucknow": [68, 60],
  "iiit-pune": [60, 60],
  "iiitm-gwalior": [43, 60],
  "iiitdm-jabalpur": [60, 60],
  "iim-ahmedabad": [120, 18],
  "iim-bangalore": [79, 60],
  "iim-calcutta": [62, 60],
  "iim-lucknow": [67, 60],
  "iim-indore": [37, 60],
  "iim-kozhikode": [58, 60],
  "xlri": [75, 60],
  "mdi-gurgaon": [120, 21],
  "spjimr": [120, 46],
  "iift": [88, 60],
  "ashoka": [120, 43],
  "flame": [120, 48],
  "krea": [113, 60],
  "plaksha": [120, 36],
  "delhi-university": [60, 60],
  "dtu": [60, 60],
  "jadavpur": [60, 60],
  "coep": [49, 60],
  "vjti": [42, 60],
  "anna-university": [63, 60],
  "pec-chandigarh": [91, 60],
  "rvce": [60, 60],
  "pes-university": [120, 57],
  "bmsce": [60, 60],
  "da-iict": [60, 60],
  "lnmiit": [120, 56],
  "srmist": [120, 41],
  "symbiosis": [120, 42],
  "christ-university": [60, 60],
  "nmims": [120, 41],
};

/** A square-ish version of a lettering logo, for small tiles where the full lettering can't be read (SNU's own
 *  "SHIV NADAR", stacked). */
const MARKS: Record<string, { src: string; width: number; height: number }> = {
  snu: { src: "/colleges/snu-mark.webp", width: 49, height: 23 },
};
const slugify = (shortName: string) => shortName.trim().toLowerCase().replace(/\s+/g, "-");

export const collegeMark = (shortName: string) => {
  const slug = slugify(shortName);
  return MARKS[slug === "snu-chennai" ? "snu" : slug] ?? null;
};

/** The logo for a college's short name, or null for a college added later without one. */
export function collegeLogo(shortName: string): { src: string; width: number; height: number; dy: number; hasName: boolean } | null {
  const slug = slugify(shortName);
  if (slug === "snu-chennai") return { ...MARKS.snu, dy: 0, hasName: false };
  const id = slug.startsWith("bits-") ? "bits" : slug; // the three BITS campuses share one logo
  const size = SIZES[id];
  return size ? { src: `/colleges/${id}.webp`, width: size[0], height: size[1], dy: size[2] ?? 0, hasName: id === "snu" } : null;
}
