export const EMPTY_MAP_FILTERS = { daerah: '', jenis: '', pbt: '', facility: [] };

export function toQuery(filters) {
  const params = new URLSearchParams();
  ['daerah', 'jenis', 'pbt'].forEach((key) => { if (filters[key]) params.set(key, filters[key]); });
  filters.facility.forEach((id) => params.append('facility', id));
  return params.toString();
}
