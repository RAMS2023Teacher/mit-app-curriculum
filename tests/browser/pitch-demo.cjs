const { chromium } = require('playwright')
// Runs against the demo build:  npm run build && npx vite preview --port 4173   then   node tests/browser/pitch-demo.cjs [screenshot folder]
const D = process.argv[2] || require('os').tmpdir(), U = process.env.URL || 'http://localhost:4173/'
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } })
  const p = await ctx.newPage(); const errs = []; let failed = 0
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  const ok = async (name, fn) => { try { await fn(); console.log('OK  ', name) } catch (e) { failed++; console.log('FAIL', name, e.message.split('\n')[0]); await p.screenshot({ path: `${D}/fail-${name.replace(/\W+/g, '_')}.png` }) } }
  const as = async (uid, hash) => { await p.goto(U); await p.evaluate((u) => localStorage.setItem('appventure-demo-user', u), uid); await p.goto('about:blank'); await p.goto(U + hash) }
  const row = (id) => p.locator(`.pt-row[data-company="${id}"]`)
  const type = async (id, amount) => { const i = row(id).locator('.pt-amount input'); await i.fill(String(amount)); await i.press('Enter') }
  const wallet = async () => (await p.locator('.pt-wallet-num').innerText()).trim()
  const expect = (got, want, what = '') => { if (got !== want) throw new Error(`${what} expected ${want}, got ${got}`) }
  const snapXp = async () => Number((await p.locator('.card', { hasText: 'Snap Studio' }).locator('.xp-num').innerText()).replace(/\D/g, ''))
  const PITCH = '#/class/demo-class/pitch'

  await p.goto(U); await p.evaluate(() => localStorage.clear())
  await as('s-sam', '#/class/demo-class/leaderboard')
  await p.locator('.card', { hasText: 'Snap Studio' }).waitFor(); const xpBefore = await snapXp()

  await as('s-sam', PITCH)
  await ok('student picks a market', async () => {
    await p.getByText('Pitch Day has not started').waitFor()
    await p.locator('.pt-diversify.locked').getByText(/Pick your main market first/).waitFor()
    await p.locator('.pt-mcard', { hasText: 'Pet owners' }).click()
    await p.locator('.pt-brief').getByText('Customer').waitFor(); await p.screenshot({ path: D + '/1-market-brief.png', fullPage: true })
    await p.getByRole('button', { name: /Build for Pet owners/ }).click()
    await p.locator('.pt-own-market .pt-mchip', { hasText: 'Pet owners' }).waitFor()
    if (await p.locator('.pt-mcard').count()) throw new Error('picker still open')
    await p.locator('.pt-diversify.locked').getByText(/Finish your first product/).waitFor()
  })

  await as('s-zoe', PITCH)
  await ok('student edits the pitch card', async () => {
    await p.getByRole('button', { name: /Write our pitch/ }).click()
    await p.getByLabel(/App name/).fill('Chore Wheel'); await p.getByText('11/40').waitFor()
    await p.getByLabel(/One line/).fill('Families who argue about chores need a fair spinner.')
    await p.getByLabel(/The problem/).fill('Nobody remembers whose turn it is.')
    await p.getByLabel(/With funding/).fill('With funding we will add a points board.')
    await p.screenshot({ path: D + '/2-editor.png', fullPage: true })
    await p.getByRole('button', { name: /Save pitch/ }).click()
    await p.locator('.pt-own-right .pt-card-product', { hasText: 'Chore Wheel' }).waitFor()
    await p.locator('.pt-gallery .pt-card', { hasText: 'Chore Wheel' }).waitFor()
  })
  await ok('a company with a first product can diversify', async () => {
    await p.getByRole('button', { name: /Add a second market/ }).click()
    if (!(await p.locator('.pt-diversify .pt-mcard.off', { hasText: 'Families' }).isDisabled())) throw new Error('main market not blocked')
    await p.locator('.pt-diversify .pt-mcard', { hasText: 'Local shops' }).click()
    await p.getByRole('button', { name: /Build for Local shops/ }).click()
    await p.locator('.pt-diversify .pt-mchip', { hasText: 'Local shops' }).waitFor()
    await p.screenshot({ path: D + '/3-company.png', fullPage: true })
  })

  await as('demo-teacher', PITCH)
  await ok('teacher opens a round', async () => {
    await p.getByRole('heading', { name: /Open a funding round/ }).waitFor()
    if (!(await p.getByLabel(/Keep totals secret/).isChecked())) throw new Error('secret should be on')
    expect(await p.getByLabel(/Each student gets/).inputValue(), '1000'); expect(await p.getByLabel(/Shark budget/).inputValue(), '5000'); expect(await p.getByLabel(/Funding goal/).inputValue(), '2000')
    await p.screenshot({ path: D + '/4-round-form.png', fullPage: true })
    await p.getByRole('button', { name: /Open the round/ }).click()
    await p.getByText('Investing is open').waitFor(); expect(await wallet(), '$5,000', 'shark wallet')
  })

  await as('s-ava', PITCH)
  await ok('student cannot invest in their own company', async () => {
    await p.getByText('Investing is open').waitFor(); expect(await wallet(), '$1,000', 'wallet')
    await row('co-pirates').getByText("You can't invest in your own company").waitFor()
    if (await row('co-pirates').locator('input, button').count()) throw new Error('own company has controls')
    const sent = await p.evaluate(() => JSON.parse(localStorage.getItem('appventure-demo-db')).invest)
    if (sent && JSON.stringify(sent).includes('s-ava')) throw new Error('already invested')
  })
  await ok('student cannot go over budget', async () => {
    await type('co-snap', 5000); expect(await row('co-snap').locator('.pt-amount input').inputValue(), '1000'); expect(await wallet(), '$0', 'wallet')
    await p.getByText('You only have $1,000.').waitFor()
    if (!(await row('co-byte').getByRole('button', { name: /Add \$50/ }).isDisabled())) throw new Error('+$50 should be off')
    if (!(await row('co-byte').getByRole('button', { name: /Put all/ }).isDisabled())) throw new Error('All in should be off')
    await type('co-byte', 300); expect(await row('co-byte').locator('.pt-amount input').inputValue(), '0')
  })
  await ok('student invests and it is saved', async () => {
    await type('co-snap', 604); expect(await row('co-snap').locator('.pt-amount input').inputValue(), '600', 'snap to $10')
    await row('co-byte').getByRole('button', { name: /Set .* to \$250/ }).click()
    await row('co-byte').getByRole('button', { name: /Add \$50/ }).click(); await row('co-byte').getByRole('button', { name: /Add \$50/ }).click()
    await row('co-byte').getByRole('button', { name: /Put all/ }).click(); expect(await wallet(), '$0', 'wallet')
    expect(await row('co-byte').locator('.pt-amount input').inputValue(), '400')
    await p.screenshot({ path: D + '/5-invest.png', fullPage: true })
    await p.getByRole('button', { name: /Lock in my investments/ }).click()
    await p.getByText('Saved ✓ You can change this until the round closes').waitFor()
    await p.goto('about:blank'); await p.goto(U + PITCH)
    await p.getByText('Saved ✓').waitFor(); expect(await row('co-snap').locator('.pt-amount input').inputValue(), '600', 'reloaded')
  })
  await ok('totals are hidden from students', async () => {
    await p.getByText('Totals are secret until the round closes 🤫').waitFor()
    if (await p.locator('.pt-bars, .pt-table').count()) throw new Error('totals are showing')
  })

  await as('s-zoe', PITCH)
  await ok('a second student invests', async () => {
    await p.getByText('Investing is open').waitFor()
    await type('co-snap', 700); await type('co-pirates', 300)
    await p.getByRole('button', { name: /Lock in my investments/ }).click(); await p.getByText('Saved ✓').waitFor()
  })

  await as('demo-teacher', PITCH)
  await ok('teacher sees live totals and invests as the Shark', async () => {
    const tr = (id) => p.locator(`.pt-table tr[data-company="${id}"]`)
    await tr('co-snap').getByText('$1,300').waitFor(); await tr('co-byte').getByText('$400').waitFor(); await tr('co-pirates').getByText('$300').waitFor()
    await type('co-snap', 1000); await type('co-llama', 200)
    await p.getByRole('button', { name: /Lock in my investments/ }).click(); await p.getByText('Saved ✓').waitFor()
    await tr('co-snap').getByText('$2,300').waitFor(); await p.screenshot({ path: D + '/6-shark.png', fullPage: true })
  })
  await ok('teacher closes the round and results show', async () => {
    await p.getByRole('button', { name: /Close the round and reveal/ }).click()
    await p.getByRole('button', { name: 'Close and reveal' }).click()
    await p.locator('.pt-results').waitFor()
    const first = p.locator('.pt-results .pt-bar-row').first()
    const t = await first.innerText()
    for (const want of ['Snap Studio', '$2,300', 'Funded', 'Top funded', "Shark's pick", '+300 XP', '3 backers']) if (!t.includes(want)) throw new Error(`top row misses "${want}": ${t}`)
    await p.getByRole('heading', { name: /Open another funding round/ }).waitFor()
    await p.screenshot({ path: D + '/7-results-teacher.png', fullPage: true })
  })

  await as('s-mia', PITCH)
  await ok('winning student sees the results', async () => {
    await p.locator('.pt-mine.won').getByText(/Your company raised \$2,300/).waitFor()
    await p.locator('.confetti').waitFor({ state: 'attached', timeout: 2000 })
    await p.screenshot({ path: D + '/8-results-student.png', fullPage: true })
  })
  await as('s-mia', '#/class/demo-class/leaderboard')
  await ok('winning company XP went up on the leaderboard', async () => {
    await p.locator('.card', { hasText: 'Snap Studio' }).waitFor(); const now = await snapXp()
    expect(now, xpBefore + 300, 'Snap Studio XP')
  })
  console.log('errors', errs); await b.close(); process.exit(failed ? 1 : 0)
})()
