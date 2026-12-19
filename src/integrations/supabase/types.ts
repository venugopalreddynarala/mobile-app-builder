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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          entity: string
          entity_id: string | null
          id: string
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity: string
          entity_id?: string | null
          id?: string
          restaurant_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          entity?: string
          entity_id?: string | null
          id?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      bill_items: {
        Row: {
          bill_id: string
          id: string
          line_total_paise: number
          name: string
          order_id: string
          quantity: number
          restaurant_id: string
          unit_price_paise: number
        }
        ComputedFields: never
        Insert: {
          bill_id: string
          id?: string
          line_total_paise: number
          name: string
          order_id: string
          quantity: number
          restaurant_id: string
          unit_price_paise: number
        }
        Update: {
          bill_id?: string
          id?: string
          line_total_paise?: number
          name?: string
          order_id?: string
          quantity?: number
          restaurant_id?: string
          unit_price_paise?: number
        }
        Relationships: [
          {
            foreignKeyName: "bill_items_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bill_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      bills: {
        Row: {
          bill_number: number
          created_at: string
          id: string
          online_channel: string | null
          online_paid_at: string | null
          paid_at: string | null
          restaurant_id: string
          session_id: string
          status: Database["public"]["Enums"]["bill_status"]
          subtotal_paise: number
          table_id: string
          tax_paise: number
          tax_rate: number
          total_paise: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bill_number: number
          created_at?: string
          id?: string
          online_channel?: string | null
          online_paid_at?: string | null
          paid_at?: string | null
          restaurant_id: string
          session_id: string
          status?: Database["public"]["Enums"]["bill_status"]
          subtotal_paise?: number
          table_id: string
          tax_paise?: number
          tax_rate?: number
          total_paise?: number
          updated_at?: string
        }
        Update: {
          bill_number?: number
          created_at?: string
          id?: string
          online_channel?: string | null
          online_paid_at?: string | null
          paid_at?: string | null
          restaurant_id?: string
          session_id?: string
          status?: Database["public"]["Enums"]["bill_status"]
          subtotal_paise?: number
          table_id?: string
          tax_paise?: number
          tax_rate?: number
          total_paise?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "bills_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bills_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bills_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "dining_tables"
            referencedColumns: ["id"]
          },
        ]
      }
      branches: {
        Row: {
          address: string
          created_at: string
          id: string
          is_default: boolean
          name: string
          restaurant_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          restaurant_id: string
        }
        Update: {
          address?: string
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
          restaurant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "branches_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      dining_tables: {
        Row: {
          branch_id: string | null
          created_at: string
          id: string
          label: string
          ordering_enabled: boolean
          pin: string
          restaurant_id: string
          seats: number
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          id?: string
          label: string
          ordering_enabled?: boolean
          pin?: string
          restaurant_id: string
          seats?: number
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          id?: string
          label?: string
          ordering_enabled?: boolean
          pin?: string
          restaurant_id?: string
          seats?: number
        }
        Relationships: [
          {
            foreignKeyName: "dining_tables_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dining_tables_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_categories: {
        Row: {
          created_at: string
          id: string
          name: string
          restaurant_id: string
          sort_order: number
          station: Database["public"]["Enums"]["station"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          restaurant_id: string
          sort_order?: number
          station?: Database["public"]["Enums"]["station"]
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          restaurant_id?: string
          sort_order?: number
          station?: Database["public"]["Enums"]["station"]
        }
        Relationships: [
          {
            foreignKeyName: "menu_categories_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_item_addons: {
        Row: {
          id: string
          item_id: string
          name: string
          price_paise: number
          restaurant_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          item_id: string
          name: string
          price_paise: number
          restaurant_id: string
          sort_order?: number
        }
        Update: {
          id?: string
          item_id?: string
          name?: string
          price_paise?: number
          restaurant_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_addons_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_item_addons_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_item_variants: {
        Row: {
          id: string
          item_id: string
          name: string
          price_paise: number
          restaurant_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          item_id: string
          name: string
          price_paise: number
          restaurant_id: string
          sort_order?: number
        }
        Update: {
          id?: string
          item_id?: string
          name?: string
          price_paise?: number
          restaurant_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "menu_item_variants_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_item_variants_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      menu_items: {
        Row: {
          archived: boolean
          category_id: string
          created_at: string
          description: string
          id: string
          image_url: string | null
          is_available: boolean
          is_popular: boolean
          is_recommended: boolean
          is_veg: boolean
          name: string
          price_paise: number
          restaurant_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          category_id: string
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          is_available?: boolean
          is_popular?: boolean
          is_recommended?: boolean
          is_veg?: boolean
          name: string
          price_paise: number
          restaurant_id: string
          sort_order?: number
        }
        Update: {
          archived?: boolean
          category_id?: string
          created_at?: string
          description?: string
          id?: string
          image_url?: string | null
          is_available?: boolean
          is_popular?: boolean
          is_recommended?: boolean
          is_veg?: boolean
          name?: string
          price_paise?: number
          restaurant_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "menu_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "menu_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "menu_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      online_payments: {
        Row: {
          amount_paise: number
          bill_id: string
          channel: string
          code: string
          created_at: string
          id: string
          is_demo: boolean
          restaurant_id: string
          session_id: string
          status: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          bill_id: string
          channel: string
          code: string
          created_at?: string
          id?: string
          is_demo?: boolean
          restaurant_id: string
          session_id: string
          status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          amount_paise?: number
          bill_id?: string
          channel?: string
          code?: string
          created_at?: string
          id?: string
          is_demo?: boolean
          restaurant_id?: string
          session_id?: string
          status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "online_payments_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: true
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_payments_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "online_payments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          addons: NonNullable<Json>
          id: string
          instructions: string
          is_ready: boolean
          line_total_paise: number
          menu_item_id: string | null
          name: string
          order_id: string
          quantity: number
          restaurant_id: string
          station: Database["public"]["Enums"]["station"]
          unit_price_paise: number
          variant_name: string | null
        }
        ComputedFields: never
        Insert: {
          addons?: NonNullable<Json>
          id?: string
          instructions?: string
          is_ready?: boolean
          line_total_paise: number
          menu_item_id?: string | null
          name: string
          order_id: string
          quantity: number
          restaurant_id: string
          station?: Database["public"]["Enums"]["station"]
          unit_price_paise: number
          variant_name?: string | null
        }
        Update: {
          addons?: NonNullable<Json>
          id?: string
          instructions?: string
          is_ready?: boolean
          line_total_paise?: number
          menu_item_id?: string | null
          name?: string
          order_id?: string
          quantity?: number
          restaurant_id?: string
          station?: Database["public"]["Enums"]["station"]
          unit_price_paise?: number
          variant_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          changed_by: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: string
          order_id: string
          restaurant_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          order_id: string
          restaurant_id: string
          to_status: Database["public"]["Enums"]["order_status"]
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          order_id?: string
          restaurant_id?: string
          to_status?: Database["public"]["Enums"]["order_status"]
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_status_history_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          branch_id: string | null
          created_at: string
          created_by: string | null
          id: string
          idempotency_key: string
          note: string
          order_number: number
          restaurant_id: string
          session_id: string
          source: string
          status: Database["public"]["Enums"]["order_status"]
          subtotal_paise: number
          table_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          idempotency_key: string
          note?: string
          order_number: number
          restaurant_id: string
          session_id: string
          source?: string
          status?: Database["public"]["Enums"]["order_status"]
          subtotal_paise?: number
          table_id: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          idempotency_key?: string
          note?: string
          order_number?: number
          restaurant_id?: string
          session_id?: string
          source?: string
          status?: Database["public"]["Enums"]["order_status"]
          subtotal_paise?: number
          table_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "dining_tables"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount_paise: number
          bill_id: string
          created_at: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          recorded_by: string | null
          restaurant_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          bill_id: string
          created_at?: string
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          recorded_by?: string | null
          restaurant_id: string
          status?: string
        }
        Update: {
          amount_paise?: number
          bill_id?: string
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          recorded_by?: string | null
          restaurant_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_bill_id_fkey"
            columns: ["bill_id"]
            isOneToOne: false
            referencedRelation: "bills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id?: string
        }
        Relationships: []
      }
      qr_tokens: {
        Row: {
          active: boolean
          created_at: string
          id: string
          restaurant_id: string
          revoked_at: string | null
          table_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          restaurant_id: string
          revoked_at?: string | null
          table_id: string
          token?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          restaurant_id?: string
          revoked_at?: string | null
          table_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "qr_tokens_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qr_tokens_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "dining_tables"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_memberships: {
        Row: {
          created_at: string
          id: string
          restaurant_id: string
          role: Database["public"]["Enums"]["staff_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          restaurant_id: string
          role: Database["public"]["Enums"]["staff_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          restaurant_id?: string
          role?: Database["public"]["Enums"]["staff_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_memberships_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurants: {
        Row: {
          address: string
          business_hours: string
          created_at: string
          created_by: string | null
          currency: string
          email: string
          gstin: string
          id: string
          logo_url: string | null
          name: string
          phone: string
          slug: string
          tax_rate: number
        }
        ComputedFields: never
        Insert: {
          address?: string
          business_hours?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          email?: string
          gstin?: string
          id?: string
          logo_url?: string | null
          name: string
          phone?: string
          slug: string
          tax_rate?: number
        }
        Update: {
          address?: string
          business_hours?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          email?: string
          gstin?: string
          id?: string
          logo_url?: string | null
          name?: string
          phone?: string
          slug?: string
          tax_rate?: number
        }
        Relationships: []
      }
      service_requests: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          completed_at: string | null
          created_at: string
          id: string
          restaurant_id: string
          session_id: string
          status: Database["public"]["Enums"]["request_status"]
          table_id: string
          type: Database["public"]["Enums"]["request_type"]
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          restaurant_id: string
          session_id: string
          status?: Database["public"]["Enums"]["request_status"]
          table_id: string
          type: Database["public"]["Enums"]["request_type"]
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          restaurant_id?: string
          session_id?: string
          status?: Database["public"]["Enums"]["request_status"]
          table_id?: string
          type?: Database["public"]["Enums"]["request_type"]
        }
        Relationships: [
          {
            foreignKeyName: "service_requests_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "table_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "dining_tables"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          id: string
          invited_by: string | null
          restaurant_id: string
          role: Database["public"]["Enums"]["staff_role"]
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          id?: string
          invited_by?: string | null
          restaurant_id: string
          role: Database["public"]["Enums"]["staff_role"]
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          id?: string
          invited_by?: string | null
          restaurant_id?: string
          role?: Database["public"]["Enums"]["staff_role"]
        }
        Relationships: [
          {
            foreignKeyName: "staff_invites_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
        ]
      }
      table_sessions: {
        Row: {
          branch_id: string | null
          closed_at: string | null
          diner_token: string
          expires_at: string
          id: string
          opened_at: string
          opened_by: string | null
          opened_by_staff: boolean
          restaurant_id: string
          status: Database["public"]["Enums"]["session_status"]
          table_id: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          closed_at?: string | null
          diner_token?: string
          expires_at?: string
          id?: string
          opened_at?: string
          opened_by?: string | null
          opened_by_staff?: boolean
          restaurant_id: string
          status?: Database["public"]["Enums"]["session_status"]
          table_id: string
        }
        Update: {
          branch_id?: string | null
          closed_at?: string | null
          diner_token?: string
          expires_at?: string
          id?: string
          opened_at?: string
          opened_by?: string | null
          opened_by_staff?: boolean
          restaurant_id?: string
          status?: Database["public"]["Enums"]["session_status"]
          table_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "table_sessions_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_sessions_restaurant_id_fkey"
            columns: ["restaurant_id"]
            isOneToOne: false
            referencedRelation: "restaurants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "table_sessions_table_id_fkey"
            columns: ["table_id"]
            isOneToOne: false
            referencedRelation: "dining_tables"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _create_order: {
        Args: {
          p_actor: string
          p_items: Json
          p_key: string
          p_note: string
          p_session: string
          p_source: string
        }
        Returns: string
      }
      _random_pin: { Args: Record<PropertyKey, never>; Returns: string }
      _random_token: { Args: Record<PropertyKey, never>; Returns: string }
      _refresh_bill: { Args: { p_session: string }; Returns: string }
      _require_role: {
        Args: {
          _restaurant: string
          _roles: Database["public"]["Enums"]["staff_role"][]
        }
        Returns: undefined
      }
      accept_invites: { Args: Record<PropertyKey, never>; Returns: number }
      create_restaurant: {
        Args: {
          p_address?: string
          p_gstin?: string
          p_name: string
          p_phone?: string
          p_tax_rate?: number
        }
        Returns: string
      }
      diner_create_request: {
        Args: {
          p_session: string
          p_type: Database["public"]["Enums"]["request_type"]
        }
        Returns: string
      }
      diner_join_session: {
        Args: { p_pin: string; p_qr_token: string; p_slug: string }
        Returns: {
          diner_token: string
          session_id: string
        }[]
      }
      diner_pay_online: {
        Args: { p_channel: string; p_session: string }
        Returns: string
      }
      diner_place_order: {
        Args: {
          p_items: Json
          p_key: string
          p_note?: string
          p_session: string
        }
        Returns: string
      }
      my_restaurant_ids: {
        Args: { _roles?: Database["public"]["Enums"]["staff_role"][] }
        Returns: string[]
      }
      order_transition_allowed: {
        Args: {
          _from: Database["public"]["Enums"]["order_status"]
          _to: Database["public"]["Enums"]["order_status"]
        }
        Returns: boolean
      }
      restaurant_overview: { Args: { p_restaurant: string }; Returns: Json }
      staff_close_session: { Args: { p_session: string }; Returns: undefined }
      staff_open_table: { Args: { p_table: string }; Returns: string }
      staff_place_order: {
        Args: { p_items: Json; p_key: string; p_note?: string; p_table: string }
        Returns: string
      }
      staff_record_payment: {
        Args: {
          p_bill: string
          p_method: Database["public"]["Enums"]["payment_method"]
        }
        Returns: string
      }
      staff_regenerate_qr: { Args: { p_table: string }; Returns: string }
      staff_set_item_availability: {
        Args: { p_available: boolean; p_item: string }
        Returns: undefined
      }
      staff_set_item_ready: {
        Args: { p_item: string; p_ready: boolean }
        Returns: undefined
      }
      staff_update_order_status: {
        Args: {
          p_order: string
          p_status: Database["public"]["Enums"]["order_status"]
        }
        Returns: undefined
      }
      staff_update_request: {
        Args: {
          p_request: string
          p_status: Database["public"]["Enums"]["request_status"]
        }
        Returns: undefined
      }
      staff_verify_online_payment: {
        Args: { p_bill: string; p_code: string }
        Returns: string
      }
    }
    Enums: {
      bill_status: "open" | "paid"
      order_status:
        | "placed"
        | "accepted"
        | "preparing"
        | "ready"
        | "served"
        | "completed"
        | "cancelled"
      payment_method: "cash" | "card" | "online"
      request_status: "pending" | "acknowledged" | "completed"
      request_type: "waiter" | "water" | "bill"
      session_status: "open" | "closed"
      staff_role: "owner" | "manager" | "cashier" | "kitchen" | "waiter"
      station: "kitchen" | "beverage" | "dessert"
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
      bill_status: ["open", "paid"],
      order_status: [
        "placed",
        "accepted",
        "preparing",
        "ready",
        "served",
        "completed",
        "cancelled",
      ],
      payment_method: ["cash", "card", "online"],
      request_status: ["pending", "acknowledged", "completed"],
      request_type: ["waiter", "water", "bill"],
      session_status: ["open", "closed"],
      staff_role: ["owner", "manager", "cashier", "kitchen", "waiter"],
      station: ["kitchen", "beverage", "dessert"],
    },
  },
} as const
