export const MEDIUMS = [
  { value: 'digital_painting', label: 'Digital painting' },
  { value: 'illustration', label: 'Illustration' },
  { value: 'photography', label: 'Photography' },
  { value: 'render_3d', label: '3D render' },
  { value: 'pixel_art', label: 'Pixel art' },
  { value: 'collage_mixed', label: 'Collage / mixed media' },
  { value: 'graphic_design', label: 'Graphic design' },
  { value: 'other', label: 'Other' },
] as const

export const STYLES = [
  { value: 'abstract', label: 'Abstract' },
  { value: 'figurative', label: 'Figurative' },
  { value: 'portrait', label: 'Portrait' },
  { value: 'landscape', label: 'Landscape' },
  { value: 'surreal', label: 'Surreal' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'fantasy', label: 'Fantasy' },
  { value: 'classical', label: 'Classical' },
  { value: 'pop', label: 'Pop' },
  { value: 'dark', label: 'Dark' },
  { value: 'botanical', label: 'Botanical' },
  { value: 'architectural', label: 'Architectural' },
] as const

export type Medium = (typeof MEDIUMS)[number]['value']
export type Style = (typeof STYLES)[number]['value']

export const isMedium = (x: string): x is Medium => MEDIUMS.some((m) => m.value === x)
export const isStyle = (x: string): x is Style => STYLES.some((s) => s.value === x)

export const mediumLabel = (m: Medium): string => MEDIUMS.find((x) => x.value === m)!.label
export const styleLabel = (s: Style): string => STYLES.find((x) => x.value === s)!.label
