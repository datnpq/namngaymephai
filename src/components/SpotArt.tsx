import { tr } from '../i18n'
import { useState } from 'react'
import type { Place, Station } from '../types'
import { stationArtVehicle } from '../utils/spotArt'

// Ảnh của trạm có ưu tiên. Minh họa theo danh mục khi nguồn chưa có ảnh.
export function SpotArt({ spot }: { spot: Station | Place }) {
  const [failed, setFailed] = useState('')
  const station = 'owner' in spot
  const cafe = !station && spot.kind === 'cafe'
  const tags = station ? [] : spot.tags ?? []
  const tea = tags.includes('Trà & Matcha')
  const night = tags.includes('24/7') || (station && spot.is24h)
  const fast = tags.includes('Ăn nhanh') || tags.includes('Bánh mì · Ăn sáng')
  const accent = ['#ff7796', '#ffc642', '#3cd6ad', '#8fa1ff'][spot.id.charCodeAt(spot.id.length - 1) % 4]
  if (station && spot.image && failed !== spot.image) {
    return <img className="spot-art" loading="lazy" referrerPolicy="no-referrer"
      src={spot.image} onError={() => setFailed(spot.image!)} alt={tr('Ảnh ') + spot.name} />
  }
  return <svg className="spot-art" role="img" aria-label={tr('Minh họa ') + tr(station ? 'trạm sạc' : cafe ? 'cà phê' : 'quán ăn')}
    viewBox="0 0 100 88" stroke="#1b1a3a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <rect width="100" height="88" fill={night ? '#474598' : station ? '#bfe8ff' : cafe ? '#ffdcdf' : '#fff0bd'} stroke="none"/>
    <circle cx="78" cy="18" r="10" fill={night ? '#fff2bb' : '#ffce45'} stroke="none"/>
    <path d="M8 15h8m-4-4v8M46 8v6m-3-3h6" stroke="white"/>
    <path d="M0 61Q20 42 43 57T100 51V90H0Z" fill={station ? '#59cda1' : accent} stroke="none"/>
    <ellipse cx="51" cy="75" rx="39" ry="5" fill="#222252" opacity=".22" stroke="none"/>
    {station ? <>
      <rect x="60" y="23" width="24" height="50" rx="4" fill="white"/>
      <rect x="64" y="28" width="16" height="12" rx="2" fill="#414be0"/>
      <path d="M73 44l-6 10h5l-2 8 8-11h-6l3-7" fill="#ffc642" strokeWidth="1.6"/>
      <path d="M84 33q8 0 8 11v16q0 7-8 6M60 49q-6 0-6 8" fill="none"/>
      {stationArtVehicle(spot) === 'bike' ? <>
        <path d="M44 40h7l-6 26" fill="none" strokeWidth="3"/>
        <path d="M40 38h8" strokeWidth="3"/>
        <path d="M14 58q0-9 10-9h11l7 9v5H14Z" fill={accent}/>
        <path d="M20 49q1-5 8-5h8" fill="#292645"/>
        {[22,47].map(x => <g key={x}><circle cx={x} cy="68" r="6" fill="#292645"/><circle cx={x} cy="68" r="2.5" fill="#fff"/></g>)}
      </> : <>
        <path d="M8 67V55l10-4 9-13h16l12 14 8 4v12H8Z" fill={accent}/>
        <path d="M23 51l6-9h12l8 9Zm12-9v9" fill="#f1fbff"/>
        <path d="M9 59h6m44 0h3" stroke="white"/>
        {[21,51].map(x => <g key={x}><circle cx={x} cy="68" r="7" fill="#292645"/><circle cx={x} cy="68" r="3" fill="#fff"/></g>)}
      </>}
    </> : cafe ? <>
      <path d="M39 24q-8-5 0-12m13 12q-7-4 0-11" stroke={night ? 'white' : '#a55058'} fill="none"/>
      <ellipse cx="49" cy="68" rx="34" ry="7" fill="white"/>
      <path d="M65 36q26-3 17 15-4 7-18 6" fill="none" strokeWidth="6"/>
      <path d="M21 34h49l-3 18q-3 15-20 15h-4Q27 67 24 52Z" fill={tea ? '#a0df88' : '#fff6da'}/>
      <ellipse cx="45.5" cy="34" rx="24.5" ry="7" fill={tea ? '#53903e' : '#8b512e'}/>
      <path d="M45 37q-18-7 0-5 16-2 0 5" fill="white" stroke="none"/>
      <path d="M39 51q6 6 12 0" fill="none"/><path d="M33 48v2m24-2v2"/>
    </> : fast ? <>
      <rect x="17" y="54" width="66" height="16" rx="8" fill="#ffa342"/>
      <rect x="15" y="47" width="70" height="12" rx="6" fill="#995444"/>
      <path d="M16 44h68l-10 9-10-5-12 7-12-7-11 4Z" fill="#54d895"/>
      <path d="M17 43Q18 20 50 20t33 23Z" fill="#ffb550"/>
      <path d="M32 33l2-2m12 4 2-2m15 0 2 1M52 27h2" stroke="white"/>
    </> : <>
      <path d="M51 46 76 10M58 46 86 14" strokeWidth="3"/>
      <ellipse cx="49" cy="42" rx="34" ry="10" fill="#f59a4d"/>
      <path d="M24 42q8-12 16 0t16 0 16 0" stroke="#ffe183" strokeWidth="4" fill="none"/>
      <ellipse cx="38" cy="36" rx="13" ry="10" fill="white"/><circle cx="38" cy="36" r="5" fill="#ffb62c" stroke="none"/>
      <path d="M15 42q4 27 34 28 29-1 34-28Z" fill={accent}/>
      <path d="M20 50h58M38 71h22" strokeWidth="4"/>
      <path d="M22 26q-6-4 0-10m15 4q-4-4 0-8" fill="none" stroke={night ? 'white' : '#bf6444'}/>
    </>}
  </svg>
}
