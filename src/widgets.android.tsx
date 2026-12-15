import { createWidget } from 'expo-widgets'
import { Box, Image, Column, Text } from '@expo/ui/jetpack-compose'
import { openURL, padding, background, fillMaxSize } from '@expo/ui/jetpack-compose/modifiers'
function Layout(p: { title: string; detail: string; url: string; scene?: string }) {
  'widget'
  if (p.scene)
    return (
      <Box modifiers={[fillMaxSize(), openURL(p.url)]}>
        <Image source={{ uri: p.scene }} contentScale="crop" modifiers={[fillMaxSize()]} />
        <Column modifiers={[padding(10, 10, 10, 10), background('#E7F0E6'), padding(8, 6, 8, 6)]}>
          <Text color="#173e34">{p.title}</Text>
        </Column>
      </Box>
    )
  return (
    <Column modifiers={[fillMaxSize(), background('#E7F0E6'), padding(16, 16, 16, 16), openURL(p.url)]}>
      <Text color="#173e34">{p.title}</Text>
      <Text color="#186248">{p.detail}</Text>
    </Column>
  )
}
export const widgets = ['LittleGarden', 'LittleCapture', 'LittleMoment'].map((name) =>
  createWidget(name, Layout, { title: 'LittleDays', detail: '🌱', url: 'littledays://home' }),
)
