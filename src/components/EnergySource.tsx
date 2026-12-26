import { tr } from '../i18n'
import type { PlaceKind } from '../types'

export function EnergySource({ kind, place }: { kind?: PlaceKind; place?: import('../types').Place }) {
  if (kind === 'camping') return <p className="energy-source">
    {place ? <a href={place.sourcePath} target="_blank" rel="noreferrer">{tr("Xem nguồn")} {place.source === 'OSM' ? '© OpenStreetMap' : 'GlampTrip'} ↗</a>
      : <><a href="https://glamptrip.vn/" target="_blank" rel="noreferrer">GlampTrip</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></>}
    {tr(' · Hỏi đơn vị quản lý trước khi đến. Có chỗ đậu xe không đồng nghĩa được ngủ lại.')}
  </p>
  if (kind === 'swap') return <p className="energy-source">
    {place?.brand !== 'VinFast' && <a href="https://selex.vn/" target="_blank" rel="noopener noreferrer">Selex Motors</a>}
    {!place && ' · '}
    {place?.brand !== 'Selex' && <a href={'https://places.vn' + (place?.sourcePath || '/dich-vu/tu-doi-pin')}
      target="_blank" rel="noopener noreferrer">{tr('VinFast theo Places.vn')}</a>}
    {tr(' · Danh sách chưa đầy đủ. Kiểm tra pin và khả năng phục vụ trên ứng dụng của hãng trước khi đi.')}
  </p>
  if (kind === 'fuel') return <p className="energy-source">
    <a href="https://dilab.vn/docs/stations/" target="_blank" rel="noopener noreferrer">DiLab</a>
    {tr(' · Dữ liệu: VinFast, ')}
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>
    {tr(' · Chỉ một số điểm có thông tin nhiên liệu.')}
  </p>
  return null
}
