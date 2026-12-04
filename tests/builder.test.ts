import test from 'node:test'
import assert from 'node:assert/strict'
import { APP_INVENTOR_URL, builderFor, cleanClassCode, cleanOrigin, shareLink } from '../src/lib/builder'
import type { ClassSettings } from '../src/types'

const base: ClassSettings = { maxCompanySize: 3, quizPassPercent: 70 }
const aq = builderFor({ ...base, builder: { kind: 'appquest', url: 'https://appquest.mscodelab.org', classCode: 'abc123' } })

test('no setting, or App Inventor chosen: buttons go to MIT App Inventor', () => {
  assert.equal(builderFor(base).openUrl, APP_INVENTOR_URL)
  assert.equal(builderFor(null).kind, 'appinventor')
  assert.equal(builderFor({ ...base, builder: { kind: 'appinventor', url: 'https://x.example' } }).openUrl, APP_INVENTOR_URL)
})

test('AppQuest: the button opens the sign-in page with the class code filled in', () => {
  assert.equal(aq.name, 'AppQuest')
  assert.equal(aq.openUrl, 'https://appquest.mscodelab.org/login?class=ABC123')
  assert.equal(builderFor({ ...base, builder: { kind: 'appquest' } }).openUrl, 'https://appquest.mscodelab.org/login')
})

test('addresses are tidied; unsafe ones are refused', () => {
  assert.equal(cleanOrigin(' appquest.mscodelab.org/login '), 'https://appquest.mscodelab.org')
  assert.equal(cleanOrigin('http://appquest.mscodelab.org'), '')
  assert.equal(cleanOrigin('javascript:alert(1)'), '')
  assert.equal(cleanOrigin('https://user:pw@evil.example'), '')
  assert.equal(cleanOrigin(''), '')
  assert.equal(cleanClassCode(' ab-12 <x> '), 'AB-12X')
})

test('only share links on the class own AppQuest site count', () => {
  const ok = 'https://appquest.mscodelab.org/s/UjRSWeCsK8moc7jNC4rAJoCL'
  assert.equal(shareLink(ok, aq), ok)
  assert.equal(shareLink('  ' + ok + '/  ', aq), ok)
  assert.equal(shareLink(ok + '?x=1#y', aq), ok)
  assert.equal(shareLink('https://evil.example/s/UjRSWeCsK8moc7jNC4rAJoCL', aq), '')
  assert.equal(shareLink('https://appquest.mscodelab.org.evil.example/s/UjRSWeCsK8moc7jNC4rAJoCL', aq), '')
  assert.equal(shareLink('https://appquest.mscodelab.org/teacher/', aq), '')
  assert.equal(shareLink('https://appquest.mscodelab.org/s/../teacher', aq), '')
  assert.equal(shareLink('javascript:alert(1)', aq), '')
  assert.equal(shareLink('', aq), '')
  assert.equal(shareLink(ok, builderFor(base)), '')
})
