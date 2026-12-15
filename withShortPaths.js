const { withAppBuildGradle } = require('expo/config-plugins')
// Limit object names for Ninja on Windows with nested React Native codegen paths.
module.exports = (config) =>
  withAppBuildGradle(config, (config) => {
    const line = 'externalNativeBuild { cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=180" } }'
    const android = config.modResults
    if (!android.contents.includes(line))
      android.contents = android.contents.replace('defaultConfig {', 'defaultConfig {\n        ' + line)
    // Standalone internal APK with bundled JS and the Android debug flag required by RevenueCat.
    if (!android.contents.includes('littleDaysTestStore')) android.contents += `\nif (project.hasProperty("littleDaysTestStore")) {
    android.buildTypes.release {
        debuggable true
        minifyEnabled false
        shrinkResources false
    }
}\n`
    // Opt-in side-by-side review install. Never replaces the owner's app.
    // The test copy is also named "LittleDays TEST" so it can't be mistaken for the real app.
    const review = 'if(project.hasProperty("littleDaysReview")) { android.defaultConfig.applicationIdSuffix = ".review"; android.sourceSets.release.manifest.srcFile file("../../review/AndroidManifest.xml") }'
    const oldReview = 'if(project.hasProperty("littleDaysReview")) { android.defaultConfig.applicationIdSuffix = ".review" }'
    if (android.contents.includes(oldReview)) android.contents = android.contents.replace(oldReview, review)
    else if (!android.contents.includes('littleDaysReview')) android.contents += '\n' + review + '\n'
    // Opt-in isolated device fixture. Keep both its entry file and package separate.
    if (!android.contents.includes('ldProofQA')) {
      const anchor = /entryFile\s*=\s*file\(/
      if (!anchor.test(android.contents) && process.env.LD_PROOF_QA === '1')
        throw Error('Check Android entryFile before building the proof fixture')
      if (anchor.test(android.contents)) {
        android.contents = android.contents.replace(anchor,
          'entryFile = project.hasProperty("ldProofQA") ? file("../../tests/pdfDevice.jsx") : file(')
        android.contents += '\nif (project.hasProperty("ldProofQA")) { android.defaultConfig.applicationIdSuffix = ".proofqa" }\n'
      }
    }
    return config
  })
