export type WhatsAppConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export type MessageRole = 'user' | 'model';

export type LeadStatus = 'nouveau' | 'qualifie' | 'commande' | 'sav' | 'perdu';

export const LEAD_STATUSES: LeadStatus[] = ['nouveau', 'qualifie', 'commande', 'sav', 'perdu'];

export function isLeadStatus(value: unknown): value is LeadStatus {
  return typeof value === 'string' && (LEAD_STATUSES as string[]).includes(value);
}

export interface User {
  id: number;
  email: string;
  created_at: string;
}

/** Ligne complète de la table tenants — usage serveur uniquement (contient le jeton chiffré). */
export interface Tenant {
  id: number;
  user_id: number;
  business_name: string;
  whatsapp_phone_number_id: string | null;
  whatsapp_waba_id: string | null;
  whatsapp_access_token: string | null;
  evolution_instance_name: string | null;
  evolution_instance_token: string | null;
  whatsapp_status: WhatsAppConnectionStatus;
  whatsapp_number: string | null;
  system_prompt: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** Représentation sûre envoyée au frontend : jamais de jeton d'accès. */
export interface PublicTenant {
  id: number;
  business_name: string;
  system_prompt: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  whatsapp: {
    connected: boolean;
    status: WhatsAppConnectionStatus;
    number: string | null;
    instance_name: string | null;
    instance_token_masked: string | null;
    has_access_token: boolean;
    phone_number_id: string | null;
    phone_number_id_masked: string | null;
    waba_id: string | null;
    waba_id_masked: string | null;
  };
}

export interface PublicUser {
  id: number;
  email: string;
  created_at: string;
}

export interface HistoryMessage {
  id: number;
  role: MessageRole;
  content: string;
  created_at: string;
}

export interface ConversationSummary {
  customer_phone: string;
  last_message: string;
  last_role: MessageRole;
  last_at: string;
  message_count: number;
  lead_status: LeadStatus;
  lead_note: string | null;
}

export interface TenantStats {
  conversations: number;
  messages: number;
}

export interface DashboardData {
  user: PublicUser;
  tenant: PublicTenant;
  stats: TenantStats;
}
