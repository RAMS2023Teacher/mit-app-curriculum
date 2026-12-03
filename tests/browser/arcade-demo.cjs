const { chromium } = require('playwright')
// Runs against the demo build:  npm run build && npx vite preview --port 4173   then   node tests/browser/arcade-demo.cjs [screenshot folder]
const D = process.argv[2] || require('os').tmpdir(), U = process.env.URL || 'http://localhost:4173/'
const KID = 's-ava', CLS = 'demo-class'
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } })
  // Demo only: the page gives the game this many seconds instead of the full race, so the test is quick.
  await ctx.addInitScript(() => { window.__ARCADE_TEST_SECONDS = 4 })
  const p = await ctx.newPage(); const errs = []; let failed = 0
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  const ok = async (name, fn) => { try { await fn(); console.log('OK  ', name) } catch (e) { failed++; console.log('FAIL', name, e.message.split('\n')[0]); await p.screenshot({ path: `${D}/fail-${name.replace(/\W+/g, '_')}.png` }) } }
  const as = async (uid, hash) => { await p.goto(U); await p.evaluate((u) => localStorage.setItem('appventure-demo-user', u), uid); await p.goto('about:blank'); await p.goto(U + hash) }
  const db = () => p.evaluate(() => JSON.parse(localStorage.getItem('appventure-demo-db')))
  const xpToSpend = async () => Number((await p.locator('#arc-xp').innerText()).replace(/[^\d]/g, ''))
  const play = p.getByRole('button', { name: 'Play Bug Dash' })

  await p.goto(U); await p.evaluate(() => localStorage.clear())
  const bank = (t) => p.locator('.arc-bank-time').getByText(t, { exact: true }).waitFor()
  await as(KID, `#/class/${CLS}/arcade`); await p.locator('.arc-bank-time').waitFor(); await p.waitForFunction(() => localStorage.getItem('appventure-demo-db'))
  // The seeded student already banked play time from finished lessons: empty it for this test.
  await p.evaluate(([c, k]) => {
    const d = JSON.parse(localStorage.getItem('appventure-demo-db')); const a = (d.players[c][k].arcade ??= { bank: 0, runs: [], plays: 0, games: {}, gifts: 0 })
    a.bank = 0; a.games = {}; localStorage.setItem('appventure-demo-db', JSON.stringify(d))
  }, [CLS, KID])
  await as(KID, `#/class/${CLS}/arcade`)
  await ok('closed arcade, empty bank: cannot play', async () => {
    await p.getByText('Closed · Your teacher opens it').waitFor(); await bank('0:00')
    if (!(await play.isDisabled())) throw new Error('Play is enabled')
    await p.getByText('Arcade is closed').first().waitFor()
  })
  await as('demo-teacher', `#/class/${CLS}/arcade`)
  await ok('teacher opens the arcade', async () => {
    await p.getByRole('button', { name: 'Open 10 min' }).click(); await p.locator('.arc-state.on').waitFor()
    if (!/Open\s+(10:00|9:5\d)/.test(await p.locator('.arc-state.on').innerText())) throw new Error('no countdown')
    if (await p.getByRole('button', { name: /^Play/ }).count()) throw new Error('teacher sees games')
  })
  await as(KID, `#/class/${CLS}/arcade`)
  await ok('open but empty bank: still cannot play, says why', async () => {
    await p.getByText(/Open for everyone · 10 min left/).waitFor()
    if (!(await play.isDisabled())) throw new Error('Play is enabled')
    await p.getByText('Need 0:45 play time').first().waitFor()
  })
  await as('demo-teacher', `#/class/${CLS}/arcade`)
  await ok('teacher gives everyone 5 minutes', async () => {
    await p.getByRole('button', { name: /Give everyone 5 min/ }).click(); await p.getByText('Sent!').waitFor()
    await p.screenshot({ path: D + '/arcade-teacher.png', fullPage: true })
  })
  await as(KID, `#/class/${CLS}/arcade`)
  await ok('gift lands in the bank', async () => {
    await bank('5:00'); await p.screenshot({ path: D + '/arcade-picker.png', fullPage: true })
  })
  await ok('student plays a race and sees the result', async () => {
    await play.click(); await p.locator('canvas.arc-canvas').waitFor()
    if ((await db()).players[CLS][KID].arcade.bank !== 255) throw new Error('bank not charged')
    // The rules refuse a finish sooner than (race length − 3 s) after the start. The race here is cut short,
    // so move the stored start time back, from a second tab (the page reloads the demo data on that change).
    const q = await ctx.newPage(); await q.goto(U)
    await q.evaluate(([c, k]) => {
      const d = JSON.parse(localStorage.getItem('appventure-demo-db')); for (const r of d.players[c][k].arcade.runs) r.at -= 60000
      localStorage.setItem('appventure-demo-db', JSON.stringify(d))
    }, [CLS, KID]); await q.close()
    await p.waitForTimeout(2500); await p.keyboard.press('ArrowUp'); await p.keyboard.press('Space'); await p.screenshot({ path: D + '/arcade-race.png' })
    if (await p.evaluate(() => window.scrollY) !== 0) throw new Error('page scrolled')
    await p.locator('.arc-score').waitFor({ timeout: 20000 }); await p.getByText('New best!').waitFor(); await p.getByText(/Today's best/).waitFor()
    await p.screenshot({ path: D + '/arcade-result.png' })
  })
  await ok('leaderboard shows the score, on my row', async () => {
    const best = (await db()).players[CLS][KID].arcade.games.rush.best; if (!(best > 0)) throw new Error('no best saved')
    await p.getByRole('button', { name: 'Back' }).click()
    const row = p.locator('[data-board="rush"] .arc-row.me'); await row.waitFor()
    if (!(await row.innerText()).includes(best.toLocaleString('en-US'))) throw new Error('score not on board: ' + (await row.innerText()))
    await p.getByRole('tab', { name: 'All time' }).click(); await row.waitFor()
    await bank('4:15')
  })
  await ok('buying a power-up lowers XP to spend', async () => {
    const before = await xpToSpend(); const card = p.locator('[data-power="magnet"]')
    await card.getByRole('button').click(); await p.locator('.ask-box').getByRole('button', { name: 'Buy' }).click()
    await card.locator('.arc-pips i.on').first().waitFor()
    const after = await xpToSpend(); if (after !== before - 80) throw new Error(`${before} -> ${after}`)
  })
  await ok('quit goes back without a score', async () => {
    await play.click(); await p.locator('canvas.arc-canvas').waitFor(); await p.getByRole('button', { name: /Quit/ }).click()
    await p.locator('.ask-box').getByRole('button', { name: 'Quit' }).click(); await play.waitFor()
    await bank('3:30')
  })
  console.log('errors', errs); await b.close(); if (failed || errs.length) process.exitCode = 1
})()
