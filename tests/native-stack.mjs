import { execFileSync, spawn } from 'node:child_process'
import { createHmac, randomBytes, randomInt } from 'node:crypto'
import { mkdtemp, readFile, readdir } from 'node:fs/promises'
import { createServer as httpServer, request } from 'node:http'
import { createServer as tlsServer } from 'node:https'
import { createServer as tcpServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import EmbeddedPostgres from 'embedded-postgres'
import { createClient } from '@supabase/supabase-js'

// Test-only process group. All listeners, generated credentials and test numbers belong to this run.
export async function nativeStack() {
  const cleanups = []
  const close = async () => { for (const fn of cleanups.reverse()) await fn().catch(() => {}) }
  const ip = '127.0.0.1'
  async function port() {
    const s = tcpServer(); await new Promise(r => s.listen(0, ip, r))
    const p = s.address().port; await new Promise(r => s.close(r)); return p
  }
  const bins = process.env.SUVARN_NATIVE_BIN_DIR || join(tmpdir(), 'suvarn-auth-integration')
  const exe = process.platform === 'win32' ? '.exe' : ''
  const origin = p => 'http://' + ip + ':' + p
  const signingKey = randomBytes(48).toString('hex')
  const password = randomBytes(24).toString('hex')
  const otp = String(randomInt(100000, 1000000))
  const phones = { customer: '+919000000080', staff: '+919000000081', owner: '+919000000082' }
  const emails = { customer: 'customer@example.test', staff: 'staff@example.test', owner: 'owner@example.test' }
  const emailOtps = new Map()
  function jwt(role) {
    const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
    const body = encode({ alg: 'HS256', typ: 'JWT' }) + '.' + encode({ role, exp: Math.floor(Date.now() / 1000) + 3600 })
    return body + '.' + createHmac('sha256', signingKey).update(body).digest('base64url')
  }
  function service(name, file, args, environment) {
    const child = spawn(file, args, { windowsHide: true, env: { ...process.env, ...environment }, stdio: ['ignore', 'pipe', 'pipe'] })
    let diagnostic = ''
    for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => { diagnostic = (diagnostic + String(chunk)).slice(-3500) })
    let failure
    child.once('error', e => { failure = e })
    child.once('exit', code => { failure = new Error(name + ' stopped (' + code + ')') })
    cleanups.push(async () => { if (child.exitCode === null && child.signalCode === null) { child.kill(); await Promise.race([new Promise(r => child.once('exit', r)), sleep(2000)]) } })
    return async function wait(url, ok = r => r.ok) {
      for (let i = 0; i < 600; i++) {
        if (failure) {
          const clean = diagnostic.split(signingKey).join('[key]').split(password).join('[password]').replace(/eyJ[A-Za-z0-9._-]+/g, '[JWT]').replace(/\/claim\/[a-f0-9]+/g, '/claim/[redacted]')
          throw new Error(failure.message + ' ' + clean)
        }
        try { if (ok(await fetch(url, { signal: AbortSignal.timeout(1200) }))) return } catch {}
        await sleep(200)
      }
      throw new Error(name + ' readiness timed out.')
    }
  }
  try {
    const dbPort = await port(), authPort = await port(), restPort = await port(), webPort = await port()
    const db = new EmbeddedPostgres({ port: dbPort, password, databaseDir: await mkdtemp(join(tmpdir(), 'suvarn-browser-')), persistent: false, postgresFlags: ['-c', 'listen_addresses=' + ip], onLog: () => {}, onError: () => {} })
    await db.initialise(); await db.start(); cleanups.push(() => db.stop())
    const sql = db.getPgClient('postgres', ip); await sql.connect(); cleanups.push(() => sql.end())
    const url = role => 'postgres://' + role + ':' + password + '@' + ip + ':' + dbPort + '/postgres'
    await sql.query("create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;create role authenticator noinherit login password '" + password + "';grant anon,authenticated,service_role to authenticator;create role supabase_auth_admin login password '" + password + "';create schema auth authorization supabase_auth_admin;alter role supabase_auth_admin set search_path=auth,public;")
    const gateway = httpServer((req, res) => {
      if (req.url === '/tpl') { res.writeHead(200, { 'content-type': 'text/html' }).end('OTP_CODE:{{ .Token }}'); return }
      const auth = req.url.startsWith('/auth/v1/')
      if (!auth && !req.url.startsWith('/rest/v1/')) { res.writeHead(404).end(); return }
      const upstream = request({ hostname: ip, port: auth ? authPort : restPort, path: req.url.slice(8) || '/', method: req.method, headers: req.headers }, up => { res.writeHead(up.statusCode || 502, up.headers); up.pipe(res) })
      upstream.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end() }); req.pipe(upstream)
    })
    await new Promise(r => gateway.listen(0, ip, r)); cleanups.push(() => new Promise(r => { gateway.closeAllConnections(); gateway.close(r) }))
    const smtp = tcpServer(sock => {
      let rcpt = '', inData = false, lineBuf = '', dataBuf = ''
      sock.write('220 localhost ESMTP\r\n')
      sock.on('data', chunk => {
        if (inData) {
          dataBuf += String(chunk)
          const endIdx = dataBuf.indexOf('\r\n.\r\n')
          if (endIdx !== -1) {
            const clean = dataBuf.slice(0, endIdx).replace(/=\r?\n/g, '').replace(/=3D/gi, '=')
            const match = clean.match(/OTP_CODE[:=](\d{6})/)
            if (match && rcpt) emailOtps.set(rcpt, match[1])
            inData = false; dataBuf = ''; sock.write('250 OK\r\n')
          }
          return
        }
        lineBuf += String(chunk)
        let nl
        while ((nl = lineBuf.indexOf('\r\n')) !== -1) {
          const line = lineBuf.slice(0, nl); lineBuf = lineBuf.slice(nl + 2); const upper = line.toUpperCase()
          if (upper.startsWith('EHLO') || upper.startsWith('HELO')) { sock.write('250-localhost\r\n250 OK\r\n') }
          else if (upper.startsWith('RCPT TO:')) { const m = line.match(/<([^>]+)>/); rcpt = (m ? m[1] : line.slice(8)).trim().toLowerCase(); sock.write('250 OK\r\n') }
          else if (upper === 'DATA') { inData = true; dataBuf = lineBuf; lineBuf = ''; sock.write('354 End data with <CR><LF>.<CR><LF>\r\n'); break }
          else if (upper === 'QUIT') { sock.end('221 Bye\r\n'); return }
          else { sock.write('250 OK\r\n') }
        }
      })
    })
    await new Promise(r => smtp.listen(0, ip, r)); cleanups.push(() => new Promise(r => { smtp.close(r) }))
    const smtpPort = smtp.address().port
    const certDir = await mkdtemp(join(tmpdir(), 'suvarn-local-tls-'))
    const cert = join(certDir, 'cert.pem'), key = join(certDir, 'key.pem')
    const openssl = process.env.OPENSSL_BIN || (process.platform === 'win32' ? join(process.env.ProgramFiles, 'Git/usr/bin/openssl.exe') : 'openssl')
    execFileSync(openssl, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=127.0.0.1', '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', key, '-out', cert], { windowsHide: true, stdio: 'ignore', env: { ...process.env, MSYS2_ARG_CONV_EXCL: '*' } })
    const tls = tlsServer({ cert: await readFile(cert), key: await readFile(key) }, (req, res) => {
      const upstream = request({ hostname: ip, port: webPort, path: req.url, method: req.method, headers: { ...req.headers, 'x-forwarded-host': req.headers.host, 'x-forwarded-proto': 'https' } }, up => { res.writeHead(up.statusCode || 502, up.headers); up.pipe(res) })
      upstream.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end() }); req.pipe(upstream)
    })
    const { unlink, rmdir } = await import('node:fs/promises')
    await unlink(cert); await unlink(key); await rmdir(certDir)
    await new Promise(r => tls.listen(0, ip, r)); cleanups.push(() => new Promise(r => { tls.closeAllConnections(); tls.close(r) }))
    const endpoint = origin(gateway.address().port), site = 'https://' + ip + ':' + tls.address().port
    const readyAuth = service('Supabase Auth', join(bins, 'auth' + exe), [], {
      GOTRUE_DB_DRIVER: 'postgres', DATABASE_URL: url('supabase_auth_admin'), DB_NAMESPACE: 'auth', GOTRUE_API_HOST: ip, PORT: String(authPort),
      API_EXTERNAL_URL: endpoint + '/auth/v1', GOTRUE_SITE_URL: site, GOTRUE_JWT_SECRET: signingKey, GOTRUE_JWT_AUD: 'authenticated', GOTRUE_JWT_DEFAULT_GROUP_NAME: 'authenticated',
      GOTRUE_EXTERNAL_EMAIL_ENABLED: 'true', GOTRUE_MAILER_AUTOCONFIRM: 'false', GOTRUE_MAILER_OTP_EXP: '300', GOTRUE_SMTP_MAX_FREQUENCY: '1s',
      GOTRUE_SMTP_HOST: ip, GOTRUE_SMTP_PORT: String(smtpPort), GOTRUE_SMTP_ADMIN_EMAIL: 'noreply@suvarn.test', GOTRUE_SMTP_SENDER_NAME: 'Suvarn Labh',
      GOTRUE_MAILER_TEMPLATES_MAGIC_LINK: endpoint + '/tpl', GOTRUE_MAILER_TEMPLATES_CONFIRMATION: endpoint + '/tpl',
      GOTRUE_EXTERNAL_PHONE_ENABLED: 'true', GOTRUE_SMS_TEST_OTP: Object.values(phones).map(p => p + ':' + otp).join(','), GOTRUE_SMS_OTP_LENGTH: '6', GOTRUE_SMS_MAX_FREQUENCY: '1s', GOTRUE_LOG_LEVEL: 'error',
      GOTRUE_MFA_TOTP_ENROLL_ENABLED: 'true', GOTRUE_MFA_TOTP_VERIFY_ENABLED: 'true', GOTRUE_MFA_MAX_ENROLLED_FACTORS: '10', GOTRUE_SMS_PROVIDER: 'twilio', GOTRUE_SMS_TWILIO_ACCOUNT_SID: 'local-test', GOTRUE_SMS_TWILIO_AUTH_TOKEN: 'local-test', GOTRUE_SMS_TWILIO_MESSAGE_SERVICE_SID: 'local-test',
    })
    await readyAuth(origin(authPort) + '/health')
    await sql.query("create or replace function auth.jwt() returns jsonb stable language sql as $$select current_setting('request.jwt.claims',true)::jsonb$$; grant usage on schema auth to authenticated,anon,service_role;")
    for (const f of (await readdir('supabase/migrations')).filter(f => f.endsWith('.sql')).sort()) await sql.query(await readFile('supabase/migrations/' + f, 'utf8'))
    const pathKey = Object.keys(process.env).find(k => k.toLowerCase() === 'path') || 'PATH'
    const libPath = process.platform === 'win32' ? { [pathKey]: resolve('node_modules/@embedded-postgres/windows-x64/native/bin') + ';' + (process.env[pathKey] || '') } : {}
    const readyRest = service('PostgREST', join(bins, 'postgrest' + exe), [], { ...libPath, PGRST_SERVER_HOST: ip, PGRST_SERVER_PORT: String(restPort), PGRST_DB_URI: url('authenticator'), PGRST_DB_SCHEMAS: 'public', PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: signingKey })
    await readyRest(origin(restPort) + '/')
    const anon = jwt('anon'), adminKey = jwt('service_role')
    const admin = createClient(endpoint, adminKey, { auth: { persistSession: false, autoRefreshToken: false } })
    for (const role of ['owner', 'staff']) {
      const created = await admin.auth.admin.createUser({ email: emails[role], email_confirm: true, phone: phones[role], phone_confirm: true }); if (created.error) throw created.error
      await sql.query("insert into staff_memberships(user_id,store_id,role) values($1,'00000000-0000-4000-8000-000000000001',$2)", [created.data.user.id, role])
    }
    const readyApp = service('Next', process.execPath, [resolve('node_modules/next/dist/bin/next'), 'start', '-H', ip, '-p', String(webPort)], {
      SUPABASE_URL: endpoint, SUPABASE_PUBLISHABLE_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: adminKey, APP_ORIGIN: site, AUTH_FLOW_SECRET: randomBytes(48).toString('hex'), NEXT_TELEMETRY_DISABLED: '1',
    })
    await readyApp(origin(webPort) + '/login')
    async function emailOtpFor(address) {
      const target = address.toLowerCase()
      for (let i = 0; i < 60; i++) {
        const code = emailOtps.get(target)
        if (code) { emailOtps.delete(target); return code }
        await sleep(100)
      }
      throw new Error('Timed out waiting for email OTP for ' + address)
    }
    return { site, phones, emails, otp, emailOtpFor, sql, close }
  } catch (error) { await close(); throw error }
}
