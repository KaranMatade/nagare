// Generated from the migrated PostgreSQL catalog by npm run db:types.
export type Json = null | boolean | number | string | Json[] | { [key:string]: Json }
export interface Database { public: { Tables: {
  audit_logs: {
    Row: {
      id: string
      actor_id: string | null
      store_id: string
      action: string
      target_type: string
      target_id: string | null
      metadata: Json
      created_at: string
    }
    Insert: {
      id?: string
      actor_id?: string | null
      store_id: string
      action: string
      target_type: string
      target_id?: string | null
      metadata?: Json
      created_at?: string
    }
    Update: {
      id?: string
      actor_id?: string | null
      store_id?: string
      action?: string
      target_type?: string
      target_id?: string | null
      metadata?: Json
      created_at?: string
    }
    Relationships: []
  }
  consents: {
    Row: {
      id: string
      customer_id: string
      consent_type: string
      policy_version: string
      granted_at: string
      revoked_at: string | null
    }
    Insert: {
      id?: string
      customer_id: string
      consent_type: string
      policy_version: string
      granted_at?: string
      revoked_at?: string | null
    }
    Update: {
      id?: string
      customer_id?: string
      consent_type?: string
      policy_version?: string
      granted_at?: string
      revoked_at?: string | null
    }
    Relationships: []
  }
  enrollment_scans: {
    Row: {
      id: string
      store_id: string
      created_at: string
    }
    Insert: {
      id?: string
      store_id: string
      created_at?: string
    }
    Update: {
      id?: string
      store_id?: string
      created_at?: string
    }
    Relationships: []
  }
  loyalty_cycles: {
    Row: {
      id: string
      membership_id: string
      scheme_version_id: string
      cycle_number: number
      started_at: string
      completed_at: string | null
      status: string
    }
    Insert: {
      id?: string
      membership_id: string
      scheme_version_id: string
      cycle_number: number
      started_at?: string
      completed_at?: string | null
      status?: string
    }
    Update: {
      id?: string
      membership_id?: string
      scheme_version_id?: string
      cycle_number?: number
      started_at?: string
      completed_at?: string | null
      status?: string
    }
    Relationships: []
  }
  member_data_requests: {
    Row: {
      id: string
      membership_id: string
      kind: string
      status: string
      created_at: string
      resolved_at: string | null
      resolved_by: string | null
    }
    Insert: {
      id?: string
      membership_id: string
      kind: string
      status?: string
      created_at?: string
      resolved_at?: string | null
      resolved_by?: string | null
    }
    Update: {
      id?: string
      membership_id?: string
      kind?: string
      status?: string
      created_at?: string
      resolved_at?: string | null
      resolved_by?: string | null
    }
    Relationships: []
  }
  memberships: {
    Row: {
      id: string
      customer_id: string
      scheme_id: string
      membership_code: string
      created_at: string
      status: string
    }
    Insert: {
      id?: string
      customer_id: string
      scheme_id: string
      membership_code?: string
      created_at?: string
      status?: string
    }
    Update: {
      id?: string
      customer_id?: string
      scheme_id?: string
      membership_code?: string
      created_at?: string
      status?: string
    }
    Relationships: []
  }
  notification_outbox: {
    Row: {
      id: string
      notification_id: string
      channel: string
      destination: string
      attempts: number
      available_at: string
      provider_reference: string | null
      status: string
    }
    Insert: {
      id?: string
      notification_id: string
      channel: string
      destination: string
      attempts?: number
      available_at?: string
      provider_reference?: string | null
      status?: string
    }
    Update: {
      id?: string
      notification_id?: string
      channel?: string
      destination?: string
      attempts?: number
      available_at?: string
      provider_reference?: string | null
      status?: string
    }
    Relationships: []
  }
  notifications: {
    Row: {
      id: string
      customer_id: string
      template: string
      channel: string
      status: string
      provider_reference: string | null
      payload: Json
      created_at: string
      sent_at: string | null
      read_at: string | null
      membership_id: string | null
    }
    Insert: {
      id?: string
      customer_id: string
      template: string
      channel?: string
      status?: string
      provider_reference?: string | null
      payload?: Json
      created_at?: string
      sent_at?: string | null
      read_at?: string | null
      membership_id?: string | null
    }
    Update: {
      id?: string
      customer_id?: string
      template?: string
      channel?: string
      status?: string
      provider_reference?: string | null
      payload?: Json
      created_at?: string
      sent_at?: string | null
      read_at?: string | null
      membership_id?: string | null
    }
    Relationships: []
  }
  ops_claim_status: {
    Row: {
      purchase_id: string | null
      store_id: string | null
      invoice_number: string | null
      expires_at: string | null
      status: string | null
    }
    Insert: {
      purchase_id?: string | null
      store_id?: string | null
      invoice_number?: string | null
      expires_at?: string | null
      status?: string | null
    }
    Update: {
      purchase_id?: string | null
      store_id?: string | null
      invoice_number?: string | null
      expires_at?: string | null
      status?: string | null
    }
    Relationships: []
  }
  profiles: {
    Row: {
      id: string
      full_name: string
      phone_e164: string
      preferred_language: string
      status: string
      created_at: string
    }
    Insert: {
      id: string
      full_name: string
      phone_e164: string
      preferred_language?: string
      status?: string
      created_at?: string
    }
    Update: {
      id?: string
      full_name?: string
      phone_e164?: string
      preferred_language?: string
      status?: string
      created_at?: string
    }
    Relationships: []
  }
  purchases: {
    Row: {
      id: string
      store_id: string
      membership_id: string
      invoice_number: string
      cycle_id: string
      eligible_gold_value_paise: number
      making_charges_paise: number
      discount_rate: number
      discount_amount_paise: number
      final_making_charges_paise: number
      milestone_number: number
      scheme_version_id: string
      created_by: string
      created_at: string
      finalized_at: string | null
      status: string
      idempotency_key: string
    }
    Insert: {
      id?: string
      store_id: string
      membership_id: string
      invoice_number: string
      cycle_id: string
      eligible_gold_value_paise: number
      making_charges_paise: number
      discount_rate: number
      discount_amount_paise: number
      final_making_charges_paise: number
      milestone_number: number
      scheme_version_id: string
      created_by: string
      created_at?: string
      finalized_at?: string | null
      status?: string
      idempotency_key: string
    }
    Update: {
      id?: string
      store_id?: string
      membership_id?: string
      invoice_number?: string
      cycle_id?: string
      eligible_gold_value_paise?: number
      making_charges_paise?: number
      discount_rate?: number
      discount_amount_paise?: number
      final_making_charges_paise?: number
      milestone_number?: number
      scheme_version_id?: string
      created_by?: string
      created_at?: string
      finalized_at?: string | null
      status?: string
      idempotency_key?: string
    }
    Relationships: []
  }
  qr_claims: {
    Row: {
      id: string
      token_hash: string
      purchase_id: string
      membership_id: string
      expires_at: string
      status: string
      confirmed_at: string | null
      consumed_at: string | null
    }
    Insert: {
      id?: string
      token_hash: string
      purchase_id: string
      membership_id: string
      expires_at: string
      status?: string
      confirmed_at?: string | null
      consumed_at?: string | null
    }
    Update: {
      id?: string
      token_hash?: string
      purchase_id?: string
      membership_id?: string
      expires_at?: string
      status?: string
      confirmed_at?: string | null
      consumed_at?: string | null
    }
    Relationships: []
  }
  refunds: {
    Row: {
      id: string
      purchase_id: string
      amount_paise: number
      reason: string
      approved_by: string | null
      created_at: string
      outcome: string
      request_key: string | null
      review_note: string | null
      reviewed_by: string | null
      reviewed_at: string | null
    }
    Insert: {
      id?: string
      purchase_id: string
      amount_paise: number
      reason: string
      approved_by?: string | null
      created_at?: string
      outcome?: string
      request_key?: string | null
      review_note?: string | null
      reviewed_by?: string | null
      reviewed_at?: string | null
    }
    Update: {
      id?: string
      purchase_id?: string
      amount_paise?: number
      reason?: string
      approved_by?: string | null
      created_at?: string
      outcome?: string
      request_key?: string | null
      review_note?: string | null
      reviewed_by?: string | null
      reviewed_at?: string | null
    }
    Relationships: []
  }
  scheme_versions: {
    Row: {
      id: string
      scheme_id: string
      minimum_gold_value_paise: number
      milestone_rates: number[]
      expiry_days: number | null
      restart_enabled: boolean
      eligible_definition: string
      approved_by: string | null
      effective_at: string
    }
    Insert: {
      id?: string
      scheme_id: string
      minimum_gold_value_paise: number
      milestone_rates: number[]
      expiry_days?: number | null
      restart_enabled?: boolean
      eligible_definition: string
      approved_by?: string | null
      effective_at?: string
    }
    Update: {
      id?: string
      scheme_id?: string
      minimum_gold_value_paise?: number
      milestone_rates?: number[]
      expiry_days?: number | null
      restart_enabled?: boolean
      eligible_definition?: string
      approved_by?: string | null
      effective_at?: string
    }
    Relationships: []
  }
  schemes: {
    Row: {
      id: string
      store_id: string
      name: string
      active: boolean
    }
    Insert: {
      id?: string
      store_id: string
      name: string
      active?: boolean
    }
    Update: {
      id?: string
      store_id?: string
      name?: string
      active?: boolean
    }
    Relationships: []
  }
  staff_memberships: {
    Row: {
      user_id: string
      store_id: string
      role: string
      status: string
    }
    Insert: {
      user_id: string
      store_id: string
      role: string
      status?: string
    }
    Update: {
      user_id?: string
      store_id?: string
      role?: string
      status?: string
    }
    Relationships: []
  }
  stamp_events: {
    Row: {
      id: string
      cycle_id: string
      purchase_id: string
      milestone_number: number
      event_type: string
      related_event_id: string | null
      created_by: string
      created_at: string
    }
    Insert: {
      id?: string
      cycle_id: string
      purchase_id: string
      milestone_number: number
      event_type: string
      related_event_id?: string | null
      created_by: string
      created_at?: string
    }
    Update: {
      id?: string
      cycle_id?: string
      purchase_id?: string
      milestone_number?: number
      event_type?: string
      related_event_id?: string | null
      created_by?: string
      created_at?: string
    }
    Relationships: []
  }
  store_media: {
    Row: {
      id: string
      store_id: string
      slot: string
      title_en: string
      title_mr: string
      alt_en: string
      alt_mr: string
      caption_en: string
      caption_mr: string
      desktop_path: string
      mobile_path: string
      desktop_width: number
      desktop_height: number
      mobile_width: number
      mobile_height: number
      sort_order: number
      active: boolean
      created_at: string
    }
    Insert: {
      id?: string
      store_id: string
      slot: string
      title_en: string
      title_mr: string
      alt_en: string
      alt_mr: string
      caption_en?: string
      caption_mr?: string
      desktop_path: string
      mobile_path: string
      desktop_width: number
      desktop_height: number
      mobile_width: number
      mobile_height: number
      sort_order?: number
      active?: boolean
      created_at?: string
    }
    Update: {
      id?: string
      store_id?: string
      slot?: string
      title_en?: string
      title_mr?: string
      alt_en?: string
      alt_mr?: string
      caption_en?: string
      caption_mr?: string
      desktop_path?: string
      mobile_path?: string
      desktop_width?: number
      desktop_height?: number
      mobile_width?: number
      mobile_height?: number
      sort_order?: number
      active?: boolean
      created_at?: string
    }
    Relationships: []
  }
  stores: {
    Row: {
      id: string
      name: string
      slug: string
      verified_contact_details: Json
      status: string
      claim_ttl_minutes: number
      require_owner_mfa: boolean
    }
    Insert: {
      id?: string
      name: string
      slug: string
      verified_contact_details?: Json
      status?: string
      claim_ttl_minutes?: number
      require_owner_mfa?: boolean
    }
    Update: {
      id?: string
      name?: string
      slug?: string
      verified_contact_details?: Json
      status?: string
      claim_ttl_minutes?: number
      require_owner_mfa?: boolean
    }
    Relationships: []
  }
}; Functions: {
  calculate_reward: { Args: {p_gold:number; p_making:number; p_count:number; p_min:number; p_rates:number[]}; Returns: unknown[] }
  can_read_member: { Args: {p_member:string}; Returns: boolean }
  cancel_purchase: { Args: {p_purchase:string}; Returns: undefined }
  confirm_claim: { Args: {p_token:string}; Returns: Json }
  enroll_member: { Args: {p_slug:string; p_name:string; p_marketing:boolean; p_lang:string}; Returns: string }
  enroll_member_with_phone: { Args: {p_slug:string; p_name:string; p_phone:string; p_marketing:boolean; p_lang:string}; Returns: string }
  finalize_purchase: { Args: {p_purchase:string}; Returns: Json }
  is_operator: { Args: {p_store:string; owner_only?:boolean}; Returns: boolean }
  member_store: { Args: {p_member:string}; Returns: string }
  member_wallet: { Args: {p_member:string; p_cycle?:number}; Returns: Json }
  notify_member: { Args: {p_customer:string; p_template:string; p_payload:Json}; Returns: undefined }
  ops_claim_link: { Args: {p_store:string; p_purchase:string}; Returns: string }
  ops_edit_member: { Args: {p_store:string; p_member:string; p_name:string; p_status:string}; Returns: undefined }
  ops_invoice_export: { Args: {p_store:string; p_query:string; p_status:string; p_from:string; p_to:string}; Returns: Json }
  ops_invoice_export_batch: { Args: {p_store:string; p_query?:string; p_status?:string; p_from?:string; p_to?:string; p_cursor_created?:string; p_cursor_id?:string; p_limit?:number}; Returns: unknown[] }
  ops_member_export: { Args: {p_store:string; p_member:string}; Returns: Json }
  ops_members: { Args: {p_store:string; p_query?:string; p_status?:string; p_progress?:number; p_page?:number; p_member?:string}; Returns: unknown[] }
  ops_report: { Args: {p_store:string; p_from:string; p_to:string}; Returns: Json }
  ops_review_refund: { Args: {p_store:string; p_refund:string; p_note:string}; Returns: undefined }
  ops_set_scheme: { Args: {p_store:string; p_min:number; p_rates:number[]; p_days:number; p_restart:boolean; p_active:boolean; p_definition:string}; Returns: undefined }
  ops_set_staff: { Args: {p_store:string; p_user:string; p_status:string}; Returns: undefined }
  ops_set_store: { Args: {p_store:string; p_contact:Json; p_ttl:number}; Returns: undefined }
  owns_member: { Args: {p_member:string}; Returns: boolean }
  prepare_purchase: { Args: {p_store:string; p_member:string; p_invoice:string; p_gold:number; p_making:number; p_key:string}; Returns: Json }
  preview_claim: { Args: {p_token:string}; Returns: Json }
  public_scheme: { Args: {p_slug:string}; Returns: Json }
  read_member_notices: { Args: {p_ids:string[]}; Returns: undefined }
  record_auth_diagnostic: { Args: {p_slug:string; p_kind:string; p_code:string; p_detail:string}; Returns: undefined }
  refund_purchase: { Args: {p_store:string; p_purchase:string; p_amount:number; p_reason:string; p_key:string}; Returns: Json }
  request_member_data: { Args: {p_member:string; p_kind:string}; Returns: undefined }
  resolve_member_request: { Args: {p_id:string; p_store:string}; Returns: undefined }
  set_member_language: { Args: {p_language:string}; Returns: undefined }
  store_audit: { Args: {p_store:string; p_action:string; p_type:string; p_id:string; p_meta?:Json}; Returns: undefined }
  take_delivery: { Args: {p_channels:string[]}; Returns: Json }
  take_limit: { Args: {p_key:string; p_count:number; p_seconds:number}; Returns: boolean }
  update_member_settings: { Args: {p_member:string; p_name:string; p_language:string; p_channels:string[]}; Returns: undefined }
}; Views: Record<never,never>; Enums: Record<never,never>; CompositeTypes: Record<never,never> } }
