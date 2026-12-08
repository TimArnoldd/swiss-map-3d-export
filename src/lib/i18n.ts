import { computed, ref, watchEffect } from 'vue'
import { de } from '../locales/de'
import { en, type ErrorCode, type Messages } from '../locales/en'
import { fr } from '../locales/fr'
import { it } from '../locales/it'

export const LANGUAGES = {
  de: { name: 'Deutsch', locale: 'de-CH', messages: de },
  fr: { name: 'Français', locale: 'fr-CH', messages: fr },
  it: { name: 'Italiano', locale: 'it-CH', messages: it },
  en: { name: 'English', locale: 'en-US', messages: en },
}
type Language = keyof typeof LANGUAGES

const preferred = navigator.languages.map((l) => l.split('-')[0].toLowerCase()).find((l) => Object.hasOwn(LANGUAGES, l))

/** Not remembered: the privacy note promises that nothing is stored in the browser. */
export const language = ref((preferred ?? 'en') as Language)
export const t = computed((): Messages => LANGUAGES[language.value].messages)

watchEffect(() => (document.documentElement.lang = LANGUAGES[language.value].locale))

export const num = (v: number, maximumFractionDigits = 0, minimumFractionDigits = 0) =>
  v.toLocaleString(LANGUAGES[language.value].locale, { maximumFractionDigits, minimumFractionDigits })

/** Technical details like server answers stay untranslated. */
export const errorText = (message: string) =>
  Object.hasOwn(t.value.errors, message) ? t.value.errors[message as ErrorCode] : t.value.unexpected(message)
