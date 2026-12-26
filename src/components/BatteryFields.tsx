import { tr } from '../i18n'
import { Picker } from './Picker'
import { BatteryCharging } from 'lucide-react'
import { bydSource, cars, validBattery, vinfastSource, type Battery } from '../utils/battery'

export function BatteryFields({ value, change }: { value: Battery; change: (b: Battery) => void }) {
  const car = cars.find(([name]) => name === value.model)
  function numberField(key: 'range' | 'start' | 'reserve' | 'target', label: string, min: number, max: number) {
    return <label>{tr(label)}
      <input type="number" min={min} max={max} inputMode="numeric" value={value[key] || ''}
        onChange={e => change({ ...value, [key]: Number(e.target.value) })} />
    </label>
  }
  return <section className="battery-fields">
    <div className="car-choice">
      <span><BatteryCharging size={19} /> {tr("Xe của bạn")}</span>
      <Picker title={tr("Dòng xe")} value={value.model} onChange={model => {
        const preset = cars.find(([name]) => name === model)
        change({ ...value, model, range: preset ? Math.floor(preset[1] * .7) : 0 })
      }} choices={[
        { value: '', label: 'Chỉ xem trạm và quán' },
        ...cars.map(([name, km, standard]) => ({
          value: name, label: name, mark: name.split(' ')[0], detail: km + ' km ' + standard
        })),
        { value: 'custom', label: 'Xe khác', mark: 'car', detail: 'Tự nhập tầm chạy' }
      ]} />
    </div>
    {value.model && <>
      <div className="battery-row">
        {numberField('start', 'Pin hiện tại (%)', 1, 100)}
        {numberField('range', 'Km khi đầy pin', 30, 1200)}
      </div>
      {car && <small>{tr("Mặc định lấy 70% của")} <a target="_blank" rel="noreferrer" href={car[0].startsWith('BYD') ? bydSource : vinfastSource}>
        {car[1]} km {car[2]}</a>{tr(". Chỉnh lại theo xe, tải và đường đèo.")}</small>}
      <details>
        <summary>{tr("Dự phòng")} {value.reserve}{tr("% · Sạc đến")} {value.target}%</summary>
        <div className="battery-row">
          {numberField('reserve', 'Giữ lại (%)', 5, 40)}
          {numberField('target', 'Sạc đến (%)', 60, 100)}
        </div>
      </details>
      {!validBattery(value) ? <small role="alert">{tr("Nhập pin 1–100%, tầm chạy 30–1.200 km, dự phòng 5–40% và sạc đến 60–100%.")}</small> :
        <strong>{tr(value.start <= value.reserve ? 'Pin đã tới mức dự phòng. Sạc trước khi đi.' :
          'Chặng đầu khoảng ' + Math.floor(value.range * (value.start - value.reserve) / 100) + ' km trước mức dự phòng')}</strong>}
    </>}
  </section>
}
