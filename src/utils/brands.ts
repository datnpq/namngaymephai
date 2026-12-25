export interface BrandMeta {
  key: string
  name: string
  logo: string
  color: string
  softBg: string
  border: string
}

// Chỉ có vài chục hãng nhưng brandKey chạy cho từng trạm (~24.000) mỗi lần dựng GeoJSON.
// Khai báo trước BRAND_TABLE vì bảng dấu hiệu bên dưới gọi brandKey ngay lúc nạp module.
const brandKeyCache = new Map<string, string>()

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
    logo: '/icons/marks/chargeplus.jpg',
    color: '#059669',
    softBg: 'rgba(5, 150, 105, 0.1)',
    border: 'rgba(5, 150, 105, 0.24)'
  },
  pvpower: {
    key: 'pvpower',
    name: 'PV Power',
    logo: '/icons/marks/pvpower.jpg',
    color: '#ea580c',
    softBg: 'rgba(234, 88, 12, 0.1)',
    border: 'rgba(234, 88, 12, 0.24)'
  },
  fastplus: {
    key: 'fastplus',
    name: 'Fast+',
    logo: '/icons/marks/fastplus.png',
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

// Icon lấy từ trang App Store chính thức của từng ứng dụng. Bốn hãng chưa có logo chính thức
// (SmartCharge, Trạm điện xanh ô tô, S.Touch, ETEK Charge) tạm dùng chữ viết tắt.
const marks: Record<string, string> = {
  smartcharge: 'smartcharge.svg',
  tramdienxanhoto: 'tramdienxanhoto.svg',
  echargevn: 'echargevn.png',
  stouch: 'stouch.svg',
  isac: 'isac.png',
  efastcharge: 'efastcharge.png',
  vge: 'vge.png',
  evsafe: 'evsafe.png',
  kcharge: 'kcharge.png',
  "bestune": "bestune.png",
  "bitcharge": "bitcharge.png",
  "byd": "byd.png",
  "dongfeng": "dongfeng.png",
  "eboost": "eboost.svg",
  "eskycharge": "eskycharge.png",
  "evia": "evia.png",
  "evpay": "evpay.png",
  "evpower": "evpower.png",
  "fascha": "fascha.png",
  "futaev": "futaev.png",
  "geely": "geely.png",
  "gwm": "gwm.png",
  "hmcharging": "hmcharging.png",
  "hyundai": "hyundai.png",
  "jaecoo": "jaecoo.png",
  "mitsubishi": "mitsubishi.png",
  "omoda": "omoda.png",
  "porsche": "porsche.png",
  "rabbitevc": "rabbitevc.jpg",
  "tmtegreen": "tmtegreen.png",
  "vetc": "vetc.png",
  "volvo": "volvo.png",
  "chargelink": "chargelink.png",
  "etekcharge": "etekcharge.svg",
  "evg": "evg.png",
  "scpay": "scpay.png",
  "nvcharge": "nvcharge.png",
  "wuling": "wuling.png",
  "ford": "ford.svg",
  "mg": "mg.svg",
  "unifycharge": "unifycharge.png",
  "locaev": "locaev.png",
  "khmerev": "khmerev.png",
  "camev": "camev.png",
  "evenergy": "evenergy.png",
  "ev168": "ev168.png"
}

/** Mạng sạc ở Lào, Campuchia: có logo trên bản đồ nhưng không nằm trong danh sách "Báo trạm mới". */
const FOREIGN_BRANDS = ['UnifyCharge', 'Loca EV', 'Khmer EV', 'CAM EV', 'EV Energy', 'EV168']

for (const name of [
  'SmartCharge', 'Trạm điện xanh ô tô', 'E Charge VN', 'S.Touch', 'iSAC',
  'eFast Charge', 'VGE', 'EVsafe', 'K-Charge',
  'Bit Charge', 'EBOOST', 'ESKY Charge', 'EVIA', 'EV Pay', 'EV Power',
  'Fascha', 'FUTA EV', 'HM Charging', 'Rabbit EVC', 'TMT-EGREEN',
  'ChargeLink', 'ETEK Charge', 'EVG', 'SCPAY', 'NVCharge',
  ...FOREIGN_BRANDS
]) {
  const key = brandKey(name)
  BRAND_TABLE[key] = { ...BRAND_TABLE.khac, key, name, logo: '/icons/marks/' + marks[key] }
}

export const REGISTERED_BRANDS: BrandMeta[] = Object.values(BRAND_TABLE)
export const FOREIGN_BRAND_KEYS: ReadonlySet<string> = new Set(FOREIGN_BRANDS.map(brandKey))
export const VETC_LOGO = '/icons/marks/' + marks.vetc
export const REGISTERED_BRAND_KEYS: string[] = Object.keys(BRAND_TABLE)

export function brandKey(brand: string): string {
  let key = brandKeyCache.get(brand)
  if (key === undefined) {
    key = brand
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/đ/g, 'd')
      .replace(/\+/g, 'plus')
      .replace(/[^a-z0-9]/g, '')
    brandKeyCache.set(brand, key)
  }
  return key
}

export function getBrandMeta(brand: string): BrandMeta {
  const key = brandKey(brand)
  return (
    BRAND_TABLE[key] ?? {
      key,
      name: brand,
      logo: marks[key] ? '/icons/marks/' + marks[key] : '/icons/brands/khac.png',
      color: '#475569',
      softBg: 'rgba(71, 85, 105, 0.1)',
      border: 'rgba(71, 85, 105, 0.22)'
    }
  )
}
