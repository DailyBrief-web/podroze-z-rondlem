export type Category =
  | 'zabytek'
  | 'widok'
  | 'transport'
  | 'wycieczka'
  | 'jedzenie'
  | 'nocleg'
  | 'plaza'
  | 'inne';

export interface Point {
  id: string;
  time: string;
  title: string;
  category: Category;
  desc?: string;
  lat?: number;
  lng?: number;
  link?: string;
  linkLabel?: string;
  photo?: string;
  done?: boolean;
  rating?: number;
}

export interface Restaurant {
  id: string;
  meal: string; // Obiad, Kolacja, Śniadanie…
  time?: string;
  name: string;
  address?: string;
  desc?: string;
  dishes: string[];
  lat?: number;
  lng?: number;
  reservation?: string;
  link?: string;
  pointId?: string;
  rating?: number;
}

export interface Tour {
  id: string;
  title: string;
  time?: string;
  desc?: string;
  lat?: number | null;
  lng?: number | null;
  link?: string;
  status: 'wykupiona' | 'planowana';
  provider?: string;
  kind?: 'wycieczka' | 'transfer';
}

export interface Stay {
  name: string;
  address?: string;
  lat?: number;
  lng?: number;
}

export interface LinkItem {
  label: string;
  url: string;
}

export interface Day {
  id: string;
  date: string; // YYYY-MM-DD
  city: string;
  title: string;
  intro?: string;
  tips?: string[];
  points: Point[];
  restaurants: Restaurant[];
  tours: Tour[];
  stay?: Stay;
  links?: LinkItem[];
}

export interface Stage {
  id: string;
  kind: 'pobyt' | 'przejazd' | 'wypoczynek';
  label: string;
  from: string;
  to: string;
  base?: string;
}

export interface Photo {
  id: string;
  src: string; // URL, data:, albo "postcard:<motyw>"
  caption?: string;
}

export interface Memories {
  summary?: string;
  journal: { id: string; date: string; text: string }[];
  gallery: Photo[];
}

export type TripStatus = 'planned' | 'archive';

export interface Trip {
  id: string;
  title: string;
  subtitle?: string;
  status: TripStatus;
  country: string;
  category: string;
  start: string;
  end: string;
  cities: string[];
  description?: string;
  note?: string;
  cover?: { theme?: string; src?: string };
  stages: Stage[];
  days: Day[];
  checklist?: { id: string; text: string; done: boolean }[];
  memories?: Memories;
  sample?: boolean;
  /** Wersja danych na serwerze: wyższa niż w kopii lokalnej unieważnia tę kopię. */
  rev?: number;
}

export interface TripsFile {
  version: number;
  trips: Trip[];
}
