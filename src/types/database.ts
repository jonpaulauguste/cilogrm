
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
            "body_stats": {
                  Row: {
                    "activity": Database["public"]['Enums']["activity_level"],"birth_year": number,"goal": Database["public"]['Enums']["weight_goal"],"height_cm": number,"sex": Database["public"]['Enums']["sex_for_formula"],"updated_at": string,"user_id": string,"weight_kg": number
                  }
                  ComputedFields: never
                  Insert: {
                    "activity": Database["public"]['Enums']["activity_level"],"birth_year": number,"goal": Database["public"]['Enums']["weight_goal"],"height_cm": number,"sex": Database["public"]['Enums']["sex_for_formula"],"updated_at"?: string,"user_id"?: string,"weight_kg": number
                  }
                  Update: {
                    "activity"?: Database["public"]['Enums']["activity_level"],"birth_year"?: number,"goal"?: Database["public"]['Enums']["weight_goal"],"height_cm"?: number,"sex"?: Database["public"]['Enums']["sex_for_formula"],"updated_at"?: string,"user_id"?: string,"weight_kg"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "body_stats_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"custom_foods": {
                  Row: {
                    "brand": string | null,"carbs_100": number,"created_at": string,"fat_100": number,"id": string,"kcal_100": number,"name": string,"protein_100": number,"serving_g": number | null,"serving_label": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand"?: string | null,"carbs_100": number,"created_at"?: string,"fat_100": number,"id"?: string,"kcal_100": number,"name": string,"protein_100": number,"serving_g"?: number | null,"serving_label"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "brand"?: string | null,"carbs_100"?: number,"created_at"?: string,"fat_100"?: number,"id"?: string,"kcal_100"?: number,"name"?: string,"protein_100"?: number,"serving_g"?: number | null,"serving_label"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "custom_foods_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"exercises": {
                  Row: {
                    "created_at": string,"id": string,"kind": Database["public"]['Enums']["exercise_kind"],"muscle_group": string,"name": string,"owner_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["exercise_kind"],"muscle_group"?: string,"name": string,"owner_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: Database["public"]['Enums']["exercise_kind"],"muscle_group"?: string,"name"?: string,"owner_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "exercises_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"follows": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"followee_id": string,"follower_id": string,"status": Database["public"]['Enums']["follow_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"followee_id": string,"follower_id": string,"status"?: Database["public"]['Enums']["follow_status"]
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"followee_id"?: string,"follower_id"?: string,"status"?: Database["public"]['Enums']["follow_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "follows_followee_id_fkey"
      columns: ["followee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follows_follower_id_fkey"
      columns: ["follower_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"food_logs": {
                  Row: {
                    "brand": string | null,"carbs_100": number,"carbs_g": number | null,"created_at": string,"custom_food_id": string | null,"external_id": string | null,"fat_100": number,"fat_g": number | null,"id": string,"kcal": number | null,"kcal_100": number,"logged_on": string,"meal": Database["public"]['Enums']["meal"],"name": string,"protein_100": number,"protein_g": number | null,"quantity_g": number,"serving_g": number | null,"serving_label": string | null,"source": Database["public"]['Enums']["food_source"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand"?: string | null,"carbs_100": number,"carbs_g"?: never,"created_at"?: string,"custom_food_id"?: string | null,"external_id"?: string | null,"fat_100": number,"fat_g"?: never,"id"?: string,"kcal"?: never,"kcal_100": number,"logged_on": string,"meal": Database["public"]['Enums']["meal"],"name": string,"protein_100": number,"protein_g"?: never,"quantity_g": number,"serving_g"?: number | null,"serving_label"?: string | null,"source": Database["public"]['Enums']["food_source"],"user_id"?: string
                  }
                  Update: {
                    "brand"?: string | null,"carbs_100"?: number,"carbs_g"?: never,"created_at"?: string,"custom_food_id"?: string | null,"external_id"?: string | null,"fat_100"?: number,"fat_g"?: never,"id"?: string,"kcal"?: never,"kcal_100"?: number,"logged_on"?: string,"meal"?: Database["public"]['Enums']["meal"],"name"?: string,"protein_100"?: number,"protein_g"?: never,"quantity_g"?: number,"serving_g"?: number | null,"serving_label"?: string | null,"source"?: Database["public"]['Enums']["food_source"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "food_logs_custom_food_id_fkey"
      columns: ["custom_food_id"]
isOneToOne: false
      referencedRelation: "custom_foods"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "food_logs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invites": {
                  Row: {
                    "code_hash": string,"created_at": string,"created_by": string | null,"expires_at": string,"id": string,"max_uses": number,"revoked_at": string | null,"uses": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code_hash": string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"max_uses"?: number,"revoked_at"?: string | null,"uses"?: number
                  }
                  Update: {
                    "code_hash"?: string,"created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"max_uses"?: number,"revoked_at"?: string | null,"uses"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "activity_seen_at": string,"ai_meals_enabled_at": string | null,"avatar_path": string | null,"carbs_target_g": number | null,"created_at": string,"display_name": string | null,"fat_target_g": number | null,"id": string,"invited_by": string | null,"kcal_target": number | null,"protein_target_g": number | null,"rest_seconds": number,"timezone": string,"unit_pref": Database["public"]['Enums']["weight_unit"],"updated_at": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_seen_at"?: string,"ai_meals_enabled_at"?: string | null,"avatar_path"?: string | null,"carbs_target_g"?: number | null,"created_at"?: string,"display_name"?: string | null,"fat_target_g"?: number | null,"id": string,"invited_by"?: string | null,"kcal_target"?: number | null,"protein_target_g"?: number | null,"rest_seconds"?: number,"timezone"?: string,"unit_pref"?: Database["public"]['Enums']["weight_unit"],"updated_at"?: string,"username": string
                  }
                  Update: {
                    "activity_seen_at"?: string,"ai_meals_enabled_at"?: string | null,"avatar_path"?: string | null,"carbs_target_g"?: number | null,"created_at"?: string,"display_name"?: string | null,"fat_target_g"?: number | null,"id"?: string,"invited_by"?: string | null,"kcal_target"?: number | null,"protein_target_g"?: number | null,"rest_seconds"?: number,"timezone"?: string,"unit_pref"?: Database["public"]['Enums']["weight_unit"],"updated_at"?: string,"username"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "action": string,"count": number,"user_id": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"count"?: number,"user_id": string,"window_start": string
                  }
                  Update: {
                    "action"?: string,"count"?: number,"user_id"?: string,"window_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rate_limits_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"routine_exercises": {
                  Row: {
                    "exercise_id": string,"id": string,"position": number,"routine_id": string,"target_reps": number,"target_sets": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "exercise_id": string,"id"?: string,"position": number,"routine_id": string,"target_reps"?: number,"target_sets"?: number,"user_id": string
                  }
                  Update: {
                    "exercise_id"?: string,"id"?: string,"position"?: number,"routine_id"?: string,"target_reps"?: number,"target_sets"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "routine_exercises_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "routine_exercises_routine_id_user_id_fkey"
      columns: ["routine_id","user_id"]
isOneToOne: false
      referencedRelation: "routines"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"routines": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "routines_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"workout_comments": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"user_id": string,"workout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"user_id"?: string,"workout_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"user_id"?: string,"workout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_comments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workout_comments_workout_id_fkey"
      columns: ["workout_id"]
isOneToOne: false
      referencedRelation: "workouts"
      referencedColumns: ["id"]
    }
                  ]
                },"workout_exercise_stats": {
                  Row: {
                    "best_reps": number | null,"best_weight_kg": number | null,"ended_at": string,"est_1rm_kg": number | null,"exercise_id": string,"exercise_position": number,"is_pr": boolean,"max_reps": number | null,"sets": number,"user_id": string,"volume_kg": number,"workout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "best_reps"?: number | null,"best_weight_kg"?: number | null,"ended_at": string,"est_1rm_kg"?: number | null,"exercise_id": string,"exercise_position": number,"is_pr"?: boolean,"max_reps"?: number | null,"sets": number,"user_id": string,"volume_kg": number,"workout_id": string
                  }
                  Update: {
                    "best_reps"?: number | null,"best_weight_kg"?: number | null,"ended_at"?: string,"est_1rm_kg"?: number | null,"exercise_id"?: string,"exercise_position"?: number,"is_pr"?: boolean,"max_reps"?: number | null,"sets"?: number,"user_id"?: string,"volume_kg"?: number,"workout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_exercise_stats_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workout_exercise_stats_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workout_exercise_stats_workout_id_fkey"
      columns: ["workout_id"]
isOneToOne: false
      referencedRelation: "workouts"
      referencedColumns: ["id"]
    }
                  ]
                },"workout_likes": {
                  Row: {
                    "created_at": string,"user_id": string,"workout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string,"workout_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string,"workout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_likes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workout_likes_workout_id_fkey"
      columns: ["workout_id"]
isOneToOne: false
      referencedRelation: "workouts"
      referencedColumns: ["id"]
    }
                  ]
                },"workout_sets": {
                  Row: {
                    "completed_at": string | null,"exercise_id": string,"exercise_position": number,"id": string,"reps": number | null,"rpe": number | null,"set_number": number,"user_id": string,"weight_kg": number | null,"workout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string | null,"exercise_id": string,"exercise_position": number,"id"?: string,"reps"?: number | null,"rpe"?: number | null,"set_number": number,"user_id": string,"weight_kg"?: number | null,"workout_id": string
                  }
                  Update: {
                    "completed_at"?: string | null,"exercise_id"?: string,"exercise_position"?: number,"id"?: string,"reps"?: number | null,"rpe"?: number | null,"set_number"?: number,"user_id"?: string,"weight_kg"?: number | null,"workout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workout_sets_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workout_sets_workout_id_user_id_fkey"
      columns: ["workout_id","user_id"]
isOneToOne: false
      referencedRelation: "workouts"
      referencedColumns: ["id","user_id"]
    }
                  ]
                },"workouts": {
                  Row: {
                    "ended_at": string | null,"id": string,"name": string,"notes": string | null,"photo_path": string | null,"routine_id": string | null,"started_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ended_at"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"photo_path"?: string | null,"routine_id"?: string | null,"started_at"?: string,"user_id": string
                  }
                  Update: {
                    "ended_at"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"photo_path"?: string | null,"routine_id"?: string | null,"started_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workouts_routine_id_fkey"
      columns: ["routine_id"]
isOneToOne: false
      referencedRelation: "routines"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workouts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "activity":
{ Args: { "p_before"?: string,"p_before_key"?: string }; Returns: {
              "actor_id": string,"at": string,"avatar_path": string,"detail": string,"display_name": string,"kind": string,"username": string,"workout_id": string,"workout_name": string
            }[]
                           },
"activity_by_day":
{ Args: { "p_from": string,"p_to": string }; Returns: {
              "day": string,"sets": number
            }[]
                           },
"claim_ai_meal":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"comments_for":
{ Args: { "p_workout_id": string }; Returns: {
              "author_id": string,"avatar_path": string,"body": string,"can_delete": boolean,"created_at": string,"display_name": string,"id": string,"username": string
            }[]
                           },
"copy_food_day":
{ Args: { "p_from": string,"p_to": string }; Returns: number
                           },
"create_invite":
{ Args: { "p_max_uses"?: number }; Returns: string
                           },
"current_streak":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"delete_account":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"exercise_progress":
{ Args: { "p_exercise_id": string }; Returns: {
              "best_reps": number,"best_weight_kg": number,"day": string,"est_1rm_kg": number,"max_reps": number,"sets": number,"volume_kg": number,"workout_id": string
            }[]
                           },
"feed":
{ Args: { "p_author"?: string,"p_before"?: string,"p_before_id"?: string,"p_limit"?: number }; Returns: {
              "author_id": string,"avatar_path": string,"comment_count": number,"display_name": string,"ended_at": string,"exercises": Json,"like_count": number,"liked_by_me": boolean,"name": string,"photo_path": string,"set_count": number,"started_at": string,"username": string,"volume_kg": number,"workout_id": string
            }[]
                           },
"finish_workout":
{ Args: { "p_workout_id": string }; Returns: undefined
                           },
"follow_list":
{ Args: { "p_kind": string,"p_query"?: string,"p_username": string }; Returns: {
              "avatar_path": string,"display_name": string,"follow_status": string,"follows_me": boolean,"id": string,"username": string
            }[]
                           },
"logged_exercises":
{ Args: Record<PropertyKey, never>; Returns: {
              "best_weight_kg": number,"exercise_id": string,"kind": Database["public"]['Enums']["exercise_kind"],"last_at": string,"max_reps": number,"name": string,"workouts": number
            }[]
                           },
"mark_activity_seen":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"member_profile":
{ Args: { "p_username": string }; Returns: {
              "avatar_path": string,"can_view": boolean,"display_name": string,"follow_status": string,"followers": number,"following": number,"follows_me": boolean,"id": string,"username": string,"workouts": number
            }[]
                           },
"previous_sets":
{ Args: { "p_exercise_ids": (string)[] }; Returns: {
              "exercise_id": string,"reps": number,"set_number": number,"weight_kg": number
            }[]
                           },
"recent_foods":
{ Args: { "p_limit"?: number }; Returns: {
              "brand": string,"carbs_100": number,"custom_food_id": string,"external_id": string,"fat_100": number,"kcal_100": number,"last_logged": string,"last_quantity_g": number,"name": string,"protein_100": number,"serving_g": number,"serving_label": string,"source": Database["public"]['Enums']["food_source"],"times": number
            }[]
                           },
"redeem_invite":
{ Args: { "p_code": string,"p_display_name"?: string,"p_timezone"?: string,"p_username": string }; Returns: undefined
                           },
"save_routine":
{ Args: { "p_id"?: string,"p_items": Json,"p_name": string }; Returns: string
                           },
"save_sets":
{ Args: { "p_deleted"?: (string)[],"p_sets": Json,"p_workout": string }; Returns: undefined
                           },
"search_members":
{ Args: { "p_query": string }; Returns: {
              "avatar_path": string,"display_name": string,"follow_status": string,"follows_me": boolean,"id": string,"username": string
            }[]
                           },
"set_ai_meals":
{ Args: { "p_enabled": boolean }; Returns: undefined
                           },
"start_empty_workout":
{ Args: { "p_name"?: string }; Returns: string
                           },
"start_workout":
{ Args: { "p_routine_id": string }; Returns: string
                           },
"take_rate_limit":
{ Args: { "p_action": string }; Returns: number
                           },
"unseen_activity_count":
{ Args: Record<PropertyKey, never>; Returns: number
                           }
          }
          Enums: {
            "activity_level": "sedentary"|"light"|"moderate"|"very"|"extra","exercise_kind": "weight_reps"|"bodyweight_reps","follow_status": "pending"|"accepted","food_source": "usda"|"off"|"custom"|"ai","meal": "breakfast"|"lunch"|"dinner"|"snack","sex_for_formula": "male"|"female"|"unspecified","weight_goal": "cut"|"maintain"|"bulk","weight_unit": "kg"|"lb"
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
            "activity_level": ["sedentary", "light", "moderate", "very", "extra"],"exercise_kind": ["weight_reps", "bodyweight_reps"],"follow_status": ["pending", "accepted"],"food_source": ["usda", "off", "custom", "ai"],"meal": ["breakfast", "lunch", "dinner", "snack"],"sex_for_formula": ["male", "female", "unspecified"],"weight_goal": ["cut", "maintain", "bulk"],"weight_unit": ["kg", "lb"]
          }
        }
} as const
