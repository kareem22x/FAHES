import { describe, expect, it } from 'vitest'

import { DEFAULT_POST_AUTH_PATH, bookingReturnPath, isSupportAttachmentPath, postAuthUrl, safeReturnPath } from '@/lib/safe-return-path'

describe('safeReturnPath', () => {
  it('keeps ordinary same-origin paths', () => {
    expect(safeReturnPath('/dashboard')).toBe('/dashboard')
    expect(safeReturnPath('/requests/new')).toBe('/requests/new')
    expect(safeReturnPath('/auth/complete')).toBe('/auth/complete')
  })

  it('falls back when nothing usable was supplied', () => {
    expect(safeReturnPath(undefined)).toBe(DEFAULT_POST_AUTH_PATH)
    expect(safeReturnPath(null)).toBe(DEFAULT_POST_AUTH_PATH)
    expect(safeReturnPath('')).toBe(DEFAULT_POST_AUTH_PATH)
  })

  it('rejects absolute URLs so /login?next= cannot become an open redirect', () => {
    expect(safeReturnPath('https://evil.example/phish')).toBe(DEFAULT_POST_AUTH_PATH)
    expect(safeReturnPath('http://evil.example')).toBe(DEFAULT_POST_AUTH_PATH)
    expect(safeReturnPath('javascript:alert(1)')).toBe(DEFAULT_POST_AUTH_PATH)
  })

  it('rejects protocol-relative URLs that look like paths', () => {
    expect(safeReturnPath('//evil.example/phish')).toBe(DEFAULT_POST_AUTH_PATH)
    expect(safeReturnPath('///evil.example')).toBe(DEFAULT_POST_AUTH_PATH)
  })

  it('rejects backslashes, which some clients normalise into slashes', () => {
    expect(safeReturnPath('/\\evil.example')).toBe(DEFAULT_POST_AUTH_PATH)
    expect(safeReturnPath('/dashboard\\..\\..')).toBe(DEFAULT_POST_AUTH_PATH)
  })

  it('honours a custom fallback', () => {
    expect(safeReturnPath('//evil.example', '/dashboard')).toBe('/dashboard')
    expect(safeReturnPath(undefined, '/dashboard')).toBe('/dashboard')
  })
})

describe('bookingReturnPath', () => {
  it('keeps the booking page and its known prefill parameters', () => {
    expect(bookingReturnPath('/requests/new')).toBe('/requests/new')
    expect(bookingReturnPath('/requests/new?service=body&city=khobar')).toBe('/requests/new?service=body&city=khobar')
  })

  it('drops unknown parameters and malformed values', () => {
    expect(bookingReturnPath('/requests/new?service=%3Cscript%3E&x=1')).toBe('/requests/new')
  })

  it('ignores every other destination', () => {
    expect(bookingReturnPath('/admin')).toBe(null)
    expect(bookingReturnPath('/requests/new/../../admin')).toBe(null)
    expect(bookingReturnPath('//evil.example/requests/new')).toBe(null)
    expect(bookingReturnPath('https://evil.example/requests/new')).toBe(null)
    expect(bookingReturnPath(undefined)).toBe(null)
  })

  it('carries the booking target through /auth/complete only', () => {
    expect(postAuthUrl('/admin')).toBe(DEFAULT_POST_AUTH_PATH)
    expect(postAuthUrl('/requests/new?service=full')).toBe(
      `${DEFAULT_POST_AUTH_PATH}?next=${encodeURIComponent('/requests/new?service=full')}`,
    )
  })
})

describe('hostile input', () => {
  it('rejects control characters that URL parsers silently drop', () => {
    expect(safeReturnPath('/\t/evil.example')).toBe(DEFAULT_POST_AUTH_PATH)
    expect(safeReturnPath('/\n/evil.example')).toBe(DEFAULT_POST_AUTH_PATH)
  })

  it('falls back when a repeated parameter arrives as an array', () => {
    expect(safeReturnPath(['/a', '/b'] as unknown as string)).toBe(DEFAULT_POST_AUTH_PATH)
  })
})

describe('isSupportAttachmentPath', () => {
  const me = 'edaf9a65-7c0c-48cf-a6cf-512344454555'
  const other = 'b14eaacd-0d66-41ab-b6dd-7e24101ff999'
  const file = '0b8f3c52-6f0e-4a53-9a55-1f1b2c3d4e5f-صورة_1.png'

  it('accepts what the upload route creates', () => {
    expect(isSupportAttachmentPath(`${me}/${file}`)).toBe(true)
    expect(isSupportAttachmentPath(`${me}/${file}`, me)).toBe(true)
  })

  it('refuses another folder and every way of climbing to one', () => {
    expect(isSupportAttachmentPath(`${other}/${file}`, me)).toBe(false)
    expect(isSupportAttachmentPath(`${me}/../${other}/${file}`)).toBe(false)
    expect(isSupportAttachmentPath(`${me}/%2e%2e/${file}`)).toBe(false)
    expect(isSupportAttachmentPath(`${me}/..`)).toBe(false)
    expect(isSupportAttachmentPath('')).toBe(false)
  })
})
