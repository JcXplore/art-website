import { describe, it, expect } from 'vitest'
import { serverMessages } from '@/app/upload/messages'

describe('upload server messages', () => {
  it.each(['auth', 'unsupported_type', 'too_large', 'quota', 'too_many_pending', 'too_many_pixels', 'not_image', 'too_small', 'invalid_fields'])(
    'has plain-language copy for %s',
    (code) => {
      expect(serverMessages[code]).toEqual(expect.any(String))
      expect(serverMessages[code]).not.toMatch(/_/)
    },
  )

  it('explains the pixel cap in megapixels', () => {
    expect(serverMessages.too_many_pixels).toBe(
      'This image is too large to process — please upload one under 50 megapixels.',
    )
  })
})
