import { siteConfig } from '@/lib/config'

const MB = 1024 * 1024

export const formatMB = (bytes: number) => {
  const mb = bytes / MB
  return `${mb >= 10 || Number.isInteger(mb) ? Math.round(mb) : mb.toFixed(1)} MB`
}

export const limitMB = formatMB(siteConfig.artistStorageLimitBytes)

export const fileMessages = {
  unsupported_type: 'That file isn’t a JPG or PNG. Please choose a JPG or PNG image.',
  too_large: (size: number) =>
    `This file is ${formatMB(size)} — the limit is ${formatMB(siteConfig.uploadMaxBytes)}.`,
  too_small: (longSide: number) =>
    `This image is ${longSide} px on its longest side — it needs to be at least ${siteConfig.uploadMinLongSide} px.`,
  unreadable: 'We couldn’t read this image. Please try a different JPG or PNG.',
  quota: (remaining: number) =>
    `This image won’t fit in your remaining storage (${formatMB(remaining)} left). Remove an older piece to make room.`,
}

/** Copy for errors coming back from the server actions. */
export const serverMessages: Record<string, string> = {
  auth: 'Your session has ended. Please sign in again and retry.',
  unsupported_type: fileMessages.unsupported_type,
  too_large: `This file is over the ${formatMB(siteConfig.uploadMaxBytes)} limit.`,
  quota: `This image won’t fit in your ${limitMB} of storage. Remove an older piece to make room.`,
  not_image: fileMessages.unreadable,
  too_small: `This image is smaller than ${siteConfig.uploadMinLongSide} px on its longest side.`,
  invalid_fields: 'Some details need fixing — see the highlighted fields.',
  upload_failed: 'The upload didn’t go through. Please check your connection and try again.',
  unknown: 'Something went wrong on our side. Please try again.',
}
