import './release'
import { language, localizeStatic, setLanguage } from './i18n'
import './styles/language.css'

setLanguage(language)
const toggle = document.querySelector<HTMLButtonElement>('.language-toggle')!
if (language === 'en') {
  localizeStatic(document.body)
  const labels = ['Charging stations', 'Charging networks', 'Cafés', 'Places to eat']
  document.querySelectorAll('.stats span').forEach((label, i) => {
    if (labels[i]) label.textContent = labels[i]
  })
  document.querySelector('.logo')!.textContent = 'Local Right 🍜'
  toggle.title = 'Switch to Vietnamese'
  toggle.setAttribute('aria-label',toggle.title)
  toggle.textContent = 'VI'
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href^="/app/"]')) {
    const url = new URL(link.href)
    url.searchParams.set('lang','en')
    link.href = url.href
  }
  for (const count of document.querySelectorAll('.stats strong')) {
    count.textContent = count.textContent?.replaceAll('.',',') ?? ''
  }
}
toggle.onclick = () => {
  setLanguage(language === 'en' ? 'vi' : 'en')
  location.reload()
}
import { startMeasurement } from './analytics'

startMeasurement('home')
