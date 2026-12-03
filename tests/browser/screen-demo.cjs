const { chromium } = require('playwright')
// The projector Class Screen, against the demo build:
//   npm run build && npx vite preview --port 4173   then   NODE_PATH=$(npm root -g) node tests/browser/screen-demo.cjs [screenshot-folder]
const D = process.argv[2] || require('os').tmpdir(), U = process.env.URL || 'http://localhost:4173/'
const SIZES = [[1280, 720], [1366, 768], [1920, 1080]]

// ---- these run inside the page: they change the demo data in localStorage
const editDb = (fnSource, arg) => { const db = JSON.parse(localStorage.getItem('appventure-demo-db')); new Function('db', 'arg', fnSource)(db, arg); localStorage.setItem('appventure-demo-db', JSON.stringify(db)) }
const BOARD = `const c = db.classes['demo-class']; c.board = { goal: '', question: '', answer: '', timerEnd: null, ...(c.board || {}), ...arg }`
const ADD_COMPANIES = `
  const cid = 'demo-class', base = Object.values(db.companies[cid]).filter((c) => !c.id.startsWith('co-fake'))
  const names = ['Robo Raccoons', 'The Incredible Code Wizards United', 'Zap', 'Mango Machines', 'Team Moonlight Makers', 'Bit Bandits', 'Cloud Kittens']
  for (let i = 0; i < arg; i++) {
    const b = base[i % base.length], id = 'co-fake' + i, uids = b.memberIds.map((_, k) => 'f' + i + '-' + k)
    const map = Object.fromEntries(b.memberIds.map((u, k) => [u, uids[k]])), quizzes = {}
    for (const [l, by] of Object.entries(b.quizzes)) { quizzes[l] = {}; for (const [u, r] of Object.entries(by)) quizzes[l][map[u] || u] = { ...r, by: map[u] || u, byName: 'Kid' + i } }
    db.companies[cid][id] = { ...b, id, name: names[i % names.length], memberIds: uids, memberNames: Object.fromEntries(uids.map((u, k) => [u, 'Kid' + i + 'AB'[k]])), quizzes }
    uids.forEach((u) => { db.members[cid][u] = { uid: u, name: 'Kid' + i, companyId: id, joinedAt: Date.now() }; db.users[u] = { uid: u, name: 'Kid' + i, role: 'student', classIds: [cid] } })
    for (const s of Object.values(db.submissions[cid])) if (s.companyId === b.id) { const sid = s.id + '-fake' + i; db.submissions[cid][sid] = { ...s, id: sid, companyId: id, companyName: names[i % names.length], submittedBy: map[s.submittedBy] || uids[0] } }
  }`
const ADD_HELP = `for (const h of arg) (db.help['demo-class'] ??= {})[h.uid] = { companyId: null, avatar: {}, note: '', ...h, at: Date.now() - h.mins * 60000 }`
const today = () => { const d = new Date(), two = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}` }
const yesterday = () => { const d = new Date(Date.now() - 86400000), two = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}` }

;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } })
  const p = await ctx.newPage(); const errs = []; let failed = 0
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  const ok = async (name, fn) => { try { await fn(); console.log('OK  ', name) } catch (e) { failed++; console.log('FAIL', name, e.message.split('\n')[0]); await p.screenshot({ path: `${D}/fail-${name.replace(/\W+/g, '_')}.png` }) } }
  const screen = async () => { await p.goto('about:blank'); await p.goto(U + '#/class/demo-class/screen'); await p.locator('.cs-top').waitFor(); await p.waitForTimeout(400) }
  const db = async (src, arg) => { await p.evaluate(`(${editDb})(${JSON.stringify(src)}, ${JSON.stringify(arg ?? null)})`); await screen() }
  const shot = (name) => p.screenshot({ path: `${D}/screen-${name}.png` })
  const clock = () => p.locator('.cs-clock')
  // Nothing scrolls, every card is inside the window, and no race row or list item is cut in half.
  const fits = async (label) => {
    for (const [w, h] of SIZES) {
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(350)
      const bad = await p.evaluate(() => {
        const out = [], de = document.documentElement
        if (de.scrollHeight > innerHeight || de.scrollWidth > innerWidth || document.body.scrollHeight > innerHeight) out.push(`page scrolls ${de.scrollWidth}x${de.scrollHeight}`)
        for (const el of document.querySelectorAll('.cs .card, .cs-top')) { const r = el.getBoundingClientRect(); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push('outside the window: ' + el.className) }
        for (const [item, box] of [['.cs-row', '.cs-rows'], ['.cs-win', '.cs-wins'], ['.help-row-item', '.cs-help'], ['.cs-expert', '.cs-race'], ['.cs-agenda li', '.cs-goal'], ['.cs-q-text', '.cs-q']])
          for (const el of document.querySelectorAll(item)) { const r = el.getBoundingClientRect(), c = el.closest(box).getBoundingClientRect(); if (r.height && (r.bottom > c.bottom + 1 || r.right > c.right + 1)) out.push('cut off: ' + item) }
        return [...new Set(out)]
      })
      await shot(`${label}-${w}`)
      if (bad.length) throw new Error(`${w}x${h}: ${bad.join('; ')}`)
    }
    await p.setViewportSize({ width: 1280, height: 720 })
  }

  await p.goto(U); await p.evaluate(() => { localStorage.clear(); localStorage.setItem('appventure-demo-user', 'demo-teacher') }); await screen()

  await ok('clock: time now with AM/PM and the "class ends at" form', async () => {
    await clock().getByText('Time now').waitFor(); await clock().locator('.cs-ampm').waitFor(); await clock().getByLabel('Class ends at').waitFor()
    if (await p.locator('[aria-live]:has(.cs-clock-big), .cs-clock-big[aria-live="polite"]').count()) throw new Error('the ticking value is a live region')
  })
  await ok('clock: a time already past today is refused kindly', async () => {
    await clock().getByLabel('Class ends at').fill('00:00'); await clock().getByRole('button', { name: 'Start' }).click()
    await clock().getByText(/passed today/).waitFor(); await clock().getByText('Time now').waitFor()
  })
  await ok('clock: a chip starts the countdown, +5 adds, Clear removes', async () => {
    await clock().getByRole('button', { name: 'Class ends in 10 minutes' }).click()
    await clock().getByText('Time left in class').waitFor(); await clock().getByText(/Now .* · Class ends /).waitFor(); await clock().getByRole('progressbar').waitFor()
    const t1 = await clock().locator('.cs-clock-big').innerText(); if (!/^(9:5\d|10:0[01])$/.test(t1)) throw new Error('countdown ' + t1)
    await clock().getByRole('button', { name: 'Add 5 minutes' }).click()
    await p.waitForFunction(() => /^(14:5\d|15:0[01])$/.test(document.querySelector('.cs-clock-big').innerText))
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('appventure-demo-db')).classes['demo-class'].board)
    if (!(saved.timerEnd > Date.now() + 14 * 60000) || !(saved.timerStart <= Date.now())) throw new Error('not saved ' + JSON.stringify(saved))
    await shot('counting')
    await clock().getByRole('button', { name: 'Change' }).click(); await clock().getByLabel('Class ends at').waitFor(); await clock().getByRole('button', { name: 'Cancel' }).click()
    await clock().getByRole('button', { name: 'Clear' }).click(); await clock().getByText('Time now').waitFor()
    const after = await p.evaluate(() => JSON.parse(localStorage.getItem('appventure-demo-db')).classes['demo-class'].board.timerEnd)
    if (after !== null) throw new Error('not cleared')
  })
  await ok('clock: orange with "Save your work" under 3 minutes', async () => {
    await db(BOARD, { timerEnd: Date.now() + 150000, timerStart: Date.now() - 40 * 60000 })
    await p.locator('.cs-clock.warn').waitFor(); await clock().getByText('Save your work').waitFor(); await shot('warn')
  })
  await ok('clock: red "Class is over" at 0', async () => {
    await db(BOARD, { timerEnd: Date.now() - 60000, timerStart: Date.now() - 45 * 60000 })
    await p.locator('.cs-clock.over').waitFor(); await clock().getByText('Class is over').waitFor(); await clock().getByText('Save and export your .aia').waitFor(); await shot('over')
  })
  await ok("clock: yesterday's timer is ignored", async () => {
    await db(BOARD, { timerEnd: Date.now() - 4 * 3600000, timerStart: Date.now() - 5 * 3600000 }); await clock().getByText('Time now').waitFor()
    await db(BOARD, { timerEnd: null, timerStart: null })
  })

  await ok('question: the lesson big question, never a quiz item', async () => {
    const big = await p.evaluate(() => document.querySelector('.cs-q-text').innerText)
    await p.locator('.cs-q').getByText(/^From .*Variables/).waitFor()
    if (!/remember a number/.test(big)) throw new Error('question: ' + big)
    if (await p.locator('.cs-q ol, .cs-q li, .screen-opts').count()) throw new Error('answer options are shown')
    if (await p.getByRole('button', { name: /Reveal answer/ }).count()) throw new Error('reveal on a lesson question')
  })
  await ok("question: the teacher's question shows today, with a reveal", async () => {
    await db(BOARD, { question: 'Why does a timer need a stop rule?', answer: 'So it does not run forever.', questionDay: today() })
    await p.locator('.cs-q-text', { hasText: 'Why does a timer need a stop rule?' }).waitFor()
    if (await p.getByText('So it does not run forever.').count()) throw new Error('answer shown before reveal')
    await p.getByRole('button', { name: 'Reveal answer' }).click(); await p.getByText('So it does not run forever.').waitFor()
  })
  await ok("question: yesterday's question is not shown", async () => {
    await db(BOARD, { questionDay: yesterday() })
    await p.locator('.cs-q-text', { hasText: /remember a number/ }).waitFor()
    if (await p.getByText('Why does a timer need a stop rule?').count()) throw new Error('old question still there')
  })
  await ok('setup: typing a question saves it for today; Esc closes without saving', async () => {
    await p.getByRole('button', { name: /Setup/ }).click(); const dlg = p.getByRole('dialog')
    const ph = await dlg.getByLabel(/Question of the day/).getAttribute('placeholder'); if (!/^Blank uses: .*remember a number/.test(ph)) throw new Error('placeholder ' + ph)
    if ((await dlg.getByLabel(/Question of the day/).inputValue()) !== '') throw new Error("yesterday's question is in the box")
    await dlg.getByRole('combobox').locator('option', { hasText: 'Automatic: the lesson most companies are on' }).waitFor({ state: 'attached' })
    await dlg.getByLabel(/Today's mission/).fill('Finish your build today.'); await dlg.getByLabel('Step 1').fill('Build steps 1 to 4'); await dlg.getByLabel('Step 2').fill('Test on your phone')
    await dlg.getByLabel(/Question of the day/).fill('What makes an app easy to use?'); await shot('setup')
    await dlg.getByRole('button', { name: /Done/ }).click(); await dlg.waitFor({ state: 'detached' })
    await p.locator('.cs-q-text', { hasText: 'What makes an app easy to use?' }).waitFor(); await p.locator('.cs-goal').getByText('Finish your build today.').waitFor()
    if ((await p.locator('.cs-agenda li').count()) !== 2) throw new Error('agenda lines')
    const board = await p.evaluate(() => JSON.parse(localStorage.getItem('appventure-demo-db')).classes['demo-class'].board)
    if (board.questionDay !== today()) throw new Error('questionDay ' + board.questionDay)
    await p.getByRole('button', { name: /Setup/ }).click(); await p.getByRole('dialog').getByLabel(/Today's mission/).fill('NOT SAVED'); await p.keyboard.press('Escape')
    await p.getByRole('dialog').waitFor({ state: 'detached' }); if (await p.getByText('NOT SAVED').count()) throw new Error('Esc saved')
    await p.getByRole('button', { name: /Setup/ }).click(); await p.getByRole('dialog').getByLabel(/Question of the day/).fill(''); await p.getByRole('dialog').getByRole('button', { name: /Done/ }).click()
    await p.locator('.cs-q-text', { hasText: /remember a number/ }).waitFor()
    const day = await p.evaluate(() => JSON.parse(localStorage.getItem('appventure-demo-db')).classes['demo-class'].board.questionDay); if (day) throw new Error('questionDay not cleared')
  })

  const xp = async (id) => Number((await p.locator(`[data-company="${id}"] .cs-xp`).innerText()).replace(/\D/g, ''))
  await ok('review: approve drops the count at once and the XP rises on the race', async () => {
    const before = await xp('co-snap'); await p.getByRole('button', { name: '📥 2 to review' }).click(); const dlg = p.getByRole('dialog')
    await dlg.getByText(/\d+ of \d+ checks passed/).first().waitFor(); await dlg.getByText('Bonus claimed').first().waitFor(); await dlg.getByText(/Only company names and lesson titles show here/).waitFor()
    await dlg.getByRole('button', { name: /Send back/ }).first().click(); await shot('review'); await dlg.getByRole('button', { name: /Send back/ }).first().click()
    await dlg.locator('.cs-review-row', { hasText: 'Snap Studio' }).getByRole('button', { name: /Approve/ }).click()
    await dlg.locator('.cs-review-row', { hasText: 'Snap Studio' }).waitFor({ state: 'detached', timeout: 1000 }); await p.getByRole('button', { name: '📥 1 to review' }).waitFor({ timeout: 1000 })
    await p.waitForFunction((b) => Number(document.querySelector('[data-company="co-snap"] .cs-xp').innerText.replace(/\D/g, '')) > b, before)
  })
  await ok('review: send back with a ready-made reason; Esc closes', async () => {
    const dlg = p.getByRole('dialog'); await dlg.getByRole('button', { name: /Send back/ }).click(); await dlg.getByRole('button', { name: 'A required part is missing' }).click()
    await dlg.getByText(/Nothing to review/).waitFor(); await p.keyboard.press('Escape'); await dlg.waitFor({ state: 'detached' })
    if (await p.getByRole('button', { name: /to review/ }).count()) throw new Error('review button still shown at 0')
    const sub = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('appventure-demo-db')).submissions['demo-class']).find((s) => s.companyId === 'co-llama' && s.lessonId === 'core-variables'))
    if (sub.status !== 'returned' || sub.feedback !== 'A required part is missing') throw new Error(JSON.stringify([sub.status, sub.feedback]))
  })

  await ok('fits one screen with 5 companies', async () => { await fits('5') })

  await ok('help: wait colours, peer helpers, and the note can be hidden', async () => {
    await db(ADD_HELP, [{ uid: 's-sam', name: 'Sam', companyId: 'co-llama', where: 'Variables · Step 2: Make a score', note: 'My label will not change', mins: 7 }, { uid: 's-mia', name: 'Mia', companyId: 'co-snap', where: 'Camera & Images · Build', mins: 12 }, { uid: 's-gone', companyId: null, where: '', mins: 0 }])
    await p.getByText('4 need help').waitFor(); await p.locator('.help-row-item.red', { hasText: 'Mia' }).getByText('waiting 12 min').waitFor(); await p.locator('.help-row-item.amber', { hasText: 'Sam' }).getByText('waiting 7 min').waitFor()
    await p.locator('.help-row-item', { hasText: 'Eli' }).getByText(/Ask: /).waitFor()
    const ask = await p.locator('.help-row-item', { hasText: 'Eli' }).locator('.cs-help-ask').innerText(); if (/ByteSize/.test(ask)) throw new Error('asks own company: ' + ask)
    if (/undefined/.test(await p.locator('.cs').innerText())) throw new Error('"undefined" on the screen')
    await shot('help'); await fits('help')
    await db(BOARD, { hide: { helpNotes: true } }); await p.locator('.help-row-item', { hasText: 'Sam' }).waitFor()
    if (await p.getByText('My label will not change').count()) throw new Error('note still shown'); await db(BOARD, { hide: {} })
  })
  await ok('help: Helped is instant', async () => {
    await p.locator('.help-row-item', { hasText: 'Sam' }).getByRole('button', { name: /Helped/ }).click()
    await p.locator('.help-row-item', { hasText: 'Sam' }).waitFor({ state: 'detached', timeout: 500 }); await p.getByText('3 need help').waitFor({ timeout: 500 })
  })
  await ok('bell: turns sound on and says what the sound is', async () => {
    await p.evaluate(() => localStorage.setItem('appventure-sound', '0')); await screen(); await p.getByText('🔇 Sound is off').waitFor()
    await p.getByRole('button', { name: 'Test the help sound' }).click(); await p.getByText(/This is the sound when a student asks for help/).waitFor()
    if ((await p.evaluate(() => localStorage.getItem('appventure-sound'))) !== '1') throw new Error('sound still off')
    await p.getByText('🔇 Sound is off').waitFor({ state: 'detached' })
  })
  await ok('setup: the hide-idle switch removes every 💤', async () => {
    await db(`db.idle['demo-class'] = { 's-jordan': Date.now(), 's-kai': Date.now() }`); await p.getByText('💤 2 idle').waitFor()
    if (!(await p.locator('.cs-member.idle').count())) throw new Error('no idle marker on the race')
    await p.getByRole('button', { name: /Setup/ }).click(); await p.getByRole('dialog').getByLabel(/Hide 💤 idle markers/).check(); await p.getByRole('dialog').getByRole('button', { name: /Done/ }).click()
    await p.getByText('💤 2 idle').waitFor({ state: 'detached' }); if (/💤/.test(await p.locator('.cs').innerText())) throw new Error('💤 still on the screen')
    await db(BOARD, { hide: {} })
  })
  await ok('hide wins and experts: the space goes to the race', async () => {
    const h0 = (await p.locator('.cs-rows').boundingBox()).height
    await db(BOARD, { hide: { wins: true, experts: true } })
    if (await p.locator('.cs-wins, .cs-experts').count()) throw new Error('still shown'); if (!((await p.locator('.cs-rows').boundingBox()).height > h0)) throw new Error('race did not grow')
    await db(BOARD, { hide: {} })
  })
  await ok('fits one screen with 12 companies (two columns)', async () => {
    await db(ADD_COMPANIES, 7); if ((await p.locator('.cs-row[data-company]').count()) !== 12) throw new Error('companies: ' + (await p.locator('.cs-row[data-company]').count()))
    await p.locator('.cs-rows.cols-2').waitFor(); await fits('12')
  })
  await ok('offline banner follows the appventure-online event', async () => {
    await p.evaluate(() => window.dispatchEvent(new CustomEvent('appventure-online', { detail: false }))); await p.getByText("Can't reach AppVenture. Retrying…").waitFor(); await fits('offline')
    await p.evaluate(() => window.dispatchEvent(new CustomEvent('appventure-online', { detail: true }))); await p.getByText(/Can't reach AppVenture/).waitFor({ state: 'detached' })
  })
  await ok('small window: a normal scrolling column, nothing sideways', async () => {
    await p.setViewportSize({ width: 390, height: 844 }); await p.locator('.cs.narrow').waitFor()
    const s = await p.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight })); if (s.w > 390) throw new Error('sideways scroll ' + s.w); if (s.h <= 844) throw new Error('does not scroll')
    await p.screenshot({ path: `${D}/screen-390.png`, fullPage: true }); await p.setViewportSize({ width: 1280, height: 720 })
  })
  await ok('full screen button says what to press when the browser refuses', async () => {
    await p.evaluate(() => { document.documentElement.requestFullscreen = () => Promise.reject(new Error('no')) })
    await p.getByRole('button', { name: /Full screen/ }).click(); await p.getByText('Press F11, or the full-screen key on a Chromebook').waitFor()
  })
  console.log('errors', errs); await b.close(); if (failed || errs.length) process.exitCode = 1
})()
