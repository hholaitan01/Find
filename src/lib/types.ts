export type AccountRole = 'seeker' | 'provider' | 'both';
export type JobStatus = 'draft' | 'pending' | 'accepted' | 'declined' | 'completed' | 'cancelled';

export type Profile = {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  role: AccountRole;
  location: string;
  notifications_enabled: boolean;
  lat?: number | null;
  lng?: number | null;
  sms_backup?: boolean;
  whatsapp_backup?: boolean;
};

export type Category = { slug: string; name: string; group_name: string; icon: string; sort: number };

export type BackgroundEntry = { year: string; title: string; body: string };

export type Provider = {
  id: string;
  owner_id: string | null;
  slug: string;
  business_name: string;
  category_slug: string;
  tagline: string;
  about: string;
  languages: string;
  years_experience: number;
  jobs_done: number;
  starting_price: number;
  rating: number;
  review_count: number;
  location: string;
  lat: number | null;
  lng: number | null;
  distance_m: number;
  available_now: boolean;
  takes_urgent: boolean;
  availability_note: string;
  reply_minutes: number;
  verified: boolean;
  id_verified?: boolean;
  trade_verified?: boolean;
  verified_at?: string | null;
  phone: string;
  background: BackgroundEntry[];
  service_area: string;
  work_mode: string;
  working_hours: string;
  next_available: string;
  pricing_kind: string;
  call_out_fee: string;
  on_break: boolean;
  availability?: { days: number[]; start: number; end: number; slot: number } | null;
  profile_views: number;
  published: boolean;
  categories?: Pick<Category, 'name' | 'group_name'> | null;
  provider_photos?: ProviderPhoto[];
};

export type ProviderPhoto = { id: string; provider_id: string; image: string; title: string; caption: string; sort: number; before_image?: string | null };

export type Conversation = {
  id: string;
  seeker_id: string;
  provider_id: string;
  last_message_at: string;
  providers?: Pick<Provider, 'id' | 'slug' | 'business_name' | 'reply_minutes' | 'owner_id' | 'starting_price'> | null;
  profiles?: Pick<Profile, 'full_name'> | null;
  messages?: Message[];
};

export type Message = {
  id: string;
  conversation_id: string;
  from_provider: boolean;
  body: string;
  attachment_path: string | null;
  attachment_kind: 'photo' | 'document' | null;
  attachment_name: string | null;
  read_at: string | null;
  created_at: string;
};

export type Job = {
  id: string;
  seeker_id: string;
  provider_id: string;
  description: string;
  price: number | null;
  scheduled_for: string | null;
  proposed_time: string | null;
  proposed_by: string | null;
  location: string | null;
  scheduled_at?: string | null;
  progress?: 'on_the_way' | 'arrived' | 'started' | null;
  eta_minutes?: number | null;
  progress_at?: string | null;
  status: JobStatus;
  created_at: string;
  updated_at: string;
  providers?: Pick<Provider, 'id' | 'slug' | 'business_name' | 'category_slug' | 'owner_id'> | null;
  profiles?: Pick<Profile, 'full_name'> | null;
};

export type JobAttachment = { id: string; job_id: string; path: string; kind: 'photo' | 'document'; name: string; size_bytes: number | null; stage?: 'before' | 'after' | 'other' };

export type Review = {
  id: string;
  provider_id: string;
  author_id: string | null;
  author_name: string;
  job_id: string | null;
  rating: number;
  body: string;
  provider_reply: string | null;
  created_at: string;
};

export type Notification = { id: string; title: string; body: string; link: string | null; read_at: string | null; created_at: string };
