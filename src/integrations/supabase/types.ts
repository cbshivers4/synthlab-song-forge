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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      ad_click_attributions: {
        Row: {
          captured_at: string
          created_at: string
          gclid: string
          last_error: string | null
          report_attempts: number
          reported_at: string | null
          reported_transaction: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          captured_at: string
          created_at?: string
          gclid: string
          last_error?: string | null
          report_attempts?: number
          reported_at?: string | null
          reported_transaction?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          captured_at?: string
          created_at?: string
          gclid?: string
          last_error?: string | null
          report_attempts?: number
          reported_at?: string | null
          reported_transaction?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_usage: {
        Row: {
          created_at: string
          id: string
          tool: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          tool: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          tool?: string
          user_id?: string
        }
        Relationships: []
      }
      app_visits: {
        Row: {
          active_seconds: number
          device: string
          email: string
          ended_at: string | null
          id: string
          last_seen_at: string
          name: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_seconds?: number
          device?: string
          email?: string
          ended_at?: string | null
          id?: string
          last_seen_at?: string
          name?: string
          started_at?: string
          user_id: string
        }
        Update: {
          active_seconds?: number
          device?: string
          email?: string
          ended_at?: string | null
          id?: string
          last_seen_at?: string
          name?: string
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cloud_projects: {
        Row: {
          bpm: number
          created_at: string
          id: string
          musical_key: string
          name: string
          opened_at: string
          session: NonNullable<Json>
          template: string
          time_signature: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bpm?: number
          created_at?: string
          id?: string
          musical_key?: string
          name: string
          opened_at?: string
          session?: NonNullable<Json>
          template?: string
          time_signature?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          bpm?: number
          created_at?: string
          id?: string
          musical_key?: string
          name?: string
          opened_at?: string
          session?: NonNullable<Json>
          template?: string
          time_signature?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      dropbox_connections: {
        Row: {
          reconnect_required: boolean
          token_ciphertext: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          reconnect_required?: boolean
          token_ciphertext: string
          updated_at?: string
          user_id: string
        }
        Update: {
          reconnect_required?: boolean
          token_ciphertext?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      dropbox_oauth_requests: {
        Row: {
          expires_at: string
          redirect_uri: string
          state_hash: string
          user_id: string
          verifier_ciphertext: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          redirect_uri: string
          state_hash: string
          user_id: string
          verifier_ciphertext: string
        }
        Update: {
          expires_at?: string
          redirect_uri?: string
          state_hash?: string
          user_id?: string
          verifier_ciphertext?: string
        }
        Relationships: []
      }
      founder_events: {
        Row: {
          created_at: string
          dedupe_key: string
          detail: string
          email: string
          id: string
          kind: string
          name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedupe_key: string
          detail?: string
          email?: string
          id?: string
          kind: string
          name?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          dedupe_key?: string
          detail?: string
          email?: string
          id?: string
          kind?: string
          name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      founder_notification_prefs: {
        Row: {
          app_opens: boolean
          desktop: boolean
          messages: boolean
          new_accounts: boolean
          purchases: boolean
          seen_accounts_at: string
          seen_logins_at: string
          sign_ins: boolean
          time_spent: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_opens?: boolean
          desktop?: boolean
          messages?: boolean
          new_accounts?: boolean
          purchases?: boolean
          seen_accounts_at?: string
          seen_logins_at?: string
          sign_ins?: boolean
          time_spent?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          app_opens?: boolean
          desktop?: boolean
          messages?: boolean
          new_accounts?: boolean
          purchases?: boolean
          seen_accounts_at?: string
          seen_logins_at?: string
          sign_ins?: boolean
          time_spent?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      free_access_trials: {
        Row: {
          created_at: string
          ends_at: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          started_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      geo_beacons: {
        Row: {
          active: boolean
          beacon_uuid: string
          campaign_id: string | null
          created_at: string
          id: string
          major: number
          minor: number
          name: string
          notes: string
          place_name: string
          place_type: string
          protocol: string
          proximity: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          beacon_uuid: string
          campaign_id?: string | null
          created_at?: string
          id?: string
          major?: number
          minor?: number
          name: string
          notes?: string
          place_name?: string
          place_type?: string
          protocol?: string
          proximity?: string
        }
        Update: {
          active?: boolean
          beacon_uuid?: string
          campaign_id?: string | null
          created_at?: string
          id?: string
          major?: number
          minor?: number
          name?: string
          notes?: string
          place_name?: string
          place_type?: string
          protocol?: string
          proximity?: string
        }
        Relationships: [
          {
            foreignKeyName: "geo_beacons_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "geo_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      geo_campaign_events: {
        Row: {
          beacon_id: string | null
          campaign_id: string | null
          city: string
          country: string
          created_at: string
          dedupe_key: string
          id: number
          kind: string
          page: string
          region: string
          source: string
          user_id: string | null
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          beacon_id?: string | null
          campaign_id?: string | null
          city?: string
          country?: string
          created_at?: string
          dedupe_key: string
          id?: never
          kind: string
          page?: string
          region?: string
          source?: string
          user_id?: string | null
          visitor_id?: string
        }
        Update: {
          beacon_id?: string | null
          campaign_id?: string | null
          city?: string
          country?: string
          created_at?: string
          dedupe_key?: string
          id?: never
          kind?: string
          page?: string
          region?: string
          source?: string
          user_id?: string | null
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "geo_campaign_events_beacon_id_fkey"
            columns: ["beacon_id"]
            isOneToOne: false
            referencedRelation: "geo_beacons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "geo_campaign_events_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "geo_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      geo_campaigns: {
        Row: {
          audience: string
          budget_cents: number
          created_at: string
          created_by: string
          ends_on: string | null
          goal_kind: string
          goal_target: number
          headline: string
          id: string
          name: string
          notes: string
          place_types: string[]
          slug: string
          starts_on: string | null
          status: string
          subheadline: string
          updated_at: string
          zones: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          audience?: string
          budget_cents?: number
          created_at?: string
          created_by?: string
          ends_on?: string | null
          goal_kind?: string
          goal_target?: number
          headline?: string
          id?: string
          name: string
          notes?: string
          place_types?: string[]
          slug: string
          starts_on?: string | null
          status?: string
          subheadline?: string
          updated_at?: string
          zones?: NonNullable<Json>
        }
        Update: {
          audience?: string
          budget_cents?: number
          created_at?: string
          created_by?: string
          ends_on?: string | null
          goal_kind?: string
          goal_target?: number
          headline?: string
          id?: string
          name?: string
          notes?: string
          place_types?: string[]
          slug?: string
          starts_on?: string | null
          status?: string
          subheadline?: string
          updated_at?: string
          zones?: NonNullable<Json>
        }
        Relationships: []
      }
      library_folders: {
        Row: {
          created_at: string
          id: string
          kind: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      library_items: {
        Row: {
          audio_path: string | null
          created_at: string
          data: NonNullable<Json>
          folder: string
          id: string
          kind: string
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audio_path?: string | null
          created_at?: string
          data?: NonNullable<Json>
          folder?: string
          id?: string
          kind: string
          name: string
          user_id: string
        }
        Update: {
          audio_path?: string | null
          created_at?: string
          data?: NonNullable<Json>
          folder?: string
          id?: string
          kind?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      login_events: {
        Row: {
          browser: string
          city: string
          country: string
          created_at: string
          device: string
          email: string
          id: string
          kind: string
          name: string
          plan: string
          region: string
          session_id: string
          timezone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          browser?: string
          city?: string
          country?: string
          created_at?: string
          device?: string
          email?: string
          id?: string
          kind?: string
          name?: string
          plan?: string
          region?: string
          session_id?: string
          timezone?: string
          user_id: string
        }
        Update: {
          browser?: string
          city?: string
          country?: string
          created_at?: string
          device?: string
          email?: string
          id?: string
          kind?: string
          name?: string
          plan?: string
          region?: string
          session_id?: string
          timezone?: string
          user_id?: string
        }
        Relationships: []
      }
      marketing_contacts: {
        Row: {
          campaign_started_at: string | null
          created_at: string
          email: string
          loops_error: string
          loops_synced_at: string | null
          name: string
          opt_in_source: string
          opted_in: boolean
          opted_in_at: string | null
          plan: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_started_at?: string | null
          created_at?: string
          email?: string
          loops_error?: string
          loops_synced_at?: string | null
          name?: string
          opt_in_source?: string
          opted_in?: boolean
          opted_in_at?: string | null
          plan?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          campaign_started_at?: string | null
          created_at?: string
          email?: string
          loops_error?: string
          loops_synced_at?: string | null
          name?: string
          opt_in_source?: string
          opted_in?: boolean
          opted_in_at?: string | null
          plan?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      musician_requests: {
        Row: {
          attachments: NonNullable<Json>
          created_at: string
          email: string
          id: string
          message: string
          name: string
          project_name: string
          replied_at: string | null
          reply_body: string | null
          request_type: string
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          project_name?: string
          replied_at?: string | null
          reply_body?: string | null
          request_type: string
        }
        Update: {
          attachments?: NonNullable<Json>
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          project_name?: string
          replied_at?: string | null
          reply_body?: string | null
          request_type?: string
        }
        Relationships: []
      }
      my_presets: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          name: string
          scope: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: NonNullable<Json>
          id?: string
          name: string
          scope: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          name?: string
          scope?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      project_members: {
        Row: {
          created_at: string
          email: string
          id: string
          invited_by: string
          owner_email: string
          project_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          invited_by: string
          owner_email?: string
          project_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          invited_by?: string
          owner_email?: string
          project_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "cloud_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      project_ops: {
        Row: {
          client_id: string
          created_at: string
          id: number
          kind: string
          payload: NonNullable<Json>
          project_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          id?: never
          kind: string
          payload?: NonNullable<Json>
          project_id: string
          user_id: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: never
          kind?: string
          payload?: NonNullable<Json>
          project_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_ops_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "cloud_projects"
            referencedColumns: ["id"]
          },
        ]
      }
      stem_split_jobs: {
        Row: {
          created_at: string
          prediction_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          prediction_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          prediction_id?: string
          user_id?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          created_at: string | null
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          paddle_customer_id: string
          paddle_subscription_id: string
          price_id: string
          product_id: string
          status: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id: string
          paddle_subscription_id: string
          price_id: string
          product_id: string
          status?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean | null
          created_at?: string | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          paddle_customer_id?: string
          paddle_subscription_id?: string
          price_id?: string
          product_id?: string
          status?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      support_settings: {
        Row: {
          community_url: string
          help_center_url: string
          id: boolean
          knowledge_base_url: string
          privacy_url: string
          status_url: string
          support_email: string
          support_website: string
          terms_url: string
          tutorials_url: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          community_url?: string
          help_center_url?: string
          id?: boolean
          knowledge_base_url?: string
          privacy_url?: string
          status_url?: string
          support_email?: string
          support_website?: string
          terms_url?: string
          tutorials_url?: string
          updated_at?: string
        }
        Update: {
          community_url?: string
          help_center_url?: string
          id?: boolean
          knowledge_base_url?: string
          privacy_url?: string
          status_url?: string
          support_email?: string
          support_website?: string
          terms_url?: string
          tutorials_url?: string
          updated_at?: string
        }
        Relationships: []
      }
      support_ticket_replies: {
        Row: {
          attachments: NonNullable<Json>
          audio_path: string | null
          author_id: string
          body: string
          created_at: string
          id: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          audio_path?: string | null
          author_id: string
          body: string
          created_at?: string
          id?: string
          ticket_id: string
        }
        Update: {
          attachments?: NonNullable<Json>
          audio_path?: string | null
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_replies_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          attachments: NonNullable<Json>
          category: string
          created_at: string
          description: string
          diagnostics: NonNullable<Json>
          email: string
          expected: string
          id: string
          kind: string
          name: string
          project_name: string
          status: string
          steps: string
          subject: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attachments?: NonNullable<Json>
          category?: string
          created_at?: string
          description?: string
          diagnostics?: NonNullable<Json>
          email?: string
          expected?: string
          id?: string
          kind?: string
          name?: string
          project_name?: string
          status?: string
          steps?: string
          subject?: string
          user_id?: string | null
        }
        Update: {
          attachments?: NonNullable<Json>
          category?: string
          created_at?: string
          description?: string
          diagnostics?: NonNullable<Json>
          email?: string
          expected?: string
          id?: string
          kind?: string
          name?: string
          project_name?: string
          status?: string
          steps?: string
          subject?: string
          user_id?: string | null
        }
        Relationships: []
      }
      tape_shelf_items: {
        Row: {
          artist: string
          created_at: string
          id: string
          kind: string
          name: string
          parts: NonNullable<Json>
          saved_at: string
          type_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          artist?: string
          created_at?: string
          id: string
          kind: string
          name?: string
          parts?: NonNullable<Json>
          saved_at?: string
          type_id: string
          user_id: string
        }
        Update: {
          artist?: string
          created_at?: string
          id?: string
          kind?: string
          name?: string
          parts?: NonNullable<Json>
          saved_at?: string
          type_id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_visual_settings: {
        Row: {
          presets: NonNullable<Json>
          skins: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          presets?: NonNullable<Json>
          skins?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          presets?: NonNullable<Json>
          skins?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ai_uses_left: { Args: { _daily_limit?: number }; Returns: number }
      can_access_project: { Args: { _project: string }; Returns: boolean }
      can_access_project_folder: { Args: { _folder: string }; Returns: boolean }
      can_save_projects: { Args: { _user_id: string }; Returns: boolean }
      can_use_ai_tools: { Args: Record<PropertyKey, never>; Returns: boolean }
      consume_ai_use: {
        Args: { _daily_limit?: number; _tool: string }
        Returns: Json
      }
      geo_marketing_report: {
        Args: { _from: string; _to: string; _tz?: string }
        Returns: Json
      }
      has_active_subscription: {
        Args: { check_env?: string; user_uuid: string }
        Returns: boolean
      }
      has_free_access: { Args: { _user_id: string }; Returns: boolean }
      has_premium_access: { Args: { _user_id: string }; Returns: boolean }
      has_premium_plan: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      owns_project: { Args: { _project: string }; Returns: boolean }
      refund_ai_use: { Args: { _id: string }; Returns: undefined }
      start_free_access: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
