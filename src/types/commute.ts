export interface LatLng {
  lat: number;
  lng: number;
}

export interface PlaceOption {
  id: string;
  label: string;
  subtitle?: string;
  coords: LatLng;
}

export type RideModeRole = 'passenger' | 'driver';
export type ThemePreference = 'system' | 'light' | 'dark';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
  bio: string;
  carModel: string;
  licensePlate: string;
  rating: number;
  reviewsCount: number;
  points: number;
  co2SavedKg: number;
  sharedKm: number;
  completedRidesCount: number;
  kycVerified: boolean;
  memberSince: string;
}

export interface Ride {
  id: string;
  driverId: string;
  driverName: string;
  driverAvatarUrl: string;
  driverRating: number;
  driverReviewsCount: number;
  carModel: string;
  licensePlate: string;
  driverBio: string;
  originLabel: string;
  originCoords: LatLng;
  destinationLabel: string;
  destinationCoords: LatLng;
  routeCoords: LatLng[];
  departureTime: string; // HH:mm
  arrivalTime: string; // HH:mm
  daysOfWeek: number[]; // 0=Mon .. 6=Sun
  totalSeats: number;
  availableSeats: number;
  status: 'active' | 'cancelled' | 'completed';
  createdAt: string;
}

export type BookingStatus = 'pending' | 'accepted' | 'rejected' | 'completed' | 'cancelled';

export interface Booking {
  id: string;
  itineraryGroupId: string;
  legOrder: number;
  totalLegs: number;
  rideId: string;
  driverId: string;
  driverName: string;
  driverAvatarUrl: string;
  carModel: string;
  licensePlate: string;
  passengerId: string;
  passengerName: string;
  passengerAvatarUrl: string;
  pickupLabel: string;
  pickupCoords: LatLng;
  dropoffLabel: string;
  dropoffCoords: LatLng;
  scheduledDeparture: string;
  estimatedMinutes: number;
  sharedKm: number;
  pointsReward: number;
  co2SavedKg: number;
  routeSliceCoords: LatLng[];
  status: BookingStatus;
  reviewedByPassenger: boolean;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  bookingId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
}

export interface Review {
  id: string;
  bookingId: string;
  driverId: string;
  authorId: string;
  authorName: string;
  authorAvatarUrl: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface RewardItem {
  id: string;
  partnerName: string;
  title: string;
  description: string;
  category: 'fuel' | 'coffee' | 'auto' | 'shopping' | 'parking';
  pointsCost: number;
  accentColor: string;
}

export interface Voucher {
  id: string;
  userId: string;
  rewardId: string;
  title: string;
  partnerName: string;
  pointsSpent: number;
  code: string;
  redeemedAt: string;
  used: boolean;
}

export type CommuteLegType = 'walk' | 'carpool' | 'metro';

export interface CommuteLeg {
  id: string;
  type: CommuteLegType;
  label: string;
  fromLabel: string;
  toLabel: string;
  fromCoords: LatLng;
  toCoords: LatLng;
  durationMinutes: number;
  distanceMeters: number;
  polyline: LatLng[];
  color: string;
  // Carpool-specific
  ride?: Ride;
  pickupFraction?: number;
  dropoffFraction?: number;
  departureTime?: string;
  arrivalTime?: string;
  pointsReward?: number;
  // Metro-specific
  metroLines?: string[];
  metroStations?: string[];
  transfers?: number;
}

export type ItineraryKind = 'direct' | 'relay' | 'hybrid';

export interface CommuteItinerary {
  id: string;
  kind: ItineraryKind;
  title: string;
  subtitle: string;
  legs: CommuteLeg[];
  totalMinutes: number;
  totalWalkMinutes: number;
  totalDriveMinutes: number;
  totalMetroMinutes: number;
  totalSharedKm: number;
  totalCo2SavedKg: number;
  totalPointsForDrivers: number;
  matchScore: number; // 0..100
  departureTime: string;
  arrivalTime: string;
  transferLabel?: string;
}

export interface SearchParams {
  origin: LatLng;
  originLabel: string;
  destination: LatLng;
  destinationLabel: string;
  desiredDeparture: string; // HH:mm
  maxWalkMeters: number;
  allowRelay: boolean;
  allowMetro: boolean;
}

export interface AiMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
}
