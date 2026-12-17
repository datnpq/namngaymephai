import { VEHICLES } from './vehicles.ts'

// Tách dòng xe cho từng lượt sạc, giữ nguyên lựa chọn trong hồ sơ.
const models: Record<string, string[]> = {
  'vf-green': ['Limo Green', 'Herio Green', 'Minio Green', 'Nerio Green'],
  'vf-other': ['VF e34', 'VF 7 Plus', 'VF 8 Plus'],
  byd: ['Dolphin', 'Seal', 'M6', 'Sealion 6', 'Sealion 7', 'Atto 2'],
  mg: ['MG4', 'ZS EV'],
  hyundai: ['Ioniq 5', 'Kona Electric'],
  kia: ['EV5', 'EV6', 'EV9'],
  geely: ['EX5'],
  tesla: ['Model 3', 'Model Y', 'Model X', 'Model S'],
  lux: ['Mercedes-Benz', 'BMW', 'Porsche', 'Audi'],
  'car-other': ['Omoda E5', 'Ford Mustang Mach-E', 'Volvo EX30', 'Zeekr X', 'Dongfeng Box'],
  'vf-bike': ['Klara', 'Feliz', 'Evo200', 'Vento', 'Theon']
}
export const visitVehicles = VEHICLES.flatMap(v => {
  const group = models[v.id]
  if (!group) return [{ id: v.id, label: v.label }]
  const prefix = ['lux', 'car-other', 'mg'].includes(v.id) ? '' : v.brand + ' '
  return [
    ...group.map(model => ({
      id: v.id + '-' + model.toLowerCase().replaceAll(' ', '-'),
      label: (v.id === 'mg' && model !== 'MG4' ? 'MG ' : prefix) + model
    })),
    { id: v.id, label: v.label.split(' (')[0].split(',')[0].replace('Mercedes', 'Xe sang khác') + ' (chưa rõ mẫu)' }
  ]
})
export function visitVehicle(id: unknown) {
  return visitVehicles.find(v => v.id === id)
}

export const payments = [
  'VETC', 'VinFast', 'V-Green', 'SolarEV', 'TMT-EGREEN', 'ESKY Charge', 'ChargeLink',
  'EBOOST', 'EverCharge', 'EV-One', 'EV Power', 'EV Pay', 'HM Charging', 'FUTA EV',
  'NVCharge', 'Bit Charge', 'SCPAY', 'EVIA', 'EVG', 'ETEK Charge', 'Charge+', 'Fast+',
  'Rabbit EVC', 'Fascha', 'EVsafe', 'SmartCharge', 'E Charge VN', 'MoMo', 'ZaloPay',
  'App khác', 'Chuyển khoản', 'Thẻ', 'Tiền mặt', 'Miễn phí', 'Không rõ'
]
export const accessLabels = {
  yes: 'Cho khách ngoài', no: 'Không nhận khách ngoài', ask: 'Cần xin phép', unknown: 'Chưa rõ'
}
export type Visit = { vehicle: string; payment: string; access: keyof typeof accessLabels }
export type VisitSummary = {
  recent: (Visit & { day: string })[]
  mine: Visit | null
}

export function parseVisit(value: unknown): Visit | null {
  if (!value || typeof value !== 'object') return null
  const { vehicle, payment, access } = value as Visit
  if (!visitVehicle(vehicle) || !payments.includes(payment) ||
      typeof access !== 'string' || !Object.hasOwn(accessLabels, access)) return null
  return { vehicle, payment, access }
}
