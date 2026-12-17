// City list built from GeoNames (geonames.org, CC BY 4.0): places with 15,000+ people,
// largest first. Each city carries its timezone name, so daylight-saving rules still
// come from the phone and never go stale here.
type CityRow = [name: string, ascii: string | 0, country: string, admin: number, lat: number, lon: number, zone: number];
type CityData = { zones: string[]; admins: string[]; countries: Record<string, string>; cities: CityRow[] };

export type City = {
  key: string;
  latitude: number;
  longitude: number;
  city: string;
  country: string;
  timezone: string;
  label: string;
};

let data: CityData | null = null;
let keys: string[] | null = null;

function load() {
  if (!data || !keys) {
    // Loaded on first search so the 1.5 MB list costs nothing at startup.
    data = require('@/assets/data/cities.json') as CityData;
    keys = data.cities.map(([name, ascii]) => (ascii ? `${ascii}\n${name}` : name).toLowerCase());
  }
  return { data, keys };
}

function fold(text: string) {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/** Cities whose name starts with the text, then those containing it as a later word. */
export function searchCities(text: string, limit = 8): City[] {
  const query = fold(text);
  if (query.length < 2) return [];
  const { data, keys } = load();
  const raw = text.toLowerCase().trim();
  const starts: number[] = [];
  const contains: number[] = [];

  for (let i = 0; i < keys.length && starts.length < limit; i++) {
    const key = keys[i];
    if (key.startsWith(query) || key.includes(`\n${raw}`)) starts.push(i);
    else if (contains.length < limit && (key.includes(` ${query}`) || key.includes(`-${query}`))) contains.push(i);
  }

  return [...starts, ...contains].slice(0, limit).map((i) => {
    const [name, , code, admin, latitude, longitude, zone] = data.cities[i];
    const country = data.countries[code];
    return {
      key: String(i),
      latitude,
      longitude,
      city: name,
      country,
      timezone: data.zones[zone],
      label: [name, data.admins[admin], country].filter(Boolean).join(', '),
    };
  });
}
