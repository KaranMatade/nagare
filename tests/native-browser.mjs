import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'
import {mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium,expect} from '@playwright/test'
import {nativeStack} from './native-stack.mjs'

// Requires an existing production build. Every account and purchase exists only in the disposable test database.
const stack=await nativeStack()
let browser,stage='start browser'
const expectUi=expect.configure({timeout:16000})
try {
 browser=await chromium.launch({channel:process.env.PLAYWRIGHT_CHANNEL||undefined})
 async function portal(width){
  const context=await browser.newContext({viewport:{width,height:920},ignoreHTTPSErrors:true,reducedMotion:'reduce'})
  const page=await context.newPage();page.setDefaultTimeout(16000)
  return page
 }
 async function enter(page,path,email,phone,name){
  await page.goto(stack.site+path)
  if(name){
   await page.getByLabel('Full name').fill(name)
   await page.getByLabel(/Indian mobile number/).fill(phone.slice(-10))
   await page.getByRole('checkbox',{name:/I accept/}).check()
  }
  await page.getByLabel('Email address').fill(email)
  await page.getByRole('button',{name:name?'Verify email & join':'Send email code'}).click()
  await expectUi(page.getByLabel('One-time code')).toBeVisible()
  const code=await stack.emailOtpFor(email)
  if(name){await page.getByLabel('One-time code').fill(code==='111111'?'222222':'111111');await page.getByRole('button',{name:'Verify & continue'}).click();await expectUi(page.getByText('This code is incorrect or has expired.')).toBeVisible()}
  await page.getByLabel('One-time code').fill(code)
  await page.getByRole('button',{name:'Verify & continue'}).click()
 }
 async function fits(page){
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth)
  assert.equal(overflow,false,'Content exceeds viewport')
 }
 async function snapshot(page,name){
  const dir=process.env.SUVARN_SCREENSHOT_DIR
  if(dir){await mkdir(resolve(dir),{recursive:true});await page.screenshot({path:join(dir,name+'.png'),fullPage:true})}
 }
 const customer=await portal(390),staff=await portal(1024),owner=await portal(1440)
 stage='customer email enrollment with mobile lookup'; console.log(stage)
 await enter(customer,'/join/nagare-saraf',stack.emails.customer,stack.phones.customer,'Asha Test')
 await expectUi(customer.getByRole('heading',{name:'Welcome, Asha Test'})).toBeVisible()
 await fits(customer)
 const member=(await stack.sql.query('select id,membership_code from memberships')).rows[0]
 assert.ok(member.id);assert.equal((await stack.sql.query('select count(*)::int n from memberships')).rows[0].n,1)
 stage='owner email OTP and authenticator enrollment'; console.log(stage)
 await enter(owner,'/login?next=/admin',stack.emails.owner)
 await owner.getByRole('button',{name:'Set up authenticator'}).click()
 await owner.getByText('Enter setup key manually').click()
 const secret=(await owner.locator('details code').innerText()).trim()
 const symbols='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
 const bits=[...secret.toUpperCase().replace(/=+$/,'')].map(c=>symbols.indexOf(c).toString(2).padStart(5,'0')).join('')
 const key=Buffer.from(bits.match(/.{8}/g).map(b=>parseInt(b,2)))
 const step=Buffer.alloc(8);step.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)))
 const digest=createHmac('sha1',key).update(step).digest(),offset=digest[19]&15
 const totp=String((digest.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0')
 await owner.getByLabel('Authenticator code').fill(totp)
 await owner.getByRole('button',{name:'Verify and continue'}).click()
 await expectUi(owner).toHaveURL(url=>url.pathname==='/admin')
 await expectUi(owner.locator('main h1')).toBeVisible()
 await fits(owner);await snapshot(owner,'owner-desktop')
 stage='owner scheme approval'; console.log(stage)
 await owner.goto(stack.site+'/admin/schemes')
 await owner.locator('[name="approve"]').check().catch(async()=>{throw new Error((await owner.locator('body').innerText()).slice(0,1200))})
 await owner.getByRole('button',{name:'Approve & publish version'}).click()
 await expectUi(owner.getByText('Scheme version approved and published.')).toBeVisible()
 stage='staff account and invoice preparation'; console.log(stage)
 await enter(staff,'/login?next=/staff',stack.emails.staff)
 await expectUi(staff).toHaveURL(url=>url.pathname==='/staff')
 await staff.goto(stack.site+'/staff/scan')
 await staff.getByLabel('Enter a code or paste a QR link').fill(member.membership_code)
 await staff.getByRole('button',{name:'Use code'}).click()
 await staff.getByRole('link',{name:'Prepare invoice',exact:true}).click()
 await staff.getByLabel('Invoice reference').fill('QA-001')
 await staff.getByLabel('Eligible gold value').fill('35000')
 await staff.getByLabel('Eligible making charges').fill('5000')
 await staff.getByRole('button',{name:'Calculate reward & prepare QR'}).click()
 await expectUi(staff.locator('code.op-code')).toBeVisible()
 const claim=(await staff.locator('code.op-code').innerText()).trim()
 assert.match(claim,/^[a-f0-9]{64}$/)
 stage='customer camera denial and manual confirmation'; console.log(stage)
 await customer.addInitScript(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Permission denied','NotAllowedError')}})
 await customer.goto(stack.site+'/app/scan')
 await customer.getByRole('button',{name:'Open camera'}).click()
 await expectUi(customer.getByRole('status').filter({hasText:'Camera unavailable'})).toBeVisible()
 await customer.getByLabel('Enter a code or paste a QR link').fill(claim)
 await customer.getByRole('button',{name:'Use code'}).click()
 await expectUi(customer.getByRole('heading',{name:'Review your purchase'})).toBeVisible()
 await customer.getByRole('button',{name:'Confirm purchase details'}).click()
 await expectUi(customer.getByText(/Your confirmation is recorded/)).toBeVisible()
 assert.equal((await stack.sql.query('select count(*)::int n from stamp_events')).rows[0].n,0)
 stage='staff payment finalization'; console.log(stage)
 await staff.reload();await staff.locator('[name="paid"]').check()
 await staff.getByRole('button',{name:'Finalize & issue stamp'}).click()
 await expectUi(staff.getByText(/reward was recorded/)).toBeVisible()
 await customer.getByRole('button',{name:'Check status'}).click()
 await expectUi(customer.getByRole('heading',{name:'Digital stamp added'})).toBeVisible()
 await customer.goto(stack.site+'/app')
 await expectUi(customer.getByText('1 / 5 stamps collected')).toBeVisible()
 await snapshot(customer,'customer-mobile')
 await customer.setViewportSize({width:1440,height:920});await snapshot(customer,'customer-desktop')
 stage='customer portal responsive views and membership download'; console.log(stage)
 for(const width of [360,390,768,1024,1440]){
  await customer.setViewportSize({width,height:920})
  for(const path of ['/app','/app/card','/app/scan','/app/history','/app/rewards','/app/notifications','/app/profile']){
   await customer.goto(stack.site+path)
   await expectUi(customer.locator('main h1')).toBeVisible()
   await fits(customer)
  }
 }
 await customer.goto(stack.site+'/app/card')
 const download=customer.waitForEvent('download')
 await customer.getByRole('button',{name:'Download membership card'}).click()
 assert.match((await download).suggestedFilename(),/^Suvarn-Labh-NS-.*\.png$/)
 await customer.getByRole('button',{name:'मराठी'}).click()
 await expectUi(customer.getByRole('heading',{name:'माझे सदस्यत्व कार्ड'})).toBeVisible()
 await customer.getByRole('button',{name:'English'}).click()
 await expectUi(customer.getByRole('heading',{name:'My membership card'})).toBeVisible()
 stage='owner reports and exports'; console.log(stage)
 for(const route of ['notifications','reports','qr-codes','transactions','customers','refunds','audit-logs']){
  await owner.goto(stack.site+'/admin/'+route)
  await expectUi(owner.locator('main h1')).toBeVisible()
  await fits(owner)
  if(route==='qr-codes'){await expectUi(owner.getByRole('button',{name:'Print A4 poster'})).toBeVisible()}
 }
 const csv=await owner.request.get(stack.site+'/admin/export')
 assert.equal(csv.status(),200);assert.ok((await csv.text()).includes('QA-001'),'CSV should include the finalized invoice')
 stage='logout and restore membership using the same verified number'; console.log(stage)
 await customer.goto(stack.site+'/app/profile')
 await customer.getByRole('button',{name:'Sign out'}).click()
 await expectUi(customer).toHaveURL(stack.site+'/')
 await enter(customer,'/login',stack.emails.customer)
 await expectUi(customer.getByText('1 / 5 stamps collected')).toBeVisible()
 assert.equal((await stack.sql.query('select count(*)::int n from memberships')).rows[0].n,1)
 console.log('Passed native browser journey: enrollment and OTP verification, owner MFA, scheme approval, staff scan and billing, customer camera denial and confirmation, atomic stamp, membership download, bilingual wallet across five viewport widths, owner reports/QR/CSV, sign-out and restored history.')
} catch(error){
 const safe=String(error.message).split(stack.otp).join('[code]').replace(/[a-f0-9]{64}/g,'[redacted]')
 throw new Error(stage+': '+safe)
} finally {await browser?.close();await stack.close()}
