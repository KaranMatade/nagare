import {expect, test} from '@playwright/test'

const enrollment = '/join/nagare-saraf'

for (const width of [360, 390, 768, 1024, 1440]) {
  test(`public pages fit a ${width}px viewport`, async ({page}) => {
    await page.setViewportSize({width, height: 900})
    for (const path of ['/', '/scheme', '/login', enrollment, '/terms', '/privacy', '/contact']) {
      const response = await page.goto(path)
      expect(response?.ok(), path).toBeTruthy()
      await expect(page.locator('main h1'), path).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const dimensions = await page.evaluate(() => ({
        content: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth,
      }))
      expect(dimensions.content, path).toBeLessThanOrEqual(dimensions.viewport + 1)
    }
  })
}

test('mobile navigation and language selection persist on navigation', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844})
  await page.goto('/')
  await page.getByRole('button', {name: 'मराठीमध्ये वाचा'}).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'mr')
  await expect(page.locator('h1')).toContainText('स्टॅम्प योजना')
  await page.getByRole('button', {name:'नेव्हिगेशन मेनू'}).click()
  await page.getByRole('navigation', {name:'मोबाइल नेव्हिगेशन'}).getByRole('link', {name:'योजना', exact:true}).click()
  await expect(page).toHaveURL(/\/scheme$/)
  await expect(page.getByRole('heading', {name:'सुवर्ण लाभ योजना'})).toBeVisible()
  await page.getByRole('button', {name:'Switch to English'}).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('keyboard users can skip the header and expand the discount explanation', async ({page}) => {
  await page.goto('/')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', {name:'Skip to content'})).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#sl-main$/)
  const question = page.locator('summary').filter({hasText:'What does the discount apply to?'})
  await question.focus()
  await page.keyboard.press('Enter')
  await expect(question.locator('..')).toHaveAttribute('open','')
  await expect(question.locator('..')).toContainText('eligible making charges')
  await expect(page.locator('#milestones ol > li')).toHaveCount(5)
})

test('login validates an email address before requesting a verification code', async ({page}) => {
  await page.goto('/login')
  const setup = page.getByText(/awaiting hosting environment configuration|awaiting AUTH_FLOW_SECRET configuration/)
  if (await setup.isVisible()) { await expect(page.getByRole('button', {name:'Send email code'})).toHaveCount(0); return }
  const email = page.getByRole('textbox', {name:/Email address/})
  await email.fill('not-an-email')
  await page.getByRole('button', {name:'Send email code'}).click()
  await expect(email).toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByText('Enter a valid email address.')).toBeVisible()
})

test('enrollment presents its terms or explains that enrollment is unavailable', async ({page}) => {
  await page.goto('/')
  await page.getByRole('link', {name:'Join Rewards', exact:true}).click()
  await expect(page).toHaveURL(/\/join\/nagare-saraf$/)
  await expect(page.getByRole('heading',{name:'Join Suvarn Labh.'})).toBeVisible()
  if (await page.getByRole('button',{name:'Verify email & join'}).count()) {
    await page.getByRole('button',{name:'Verify email & join'}).click()
    await expect(page.getByText('Accept the terms to join.')).toBeVisible()
    await expect(page.getByRole('checkbox',{name:/marketing updates/})).not.toBeChecked()
  } else {
    await expect(page.getByRole('status').filter({hasText:/Enrollment|hosting/})).toBeVisible()
  }
})

test('expired OTP sessions lead back to login', async ({page}) => {
  await page.goto('/verify-otp')
  await expect(page.getByRole('heading', {name:'Request a new code.'})).toBeVisible()
  await page.getByRole('link', {name:'Go to login'}).click()
  await expect(page).toHaveURL(/\/login$/)
})

for (const path of ['/app', '/staff', '/admin', '/claim/' + 'a'.repeat(64)]) {
  test(`anonymous visitor must sign in to open ${path.split('/').slice(0,2).join('/')}`, async ({page}) => {
    await page.goto(path)
    await expect(page).toHaveURL(url => url.pathname === '/login' && url.searchParams.get('next') === path)
    await expect(page.getByRole('heading',{name:'Welcome back.'})).toBeVisible()
    await expect(page.getByRole('link',{name:'Join rewards'})).toHaveAttribute('href',enrollment+'?next='+encodeURIComponent(path))
  })
}

test('offline navigation presents a safe recovery page', async ({page,context}) => {
  await page.goto('/')
  // Production registers this worker automatically. Install the same file in dev for this check.
  await page.evaluate(async()=>{
    await navigator.serviceWorker.register('/sw.js')
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.goto('/app/history')
  await expect(page.getByRole('heading', {name:'You’re offline'})).toBeVisible()
  expect(await page.evaluate(async()=>{const store=await caches.open('suvarn-offline-v1');return (await store.keys()).map(r=>new URL(r.url).pathname)})).toEqual(['/offline.html'])
})
