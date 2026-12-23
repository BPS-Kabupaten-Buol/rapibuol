import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bpsEmail, loginDestination, otpCode, passkeyAccess } from './access.ts'

const origin = 'https://rapi.bpsbuol.web.id'

test('OTP hanya untuk alamat BPS yang valid, termasuk huruf kapital', () => {
  assert.equal(bpsEmail.parse(' Pegawai@BPS.GO.ID '), 'pegawai@bps.go.id')
  for (const email of [
    '@bps.go.id',
    'a@bps.go.id.example.org',
    'a@notbps.go.id',
    'a@sub.bps.go.id',
    'a@example.org@bps.go.id',
  ]) {
    assert.equal(bpsEmail.safeParse(email).success, false)
  }
})

test('OTP mempertahankan nol awal dan menolak panjang atau karakter salah', () => {
  assert.equal(otpCode.parse('000031'), '000031')
  for (const token of ['', '12345', '1234567', '12345x', '123 45'])
    assert.equal(otpCode.safeParse(token).success, false)
})

test('perangkat lain atau domain berbeda tidak menawarkan pembuatan kunci yang tidak dapat dipakai', () => {
  assert.equal(passkeyAccess(origin, true), 'available')
  assert.equal(passkeyAccess(origin, false), 'unsupported')
  assert.equal(
    passkeyAccess('https://rapibuol.netlify.app', true),
    'other-domain'
  )
  assert.equal(
    passkeyAccess('https://rapi.bpsbuol.web.id.example.org', true),
    'other-domain'
  )
})

test('kembali ke halaman asal setelah login tanpa pengalihan ke situs lain', () => {
  const path = '/activities?q=rapat%20tim#hari'
  assert.equal(loginDestination(origin + path, origin), path)
  assert.equal(loginDestination(path, origin), path)
  for (const redirect of [
    undefined,
    '/sign-in',
    '/otp',
    '//example.org',
    '//[',
    '/\\example.org',
    origin + '//example.org',
    'javascript:alert(1)',
    'https://example.org/',
  ])
    assert.equal(loginDestination(redirect, origin), '/')
})
