import { describe, it, expect } from 'vitest'
import { serverMessages } from '@/app/upload/messages'

describe('upload server messages', () => {
  it.each(['auth', 'unsupported_type', 'too_large', 'quota', 'too_many_pending', 'not_image', 'too_small', 'invalid_fields'])(
    'has plain-language copy for %s',
    (code) => {
      expect(serverMessages[code]).toEqual(expect.any(String))
      expect(serverMessages[code]).not.toMatch(/_/)
    },
  )
})
