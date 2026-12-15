/**
 * Book fonts. All are SIL Open Font License families already in node_modules
 * (@expo-google-fonts/fraunces, nunito-sans, kalam). Nothing is downloaded.
 *
 * App.tsx must load `bookFonts` with the existing fonts:
 *   useFonts({ ...bookFonts, Fraunces: ..., Body: ..., Bold: ..., Kalam: ... })
 */
import { File } from 'expo-file-system'
import { bundledUri } from './store'
import { setPrintFont, printFonts } from './layout'
import type { FontKey } from './templates'

export const bookFonts = {
  FrauncesItalic: require('@expo-google-fonts/fraunces/500Medium_Italic/Fraunces_500Medium_Italic.ttf'),
  FrauncesBlack: require('@expo-google-fonts/fraunces/900Black/Fraunces_900Black.ttf'),
  NunitoBlack: require('@expo-google-fonts/nunito-sans/800ExtraBold/NunitoSans_800ExtraBold.ttf'),
  KalamBold: require('@expo-google-fonts/kalam/700Bold/Kalam_700Bold.ttf'),
}
/** The same files App.tsx loads, for embedding in offline PDFs. */
const files: Partial<Record<FontKey, number>> = {
  Fraunces: require('@expo-google-fonts/fraunces/500Medium/Fraunces_500Medium.ttf'),
  Body: require('@expo-google-fonts/nunito-sans/400Regular/NunitoSans_400Regular.ttf'),
  Bold: require('@expo-google-fonts/nunito-sans/700Bold/NunitoSans_700Bold.ttf'),
  Kalam: require('@expo-google-fonts/kalam/400Regular/Kalam_400Regular.ttf'),
  ...bookFonts,
}
let loading: Promise<number> | undefined
/**
 * Reads the bundled fonts once and registers them for printHtml. Safe to call
 * often. A font that cannot be read falls back to the CSS stack in templates.ts.
 */
export function loadPrintFonts() {
  loading ??= (async () => {
    let ok = 0
    for (const [key, id] of Object.entries(files) as [FontKey, number][]) {
      if (printFonts[key]) {
        ok++
        continue
      }
      try {
        const file = new File(await bundledUri(id))
        if (!file.exists || !file.size) continue
        setPrintFont(key, 'data:font/ttf;base64,' + (await file.base64()))
        ok++
      } catch {
        /* keep the fallback stack for this font */
      }
    }
    if (!ok) loading = undefined
    return ok
  })()
  return loading
}
