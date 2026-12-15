/**
 * Picture choices for a month: which picture (a LittleDays painting, one of
 * your photos, or a surprise at the end of the month) and which paint style.
 */
import { Image, ScrollView, View } from 'react-native'
import { Check, ImagePlus } from 'lucide-react-native'
import { T, s, Chip, Small, useApp, useColor } from '../ui'
import { Squish } from '../design/base'
import { pick } from '../Media'
import { paintSource, source } from '../store'
import { month as monthOf, type Media } from '../journal'
import { STYLES, type Look } from './look'
import { ARTS, artSource } from './arts'
import { StyleThumb } from './paint'
import { useImage } from '@shopify/react-native-skia'

type Pic = Extract<Look, { kind: 'picture' }>

/** Photos the person kept recently: this month, then last month. Newest first. */
function suggestions(entries: { date: string; media: Media[]; fav?: boolean }[], m: string) {
  const prev = monthOf(m + '-01', -1)
  return entries
    .filter((e) => e.date.startsWith(m) || e.date.startsWith(prev))
    .sort((a, b) => Number(!!b.fav) - Number(!!a.fav) || b.date.localeCompare(a.date))
    .flatMap((e) => e.media.filter((x) => x.kind === 'photo'))
    .slice(0, 8)
}

export function PicturePicker({
  value,
  set,
  month,
}: {
  value: Pic
  set: (p: Pic) => void
  month: string
  today: string
}) {
  const { j } = useApp(),
    c = useColor(),
    mine = suggestions(j.entries, month)
  const thumb = (sel: boolean) => ({
    width: 92,
    height: 92,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: sel ? c.action : 'transparent',
  })
  // What the style previews paint: the chosen picture, or a LittleDays painting.
  const preview = useImage(
    value.source === 'photo' && value.photo
      ? paintSource(value.photo.file)
      : artSource(value.source === 'builtin' ? value.art : 'spring_orchard'),
  )
  return (
    <View style={{ gap: 12 }}>
      <T bold size={15}>
        Which picture?
      </T>
      <View style={s.wrap}>
        <Chip label="A LittleDays painting" active={value.source === 'builtin'} on={() => set({ ...value, source: 'builtin', art: value.art || 'spring_orchard' })} />
        <Chip label="One of my photos" active={value.source === 'photo'} on={() => set({ ...value, source: 'photo' })} />
        <Chip label="Surprise me" active={value.source === 'surprise'} on={() => set({ ...value, source: 'surprise' })} />
      </View>
      {value.source === 'builtin' && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {ARTS.map((a) => (
            <Squish
              key={a.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: value.art === a.id }}
              accessibilityLabel={a.title}
              feedback="tick"
              onPress={() => set({ ...value, art: a.id })}
            >
              <Image source={artSource(a.id)} style={thumb(value.art === a.id)} />
            </Squish>
          ))}
        </ScrollView>
      )}
      {value.source === 'photo' && (
        <View style={{ gap: 8 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Squish
              accessibilityLabel="Choose a photo from your phone"
              onPress={async () => {
                const [photo] = await pick(1)
                if (photo) set({ ...value, photo })
              }}
              style={[thumb(false), s.center, { backgroundColor: c.tile, borderColor: c.line, borderWidth: 1 }]}
            >
              <ImagePlus size={26} color={c.ink} />
            </Squish>
            {value.photo && !mine.some((x) => x.file === value.photo!.file) && (
              <Image source={source(value.photo.file)} style={thumb(true)} />
            )}
            {mine.map((x) => (
              <Squish
                key={x.file}
                accessibilityRole="radio"
                accessibilityState={{ selected: value.photo?.file === x.file }}
                accessibilityLabel="A photo from your memories"
                feedback="tick"
                onPress={() => set({ ...value, photo: x })}
              >
                <Image source={source(x.file)} style={thumb(value.photo?.file === x.file)} />
              </Squish>
            ))}
          </ScrollView>
          <Small>{mine.length ? 'From your recent memories, or choose any photo.' : 'Choose any photo.'} It stays on this phone.</Small>
        </View>
      )}
      {value.source === 'surprise' && (
        <Small>
          Each day you keep adds a soft patch of colour. On the last day, LittleDays paints your favourite photo of
          the month (or one of its paintings, if you have no photos) and reveals it.
        </Small>
      )}
      <T bold size={15}>
        Which style?
      </T>
      <View style={[s.wrap, { gap: 10 }]}>
        {STYLES.map((st) => {
          const sel = value.style === st.id
          return (
            <Squish
              key={st.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={st.title}
              feedback="tick"
              onPress={() => set({ ...value, style: st.id })}
              style={{ width: '31%', gap: 4 }}
            >
              <View style={{ borderRadius: 16, overflow: 'hidden', borderWidth: 3, borderColor: sel ? c.action : 'transparent', aspectRatio: 1 }}>
                <StyleThumb style={st.id} image={preview} />
                {sel && (
                  <View style={{ position: 'absolute', right: 6, top: 6, backgroundColor: c.action, borderRadius: 12, padding: 3 }}>
                    <Check size={14} color="white" />
                  </View>
                )}
              </View>
              <T bold size={12} style={{ textAlign: 'center' }}>
                {st.title}
              </T>
            </Squish>
          )
        })}
      </View>
    </View>
  )
}
