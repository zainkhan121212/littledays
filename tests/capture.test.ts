import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  dayLabel,
  daySpoken,
  defaultLang,
  dictationProblem,
  extrasSummary,
  insertSpoken,
  languageMissing,
  route,
  undoSpoken,
} from '../src/capture'
import { countDays, month, plus, valid } from '../src/journal'

test('date header names today, yesterday and other years', () => {
  assert.equal(dayLabel('2026-12-15', '2026-12-15'), 'Today · Tue, 15 Dec')
  assert.equal(dayLabel('2026-12-14', '2026-12-15'), 'Yesterday · Mon, 14 Dec')
  assert.equal(dayLabel('2025-01-03', '2026-12-15'), 'Fri, 3 Jan 2025')
  assert.equal(dayLabel('', '2026-12-15'), 'Choose a day')
  assert.match(daySpoken('2026-12-15', '2026-12-15'), /^Tuesday,? 15 December 2026, today$/)
  assert.equal(daySpoken('', '2026-12-15'), 'not chosen')
})

test('calendar bounds handle leap years and month ends', () => {
  assert.equal(countDays('2024-02'), 29)
  assert.equal(countDays('2026-02'), 28)
  assert.equal(countDays('2026-04'), 30)
  assert.equal(countDays('2026-12'), 31)
  assert.equal(valid('2024-02-29'), true)
  assert.equal(valid('2026-02-29'), false)
  assert.equal(month('2026-01', -1), '2025-12')
  assert.equal(month('2024-02', 12), '2025-02')
  assert.equal(plus('2026-03-01', -1), '2026-02-28')
  assert.equal(plus('2027-01-01', -1), '2026-12-31')
})

test('dictation inserts at the cursor once, with spacing, and keeps existing words', () => {
  const r = insertSpoken('We walked home', { start: 9, end: 9 }, 'slowly ')
  assert.equal(r.text, 'We walked slowly home')
  assert.equal(r.cursor, 'We walked slowly'.length)
  assert.equal(r.before, 'We walked home')
  // empty box: capitalised, no stray spaces
  assert.equal(insertSpoken('', undefined, 'rain all day').text, 'Rain all day')
  // no cursor known: appended after a sentence
  assert.equal(insertSpoken('Cold.', undefined, 'tea after').text, 'Cold. Tea after')
  // a selection is never replaced
  assert.equal(insertSpoken('a b c', { start: 2, end: 3 }, 'x').text, 'a b x c')
  // no space before punctuation
  assert.equal(insertSpoken('hello.', { start: 5, end: 5 }, 'there').text, 'hello there.')
  // out of range cursor is clamped
  assert.equal(insertSpoken('hi', { start: 40, end: 40 }, 'you').text, 'hi you')
  // nothing heard: unchanged
  const none = insertSpoken('keep me', { start: 2, end: 2 }, '   ')
  assert.equal(none.text, 'keep me')
  assert.equal(none.before, none.after)
  // Urdu and Hindi pass through untouched
  assert.equal(insertSpoken('', undefined, 'آج بارش ہوئی').text, 'آج بارش ہوئی')
  assert.equal(insertSpoken('', undefined, 'आज बारिश हुई').text, 'आज बारिश हुई')
})

test('undo only restores while the text is exactly what dictation produced', () => {
  const r = insertSpoken('Morning', undefined, 'coffee')
  assert.equal(undoSpoken(r.after, r), 'Morning')
  assert.equal(undoSpoken(r.after + '!', r), undefined)
  assert.equal(undoSpoken('Morning', undefined), undefined)
})

test('dictation language follows the device and routes on or off device', () => {
  assert.equal(defaultLang('ur-PK'), 'ur-PK')
  assert.equal(defaultLang('hi_IN'), 'hi-IN')
  assert.equal(defaultLang('en-US'), 'en-US')
  assert.equal(defaultLang('en-PK'), 'en-GB')
  assert.equal(defaultLang('de-DE'), 'en-GB')
  assert.equal(defaultLang(''), 'en-GB')
  // Android 12 and older cannot list languages
  assert.equal(route('ur-PK', true, { known: false }), 'try')
  assert.equal(route('ur-PK', false, undefined), 'online')
  const s = { known: true, deviceInstalled: ['en-US', 'hi-IN'], defaultOnline: ['ur-PK', 'en-GB'] }
  assert.equal(route('hi-IN', true, s), 'device')
  assert.equal(route('ur-PK', true, s), 'online')
  assert.equal(route('en-GB', true, s), 'online')
  assert.equal(route('hi-IN', false, s), 'none')
  assert.equal(route('hi-IN', false, { known: true, deviceInstalled: ['hi-IN'] }), 'none')
  assert.equal(route('fr-FR', true, s), 'none')
  // empty lists mean Android said nothing useful
  assert.equal(route('en-GB', true, { known: true, deviceInstalled: [] }), 'try')
})

test('dictation failures explain themselves and leave writing alone', () => {
  assert.match(dictationProblem(9, 'en-GB'), /Microphone access is off/)
  assert.match(dictationProblem(7, 'en-GB'), /unchanged/)
  assert.match(dictationProblem(2, 'en-GB'), /keyboard/)
  assert.match(dictationProblem(13, 'ur-PK'), /Urdu/)
  assert.match(dictationProblem(undefined, 'en-GB'), /unchanged/)
  assert.equal(languageMissing(12), true)
  assert.equal(languageMissing(7), false)
})

test('weather and song collapse into one line', () => {
  assert.equal(extrasSummary({}), 'Weather optional · No song')
  assert.equal(extrasSummary({}, true), 'Weather added automatically · No song')
  assert.equal(
    extrasSummary({ weather: 'Rain', weatherSource: 'auto', tempC: 12, songTitle: 'Yellow', songArtist: 'Coldplay' }),
    'Rain 12 °C · ♪ Yellow · Coldplay',
  )
  assert.equal(extrasSummary({ weather: 'Sunny', weatherSource: 'user', tempC: 30 }), 'Sunny · No song')
})
