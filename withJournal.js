const { withAndroidManifest } = require('expo/config-plugins')
module.exports = (config) =>
  withAndroidManifest(config, (mod) => {
    const m = mod.modResults.manifest
    m.queries ??= [{}]
    const queries = m.queries[0]
    queries.package ??= []
    if (!queries.package.some((p) => p.$['android:name'] === 'com.spotify.music'))
      queries.package.push({ $: { 'android:name': 'com.spotify.music' } })
    return mod
  })
