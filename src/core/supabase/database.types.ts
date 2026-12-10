export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      accessories: {
        Row: {
          created_at: string
          equipped_garment_id: string | null
          garment_relative_x: number
          garment_relative_y: number
          garment_scale: number
          org_id: string
          relative_x: number
          relative_y: number
          scale: number
          selected_accessory: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          equipped_garment_id?: string | null
          garment_relative_x?: number
          garment_relative_y?: number
          garment_scale?: number
          org_id: string
          relative_x?: number
          relative_y?: number
          scale?: number
          selected_accessory?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          equipped_garment_id?: string | null
          garment_relative_x?: number
          garment_relative_y?: number
          garment_scale?: number
          org_id?: string
          relative_x?: number
          relative_y?: number
          scale?: number
          selected_accessory?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "accessories_equipped_garment_id_fkey"
            columns: ["equipped_garment_id"]
            isOneToOne: false
            referencedRelation: "garments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accessories_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accessories_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
        ]
      }
      admin: {
        Row: {
          created_at: string | null
          email: string | null
          id: string
          org_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email?: string | null
          id: string
          org_id?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          id?: string
          org_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
        ]
      }
      bounty: {
        Row: {
          answer: string | null
          answered_at: string | null
          caught_at: string | null
          claim_token_id: string | null
          created_at: string
          hunter_id: string
          hunter_name: string
          id: string
          org_id: string
          question_id: string
          question_text: string
          reward: number | null
          status: Database["public"]["Enums"]["bounty_status"]
          target_id: string
          target_name: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answered_at?: string | null
          caught_at?: string | null
          claim_token_id?: string | null
          created_at?: string
          hunter_id: string
          hunter_name: string
          id?: string
          org_id: string
          question_id: string
          question_text: string
          reward?: number | null
          status?: Database["public"]["Enums"]["bounty_status"]
          target_id: string
          target_name: string
        }
        Update: {
          answer?: string | null
          answered_at?: string | null
          caught_at?: string | null
          claim_token_id?: string | null
          created_at?: string
          hunter_id?: string
          hunter_name?: string
          id?: string
          org_id?: string
          question_id?: string
          question_text?: string
          reward?: number | null
          status?: Database["public"]["Enums"]["bounty_status"]
          target_id?: string
          target_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "bounty_claim_token_id_fkey"
            columns: ["claim_token_id"]
            isOneToOne: true
            referencedRelation: "claim_tokens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bounty_hunter_id_fkey"
            columns: ["hunter_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bounty_hunter_id_org_id_fkey"
            columns: ["hunter_id", "org_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "bounty_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bounty_target_id_fkey"
            columns: ["target_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bounty_target_id_org_id_fkey"
            columns: ["target_id", "org_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      candy_voucher: {
        Row: {
          claim_token_id: string | null
          code: string
          game_id: string
          id: string
          issued_at: string
          org_id: string
          owner_id: string
          redeemed_at: string | null
          round: NonNullable<Json>
          round_id: string
          status: Database["public"]["Enums"]["candy_voucher_status"]
          won_on: string
        }
        ComputedFields: never
        Insert: {
          claim_token_id?: string | null
          code: string
          game_id: string
          id?: string
          issued_at?: string
          org_id: string
          owner_id: string
          redeemed_at?: string | null
          round: NonNullable<Json>
          round_id: string
          status?: Database["public"]["Enums"]["candy_voucher_status"]
          won_on: string
        }
        Update: {
          claim_token_id?: string | null
          code?: string
          game_id?: string
          id?: string
          issued_at?: string
          org_id?: string
          owner_id?: string
          redeemed_at?: string | null
          round?: NonNullable<Json>
          round_id?: string
          status?: Database["public"]["Enums"]["candy_voucher_status"]
          won_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "candy_voucher_claim_token_id_fkey"
            columns: ["claim_token_id"]
            isOneToOne: true
            referencedRelation: "claim_tokens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candy_voucher_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candy_voucher_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "candy_voucher_owner_id_org_id_fkey"
            columns: ["owner_id", "org_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      claim_tokens: {
        Row: {
          claimed_by: string | null
          created_at: string
          expires_at: string
          id: string
          org_id: string
          payload: NonNullable<Json>
          status: Database["public"]["Enums"]["claim_status"]
        }
        ComputedFields: never
        Insert: {
          claimed_by?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          org_id: string
          payload: NonNullable<Json>
          status?: Database["public"]["Enums"]["claim_status"]
        }
        Update: {
          claimed_by?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          org_id?: string
          payload?: NonNullable<Json>
          status?: Database["public"]["Enums"]["claim_status"]
        }
        Relationships: [
          {
            foreignKeyName: "claim_tokens_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
        ]
      }
      cropped_image: {
        Row: {
          centroid_point: unknown
          chin_bottom_point: unknown
          created_at: string
          forehead_top_point: unknown
          id: string
          is_public: boolean
          left_eye_point: unknown
          mouth_center_point: unknown
          nose_tip_point: unknown
          org_id: string
          owner_id: string
          right_eye_point: unknown
          storage_path: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          centroid_point?: unknown
          chin_bottom_point?: unknown
          created_at?: string
          forehead_top_point?: unknown
          id?: string
          is_public?: boolean
          left_eye_point?: unknown
          mouth_center_point?: unknown
          nose_tip_point?: unknown
          org_id: string
          owner_id: string
          right_eye_point?: unknown
          storage_path: string
          updated_at?: string
        }
        Update: {
          centroid_point?: unknown
          chin_bottom_point?: unknown
          created_at?: string
          forehead_top_point?: unknown
          id?: string
          is_public?: boolean
          left_eye_point?: unknown
          mouth_center_point?: unknown
          nose_tip_point?: unknown
          org_id?: string
          owner_id?: string
          right_eye_point?: unknown
          storage_path?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cropped_image_org_fk"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cropped_image_owner_user_fk"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
        ]
      }
      drawings: {
        Row: {
          created_at: string
          id: string
          image_path: string
          org_id: string
          owner_id: string
          prompt: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          image_path: string
          org_id: string
          owner_id: string
          prompt?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          image_path?: string
          org_id?: string
          owner_id?: string
          prompt?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "drawings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "drawings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "drawings_owner_id_org_id_fkey"
            columns: ["owner_id", "org_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      game_score: {
        Row: {
          created_at: string
          game_id: string
          id: string
          metadata: Json | null
          org_id: string
          owner_id: string
          score: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game_id: string
          id?: string
          metadata?: Json | null
          org_id: string
          owner_id: string
          score: number
        }
        Update: {
          created_at?: string
          game_id?: string
          id?: string
          metadata?: Json | null
          org_id?: string
          owner_id?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "game_score_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_score_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_score_owner_id_org_id_fkey"
            columns: ["owner_id", "org_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      garments: {
        Row: {
          created_at: string
          expires_at: string | null
          height: number
          id: string
          image_path: string
          kind: string
          org_id: string
          owner_id: string | null
          width: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          height: number
          id?: string
          image_path: string
          kind: string
          org_id: string
          owner_id?: string | null
          width: number
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          height?: number
          id?: string
          image_path?: string
          kind?: string
          org_id?: string
          owner_id?: string | null
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "garments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "garments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
        ]
      }
      gesture_image: {
        Row: {
          category: string
          created_at: string
          id: string
          is_public: boolean
          org_id: string
          owner_id: string
          storage_path: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          id?: string
          is_public?: boolean
          org_id: string
          owner_id: string
          storage_path: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          is_public?: boolean
          org_id?: string
          owner_id?: string
          storage_path?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gesture_image_org_fk"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gesture_image_owner_user_fk"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
        ]
      }
      kiosk: {
        Row: {
          created_at: string
          id: string
          name: string | null
          org_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name?: string | null
          org_id?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string | null
          org_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "kiosk_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          created_at: string
          from_user_id: string
          id: string
          org_id: string
          to_user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          from_user_id: string
          id?: string
          org_id: string
          to_user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          from_user_id?: string
          id?: string
          org_id?: string
          to_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_from_user_id_fkey"
            columns: ["from_user_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_from_user_id_org_id_fkey"
            columns: ["from_user_id", "org_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id", "org_id"]
          },
          {
            foreignKeyName: "messages_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_to_user_id_fkey"
            columns: ["to_user_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_to_user_id_org_id_fkey"
            columns: ["to_user_id", "org_id"]
            isOneToOne: false
            referencedRelation: "user"
            referencedColumns: ["id", "org_id"]
          },
        ]
      }
      organization: {
        Row: {
          date_created: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          date_created?: string | null
          id?: string
          name: string
        }
        Update: {
          date_created?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      reward_config: {
        Row: {
          daily_cap_per_user: number
          enabled: boolean
          max_broccoli_hits: number
          min_slices: number
          org_id: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          daily_cap_per_user?: number
          enabled?: boolean
          max_broccoli_hits?: number
          min_slices?: number
          org_id: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          daily_cap_per_user?: number
          enabled?: boolean
          max_broccoli_hits?: number
          min_slices?: number
          org_id?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_config_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
        ]
      }
      user: {
        Row: {
          accessory: string | null
          bounty_opt_in: boolean
          created_at: string | null
          id: string
          interests: string[] | null
          major: string | null
          name: string
          onboarding_complete: boolean | null
          org_id: string | null
          pronouns: string | null
          status: string | null
          updated_at: string | null
          visibility: string | null
        }
        ComputedFields: never
        Insert: {
          accessory?: string | null
          bounty_opt_in?: boolean
          created_at?: string | null
          id: string
          interests?: string[] | null
          major?: string | null
          name: string
          onboarding_complete?: boolean | null
          org_id?: string | null
          pronouns?: string | null
          status?: string | null
          updated_at?: string | null
          visibility?: string | null
        }
        Update: {
          accessory?: string | null
          bounty_opt_in?: boolean
          created_at?: string | null
          id?: string
          interests?: string[] | null
          major?: string | null
          name?: string
          onboarding_complete?: boolean | null
          org_id?: string | null
          pronouns?: string | null
          status?: string | null
          updated_at?: string | null
          visibility?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organization"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_bounty: {
        Args: { p_hunter_id: string; p_token_id: string }
        Returns: Json
      }
      bounty_bucks: { Args: { p_user_id: string }; Returns: number }
      bounty_paid_catches: { Args: { p_user_id: string }; Returns: number }
      bounty_price: { Args: { p_paid_catches: number }; Returns: number }
      bounty_prize_goal: { Args: Record<PropertyKey, never>; Returns: number }
      candy_desk_vouchers: {
        Args: { p_org_id: string }
        Returns: {
          code: string
          issued_at: string
          player_email: string
          player_name: string
          prize: string
          redeemed_at: string
          status: Database["public"]["Enums"]["candy_voucher_status"]
          voucher_id: string
        }[]
      }
      catch_bounty: { Args: { p_bounty_id: string }; Returns: Json }
      get_bounty_board: {
        Args: Record<PropertyKey, never>
        Returns: {
          price: number
          user_id: string
        }[]
      }
      get_user_org_id: { Args: Record<PropertyKey, never>; Returns: string }
      issue_bounty_prize_if_earned: {
        Args: { p_user_id: string }
        Returns: string
      }
      issue_candy_voucher: {
        Args: { p_token_id: string; p_user_id: string }
        Returns: Json
      }
      my_bounty_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      my_open_bounty_payouts: {
        Args: Record<PropertyKey, never>
        Returns: {
          bounty_id: string
          payout: number
        }[]
      }
      record_bounty_answer: {
        Args: { p_answer: string; p_bounty_id: string }
        Returns: Json
      }
      set_bounty_opt_in: { Args: { p_opt_in: boolean }; Returns: undefined }
      set_candy_voucher_redeemed: {
        Args: { p_org_id: string; p_redeemed: boolean; p_voucher_id: string }
        Returns: Json
      }
    }
    Enums: {
      bounty_status: "open" | "caught"
      candy_voucher_status: "issued" | "redeemed" | "void"
      claim_status: "pending" | "claimed" | "expired"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      bounty_status: ["open", "caught"],
      candy_voucher_status: ["issued", "redeemed", "void"],
      claim_status: ["pending", "claimed", "expired"],
    },
  },
} as const
