const { chromium } = require('playwright')
// Runs against the demo build:  npm run build && npx vite preview --port 4173   then   node tests/browser/shop-demo.cjs [screenshot folder]
const D = process.argv[2] || require('os').tmpdir(), U = process.env.URL || 'http://localhost:4173/'
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } })
  const p = await ctx.newPage(); const errs = []
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  let failed = 0
  const ok = async (name, fn) => { try { await fn(); console.log('OK  ', name) } catch (e) { failed++; console.log('FAIL', name, e.message.split('\n')[0]); await p.screenshot({ path: `${D}/fail-${name.replace(/\W+/g, '_')}.png` }) } }
  const as = async (uid, hash) => { await p.goto(U); await p.evaluate((u) => localStorage.setItem('appventure-demo-user', u), uid); await p.goto('about:blank'); await p.goto(U + hash); await p.locator('.shop-slots').waitFor() }
  const slot = (name) => p.locator('.shop-slots').getByRole('button', { name })
  const tile = (key) => p.locator(`[data-part="${key}"]`)
  const toSpend = async () => Number((await p.locator('.spend-chip').innerText()).replace(/\D/g, ''))
  await p.goto(U); await p.evaluate(() => localStorage.clear())

  // Riley is new (0 XP), so everything in the shop costs too much for her.
  await as('s-riley', '#/class/demo-class/me')
  await ok('slot tabs switch the list', async () => {
    for (const [name, key] of [['Color', 'color:gold'], ['Eyes', 'eyes:shades'], ['Top', 'top:helmet'], ['Extra', 'extra:trophy'], ['Back', 'bg:arcade'], ['Title', 'card:duck'], ['Body', 'body:watch']]) {
      await slot(name).click(); await tile(key).waitFor()
    }
    if (await tile('color:gold').count()) throw new Error('other slots still shown')
  })
  await ok('filters', async () => {
    await p.getByRole('button', { name: /^Locked/ }).click(); await tile('body:round').waitFor()
    if (await tile('body:phone').count()) throw new Error('owned item in Locked')
    await p.getByRole('button', { name: /^Owned/ }).click(); await tile('body:phone').waitFor()
    if (await tile('body:watch').count()) throw new Error('unowned item in Owned')
    await p.getByRole('button', { name: /^All/ }).click()
  })
  await ok('try on an item that costs too much', async () => {
    await slot('Top').click(); await tile('top:propeller').click()
    await p.locator('.shop-big.trying').waitFor(); await p.locator('.shop-trying-tag').waitFor()
    await p.locator('.shop-bar').getByText('Propeller hat').waitFor()
    if (await p.getByRole('button', { name: /Buy for/ }).count()) throw new Error('Buy offered with 0 XP')
    await p.screenshot({ path: D + '/shop-1-tryon.png' })
  })
  await ok('Save up for it → goal card', async () => {
    await p.getByRole('button', { name: /Save up for it/ }).click()
    await p.locator('.shop-goal').getByText('Propeller hat').waitFor(); await p.locator('.shop-goal').getByText('100 XP to go').waitFor()
    await p.screenshot({ path: D + '/shop-2-goal.png' })
  })
  await ok('Stop trying on returns to the real buddy', async () => {
    await p.getByRole('button', { name: 'Stop trying on' }).click()
    if (await p.locator('.shop-big.trying, .shop-bar').count()) throw new Error('still trying on')
  })
  await ok('goal is still there after a reload, then ✕ clears it', async () => {
    await p.reload(); await p.locator('.shop-goal').waitFor()
    await p.getByRole('button', { name: 'Clear goal' }).click(); await p.locator('.shop-goal').waitFor({ state: 'detached' })
  })

  // Ava has plenty of XP.
  await as('s-ava', '#/class/demo-class/me')
  await ok('owned item is worn at once (this also earns the Looking Sharp badge)', async () => {
    await slot('Color').click(); await tile('color:green').click(); await tile('color:green').getByText('Wearing').waitFor()
  })
  await ok('buy an item: XP to spend drops and it is worn', async () => {
    const before = await toSpend()
    await slot('Eyes').click(); await tile('eyes:shades').click()
    await p.getByRole('button', { name: 'Buy for 60 XP' }).click()
    await p.locator('.ask-box').getByRole('button', { name: 'Buy for 60 XP' }).click()
    await tile('eyes:shades').getByText('Wearing').waitFor()
    const after = await toSpend(); if (after !== before - 60) throw new Error(`${before} → ${after}`)
    if (await p.locator('.shop-bar').count()) throw new Error('still trying on')
    await p.screenshot({ path: D + '/shop-3-bought.png' })
  })
  await ok('equip a title card: the name card shows it', async () => {
    await slot('Title').click(); await tile('card:bug').click(); await tile('card:bug').getByText('Wearing').waitFor()
    const t = await p.locator('.shop-name .namecard').innerText(); if (!/Ava/.test(t) || !/Bug Squasher/i.test(t)) throw new Error(t)
    if ((await p.locator('.shop-name .namecard-name').getAttribute('translate')) !== 'no') throw new Error('name is not translate="no"')
    await p.screenshot({ path: D + '/shop-4-title.png' })
  })
  await ok('reload: everything is still there', async () => {
    await p.reload(); await p.locator('.shop-name .namecard-earned').getByText('Bug Squasher').waitFor()
    await slot('Eyes').click(); await tile('eyes:shades').getByText('Wearing').waitFor()
    await slot('Color').click(); await tile('color:green').getByText('Wearing').waitFor()
  })
  await ok('nothing sticks out sideways on a phone', async () => {
    await p.setViewportSize({ width: 390, height: 800 }); await slot('Title').click(); await p.waitForTimeout(200)
    const w = await p.evaluate(() => document.documentElement.scrollWidth); if (w > 390) throw new Error('page is ' + w + ' px wide')
    await p.screenshot({ path: D + '/shop-5-phone.png', fullPage: true })
  })
  console.log('errors', errs); await b.close(); process.exit(failed || errs.length ? 1 : 0)
})()
