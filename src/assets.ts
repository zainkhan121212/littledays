import type { Media } from './journal'
export const landscape = require('../assets/meadow.jpg')
export const examples = [
  require('../assets/0.jpg'),
  require('../assets/1.jpg'),
  require('../assets/2.jpg'),
  require('../assets/3.jpg'),
  require('../assets/4.jpg'),
  require('../assets/5.jpg'),
  require('../assets/6.jpg'),
  require('../assets/7.jpg'),
  require('../assets/8.jpg'),
  require('../assets/chai.wav'),
]
export const bundled = (s: string) => /^sample:[0-9]$/.test(s)
export const photo = (e?: { media: Media[] }) => e?.media.find((x) => x.kind === 'photo')
export const example = (file: string) => examples[Number(file.split(':')[1])]
