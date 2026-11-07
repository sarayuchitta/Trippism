export interface Place {
  name: string;
  image: string;
  history: string;
  bestTime: string;
  fee: string;
  timings?: string;
  timing?: string;
  BestTime?: string;
  tips: string;
}

export interface Food {
  name: string;
  image: string;
  desc: string;
}

export interface DistrictInfo {
  festivals: string;
  culture: string;
  shopping: string;
  season: string;
}

export interface District {
  id: string;
  name: string;
  category: string;
  tag: string;
  image: string;
  heroImage: string;
  tagline: string;
  description: string;
  intro: string;
  places: Place[];
  foods: Food[];
  info: DistrictInfo;
}

export interface UserProfile {
  name: string;
  email?: string;
  phone?: string;
  phone_number?: string;
  username?: string;
  avatar?: string;
  joinedDate?: string;
}

export type AuthMode = 'login' | 'signup' | 'forgot';
