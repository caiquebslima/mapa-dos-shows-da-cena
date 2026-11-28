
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
            "admins": {
                  Row: {
                    "added_at": string,"email": string
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"email": string
                  }
                  Update: {
                    "added_at"?: string,"email"?: string
                  }
                  Relationships: [
                    
                  ]
                },"band_aliases": {
                  Row: {
                    "alias": string,"alias_key": string,"band_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alias": string,"alias_key"?: never,"band_id": string
                  }
                  Update: {
                    "alias"?: string,"alias_key"?: never,"band_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "band_aliases_band_id_fkey"
      columns: ["band_id"]
isOneToOne: false
      referencedRelation: "bands"
      referencedColumns: ["id"]
    }
                  ]
                },"band_suggestions": {
                  Row: {
                    "band_id": string,"created_at": string,"field": string | null,"fields": (string)[],"id": string,"reviewed_at": string | null,"reviewed_by": string | null,"status": string,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "band_id": string,"created_at"?: string,"field"?: string | null,"fields"?: (string)[],"id"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string,"value": string
                  }
                  Update: {
                    "band_id"?: string,"created_at"?: string,"field"?: string | null,"fields"?: (string)[],"id"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: string,"value"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "band_suggestions_band_id_fkey"
      columns: ["band_id"]
isOneToOne: false
      referencedRelation: "bands"
      referencedColumns: ["id"]
    }
                  ]
                },"bands": {
                  Row: {
                    "created_at": string,"founded_year": number | null,"id": string,"instagram": string | null,"lastfm_url": string | null,"listen_url": string | null,"name": string,"search_name": string | null,"slug": string,"spotify_id": string | null,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"founded_year"?: number | null,"id"?: string,"instagram"?: string | null,"lastfm_url"?: string | null,"listen_url"?: string | null,"name": string,"search_name"?: never,"slug": string,"spotify_id"?: string | null,"status"?: string
                  }
                  Update: {
                    "created_at"?: string,"founded_year"?: number | null,"id"?: string,"instagram"?: string | null,"lastfm_url"?: string | null,"listen_url"?: string | null,"name"?: string,"search_name"?: never,"slug"?: string,"spotify_id"?: string | null,"status"?: string
                  }
                  Relationships: [
                    
                  ]
                },"dev_settings": {
                  Row: {
                    "key": string,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"value": string
                  }
                  Update: {
                    "key"?: string,"value"?: string
                  }
                  Relationships: [
                    
                  ]
                },"event_bands": {
                  Row: {
                    "band_id": string,"event_id": string,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "band_id": string,"event_id": string,"position": number
                  }
                  Update: {
                    "band_id"?: string,"event_id"?: string,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_bands_band_id_fkey"
      columns: ["band_id"]
isOneToOne: false
      referencedRelation: "bands"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_bands_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "canceled_at": string | null,"id": string,"is_free": boolean,"price_max": number | null,"price_min": number | null,"raw": Json | null,"review_status": string,"reviewed_at": string | null,"reviewed_by": string | null,"source": string,"source_ref": string | null,"starts_at": string,"submitted_at": string,"ticket_url": string | null,"title": string | null,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "canceled_at"?: string | null,"id"?: string,"is_free"?: boolean,"price_max"?: number | null,"price_min"?: number | null,"raw"?: Json | null,"review_status"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"source": string,"source_ref"?: string | null,"starts_at": string,"submitted_at"?: string,"ticket_url"?: string | null,"title"?: string | null,"venue_id": string
                  }
                  Update: {
                    "canceled_at"?: string | null,"id"?: string,"is_free"?: boolean,"price_max"?: number | null,"price_min"?: number | null,"raw"?: Json | null,"review_status"?: string,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"source"?: string,"source_ref"?: string | null,"starts_at"?: string,"submitted_at"?: string,"ticket_url"?: string | null,"title"?: string | null,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"submission_log": {
                  Row: {
                    "created_at": string,"id": number,"ip_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"ip_hash": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"ip_hash"?: string
                  }
                  Relationships: [
                    
                  ]
                },"unmatched_venues": {
                  Row: {
                    "first_seen": string,"name": string,"sample_event": Json | null
                  }
                  ComputedFields: never
                  Insert: {
                    "first_seen"?: string,"name": string,"sample_event"?: Json | null
                  }
                  Update: {
                    "first_seen"?: string,"name"?: string,"sample_event"?: Json | null
                  }
                  Relationships: [
                    
                  ]
                },"venue_aliases": {
                  Row: {
                    "alias": string,"alias_key": string,"venue_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alias": string,"alias_key"?: never,"venue_id": string
                  }
                  Update: {
                    "alias"?: string,"alias_key"?: never,"venue_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "venue_aliases_venue_id_fkey"
      columns: ["venue_id"]
isOneToOne: false
      referencedRelation: "venues"
      referencedColumns: ["id"]
    }
                  ]
                },"venues": {
                  Row: {
                    "address": string | null,"city": string | null,"created_at": string,"id": string,"instagram": string | null,"lat": number | null,"lng": number | null,"map_x": number | null,"map_y": number | null,"name": string,"neighborhood": string | null,"region": string | null,"search_name": string | null,"slug": string,"state": string,"status": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"city"?: string | null,"created_at"?: string,"id"?: string,"instagram"?: string | null,"lat"?: number | null,"lng"?: number | null,"map_x"?: number | null,"map_y"?: number | null,"name": string,"neighborhood"?: string | null,"region"?: string | null,"search_name"?: never,"slug": string,"state"?: string,"status"?: string,"website"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"city"?: string | null,"created_at"?: string,"id"?: string,"instagram"?: string | null,"lat"?: number | null,"lng"?: number | null,"map_x"?: number | null,"map_y"?: number | null,"name"?: string,"neighborhood"?: string | null,"region"?: string | null,"search_name"?: never,"slug"?: string,"state"?: string,"status"?: string,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "band_id_by_name":
{ Args: { "n": string }; Returns: string
                           },
"f_unaccent":
{ Args: { "": string }; Returns: string
                           },
"import_event":
{ Args: { "p_band_ids": (string)[],"p_canceled": boolean,"p_is_free": boolean,"p_price_max": number,"p_price_min": number,"p_raw": Json,"p_source_ref": string,"p_starts_at": string,"p_ticket_url": string,"p_venue_id": string }; Returns: string
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"replace_aliases":
{ Args: { "p_aliases": (string)[],"p_id": string,"p_kind": string }; Returns: undefined
                           },
"replace_lineup":
{ Args: { "p_band_ids": (string)[],"p_event_id": string }; Returns: undefined
                           },
"search_bands":
{ Args: { "q": string }; Returns: {
              "created_at": string,
"founded_year": number | null,
"id": string,
"instagram": string | null,
"lastfm_url": string | null,
"listen_url": string | null,
"name": string,
"search_name": string | null,
"slug": string,
"spotify_id": string | null,
"status": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "bands"
        isOneToOne: false
        isSetofReturn: true
      } },
"venue_id_by_name":
{ Args: { "n": string }; Returns: string
                           }
          }
          Enums: {
            [_ in never]: never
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
            
          }
        }
} as const
