import './release'
import { language, localizeStatic, setLanguage } from './i18n'
import './styles/language.css'

setLanguage(language)
const toggle = document.querySelector<HTMLButtonElement>('.language-toggle')!
if (language === 'en') {
  localizeStatic(document.body)
  document.querySelector('.logo')!.textContent = 'Local Right 🍜'
  toggle.title = 'Chuyển sang tiếng Việt'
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
