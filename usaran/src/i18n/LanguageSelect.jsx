import { Globe } from 'lucide-react';
import { LANGUAGES, useLanguage } from './LanguageProvider';

export function LanguageSelect() {
  const { language, changeLanguage, t } = useLanguage();

  return (
    <label className="language-select">
      <Globe aria-hidden="true" size={16} />
      <select aria-label={t('Interface language')} value={language} onChange={(event) => changeLanguage(event.target.value)}>
        {LANGUAGES.map(({ code, name }) => <option key={code} value={code} lang={code}>{name}</option>)}
      </select>
    </label>
  );
}
