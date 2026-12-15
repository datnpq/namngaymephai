// Tải https://renewablevietnam.com/data/vietnam_ev_stations.json rồi chạy
// node scripts/prepare-rv.mjs <file.json> YYYY-MM-DD. Chỉ lưu dữ kiện cần đối chiếu.
import { readFileSync, writeFileSync } from 'node:fs'
import { isTestRecord, inCountryBounds } from './lib/normalize.mjs'
const [file, observedOn] = process.argv.slice(2)
if (!file || !/^\d{4}-\d{2}-\d{2}$/.test(observedOn)) throw Error('Thiếu tệp hoặc ngày khảo sát')
const names = new Map(Object.entries({
  VinFast: 'VinFast', 'EBOOST Ôtô': 'EBOOST', 'EV ONE': 'EV-One', 'Esky Charge': 'ESKY Charge',
  'EV Power': 'EV Power', 'Rabbit EVC': 'Rabbit EVC', BITcharge: 'Bit Charge', 'Charge+': 'Charge+',
  EvPay: 'EV Pay', 'Ever Charge': 'EverCharge', 'Solar EV': 'SolarEV', EVG: 'EVG',
  'ETEK Charge': 'ETEK Charge', EVIA: 'EVIA', SCPAY: 'SCPAY', NVCharge: 'NVCharge', ChargeLink: 'ChargeLink'
}))
const rows = []
for (const {name, lat, lng, cpo, conn, addr} of JSON.parse(readFileSync(file, 'utf8'))) {
  const brand = names.get(cpo)
  if (!brand || !name.trim() || isTestRecord(name, addr) || !inCountryBounds({country:'VN',lat,lng})) continue
  if (brand !== 'VinFast' && !/^(Tỉnh |Thành phố )/.test(addr)) continue
  if (!/^(AC|DC|GBT):\d+\*\d+(?:\+(?:(?:AC|DC|GBT):)?\d+\*\d+)*$/.test(conn)) continue
  const province = addr.split(',').at(-1).trim().replace(/^(Tỉnh |Thành phố (Trung ương )?)/i,'').replace(/^Hồ Chí Minh$/, 'TP. Hồ Chí Minh')
  rows.push([name.trim(), lat, lng, brand, conn, province])
}
if (!rows.length) throw Error('Không có dữ liệu phù hợp')
writeFileSync(new URL('./raw/rv.json',import.meta.url), JSON.stringify({
  url:'https://renewablevietnam.com/evcharging/ev/', observedOn, rows
})+'\n')
