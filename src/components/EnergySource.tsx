import type { PlaceKind } from '../types'

export function EnergySource({ kind, place }: { kind?: PlaceKind; place?: import('../types').Place }) {
  if (kind === 'swap') return <p className="energy-source">
    {place?.brand !== 'VinFast' && <a href="https://selex.vn/" target="_blank" rel="noopener noreferrer">Selex Motors</a>}
    {!place && ' · '}
    {place?.brand !== 'Selex' && <a href={'https://places.vn' + (place?.sourcePath || '/dich-vu/tu-doi-pin')}
      target="_blank" rel="noopener noreferrer">VinFast theo Places.vn</a>}
    {' · Danh sách chưa đầy đủ. Kiểm tra pin và khả năng phục vụ trên ứng dụng của hãng trước khi đi.'}
  </p>
  if (kind === 'fuel') return <p className="energy-source">
    <a href="https://dilab.vn/docs/stations/" target="_blank" rel="noopener noreferrer">DiLab</a>
    {' · Dữ liệu: VinFast, '}
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>
    {' · Chỉ một số điểm có thông tin nhiên liệu.'}
  </p>
  return null
}
