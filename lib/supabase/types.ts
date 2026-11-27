import type { Database } from './database.types'

export type { Database, Json } from './database.types'

type PublicEnums = Database['public']['Enums']

export type Medium = PublicEnums['medium']
export type Style = PublicEnums['style']
export type ArtworkStatus = PublicEnums['artwork_status']
export type WatermarkMode = PublicEnums['watermark_mode']
export type ReportReason = PublicEnums['report_reason']

/** Row of the `artwork_cards` view (snake_case, storage paths). */
export type ArtworkCardRow = Database['public']['Views']['artwork_cards']['Row']

/** App-facing card; previewUrl/thumbUrl are built from the view's storage paths. */
export type ArtworkCard = {
  id: string
  title: string
  artistId: string
  artistName: string
  artistHandle: string
  previewUrl: string
  thumbUrl: string
  width: number
  height: number
  price: number | null
  currency: string
  status: ArtworkStatus
  medium: Medium
  styles: Style[]
  likeCount: number
  createdAt: string
}

export type ArtistCard = {
  id: string
  handle: string
  displayName: string
  avatarUrl: string | null
  bio: string | null
  artworkCount: number
}
