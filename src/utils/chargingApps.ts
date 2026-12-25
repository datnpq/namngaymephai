import { isVetcPartner } from './networks.ts'

export interface ChargingApp {
  id: string
  /** Tên hãng khớp với Station.brand (hoặc 'VETC' cho ứng dụng liên mạng). */
  brand: string
  /** Danh sách hãng phụ dùng chung ứng dụng này. */
  aliases?: string[]
  /** Tên hiển thị chính thức của ứng dụng trên App Store / Google Play. */
  name: string
  iosUrl?: string
  androidUrl?: string
  vehicle?: 'car' | 'bike' | 'all'
  roaming?: boolean
  note?: string
}

export interface StoreLink {
  store: 'ios' | 'android'
  label: string
  url: string
}

/**
 * Danh mục ứng dụng sạc chính thức tại Việt Nam.
 * Mọi liên kết App Store / Google Play đều trỏ trực tiếp tới trang phát hành chính thức.
 */
export const CHARGING_APPS: readonly ChargingApp[] = [
  {
    id: 'vetc',
    brand: 'VETC',
    name: 'VETC',
    iosUrl: 'https://apps.apple.com/vn/app/vetc/id1190447960',
    androidUrl: 'https://play.google.com/store/apps/details?id=vn.com.vetc.app',
    vehicle: 'car',
    roaming: true,
    note: 'Sạc liên mạng (eRoaming) cho 9 đối tác: EBOOST, ESKY Charge, ChargeLink, Rabbit EVC, NVCharge, EVG, EVsafe…'
  },
  {
    id: 'vinfast',
    brand: 'VinFast',
    name: 'VinFast',
    iosUrl: 'https://apps.apple.com/vn/app/vinfast/id1592816336',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.vinfast.companion.app',
    vehicle: 'car',
    note: 'Hệ thống trạm sạc ô tô điện V-GREEN / VinFast toàn quốc'
  },
  {
    id: 'vinfast-escooter',
    brand: 'VinFast',
    name: 'VinFast E-Scooter',
    iosUrl: 'https://apps.apple.com/vn/app/vinfast-e-scooter/id1464483545',
    androidUrl: 'https://play.google.com/store/apps/details?id=vn.vinfast.ecosystem',
    vehicle: 'bike',
    note: 'Dành cho xe máy điện VinFast'
  },
  {
    id: 'eboost',
    brand: 'EBOOST',
    name: 'EBOOST',
    iosUrl: 'https://apps.apple.com/vn/app/eboost-ev-charging-network/id1518976924',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.evida.eboost',
    vehicle: 'all',
    note: 'Trạm sạc ô tô & xe máy điện · có hỗ trợ VETC'
  },
  {
    id: 'evone',
    brand: 'EV-One',
    name: 'EV ONE',
    iosUrl: 'https://apps.apple.com/vn/app/ev-one/id6458929743',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.evone.customer',
    vehicle: 'car',
    note: 'Mạng lưới trạm sạc nhanh DC & AC EV-One'
  },
  {
    id: 'tmtegreen',
    brand: 'TMT-EGREEN',
    name: 'TMT EGREEN',
    iosUrl: 'https://apps.apple.com/vn/app/tmt-egreen/id6762349874',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.tmt.egreen',
    vehicle: 'car',
    note: 'Hệ thống trạm sạc TMT-EGREEN'
  },
  {
    id: 'eskycharge',
    brand: 'ESKY Charge',
    name: 'Esky Charge',
    iosUrl: 'https://apps.apple.com/vn/app/esky-charge/id6751217187',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.eskycorp.evcharging',
    vehicle: 'car',
    note: 'Trạm sạc ESKY Charge · có hỗ trợ VETC'
  },
  {
    id: 'chargeplus',
    brand: 'Charge+',
    name: 'CHARGE+',
    iosUrl: 'https://apps.apple.com/vn/app/charge/id1481750244',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.chargeplus.chargeapp',
    vehicle: 'car',
    note: 'Mạng trạm sạc Charge+ Đông Nam Á'
  },
  {
    id: 'evpower',
    brand: 'EV Power',
    aliases: ['E Charge VN'],
    name: 'E Charge VN',
    iosUrl: 'https://apps.apple.com/vn/app/e-charge-vn/id6808278485',
    androidUrl: 'https://play.google.com/store/apps/details?id=vn.evpower.app',
    vehicle: 'car',
    note: 'Ứng dụng sạc chính thức cho trạm EV Power / E Charge VN'
  },
  {
    id: 'hmcharging',
    brand: 'HM Charging',
    name: 'HM Charging',
    iosUrl: 'https://apps.apple.com/vn/app/hm-charging/id6785895613',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.hm.charging.app',
    vehicle: 'car',
    note: 'Hệ thống trạm sạc Hoàng Minh EV'
  },
  {
    id: 'bitcharge',
    brand: 'Bit Charge',
    name: 'B HUB',
    iosUrl: 'https://apps.apple.com/vn/app/b-hub/id6808278164',
    androidUrl: 'https://play.google.com/store/apps/details?id=vn.bitcharge.bhub',
    vehicle: 'car',
    note: 'Ứng dụng chính thức của hệ thống trạm sạc Bit Charge'
  },
  {
    id: 'evercharge',
    brand: 'EverCharge',
    name: 'EverCharge',
    iosUrl: 'https://apps.apple.com/vn/app/evercharge/id6459793707',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.everpower.app',
    vehicle: 'car',
    note: 'Hệ thống trạm sạc EverCharge'
  },
  {
    id: 'rabbitevc',
    brand: 'Rabbit EVC',
    name: 'Rabbit EVC',
    iosUrl: 'https://apps.apple.com/vn/app/rabbit-evc/id6449299849',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.solarz.rabbitevc',
    vehicle: 'car',
    note: 'Trạm sạc Rabbit EVC · có hỗ trợ VETC'
  },
  {
    id: 'solarev',
    brand: 'SolarEV',
    name: 'SolarEV',
    iosUrl: 'https://apps.apple.com/vn/app/solarev-tr%E1%BA%A1m-s%E1%BA%A1c-xe-%C4%91i%E1%BB%87n/id6470471363',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.solarev.solarev',
    vehicle: 'car',
    note: 'Mạng lưới trạm sạc SolarEV'
  },
  {
    id: 'evpay',
    brand: 'EV Pay',
    name: 'EvPay',
    iosUrl: 'https://apps.apple.com/vn/app/evpay/id6494020610',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.evpay.charging',
    vehicle: 'car',
    note: 'Hệ thống trạm sạc EV Pay'
  },
  {
    id: 'futaev',
    brand: 'FUTA EV',
    name: 'FUTA EV',
    iosUrl: 'https://apps.apple.com/vn/app/futa-ev-tr%E1%BA%A1m-s%E1%BA%A1c-xe-%C4%91i%E1%BB%87n/id6780456408',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.futaev.driver',
    vehicle: 'car',
    note: 'Hệ thống trạm sạc FUTA EV Power'
  },
  {
    id: 'chargelink',
    brand: 'ChargeLink',
    name: 'ChargeLink',
    iosUrl: 'https://apps.apple.com/vn/app/chargelink-ev-charging/id6747387046',
    androidUrl: 'https://play.google.com/store/apps/details?id=vn.chargelink.mobile',
    vehicle: 'car',
    note: 'Trạm sạc ChargeLink · có hỗ trợ VETC'
  },
  {
    id: 'evg',
    brand: 'EVG',
    name: 'EVG Hub',
    iosUrl: 'https://apps.apple.com/vn/app/evg-hub/id6744434505',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.evg.driver.android',
    vehicle: 'car',
    note: 'Trạm sạc EVG · có hỗ trợ VETC'
  },
  {
    id: 'scpay',
    brand: 'SCPAY',
    name: 'SCPAY',
    iosUrl: 'https://apps.apple.com/vn/app/scpay/id6526498804',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.starcharge.charging',
    vehicle: 'car',
    note: 'Ứng dụng sạc mạng SCPAY'
  },
  {
    id: 'evia',
    brand: 'EVIA',
    name: 'EVIA HCX',
    iosUrl: 'https://apps.apple.com/vn/app/evia-hcx/id6747326151',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.trend.evia',
    vehicle: 'car',
    note: 'Hệ thống trạm sạc EVIA'
  },
  {
    id: 'nvcharge',
    brand: 'NVCharge',
    name: 'NVCharge',
    iosUrl: 'https://apps.apple.com/vn/app/nvcharge/id6741659182',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.HaiAnh.NVCharge',
    vehicle: 'car',
    note: 'Trạm sạc NVCharge · có hỗ trợ VETC'
  },
  {
    id: 'fascha',
    brand: 'Fascha',
    name: 'Fascha',
    iosUrl: 'https://apps.apple.com/vn/app/fascha/id6739450247',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.fascha.cnvn',
    vehicle: 'car',
    note: 'Hệ thống trạm sạc Fascha'
  },
  {
    id: 'pvpower',
    brand: 'PV Power',
    name: 'PV Charger',
    iosUrl: 'https://apps.apple.com/vn/app/pv-charger/id6755451709',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.pvcharge',
    vehicle: 'car',
    note: 'Ứng dụng trạm sạc PV Power'
  },
  {
    id: 'evsafe',
    brand: 'EVsafe',
    name: 'EVsafe',
    iosUrl: 'https://apps.apple.com/vn/app/evsafe/id6752918988',
    androidUrl: 'https://play.google.com/store/apps/details?id=io.evsafe.user',
    vehicle: 'car',
    note: 'Trạm sạc EVsafe · có hỗ trợ VETC'
  },
  {
    id: 'vge',
    brand: 'VGE',
    name: 'VGE',
    iosUrl: 'https://apps.apple.com/vn/app/vge/id6743643294',
    vehicle: 'car',
    note: 'Hệ thống trạm sạc VGE (Green Energy Việt Nam)'
  },
  {
    id: 'isac',
    brand: 'iSAC',
    name: 'iSAC',
    iosUrl: 'https://apps.apple.com/vn/app/isac/id6502529713',
    androidUrl: 'https://play.google.com/store/apps/details?id=vn.infipower.isac',
    vehicle: 'car',
    note: 'Hệ thống trạm sạc iSAC (Infipower)'
  },
  {
    id: 'kcharge',
    brand: 'K-Charge',
    name: 'K-Charge',
    iosUrl: 'https://apps.apple.com/vn/app/k-charge/id6768867054',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.klcecharge',
    vehicle: 'car',
    note: 'Hệ thống trạm sạc K-Charge (KLC Energy)'
  },
  {
    id: 'efastcharge',
    brand: 'eFast Charge',
    name: 'eFast Charge',
    iosUrl: 'https://apps.apple.com/vn/app/efast-charge/id6745724202',
    androidUrl: 'https://play.google.com/store/apps/details?id=com.dbgev.app.efast',
    vehicle: 'car',
    note: 'Hệ thống trạm sạc eFast Charge'
  }
]

const VETC_APP = CHARGING_APPS.find((a) => a.id === 'vetc')!

/** Trả về danh sách ứng dụng sạc phù hợp cho một trạm (ưu tiên đúng loại xe và kèm VETC nếu là đối tác). */
export function appsForStation(
  brand: string,
  vehicle?: 'car' | 'bike' | 'all'
): ChargingApp[] {
  const direct = CHARGING_APPS.filter(
    (a) => a.brand === brand || Boolean(a.aliases?.includes(brand))
  )
  const ordered =
    vehicle === 'bike'
      ? [...direct].sort((a, b) => Number(b.vehicle === 'bike') - Number(a.vehicle === 'bike'))
      : vehicle === 'car'
        ? direct.filter((a) => a.vehicle !== 'bike')
        : direct

  const list = [...ordered]
  if (isVetcPartner(brand) && !list.some((a) => a.id === 'vetc')) {
    list.push(VETC_APP)
  }
  return list
}

/**
 * Có hiện danh mục "Tất cả app sạc" không. App Store không cho app bày các app khác như một cửa hàng
 * (guideline 3.2.2), nên trong app iOS chỉ còn app của đúng trạm đang xem.
 */
export function showsAppDirectory(platform: string): boolean {
  return platform !== 'ios'
}

/**
 * Trả về các nút cửa hàng ứng dụng phù hợp với nền tảng hiện tại:
 * - Trên app iOS: chỉ hiện App Store (đúng quy định App Store).
 * - Trên app Android: chỉ hiện Google Play.
 * - Trên web: hiện cả hai, ưu tiên hệ điều hành trình duyệt nếu nhận biết được.
 */
export function appStoreLinks(
  app: ChargingApp,
  platform: string = 'web',
  userAgent: string = ''
): StoreLink[] {
  const ios: StoreLink | null = app.iosUrl
    ? { store: 'ios', label: 'App Store', url: app.iosUrl }
    : null
  const android: StoreLink | null = app.androidUrl
    ? { store: 'android', label: 'Google Play', url: app.androidUrl }
    : null

  if (platform === 'ios') return ios ? [ios] : []
  if (platform === 'android') return android ? [android] : []

  const isMobileAndroid = /android/i.test(userAgent)
  if (isMobileAndroid) return [android, ios].filter((x): x is StoreLink => x !== null)
  return [ios, android].filter((x): x is StoreLink => x !== null)
}
