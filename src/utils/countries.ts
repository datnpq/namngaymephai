export interface CountryMeta {
  code: string
  label: string
  center: [number, number]
  zoom: number
}

export const COUNTRY_META: Record<string, CountryMeta> = {
  VN: { code: 'VN', label: 'Việt Nam', center: [108.2772, 14.0583], zoom: 5.2 },
  TH: { code: 'TH', label: 'Thái Lan', center: [100.9925, 15.87], zoom: 5.4 },
  SG: { code: 'SG', label: 'Singapore', center: [103.8198, 1.3521], zoom: 11.2 },
  MY: { code: 'MY', label: 'Malaysia', center: [101.9758, 4.2105], zoom: 5.8 },
  ID: { code: 'ID', label: 'Indonesia', center: [113.9213, -0.7893], zoom: 4.5 },
  LA: { code: 'LA', label: 'Lào', center: [102.4955, 19.8563], zoom: 6.0 },
  KH: { code: 'KH', label: 'Campuchia', center: [104.991, 12.5657], zoom: 6.4 }
}

export const COUNTRY_LABELS: Record<string, string> = Object.fromEntries(
  Object.values(COUNTRY_META).map((c) => [c.code, c.label])
)
