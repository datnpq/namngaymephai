import { language, setLanguage } from './index'

export function LanguageButton() {
  const label = language === 'vi' ? 'Switch to English' : 'Chuyển sang tiếng Việt'
  return <button type="button" className="language-toggle" aria-label={label} title={label}
    onClick={() => {
      setLanguage(language === 'en' ? 'vi' : 'en')
      window.dispatchEvent(new Event('nnmp-language'))
    }}>
    {language === 'vi' ? 'EN' : 'VI'}
  </button>
}
