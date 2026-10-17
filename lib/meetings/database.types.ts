export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Insert = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Row>;
  Relationships: [];
};

export type ParticipantRow = {
  id: string;
  meeting_id: string;
  display_name: string;
  organizer: boolean;
  invite_token_hash: string;
  status: "invited" | "responded";
  approximate_latitude: number | null;
  approximate_longitude: number | null;
  exact_latitude: number | null;
  exact_longitude: number | null;
  user_id: string | null;
  transport_mode: string | null;
  preferences: Json;
  responded_at: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      meetings: Table<{
        id: string;
        title: string;
        purpose: string;
        custom_purpose: string | null;
        starts_at: string;
        ends_at: string;
        availability_starts_at: string;
        availability_ends_at: string;
        duration_minutes: number;
        transport_mode: string;
        max_travel_minutes: number | null;
        preferences: Json;
        status: string;
        organizer_token_hash: string;
        owner_user_id: string | null;
        final_candidate_id: string | null;
        created_at: string;
        updated_at: string;
      }>;
      meeting_participants: Table<ParticipantRow>;
      account_profiles: Table<{
        user_id: string;
        username: string;
        starting_latitude: number;
        starting_longitude: number;
        created_at: string;
        updated_at: string;
      }>;
      friendships: Table<{
        user_low: string;
        user_high: string;
        requested_by: string;
        status: "pending" | "accepted";
        created_at: string;
        updated_at: string;
      }>;
      meeting_candidates: Table<{
        id: string;
        meeting_id: string;
        venue_osm_type: string;
        venue_osm_id: number;
        venue: Json;
        rank: number;
        fairness_score: number;
        average_travel_minutes: number;
        longest_travel_minutes: number;
        travel_by_member: Json;
        scheduled_starts_at: string;
        created_at: string;
      }>;
      meeting_availability: Table<{
        meeting_id: string;
        participant_id: string;
        slot_starts_at: string;
        created_at: string;
      }>;
      meeting_votes: Table<{
        meeting_id: string;
        participant_id: string;
        candidate_id: string;
        created_at: string;
      }>;
    };
    Views: Record<string, never>;
    Functions: {
      create_meeting_with_participants: {
        Args: { p_meeting: Json; p_participants: Json };
        Returns: string;
      };
      edit_meeting: {
        Args: { p_meeting_id: string; p_meeting: Json; p_participants: Json };
        Returns: undefined;
      };
      reopen_finalized_meeting: {
        Args: { p_meeting_id: string };
        Returns: undefined;
      };
      transfer_meeting_host: {
        Args: {
          p_meeting_id: string;
          p_current_owner_user_id: string;
          p_new_host_participant_id: string;
        };
        Returns: undefined;
      };
      withdraw_from_meeting: {
        Args: { p_meeting_id: string; p_user_id: string };
        Returns: string;
      };
      delete_meeting_as_host: {
        Args: { p_meeting_id: string; p_owner_user_id: string };
        Returns: undefined;
      };
      nearby_osm_venues: {
        Args: {
          p_center_latitude: number;
          p_center_longitude: number;
          p_min_latitude: number;
          p_max_latitude: number;
          p_min_longitude: number;
          p_max_longitude: number;
          p_limit: number;
        };
        Returns: Json[];
      };
      osm_map_features: {
        Args: {
          p_min_longitude: number;
          p_min_latitude: number;
          p_max_longitude: number;
          p_max_latitude: number;
          p_limit?: number;
        };
        Returns: Json;
      };
      replace_meeting_candidates: {
        Args: { p_meeting_id: string; p_candidates: Json };
        Returns: undefined;
      };
      add_meeting_participants: {
        Args: { p_meeting_id: string; p_participants: Json };
        Returns: undefined;
      };
      submit_meeting_response: {
        Args: {
          p_meeting_id: string;
          p_participant_id: string;
          p_exact_latitude: number;
          p_exact_longitude: number;
          p_approximate_latitude: number;
          p_approximate_longitude: number;
          p_transport_mode: string;
          p_preferences: Json;
          p_availability: string[];
        };
        Returns: Array<
          Pick<
            ParticipantRow,
            | "id"
            | "display_name"
            | "status"
            | "transport_mode"
            | "preferences"
            | "responded_at"
          >
        >;
      };
      cast_meeting_vote: {
        Args: {
          p_meeting_id: string;
          p_participant_id: string;
          p_candidate_id: string;
        };
        Returns: undefined;
      };
      finalize_meeting: {
        Args: { p_meeting_id: string; p_candidate_id: string };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
