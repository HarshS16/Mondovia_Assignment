import type { RequestLanguage, RequestStatus, ServiceType } from "./requests";

export type ServiceRequest = {
  id: string;
  reference_code: string;
  customer_name: string;
  phone: string;
  service_type: ServiceType;
  city_area: string;
  preferred_date: string;
  language: RequestLanguage;
  notes: string | null;
  status: RequestStatus;
  assigned_provider_id: string | null;
  otp_verified_at: string | null;
  otp_verified_by: string | null;
  created_at: string;
  updated_at: string;
};

export type Provider = {
  id: string;
  name: string;
  phone: string | null;
  service_areas: string[];
  languages: RequestLanguage[];
  is_active: boolean;
  created_at: string;
};

export type ProviderAssignment = {
  id: string;
  request_id: string;
  provider_id: string;
  assigned_by: string | null;
  assigned_at: string;
  ended_at: string | null;
  created_at: string;
};

export type AuditEvent = {
  id: string;
  request_id: string;
  event_type: "status_changed" | "provider_assigned" | "provider_unassigned" | "otp_verified";
  from_status: RequestStatus | null;
  to_status: RequestStatus | null;
  from_provider_id: string | null;
  to_provider_id: string | null;
  actor_id: string | null;
  note: string | null;
  created_at: string;
};

export type StaffProfile = {
  user_id: string;
  email: string;
  role: "staff" | "admin";
  is_active: boolean;
  created_at: string;
};
