/** Country names for the Country field's suggestions, built from the browser's own region list. */

// Codes that Intl knows but that are not current countries (old codes, unions, test regions).
const EXCLUDED = new Set(
  "AC AN BU CP CQ CS DD DG DY EA EU EZ FX HV IC NH NT QO RH SU TA TP UK UN VD XA XB YD YU ZR ZZ".split(
    " ",
  ),
);

export interface Country {
  code: string;
  name: string;
}

function buildCountries(): Country[] {
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const seen = new Set<string>();
  const list: Country[] = [];
  for (const a of letters) {
    for (const b of letters) {
      const code = a + b;
      if (EXCLUDED.has(code)) continue;
      let name: string | undefined;
      try {
        name = names.of(code);
      } catch {
        continue;
      }
      if (!name || name === code || seen.has(name)) continue;
      seen.add(name);
      list.push({ code, name });
    }
  }
  return list.sort((x, y) => x.name.localeCompare(y.name));
}

export const COUNTRIES: Country[] = buildCountries();

const byName = new Map(COUNTRIES.map((c) => [c.name.toLowerCase(), c.code]));

/** Flag emoji for a country name from the list (case-insensitive), or "" when unknown. */
export function flagFor(name: string): string {
  const code = byName.get(name.trim().toLowerCase());
  if (!code) return "";
  return String.fromCodePoint(...[...code].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
}
