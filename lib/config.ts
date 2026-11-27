export const siteConfig = {
  name: '[Studio Name]',
  description: 'An online gallery of original digital art, photography and illustration.',
  currency: 'USD',
  uploadMaxBytes: 10485760,
  uploadMinLongSide: 1200,
  /** Larger images are refused before decoding (decompression-bomb guard). */
  maxInputPixels: 50_000_000,
  artistStorageLimitBytes: 157286400,
  previewLongSide: 1600,
  thumbLongSide: 480,
  featuredCount: 8,
  featuredArtistsCount: 6,
  featuredWindowDays: 7,
  galleryPageSize: 24,
  artistsPageSize: 24,
  maxStyles: 3,
  contactEmail: 'hello@example.com',
  social: { instagram: 'https://instagram.com/', whatsapp: 'https://wa.me/' },
} as const

/** Pixel cap passed to every sharp() input as `limitInputPixels`. */
export const MAX_INPUT_PIXELS = siteConfig.maxInputPixels
