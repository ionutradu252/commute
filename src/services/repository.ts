import type {
  Booking,
  ChatMessage,
  CommuteItinerary,
  Review,
  RewardItem,
  Ride,
  UserProfile,
  Voucher,
} from '../types/commute';
import {
  SEED_BOOKINGS,
  SEED_MESSAGES,
  SEED_REVIEWS,
  SEED_REWARDS,
  SEED_RIDES,
  SEED_USERS,
  SEED_VOUCHERS,
} from '../data/seedBucharest';
import { calculateCo2SavedKg } from '../engine/geo';
import { isSupabaseConfigured, supabase } from './supabaseClient';

export interface AppStateSnapshot {
  mode: 'demo' | 'supabase';
  currentUserId: string;
  users: UserProfile[];
  rides: Ride[];
  bookings: Booking[];
  messages: ChatMessage[];
  reviews: Review[];
  rewards: RewardItem[];
  vouchers: Voucher[];
}

export interface CreateRideInput {
  originLabel: string;
  originCoords: { lat: number; lng: number };
  destinationLabel: string;
  destinationCoords: { lat: number; lng: number };
  routeCoords: Array<{ lat: number; lng: number }>;
  departureTime: string;
  arrivalTime: string;
  daysOfWeek: number[];
  totalSeats: number;
}

export interface CommuteRepository {
  getState(): Promise<AppStateSnapshot>;
  switchDemoPersona(userId: string): Promise<AppStateSnapshot>;
  resetDemoData(): Promise<AppStateSnapshot>;
  updateProfile(patch: Partial<Pick<UserProfile, 'name' | 'bio' | 'carModel' | 'licensePlate'>>): Promise<AppStateSnapshot>;
  createRide(input: CreateRideInput): Promise<AppStateSnapshot>;
  cancelRide(rideId: string): Promise<AppStateSnapshot>;
  bookItinerary(itinerary: CommuteItinerary): Promise<{ state: AppStateSnapshot; createdBookings: Booking[] }>;
  respondToBooking(bookingId: string, accept: boolean): Promise<AppStateSnapshot>;
  completeBooking(bookingId: string): Promise<AppStateSnapshot>;
  sendMessage(bookingId: string, text: string): Promise<AppStateSnapshot>;
  submitReview(bookingId: string, rating: number, comment: string): Promise<AppStateSnapshot>;
  redeemReward(rewardId: string): Promise<{ state: AppStateSnapshot; voucher: Voucher }>;
}

const STORAGE_KEY = 'commute_v2_demo_state';

function buildInitialDemoState(): AppStateSnapshot {
  return {
    mode: 'demo',
    currentUserId: SEED_USERS[0].id,
    users: structuredClone(SEED_USERS),
    rides: structuredClone(SEED_RIDES),
    bookings: structuredClone(SEED_BOOKINGS),
    messages: structuredClone(SEED_MESSAGES),
    reviews: structuredClone(SEED_REVIEWS),
    rewards: structuredClone(SEED_REWARDS),
    vouchers: structuredClone(SEED_VOUCHERS),
  };
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function generateVoucherCode(partnerName: string): string {
  const tag = partnerName
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'X');
  const suffix = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `CMT-${tag}-${suffix}`;
}

export class LocalDemoRepository implements CommuteRepository {
  private state: AppStateSnapshot;

  constructor() {
    this.state = this.load();
  }

  private load(): AppStateSnapshot {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return buildInitialDemoState();
      const parsed = JSON.parse(raw) as AppStateSnapshot;
      if (!parsed?.users?.length || !parsed?.rides?.length) {
        return buildInitialDemoState();
      }
      const vouchers = (parsed.vouchers ?? []).map((voucher) =>
        voucher.id === 'vouch-seed-1' && voucher.partnerName === '5 to go'
          ? {
              ...voucher,
              rewardId: 'rew-coffee',
              partnerName: 'Cafenea',
              code: 'CMT-CAF-948210',
            }
          : voucher,
      );
      const andreiSeed = SEED_RIDES.find((r) => r.id === 'ride-andrei-drtaberei-victoriei');
      const rides = parsed.rides.map((ride) =>
        ride.id === 'ride-andrei-drtaberei-victoriei' &&
        ride.routeCoords.length === 7 &&
        andreiSeed
          ? { ...ride, routeCoords: structuredClone(andreiSeed.routeCoords) }
          : ride,
      );
      return {
        ...parsed,
        mode: 'demo',
        rides,
        rewards: structuredClone(SEED_REWARDS),
        vouchers,
      };
    } catch {
      return buildInitialDemoState();
    }
  }

  private persist(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota / test environment errors
    }
  }

  private getCurrentUser(): UserProfile {
    return (
      this.state.users.find((u) => u.id === this.state.currentUserId) ?? this.state.users[0]
    );
  }

  async getState(): Promise<AppStateSnapshot> {
    return structuredClone(this.state);
  }

  async switchDemoPersona(userId: string): Promise<AppStateSnapshot> {
    const exists = this.state.users.some((u) => u.id === userId);
    if (!exists) throw new Error('Utilizatorul demo nu există.');
    this.state.currentUserId = userId;
    this.persist();
    return this.getState();
  }

  async resetDemoData(): Promise<AppStateSnapshot> {
    this.state = buildInitialDemoState();
    this.persist();
    return this.getState();
  }

  async updateProfile(
    patch: Partial<Pick<UserProfile, 'name' | 'bio' | 'carModel' | 'licensePlate'>>,
  ): Promise<AppStateSnapshot> {
    const user = this.getCurrentUser();
    Object.assign(user, patch);
    // Sync driver metadata on active rides owned by this user
    for (const ride of this.state.rides) {
      if (ride.driverId === user.id) {
        ride.driverName = user.name;
        ride.carModel = user.carModel;
        ride.licensePlate = user.licensePlate;
        ride.driverBio = user.bio;
      }
    }
    this.persist();
    return this.getState();
  }

  async createRide(input: CreateRideInput): Promise<AppStateSnapshot> {
    const user = this.getCurrentUser();
    const newRide: Ride = {
      id: generateId('ride'),
      driverId: user.id,
      driverName: user.name,
      driverAvatarUrl: user.avatarUrl,
      driverRating: user.rating,
      driverReviewsCount: user.reviewsCount,
      carModel: user.carModel || 'Autoturism personal',
      licensePlate: user.licensePlate || 'B 000 CMT',
      driverBio: user.bio,
      originLabel: input.originLabel,
      originCoords: input.originCoords,
      destinationLabel: input.destinationLabel,
      destinationCoords: input.destinationCoords,
      routeCoords: input.routeCoords,
      departureTime: input.departureTime,
      arrivalTime: input.arrivalTime,
      daysOfWeek: input.daysOfWeek.length ? input.daysOfWeek : [0, 1, 2, 3, 4],
      totalSeats: input.totalSeats,
      availableSeats: input.totalSeats,
      status: 'active',
      createdAt: new Date().toISOString(),
    };
    this.state.rides.unshift(newRide);
    this.persist();
    return this.getState();
  }

  async cancelRide(rideId: string): Promise<AppStateSnapshot> {
    const user = this.getCurrentUser();
    const ride = this.state.rides.find((r) => r.id === rideId);
    if (!ride) throw new Error('Cursa nu a fost găsită.');
    if (ride.driverId !== user.id) throw new Error('Nu poți anula o cursă care nu îți aparține.');
    ride.status = 'cancelled';
    for (const b of this.state.bookings) {
      if (b.rideId === rideId && (b.status === 'pending' || b.status === 'accepted')) {
        b.status = 'cancelled';
      }
    }
    this.persist();
    return this.getState();
  }

  async bookItinerary(
    itinerary: CommuteItinerary,
  ): Promise<{ state: AppStateSnapshot; createdBookings: Booking[] }> {
    const passenger = this.getCurrentUser();
    const carLegs = itinerary.legs.filter((l) => l.type === 'carpool' && l.ride);
    if (carLegs.length === 0) {
      throw new Error('Itinerariul selectat nu conține segmente de carpooling.');
    }

    const groupId = generateId('grp');
    const createdBookings: Booking[] = [];

    carLegs.forEach((leg, idx) => {
      const ride = this.state.rides.find((r) => r.id === leg.ride!.id);
      if (!ride || ride.status !== 'active' || ride.availableSeats < 1) {
        throw new Error(`Cursa lui ${leg.ride!.driverName} nu mai are locuri disponibile.`);
      }
      const sharedKm = Number((leg.distanceMeters / 1000).toFixed(1));
      const booking: Booking = {
        id: generateId('bkg'),
        itineraryGroupId: groupId,
        legOrder: idx + 1,
        totalLegs: carLegs.length,
        rideId: ride.id,
        driverId: ride.driverId,
        driverName: ride.driverName,
        driverAvatarUrl: ride.driverAvatarUrl,
        carModel: ride.carModel,
        licensePlate: ride.licensePlate,
        passengerId: passenger.id,
        passengerName: passenger.name,
        passengerAvatarUrl: passenger.avatarUrl,
        pickupLabel: leg.fromLabel,
        pickupCoords: leg.fromCoords,
        dropoffLabel: leg.toLabel,
        dropoffCoords: leg.toCoords,
        scheduledDeparture: leg.departureTime ?? ride.departureTime,
        estimatedMinutes: leg.durationMinutes,
        sharedKm,
        pointsReward: leg.pointsReward ?? 45,
        co2SavedKg: calculateCo2SavedKg(sharedKm),
        routeSliceCoords: leg.polyline.length >= 2 ? leg.polyline : [leg.fromCoords, leg.toCoords],
        status: 'pending',
        reviewedByPassenger: false,
        createdAt: new Date().toISOString(),
      };
      this.state.bookings.unshift(booking);
      createdBookings.push(booking);

      this.state.messages.push({
        id: generateId('msg'),
        bookingId: booking.id,
        senderId: passenger.id,
        senderName: passenger.name,
        text: `Salut ${ride.driverName.split(' ')[0]}! Am solicitat un loc de la "${booking.pickupLabel}" până la "${booking.dropoffLabel}" (${booking.scheduledDeparture}).`,
        createdAt: new Date().toISOString(),
      });
    });

    this.persist();
    return { state: await this.getState(), createdBookings };
  }

  async respondToBooking(bookingId: string, accept: boolean): Promise<AppStateSnapshot> {
    const booking = this.state.bookings.find((b) => b.id === bookingId);
    if (!booking) throw new Error('Rezervarea nu a fost găsită.');
    if (booking.status !== 'pending') {
      throw new Error('Rezervarea a fost deja procesată.');
    }

    if (accept) {
      const ride = this.state.rides.find((r) => r.id === booking.rideId);
      if (!ride || ride.availableSeats < 1) {
        throw new Error('Nu mai sunt locuri disponibile pe această cursă.');
      }
      ride.availableSeats -= 1;
      booking.status = 'accepted';
    } else {
      booking.status = 'rejected';
    }

    this.persist();
    return this.getState();
  }

  async completeBooking(bookingId: string): Promise<AppStateSnapshot> {
    const booking = this.state.bookings.find((b) => b.id === bookingId);
    if (!booking) throw new Error('Rezervarea nu a fost găsită.');
    if (booking.status === 'completed') return this.getState();
    if (booking.status !== 'accepted') {
      throw new Error('Doar o cursă acceptată poate fi finalizată.');
    }

    booking.status = 'completed';

    const driver = this.state.users.find((u) => u.id === booking.driverId);
    if (driver) {
      driver.points += booking.pointsReward;
      driver.co2SavedKg = Number((driver.co2SavedKg + booking.co2SavedKg).toFixed(2));
      driver.sharedKm = Number((driver.sharedKm + booking.sharedKm).toFixed(1));
      driver.completedRidesCount += 1;
    }

    const passenger = this.state.users.find((u) => u.id === booking.passengerId);
    if (passenger && passenger.id !== driver?.id) {
      // Passengers also earn a small eco-bonus for choosing carpooling!
      passenger.points += Math.max(10, Math.round(booking.pointsReward * 0.25));
      passenger.co2SavedKg = Number((passenger.co2SavedKg + booking.co2SavedKg).toFixed(2));
      passenger.sharedKm = Number((passenger.sharedKm + booking.sharedKm).toFixed(1));
      passenger.completedRidesCount += 1;
    }

    const ride = this.state.rides.find((r) => r.id === booking.rideId);
    if (ride && ride.availableSeats < ride.totalSeats) {
      ride.availableSeats += 1;
    }

    this.persist();
    return this.getState();
  }

  async sendMessage(bookingId: string, text: string): Promise<AppStateSnapshot> {
    const trimmed = text.trim();
    if (!trimmed) return this.getState();
    const sender = this.getCurrentUser();
    this.state.messages.push({
      id: generateId('msg'),
      bookingId,
      senderId: sender.id,
      senderName: sender.name,
      text: trimmed,
      createdAt: new Date().toISOString(),
    });
    this.persist();
    return this.getState();
  }

  async submitReview(bookingId: string, rating: number, comment: string): Promise<AppStateSnapshot> {
    const booking = this.state.bookings.find((b) => b.id === bookingId);
    if (!booking) throw new Error('Rezervarea nu a fost găsită.');
    if (booking.reviewedByPassenger) {
      throw new Error('Ai evaluat deja această cursă.');
    }

    const author = this.getCurrentUser();
    const safeRating = Math.max(1, Math.min(5, rating));

    this.state.reviews.unshift({
      id: generateId('rev'),
      bookingId,
      driverId: booking.driverId,
      authorId: author.id,
      authorName: author.name,
      authorAvatarUrl: author.avatarUrl,
      rating: safeRating,
      comment: comment.trim() || 'Cursă excelentă!',
      createdAt: new Date().toISOString(),
    });

    booking.reviewedByPassenger = true;

    const driver = this.state.users.find((u) => u.id === booking.driverId);
    if (driver) {
      const nextCount = driver.reviewsCount + 1;
      driver.rating = Number(
        (((driver.rating * driver.reviewsCount) + safeRating) / nextCount).toFixed(2),
      );
      driver.reviewsCount = nextCount;
    }

    for (const ride of this.state.rides) {
      if (ride.driverId === booking.driverId && driver) {
        ride.driverRating = driver.rating;
        ride.driverReviewsCount = driver.reviewsCount;
      }
    }

    this.persist();
    return this.getState();
  }

  async redeemReward(rewardId: string): Promise<{ state: AppStateSnapshot; voucher: Voucher }> {
    const user = this.getCurrentUser();
    const reward = this.state.rewards.find((r) => r.id === rewardId);
    if (!reward) throw new Error('Recompensa nu există.');
    if (user.points < reward.pointsCost) {
      throw new Error('Puncte insuficiente pentru această recompensă.');
    }

    user.points -= reward.pointsCost;
    const voucher: Voucher = {
      id: generateId('vch'),
      userId: user.id,
      rewardId: reward.id,
      title: reward.title,
      partnerName: reward.partnerName,
      pointsSpent: reward.pointsCost,
      code: generateVoucherCode(reward.partnerName),
      redeemedAt: new Date().toISOString(),
      used: false,
    };
    this.state.vouchers.unshift(voucher);
    this.persist();
    return { state: await this.getState(), voucher };
  }
}

/**
 * Supabase-backed repository with graceful fallback when unauthenticated.
 */
export class SupabaseRepository extends LocalDemoRepository {
  override async getState(): Promise<AppStateSnapshot> {
    if (!supabase) return super.getState();

    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) {
      return super.getState();
    }

    const [profilesRes, ridesRes, bookingsRes, rewardsRes, vouchersRes, reviewsRes] =
      await Promise.all([
        supabase.from('profiles').select('*'),
        supabase.from('rides').select('*').eq('status', 'active').order('created_at', { ascending: false }),
        supabase.from('bookings').select('*').order('created_at', { ascending: false }),
        supabase.from('rewards_catalog').select('*'),
        supabase.from('vouchers').select('*').eq('user_id', authData.user.id).order('redeemed_at', { ascending: false }),
        supabase.from('reviews').select('*').order('created_at', { ascending: false }),
      ]);

    if (profilesRes.error || ridesRes.error) {
      return super.getState();
    }

    const profilesById = new Map<string, Record<string, unknown>>(
      (profilesRes.data ?? []).map((p) => [String(p.id), p]),
    );

    const users: UserProfile[] = (profilesRes.data ?? []).map((p) => ({
      id: String(p.id),
      name: String(p.name ?? 'Utilizator Commute'),
      email: String(p.email ?? ''),
      avatarUrl:
        String(p.avatar_url ?? '') ||
        `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(String(p.name ?? 'C'))}`,
      bio: String(p.bio ?? ''),
      carModel: String(p.car_model ?? ''),
      licensePlate: String(p.license_plate ?? ''),
      rating: Number(p.rating ?? 5),
      reviewsCount: Number(p.reviews_count ?? 0),
      points: Number(p.points ?? 0),
      co2SavedKg: Number(p.co2_saved_kg ?? 0),
      sharedKm: Number(p.shared_km ?? 0),
      completedRidesCount: Number(p.completed_rides_count ?? 0),
      kycVerified: Boolean(p.kyc_verified),
      memberSince: String(p.created_at ?? '2026').slice(0, 4),
    }));

    const rides: Ride[] = (ridesRes.data ?? []).map((r) => {
      const drv = profilesById.get(String(r.driver_id));
      return {
        id: String(r.id),
        driverId: String(r.driver_id),
        driverName: String(drv?.name ?? 'Șofer Commute'),
        driverAvatarUrl:
          String(drv?.avatar_url ?? '') ||
          `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(String(drv?.name ?? 'D'))}`,
        driverRating: Number(drv?.rating ?? 5),
        driverReviewsCount: Number(drv?.reviews_count ?? 0),
        carModel: String(drv?.car_model ?? 'Autoturism'),
        licensePlate: String(drv?.license_plate ?? 'B 000 CMT'),
        driverBio: String(drv?.bio ?? ''),
        originLabel: String(r.origin_label),
        originCoords: { lat: Number(r.origin_lat), lng: Number(r.origin_lng) },
        destinationLabel: String(r.destination_label),
        destinationCoords: { lat: Number(r.destination_lat), lng: Number(r.destination_lng) },
        routeCoords: Array.isArray(r.route_coords) ? r.route_coords : [],
        departureTime: String(r.departure_time).slice(0, 5),
        arrivalTime: String(r.arrival_time).slice(0, 5),
        daysOfWeek: Array.isArray(r.days_of_week) ? r.days_of_week : [0, 1, 2, 3, 4],
        totalSeats: Number(r.total_seats),
        availableSeats: Number(r.available_seats),
        status: r.status,
        createdAt: String(r.created_at),
      };
    });

    const bookings: Booking[] = (bookingsRes.data ?? []).map((b) => {
      const drv = profilesById.get(String(b.driver_id));
      const pax = profilesById.get(String(b.passenger_id));
      return {
        id: String(b.id),
        itineraryGroupId: String(b.itinerary_group_id),
        legOrder: Number(b.leg_order),
        totalLegs: Number(b.total_legs),
        rideId: String(b.ride_id),
        driverId: String(b.driver_id),
        driverName: String(drv?.name ?? 'Șofer'),
        driverAvatarUrl: String(drv?.avatar_url ?? ''),
        carModel: String(drv?.car_model ?? ''),
        licensePlate: String(drv?.license_plate ?? ''),
        passengerId: String(b.passenger_id),
        passengerName: String(pax?.name ?? 'Pasager'),
        passengerAvatarUrl: String(pax?.avatar_url ?? ''),
        pickupLabel: String(b.pickup_label),
        pickupCoords: { lat: Number(b.pickup_lat), lng: Number(b.pickup_lng) },
        dropoffLabel: String(b.dropoff_label),
        dropoffCoords: { lat: Number(b.dropoff_lat), lng: Number(b.dropoff_lng) },
        scheduledDeparture: String(b.scheduled_departure),
        estimatedMinutes: Number(b.estimated_minutes),
        sharedKm: Number(b.shared_km),
        pointsReward: Number(b.points_reward),
        co2SavedKg: Number(b.co2_saved_kg),
        routeSliceCoords: Array.isArray(b.route_slice_coords) ? b.route_slice_coords : [],
        status: b.status,
        reviewedByPassenger: Boolean(b.reviewed_by_passenger),
        createdAt: String(b.created_at),
      };
    });

    const rewards: RewardItem[] =
      (rewardsRes.data?.length ?? 0) > 0
        ? (rewardsRes.data ?? []).map((rw) => ({
            id: String(rw.id),
            partnerName: String(rw.partner_name),
            title: String(rw.title),
            description: String(rw.description),
            category: rw.category,
            pointsCost: Number(rw.points_cost),
            accentColor: String(rw.accent_color),
          }))
        : SEED_REWARDS;

    const vouchers: Voucher[] = (vouchersRes.data ?? []).map((v) => ({
      id: String(v.id),
      userId: String(v.user_id),
      rewardId: String(v.reward_id),
      title: String(v.title),
      partnerName: String(v.partner_name),
      pointsSpent: Number(v.points_spent),
      code: String(v.code),
      redeemedAt: String(v.redeemed_at),
      used: Boolean(v.used),
    }));

    const reviews: Review[] = (reviewsRes.data ?? []).map((rv) => {
      const auth = profilesById.get(String(rv.author_id));
      return {
        id: String(rv.id),
        bookingId: String(rv.booking_id),
        driverId: String(rv.driver_id),
        authorId: String(rv.author_id),
        authorName: String(auth?.name ?? 'Pasager'),
        authorAvatarUrl: String(auth?.avatar_url ?? ''),
        rating: Number(rv.rating),
        comment: String(rv.comment ?? ''),
        createdAt: String(rv.created_at),
      };
    });

    return {
      mode: 'supabase',
      currentUserId: authData.user.id,
      users,
      rides,
      bookings,
      messages: [],
      reviews,
      rewards,
      vouchers,
    };
  }
}

export const repository: CommuteRepository = isSupabaseConfigured
  ? new SupabaseRepository()
  : new LocalDemoRepository();
