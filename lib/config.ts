export const siteConfig = {
  name: 'Genesis',
  description: 'An online gallery of original digital art, photography and illustration.',
  currency: 'USD',
  uploadMaxBytes: 10485760,
  uploadMinLongSide: 1200,
  /** Larger images are refused before decoding (decompression-bomb guard). */
  maxInputPixels: 50_000_000,
  artistStorageLimitBytes: 157286400,
  previewLongSide: 1600,
  thumbLongSide: 480,
  featuredCount: 12,
  featuredArtistsCount: 6,
  featuredWindowDays: 7,
  galleryPageSize: 24,
  artistsPageSize: 24,
  maxStyles: 3,
  contactEmail: 'hello@example.com',
  social: { instagram: 'https://instagram.com/', whatsapp: 'https://wa.me/' },
  /** Background music for the header's sound toggle; the toggle is hidden while this is null. */
  music: {
    src: '/audio/gymnopedie-no-1.mp3',
    title: 'Gymnopedie No 1',
    /** Required by the CC BY 4.0 licence; shown in the footer. */
    credit: '“Gymnopedie No 1” by Kevin MacLeod (incompetech.com), licensed under Creative Commons: By Attribution 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  } as null | { src: string; title: string; credit: string; licenseUrl: string },
} as const

/** Pixel cap passed to every sharp() input as `limitInputPixels`. */
export const MAX_INPUT_PIXELS = siteConfig.maxInputPixels
