import { createWidget } from 'expo-widgets'
import { Image, ZStack, VStack, Text } from '@expo/ui/swift-ui'
import {
  widgetURL,
  resizable,
  background,
  padding,
  foregroundColor,
  font,
} from '@expo/ui/swift-ui/modifiers'
function Layout(p: { title: string; detail: string; url: string; scene?: string }) {
  'widget'
  if (p.scene)
    return (
      <ZStack modifiers={[widgetURL(p.url)]}>
        <Image uiImage={p.scene} modifiers={[resizable()]} />
        <Text modifiers={[padding({ all: 8 }), foregroundColor('#173e34'), background('#E7F0E6')]}>
          {p.title}
        </Text>
      </ZStack>
    )
  return (
    <VStack modifiers={[widgetURL(p.url)]}>
      <Text modifiers={[font({ size: 18, weight: 'bold' })]}>{p.title}</Text>
      <Text>{p.detail}</Text>
    </VStack>
  )
}
export const widgets = ['LittleGarden', 'LittleCapture', 'LittleMoment'].map((name) =>
  createWidget(name, Layout, { title: 'LittleDays', detail: '🌱', url: 'littledays://home' }),
)
