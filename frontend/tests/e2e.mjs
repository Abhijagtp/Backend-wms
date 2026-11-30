// Browser smoke test against the running, seeded Django and Vite servers.
// Credentials are supplied only through environment variables; mutations are opt-in.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.env.E2E_BASE_URL || 'http://127.0.0.1:5173'
const admin = { username: process.env.E2E_ADMIN_USERNAME, password: process.env.E2E_ADMIN_PASSWORD }
if (!admin.username || !admin.password) throw new Error('Set E2E_ADMIN_USERNAME and E2E_ADMIN_PASSWORD before running the browser smoke test.')
const browser = await chromium.launch({ headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined, args:['--no-sandbox','--no-zygote','--disable-dev-shm-usage'] })
const errors = []
async function pageFor() {
  const context = await browser.newContext({viewport:{width:1440,height:900}})
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'warning' || (message.type() === 'error' && !message.text().includes('Failed to load resource'))) errors.push(message.text()) })
  return page
}
async function login(page, credentials) {
  await page.goto(`${base}/login`)
  await page.getByLabel('Username').fill(credentials.username)
  await page.getByLabel('Password',{exact:true}).fill(credentials.password)
  await page.getByRole('button',{name:'Sign in to workspace'}).click()
  await page.getByText('Storage capacity',{exact:true}).first().waitFor()
}
try {
  const page = await pageFor()
  await page.goto(`${base}/login`)
  await page.getByLabel('Username').fill(admin.username)
  await page.getByLabel('Password',{exact:true}).fill('intentionally-invalid-password')
  await page.getByRole('button',{name:'Sign in to workspace'}).click()
  await page.getByRole('alert').getByText(/Invalid username or password/).waitFor()
  await login(page,admin)
  assert.equal(await page.getByRole('button',{name:/, (Available|Occupied|Transfer point)/}).count(),25)
  await page.getByRole('button',{name:'A1, Transfer point'}).waitFor()
  console.log('PASS: login, invalid credentials and all 25 warehouse positions')

  if (process.env.E2E_ALLOW_MUTATIONS === '1') {
    await page.getByRole('link',{name:'Warehouse',exact:true}).click()
    const available = page.getByRole('button',{name:/^[A-E][1-5], Available$/}).first()
    const code = (await available.getAttribute('aria-label')).split(',')[0]
    const suffix = `${Date.now()}`
    const pallet = `E2E-${suffix}`
    await available.click()
    await page.getByRole('button',{name:'Load pallet',exact:true}).click()
    await page.getByLabel('Pallet identifier').fill(pallet)
    await page.getByLabel('Barcode').fill(`E2E-BC-${suffix}`)
    await page.getByLabel('Product name').fill('Browser smoke test')
    await page.getByLabel('Quantity').fill('1')
    const loaded = page.waitForResponse((response) => response.url().includes('/operations/load/') && response.request().method() === 'POST')
    await page.getByRole('button',{name:'Confirm load'}).click()
    assert.equal((await loaded).status(),201)
    await page.locator('.map-transfer-label').waitFor()
    await page.getByRole('link',{name:'Live Status'}).click()
    await page.locator('.transfer-status').getByText('VISUAL TRANSFER').waitFor()
    await page.getByText(pallet,{exact:true}).first().waitFor()
    await page.reload()
    await page.getByText('No active visual transfer',{exact:true}).first().waitFor()
    await page.getByRole('link',{name:'Warehouse',exact:true}).click()
    await page.getByRole('button',{name:new RegExp(`^${code}, Occupied`)}).click()
    await page.getByRole('button',{name:'Unload pallet',exact:true}).click()
    const unloaded = page.waitForResponse((response) => response.url().includes('/operations/unload/') && response.request().method() === 'POST')
    await page.getByRole('button',{name:'Confirm unload'}).click()
    assert.equal((await unloaded).status(),200)
    await page.waitForTimeout(4300)
    await page.getByRole('button',{name:`${code}, Available`}).waitFor()
    console.log('PASS: load, shared visual transfer, reload reconciliation and unload')
  } else console.log('SKIP: mutation checks (set E2E_ALLOW_MUTATIONS=1 on a disposable demo database)')

  const refresh = await page.evaluate(() => JSON.parse(sessionStorage.getItem('warehouseos.session')).refresh)
  await page.getByRole('button',{name:'Open profile menu'}).click()
  await page.waitForTimeout(300)
  await page.getByRole('menuitem',{name:'Sign out'}).click()
  await page.getByRole('heading',{name:'Welcome back.'}).waitFor()
  const blacklisted = await page.request.post(`${base}/api/v1/auth/token/refresh/`,{data:{refresh}})
  assert.equal(blacklisted.status(),401)
  console.log('PASS: logout blacklists the refresh token')

  const auditor = {username:process.env.E2E_AUDITOR_USERNAME,password:process.env.E2E_AUDITOR_PASSWORD}
  if (auditor.username && auditor.password) {
    const auditPage = await pageFor(); await login(auditPage,auditor)
    assert.equal(await auditPage.getByRole('link',{name:'User Management'}).count(),0)
    assert.equal(await auditPage.getByRole('link',{name:'Analytics'}).count(),1)
    await auditPage.getByRole('link',{name:'Warehouse',exact:true}).click()
    await auditPage.getByRole('button',{name:/^[A-E][1-5], Available$/}).first().click()
    assert.equal(await auditPage.getByRole('button',{name:'Load pallet'}).count(),0)
    await auditPage.goto(`${base}/users`); await auditPage.getByText('Access restricted').waitFor()
    console.log('PASS: auditor read-only controls and route guard')
  }
  const technician = {username:process.env.E2E_TECHNICIAN_USERNAME,password:process.env.E2E_TECHNICIAN_PASSWORD}
  if (technician.username && technician.password) {
    const techPage = await pageFor(); await login(techPage,technician)
    assert.equal(await techPage.getByRole('link',{name:'Analytics'}).count(),0)
    assert.equal(await techPage.getByRole('link',{name:'User Management'}).count(),0)
    await techPage.goto(`${base}/analytics`); await techPage.getByText('Access restricted').waitFor()
    console.log('PASS: technician navigation and route guard')
  }
  assert.deepEqual(errors,[])
  console.log('PASS: no unexpected browser console or page errors')
} finally { await browser.close() }
