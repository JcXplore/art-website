
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "artworks": {
                  Row: {
                    "artist_id": string,"created_at": string,"currency": string,"description": string | null,"height": number | null,"id": string,"medium": Database["public"]['Enums']["medium"],"original_path": string,"preview_path": string,"price": number | null,"status": Database["public"]['Enums']["artwork_status"],"stored_bytes": number,"styles": (Database["public"]['Enums']["style"])[],"thumb_path": string,"title": string,"watermark": Database["public"]['Enums']["watermark_mode"],"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "artist_id": string,"created_at"?: string,"currency"?: string,"description"?: string | null,"height"?: number | null,"id"?: string,"medium": Database["public"]['Enums']["medium"],"original_path": string,"preview_path": string,"price"?: number | null,"status": Database["public"]['Enums']["artwork_status"],"stored_bytes": number,"styles"?: (Database["public"]['Enums']["style"])[],"thumb_path": string,"title": string,"watermark"?: Database["public"]['Enums']["watermark_mode"],"width"?: number | null
                  }
                  Update: {
                    "artist_id"?: string,"created_at"?: string,"currency"?: string,"description"?: string | null,"height"?: number | null,"id"?: string,"medium"?: Database["public"]['Enums']["medium"],"original_path"?: string,"preview_path"?: string,"price"?: number | null,"status"?: Database["public"]['Enums']["artwork_status"],"stored_bytes"?: number,"styles"?: (Database["public"]['Enums']["style"])[],"thumb_path"?: string,"title"?: string,"watermark"?: Database["public"]['Enums']["watermark_mode"],"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "artworks_artist_id_fkey"
      columns: ["artist_id"]
isOneToOne: false
      referencedRelation: "artist_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "artworks_artist_id_fkey"
      columns: ["artist_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"cart_items": {
                  Row: {
                    "added_at": string,"artwork_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"artwork_id": string,"user_id": string
                  }
                  Update: {
                    "added_at"?: string,"artwork_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "cart_items_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "artist_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"checkout_waitlist": {
                  Row: {
                    "created_at": string,"email": string,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"id"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"likes": {
                  Row: {
                    "artwork_id": string,"created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "artwork_id": string,"created_at"?: string,"user_id": string
                  }
                  Update: {
                    "artwork_id"?: string,"created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "likes_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "likes_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "likes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "artist_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "likes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"newsletter_signups": {
                  Row: {
                    "created_at": string,"email": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string
                  }
                  Relationships: [
                    
                  ]
                },"pending_uploads": {
                  Row: {
                    "bytes": number,"created_at": string,"expires_at": string,"id": string,"path": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bytes": number,"created_at"?: string,"expires_at": string,"id": string,"path": string,"user_id": string
                  }
                  Update: {
                    "bytes"?: number,"created_at"?: string,"expires_at"?: string,"id"?: string,"path"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"avatar_updated_at": string | null,"bio": string | null,"created_at": string,"display_name": string,"handle": string,"id": string,"links": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"avatar_updated_at"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name": string,"handle": string,"id": string,"links"?: NonNullable<Json>
                  }
                  Update: {
                    "avatar_path"?: string | null,"avatar_updated_at"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string,"handle"?: string,"id"?: string,"links"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "artwork_id": string,"created_at": string,"id": string,"note": string | null,"reason": Database["public"]['Enums']["report_reason"],"reporter_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "artwork_id": string,"created_at"?: string,"id"?: string,"note"?: string | null,"reason": Database["public"]['Enums']["report_reason"],"reporter_id"?: string | null
                  }
                  Update: {
                    "artwork_id"?: string,"created_at"?: string,"id"?: string,"note"?: string | null,"reason"?: Database["public"]['Enums']["report_reason"],"reporter_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artwork_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_artwork_id_fkey"
      columns: ["artwork_id"]
isOneToOne: false
      referencedRelation: "artworks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "artist_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "artist_cards": {
                  Row: {
                    "artwork_count": number | null,"avatar_path": string | null,"avatar_updated_at": string | null,"bio": string | null,"created_at": string,"display_name": string,"handle": string,"id": string,"links": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                           "artwork_count"?: never,"avatar_path"?: string | null,"avatar_updated_at"?: string | null,"bio"?: string | null,"created_at"?: string | null,"display_name"?: string | null,"handle"?: string | null,"id"?: string | null,"links"?: Json | null
                         }
                        Update: {
                           "artwork_count"?: never,"avatar_path"?: string | null,"avatar_updated_at"?: string | null,"bio"?: string | null,"created_at"?: string | null,"display_name"?: string | null,"handle"?: string | null,"id"?: string | null,"links"?: Json | null
                         }
                        Relationships: [
                    
                  ]
                },"artwork_cards": {
                  Row: {
                    "artist_handle": string,"artist_id": string,"artist_name": string,"created_at": string,"currency": string,"height": number | null,"id": string,"like_count": number | null,"medium": Database["public"]['Enums']["medium"],"preview_path": string,"price": number | null,"status": Database["public"]['Enums']["artwork_status"],"styles": (Database["public"]['Enums']["style"])[],"thumb_path": string,"title": string,"width": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "artworks_artist_id_fkey"
      columns: ["artist_id"]
isOneToOne: false
      referencedRelation: "artist_cards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "artworks_artist_id_fkey"
      columns: ["artist_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "artist_storage_used":
{ Args: { "p_user": string }; Returns: number
                           },
"artwork_like_count":
{ Args: { "p_artwork": string }; Returns: number
                           },
"featured_artists":
{ Args: { "p_days"?: number,"p_limit"?: number }; Returns: {
              "artwork_count": number | null,
"avatar_path": string | null,
"avatar_updated_at": string | null,
"bio": string | null,
"created_at": string,
"display_name": string,
"handle": string,
"id": string,
"links": NonNullable<Json>
            }[]
                          SetofOptions: {
        from: "*"
        to: "artist_cards"
        isOneToOne: false
        isSetofReturn: true
      } },
"featured_artworks":
{ Args: { "p_days"?: number,"p_limit"?: number }; Returns: {
              "artist_handle": string,
"artist_id": string,
"artist_name": string,
"created_at": string,
"currency": string,
"height": number | null,
"id": string,
"like_count": number | null,
"medium": Database["public"]['Enums']["medium"],
"preview_path": string,
"price": number | null,
"status": Database["public"]['Enums']["artwork_status"],
"styles": (Database["public"]['Enums']["style"])[],
"thumb_path": string,
"title": string,
"width": number | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "artwork_cards"
        isOneToOne: false
        isSetofReturn: true
      } },
"reserve_upload":
{ Args: { "p_bytes": number,"p_factor": number,"p_id": string,"p_limit_bytes": number,"p_max_pending": number,"p_path": string,"p_ttl_seconds": number,"p_user": string }; Returns: string
                           }
          }
          Enums: {
            "artwork_status": "for_sale"|"price_on_request"|"not_for_sale","medium": "digital_painting"|"illustration"|"photography"|"render_3d"|"pixel_art"|"collage_mixed"|"graphic_design"|"other","report_reason": "copyright"|"offensive"|"spam"|"other","style": "abstract"|"figurative"|"portrait"|"landscape"|"surreal"|"minimal"|"fantasy"|"classical"|"pop"|"dark"|"botanical"|"architectural","watermark_mode": "none"|"corner"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "artwork_status": ["for_sale", "price_on_request", "not_for_sale"],"medium": ["digital_painting", "illustration", "photography", "render_3d", "pixel_art", "collage_mixed", "graphic_design", "other"],"report_reason": ["copyright", "offensive", "spam", "other"],"style": ["abstract", "figurative", "portrait", "landscape", "surreal", "minimal", "fantasy", "classical", "pop", "dark", "botanical", "architectural"],"watermark_mode": ["none", "corner"]
          }
        }
} as const
