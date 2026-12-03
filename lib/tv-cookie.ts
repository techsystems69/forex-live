import type { NextRequest, NextResponse } from 'next/server'
import { DEVICE_COOKIE_MAX_AGE, deviceCookieName } from '@/lib/screen-lock'

export function setDeviceCookie(request: NextRequest, response: NextResponse, screenId: string, secret: string) {
  const https = (request.headers.get('x-forwarded-proto') ?? request.nextUrl.protocol).startsWith('https')
  response.cookies.set(deviceCookieName(screenId), secret, {
    httpOnly: true,
    sameSite: 'lax',
    secure: https,
    path: '/api/tv',
    maxAge: DEVICE_COOKIE_MAX_AGE,
  })
}
