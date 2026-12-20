import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { collegeLogo, collegeMark } from "./college-logos";

const ROOT = path.resolve(import.meta.dirname, "../..");
const MIGRATION_FILES = [
  "supabase/migrations/20261027000000_init.sql",
  "supabase/migrations/20261214090000_iit_bits_colleges.sql",
  "supabase/migrations/20261218100000_more_colleges.sql",
  "supabase/migrations/20261220110000_verified_colleges_and_tentative_events.sql",
];

function parseCollegeShortNames(sql: string): { slug: string; shortName: string }[] {
  const block = /insert into restix\.colleges\s*\([^)]*\)\s*values([\s\S]*?)on conflict/i.exec(sql);
  if (!block) return [];
  const rows: { slug: string; shortName: string }[] = [];
  const tupleRe = /\(\s*'([^']+)'\s*,\s*'((?:[^']|'')*)'\s*,\s*'((?:[^']|'')*)'\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = tupleRe.exec(block[1])) !== null) {
    rows.push({ slug: m[1], shortName: m[3].replace(/''/g, "'") });
  }
  return rows;
}

describe("college logos", () => {
  const fromMigrations = MIGRATION_FILES.flatMap((rel) =>
    parseCollegeShortNames(readFileSync(path.join(ROOT, rel), "utf8")),
  );

  it("parses all 93 colleges from migrations (including 23 IITs, 3 BITS, NITs, IIITs, IIMs, DU, Ashoka, SNU Chennai)", () => {
    expect(fromMigrations).toHaveLength(93);
    const slugs = new Set(fromMigrations.map((c) => c.slug));
    expect(fromMigrations.filter((c) => c.slug.startsWith("iit-"))).toHaveLength(23);
    expect(fromMigrations.filter((c) => c.slug.startsWith("bits-"))).toHaveLength(3);
    for (const expected of ["snu-chennai", "du", "ashoka", "iim-ahmedabad", "nit-trichy", "iiit-hyderabad"]) {
      expect(slugs.has(expected)).toBe(true);
    }
  });

  it("resolves every college short_name (93 migrations + SNU) to an existing .webp file under public/", () => {
    const allShortNames = [...fromMigrations.map((c) => c.shortName), "SNU"];
    for (const shortName of allShortNames) {
      const logo = collegeLogo(shortName);
      expect(logo, `missing logo mapping for "${shortName}"`).not.toBeNull();
      expect(logo!.src).toMatch(/^\/colleges\/[a-z0-9-]+\.webp$/);
      const diskPath = path.join(ROOT, "public", logo!.src.replace(/^\//, ""));
      expect(existsSync(diskPath), `missing file ${diskPath} for "${shortName}"`).toBe(true);
    }
  });

  it("shares SNU mark for SNU and SNU Chennai", () => {
    const snuLogo = collegeLogo("SNU");
    const snuChennaiLogo = collegeLogo("SNU Chennai");
    expect(snuLogo?.src).toBe("/colleges/snu.webp");
    expect(snuChennaiLogo?.src).toBe("/colleges/snu-mark.webp");
    expect(collegeMark("SNU")?.src).toBe("/colleges/snu-mark.webp");
    expect(collegeMark("SNU Chennai")?.src).toBe("/colleges/snu-mark.webp");
    expect(existsSync(path.join(ROOT, "public/colleges/snu-mark.webp"))).toBe(true);
  });
});
