// Lấy thông tin thực tế từ danh mục công khai, không lấy ảnh, nhận xét hoặc giá phòng.
import { writeFileSync, renameSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
const file = new URL('./raw/camp-glamptrip.json', import.meta.url)
let next = 0
async function page(url) {
  next = Math.max(next, Date.now()) + 500
  await sleep(next - Date.now())
  const response = await fetch(url, { signal: AbortSignal.timeout(18000), headers: {
    'User-Agent':'NamNgayMePhai/1.2 (+https://namngaymephai.com)'
  }})
  if (!response.ok) throw Error(response.status + ' ' + url)
  return response.text()
}
const links = [...new Set((await page('https://glamptrip.vn/sitemap.xml')).match(/https:\/\/glamptrip.vn\/place\/[a-z0-9-]+\//g))]
const items = []
async function collect() {
  while (links.length) {
    const url = links.shift()
    const html = await page(url)
    const records = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].flatMap(m=>{
      const v = JSON.parse(m[1])
      return v['@graph'] ?? v
    })
    const site = records.find(x=>x.geo && x['@type']==='Campground')
    if (!site || site.address?.addressCountry !== 'VN') continue
    const category = records.find(x=>x['@type']==='BreadcrumbList')?.itemListElement?.[1]?.name
    items.push({url,category,name:site.name,lat:site.geo.latitude,lng:site.geo.longitude,
      address:site.address.streetAddress, province:site.address.addressRegion,
      services:(site.amenityFeature||[]).filter(x=>x.value===true).map(x=>x.name.normalize('NFC'))})
    if (items.length%25===0) console.log(items.length,links.length)
  }
}
await Promise.all(Array.from({length:3},collect))
if (!items.length) throw Error('Thiếu dữ liệu')
const temp = new URL(file.href+'.tmp')
writeFileSync(temp,JSON.stringify({updatedAt:new Date().toISOString(),items:items.sort((a,b)=>a.url.localeCompare(b.url))},null,2))
renameSync(temp,file)
console.log(items.length)
