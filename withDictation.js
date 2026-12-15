const { withAndroidManifest } = require('expo/config-plugins')
// Android 11+ hides speech recognition services from apps unless the manifest asks to see them.
const ACTION = 'android.speech.RecognitionService'
module.exports = (config) =>
  withAndroidManifest(config, (mod) => {
    const m = mod.modResults.manifest
    m.queries ??= [{}]
    const queries = m.queries[0]
    queries.intent ??= []
    const present = queries.intent.some((i) =>
      (i.action || []).some((a) => a.$?.['android:name'] === ACTION),
    )
    if (!present) queries.intent.push({ action: [{ $: { 'android:name': ACTION } }] })
    return mod
  })
