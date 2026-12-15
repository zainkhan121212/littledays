/** Shows a finished web book inside the app, exactly as a browser will. */
import { View, useWindowDimensions } from 'react-native'
import { WebView } from '@expo/dom-webview'
import { useApp } from '../ui'

export function WebBookPreview() {
  const { r } = useApp(),
    { height } = useWindowDimensions()
  if (!r.key?.startsWith('file://')) return null
  return (
    <View style={{ height: height - 150, marginHorizontal: -12, borderRadius: 24, overflow: 'hidden', backgroundColor: '#14110f' }}>
      <WebView
        source={{ uri: r.key }}
        style={{ flex: 1 }}
        // The book is a plain page: it gets no access to the app.
        useExpoModulesBridge={false}
        allowFileAccess
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction
        nestedScrollEnabled
      />
    </View>
  )
}
