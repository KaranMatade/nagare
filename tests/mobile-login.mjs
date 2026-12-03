import assert from 'node:assert/strict'
import { chromium, expect } from '@playwright/test'
import { nativeStack } from './native-stack.mjs'

const stack = await nativeStack()
let browser
try {
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true })
  for (const mode of ['join', 'login']) {
    await page.goto(stack.site + (mode === 'join' ? '/join/nagare-saraf' : '/login'))
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Mobile OTP' })).toHaveCount(0)
    if (mode === 'join') {
      await page.getByLabel('Full name').fill('Mobile Test')
      await page.getByLabel(/Indian mobile number/).fill(stack.phones.customer.slice(-10))
      await page.getByRole('checkbox', { name: /I accept/ }).check()
    }
    await page.getByLabel('Email address').fill(stack.emails.customer)
    await page.getByRole('button', { name: mode === 'join' ? 'Verify email & join' : 'Send email code' }).click()
    const code = await stack.emailOtpFor(stack.emails.customer)
    await page.getByLabel('One-time code').fill(code)
    await page.getByRole('button', { name: 'Verify & continue' }).click()
    await expect(page.getByRole('heading', { name: 'Welcome, Mobile Test' })).toBeVisible({ timeout: 15000 })
    if (mode === 'join') {
      await page.goto(stack.site + '/app/profile')
      await page.getByRole('button', { name: 'Sign out' }).click()
      await expect(page).toHaveURL(stack.site + '/')
    }
  }
  assert.equal((await stack.sql.query('select count(*)::int n from memberships')).rows[0].n, 1)
  console.log('Passed email enrollment with mobile number capture, sign-out and returning-member email login.')
} finally { await browser?.close(); await stack.close() }

