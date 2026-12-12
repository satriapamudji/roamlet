export type CurrencyCode = 'USD' | 'JPY' | 'EUR' | 'GBP' | 'SGD';

export interface TripMember {
  tripId: string;
  telegramUserId: number;
  displayName: string;
  username: string;
  role: 'organizer' | 'member';
  arrivalAt: string;
  departureAt: string;
  flightRef: string | null;
  dietaryTags: string[];
  botWriteAccess: boolean;
}

export type StopCategory = 'sight' | 'food' | 'transit' | 'lodging' | 'activity';

export interface ItineraryStop {
  id: string;
  tripId: string;
  dayNumber: number;
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  title: string;
  neighborhood: string;
  category: StopCategory;
  poiId: string | null;
  lat: number | null;
  lng: number | null;
  notes: string;
  createdByUserId: number;
  createdAt: string;
}

export interface ExpenseSplit {
  telegramUserId: number;
  amountMinor: number;
}

export interface ExpenseRecord {
  id: string;
  tripId: string;
  title: string;
  category: string;
  currency: CurrencyCode;
  amountMinor: number;
  /** Snapshot FX rate converting 1 unit of expense currency to trip base currency */
  fxRateToBase: number;
  baseAmountMinor: number;
  paidByUserId: number;
  splits: ExpenseSplit[];
  createdAt: string;
}

export interface MemberBalance {
  telegramUserId: number;
  displayName: string;
  paidBaseMinor: number;
  owedBaseMinor: number;
  netBaseMinor: number; // positive = owed money, negative = owes money
}

export interface TripSummary {
  id: string;
  title: string;
  cityId: string;
  cityName: string;
  country: string;
  startDate: string;
  endDate: string;
  dayCount: number;
  baseCurrency: CurrencyCode;
  memberCount: number;
  stopCount: number;
  expenseCount: number;
}

export interface TripDetail extends TripSummary {
  members: TripMember[];
  stops: ItineraryStop[];
  expenses: ExpenseRecord[];
  balances: MemberBalance[];
}

export interface OfflinePoi {
  id: string;
  cityId: string;
  name: string;
  neighborhood: string;
  category: StopCategory;
  lat: number;
  lng: number;
  openHour: string;
  closeHour: string;
  typicalDurationMin: number;
  estimatedCostMinor: number;
  currency: CurrencyCode;
  notes: string;
}

export interface CityPack {
  id: string;
  name: string;
  country: string;
  defaultCurrency: CurrencyCode;
  center: { lat: number; lng: number };
  pois: OfflinePoi[];
}

export interface BotInlineButton {
  text: string;
  startParam: string;
}

export interface BotChatMessage {
  id: string;
  senderType: 'user' | 'bot';
  senderUserId: number | null;
  senderName: string;
  text: string;
  buttons: BotInlineButton[];
  createdAt: string;
}
