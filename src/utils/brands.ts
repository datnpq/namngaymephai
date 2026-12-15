export interface BrandMeta {
  key: string
  name: string
  logo: string
  color: string
  softBg: string
  border: string
}

const BRAND_TABLE: Record<string, BrandMeta> = {
  solarev: {
    key: 'solarev',
    name: 'SolarEV',
    logo: '/icons/brands/solarev.png',
    color: '#1d4ed8',
    softBg: 'rgba(37, 99, 235, 0.1)',
    border: 'rgba(37, 99, 235, 0.24)'
  },
  evercharge: {
    key: 'evercharge',
    name: 'EverCharge',
    logo: '/icons/brands/evercharge.png',
    color: '#15803d',
    softBg: 'rgba(22, 163, 74, 0.11)',
    border: 'rgba(22, 163, 74, 0.26)'
  },
  evone: {
    key: 'evone',
    name: 'EV-One',
    logo: '/icons/brands/evone.png',
    color: '#0f766e',
    softBg: 'rgba(13, 148, 136, 0.12)',
    border: 'rgba(13, 148, 136, 0.26)'
  },
  vinfast: {
    key: 'vinfast',
    name: 'VinFast',
    logo: '/icons/brands/vinfast.png',
    color: '#1456d9',
    softBg: 'rgba(20, 86, 217, 0.1)',
    border: 'rgba(20, 86, 217, 0.24)'
  },
  chargeplus: {
    key: 'chargeplus',
    name: 'Charge+',
    logo: '/icons/brands/chargeplus.png',
    color: '#059669',
    softBg: 'rgba(5, 150, 105, 0.1)',
    border: 'rgba(5, 150, 105, 0.24)'
  },
  pvpower: {
    key: 'pvpower',
    name: 'PV Power',
    logo: '/icons/brands/pvpower.png',
    color: '#ea580c',
    softBg: 'rgba(234, 88, 12, 0.1)',
    border: 'rgba(234, 88, 12, 0.24)'
  },
  fastplus: {
    key: 'fastplus',
    name: 'Fast+',
    logo: '/icons/brands/fastplus.png',
    color: '#7c3aed',
    softBg: 'rgba(124, 58, 237, 0.1)',
    border: 'rgba(124, 58, 237, 0.24)'
  },
  khac: {
    key: 'khac',
    name: 'Khác',
    logo: '/icons/brands/khac.png',
    color: '#475569',
    softBg: 'rgba(71, 85, 105, 0.1)',
    border: 'rgba(71, 85, 105, 0.24)'
  }
}

export const REGISTERED_BRANDS: BrandMeta[] = Object.values(BRAND_TABLE)
export const REGISTERED_BRAND_KEYS: string[] = Object.keys(BRAND_TABLE)

export function brandKey(brand: string): string {
  return brand
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/\+/g, 'plus')
    .replace(/[^a-z0-9]/g, '')
}

export function getBrandMeta(brand: string): BrandMeta {
  const key = brandKey(brand)
  return (
    BRAND_TABLE[key] ?? {
      key,
      name: brand,
      logo: '/icons/brands/khac.png',
      color: '#475569',
      softBg: 'rgba(71, 85, 105, 0.1)',
      border: 'rgba(71, 85, 105, 0.22)'
    }
  )
}
