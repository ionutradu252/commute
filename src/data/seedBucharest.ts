import type {
  Booking,
  ChatMessage,
  PlaceOption,
  Review,
  RewardItem,
  Ride,
  UserProfile,
  Voucher,
} from '../types/commute';

export const BUCHAREST_LANDMARKS: PlaceOption[] = [
  {
    id: 'lm-drumul-taberei',
    label: 'Drumul Taberei (Parc Moghioroș)',
    subtitle: 'Sector 6, București',
    coords: { lat: 44.4237, lng: 26.0345 },
  },
  {
    id: 'lm-militari',
    label: 'Militari (Lujerului / Plaza)',
    subtitle: 'Bulevardul Iuliu Maniu, Sector 6',
    coords: { lat: 44.4342, lng: 26.0341 },
  },
  {
    id: 'lm-politehnica',
    label: 'UPB Politehnica (Rectorat)',
    subtitle: 'Splaiul Independenței 313, Sector 6',
    coords: { lat: 44.4384, lng: 26.0517 },
  },
  {
    id: 'lm-pipera',
    label: 'Pipera Business Hub (Metrou Pipera)',
    subtitle: 'Bulevardul Dimitrie Pompeiu, Sector 2',
    coords: { lat: 44.4809, lng: 26.1157 },
  },
  {
    id: 'lm-victoriei',
    label: 'Piața Victoriei',
    subtitle: 'Centru / Guvern, Sector 1',
    coords: { lat: 44.4521, lng: 26.0861 },
  },
  {
    id: 'lm-unirii',
    label: 'Piața Unirii',
    subtitle: 'Centru, Sector 3',
    coords: { lat: 44.4272, lng: 26.1040 },
  },
  {
    id: 'lm-titan',
    label: 'Titan (Parc IOR / Liviu Rebreanu)',
    subtitle: 'Sector 3, București',
    coords: { lat: 44.4254, lng: 26.1636 },
  },
  {
    id: 'lm-berceni',
    label: 'Berceni (Piața Sudului)',
    subtitle: 'Sector 4, București',
    coords: { lat: 44.3925, lng: 26.1223 },
  },
  {
    id: 'lm-grozavesti',
    label: 'Grozăvești / Regie',
    subtitle: 'Splaiul Independenței, Sector 6',
    coords: { lat: 44.4426, lng: 26.0605 },
  },
  {
    id: 'lm-aviatorilor',
    label: 'Piața Charles de Gaulle (Aviatorilor)',
    subtitle: 'Sector 1, București',
    coords: { lat: 44.4667, lng: 26.0867 },
  },
  {
    id: 'lm-baneasa',
    label: 'Băneasa Shopping City',
    subtitle: 'Șoseaua București-Ploiești, Sector 1',
    coords: { lat: 44.5064, lng: 26.0897 },
  },
  {
    id: 'lm-gara',
    label: 'Gara de Nord',
    subtitle: 'Sector 1, București',
    coords: { lat: 44.4472, lng: 26.0746 },
  },
];

export const SEED_USERS: UserProfile[] = [
  {
    id: 'user-alex',
    name: 'Alexandru Ionescu',
    email: 'alex.ionescu@stud.upb.ro',
    avatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Alex%20Ionescu&backgroundColor=0d9488',
    bio: 'Student UPB ACS & intern în Pipera. Caut zilnic curse rapide dimineața și la întoarcere.',
    carModel: 'Renault Megane',
    licensePlate: 'B 402 CMT',
    rating: 4.9,
    reviewsCount: 19,
    points: 1450,
    co2SavedKg: 42.6,
    sharedKm: 294,
    completedRidesCount: 28,
    kycVerified: true,
    memberSince: '2025',
  },
  {
    id: 'user-mihai',
    name: 'Mihai Popescu',
    email: 'mihai.popescu@commute.ro',
    avatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Mihai%20Popescu&backgroundColor=0284c7',
    bio: 'Punctual, cafea bună și traseu zilnic Militari – Piața Victoriei. Zero fum în mașină.',
    carModel: 'Toyota Corolla Hybrid',
    licensePlate: 'B 118 OPH',
    rating: 4.8,
    reviewsCount: 47,
    points: 2840,
    co2SavedKg: 98.4,
    sharedKm: 679,
    completedRidesCount: 64,
    kycVerified: true,
    memberSince: '2024',
  },
  {
    id: 'user-elena',
    name: 'Elena Marin',
    email: 'elena.marin@commute.ro',
    avatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Elena%20Marin&backgroundColor=4f46e5',
    bio: 'Lucrez în Pipera și plec din Piața Victoriei la 08:30. Locuri confortabile și muzică chill.',
    carModel: 'VW Golf 8',
    licensePlate: 'B 456 ELN',
    rating: 4.95,
    reviewsCount: 83,
    points: 3420,
    co2SavedKg: 112.0,
    sharedKm: 772,
    completedRidesCount: 91,
    kycVerified: true,
    memberSince: '2024',
  },
];

export const SEED_RIDES: Ride[] = [
  {
    id: 'ride-mihai-militari-victoriei',
    driverId: 'user-mihai',
    driverName: 'Mihai Popescu',
    driverAvatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Mihai%20Popescu&backgroundColor=0284c7',
    driverRating: 4.8,
    driverReviewsCount: 47,
    carModel: 'Toyota Corolla Hybrid',
    licensePlate: 'B 118 OPH',
    driverBio: 'Punctual, traseu zilnic Militari – Politehnica – Piața Victoriei.',
    originLabel: 'Militari (Lujerului)',
    originCoords: { lat: 44.4342, lng: 26.0341 },
    destinationLabel: 'Piața Victoriei',
    destinationCoords: { lat: 44.4521, lng: 26.0861 },
    routeCoords: [
      { lat: 44.4342, lng: 26.0341 }, // Lujerului
      { lat: 44.4355, lng: 26.0542 }, // Politehnica
      { lat: 44.4426, lng: 26.0605 }, // Grozavesti
      { lat: 44.4472, lng: 26.0746 }, // Gara de Nord
      { lat: 44.4521, lng: 26.0861 }, // Piata Victoriei
    ],
    departureTime: '08:00',
    arrivalTime: '08:22',
    daysOfWeek: [0, 1, 2, 3, 4],
    totalSeats: 3,
    availableSeats: 3,
    status: 'active',
    createdAt: '2026-11-28T08:00:00Z',
  },
  {
    id: 'ride-elena-victoriei-pipera',
    driverId: 'user-elena',
    driverName: 'Elena Marin',
    driverAvatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Elena%20Marin&backgroundColor=4f46e5',
    driverRating: 4.95,
    driverReviewsCount: 83,
    carModel: 'VW Golf 8',
    licensePlate: 'B 456 ELN',
    driverBio: 'Plec zilnic din Piața Victoriei spre Pipera Business Hub.',
    originLabel: 'Piața Victoriei',
    originCoords: { lat: 44.4521, lng: 26.0861 },
    destinationLabel: 'Pipera Business Hub',
    destinationCoords: { lat: 44.4809, lng: 26.1157 },
    routeCoords: [
      { lat: 44.4521, lng: 26.0861 }, // Piata Victoriei
      { lat: 44.4667, lng: 26.0867 }, // Aviatorilor
      { lat: 44.4748, lng: 26.0956 }, // Floreasca / Barbu Vacarescu
      { lat: 44.4776, lng: 26.1018 }, // Aurel Vlaicu
      { lat: 44.4809, lng: 26.1157 }, // Pipera
    ],
    departureTime: '08:28',
    arrivalTime: '08:46',
    daysOfWeek: [0, 1, 2, 3, 4],
    totalSeats: 3,
    availableSeats: 2,
    status: 'active',
    createdAt: '2026-11-28T08:05:00Z',
  },
  {
    id: 'ride-andrei-drtaberei-victoriei',
    driverId: 'user-andrei',
    driverName: 'Andrei Vasilescu',
    driverAvatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Andrei%20Vasilescu&backgroundColor=059669',
    driverRating: 4.75,
    driverReviewsCount: 31,
    carModel: 'Dacia Jogger Hybrid',
    licensePlate: 'B 772 JOG',
    driverBio: 'Drumul Taberei – Răzoare – Grozăvești – Piața Victoriei în fiecare dimineață.',
    originLabel: 'Drumul Taberei (Parc Moghioroș)',
    originCoords: { lat: 44.4237, lng: 26.0345 },
    destinationLabel: 'Piața Victoriei',
    destinationCoords: { lat: 44.4521, lng: 26.0861 },
    routeCoords: [
      { lat: 44.4237, lng: 26.0345 }, // Parc Drumul Taberei
      { lat: 44.4270, lng: 26.0468 }, // Favorit
      { lat: 44.4316, lng: 26.0641 }, // Academia Militara
      { lat: 44.4351, lng: 26.0757 }, // Eroilor
      { lat: 44.4426, lng: 26.0605 }, // Grozavesti
      { lat: 44.4472, lng: 26.0746 }, // Gara de Nord
      { lat: 44.4521, lng: 26.0861 }, // Piata Victoriei
    ],
    departureTime: '07:55',
    arrivalTime: '08:24',
    daysOfWeek: [0, 1, 2, 3, 4],
    totalSeats: 4,
    availableSeats: 3,
    status: 'active',
    createdAt: '2026-11-28T08:10:00Z',
  },
  {
    id: 'ride-ioana-titan-pipera',
    driverId: 'user-ioana',
    driverName: 'Ioana Dumitrescu',
    driverAvatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Ioana%20Dumitrescu&backgroundColor=d97706',
    driverRating: 4.9,
    driverReviewsCount: 54,
    carModel: 'Hyundai Kona EV',
    licensePlate: 'B 901 EVR',
    driverBio: 'Mașină 100% electrică! Ruta Titan – Dristor – Ștefan cel Mare – Pipera.',
    originLabel: 'Titan (Parc IOR)',
    originCoords: { lat: 44.4254, lng: 26.1636 },
    destinationLabel: 'Pipera Business Hub',
    destinationCoords: { lat: 44.4809, lng: 26.1157 },
    routeCoords: [
      { lat: 44.4254, lng: 26.1636 }, // Titan
      { lat: 44.4198, lng: 26.1401 }, // Dristor
      { lat: 44.4319, lng: 26.1381 }, // Piata Muncii
      { lat: 44.4495, lng: 26.1243 }, // Obor
      { lat: 44.4529, lng: 26.1045 }, // Stefan cel Mare
      { lat: 44.4776, lng: 26.1018 }, // Aurel Vlaicu
      { lat: 44.4809, lng: 26.1157 }, // Pipera
    ],
    departureTime: '08:15',
    arrivalTime: '08:50',
    daysOfWeek: [0, 1, 2, 3, 4],
    totalSeats: 3,
    availableSeats: 2,
    status: 'active',
    createdAt: '2026-11-28T08:12:00Z',
  },
  {
    id: 'ride-radu-berceni-victoriei',
    driverId: 'user-radu',
    driverName: 'Radu Stanciu',
    driverAvatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Radu%20Stanciu&backgroundColor=e11d48',
    driverRating: 4.7,
    driverReviewsCount: 24,
    carModel: 'Skoda Octavia',
    licensePlate: 'B 334 SKD',
    driverBio: 'Piața Sudului – Tineretului – Piața Unirii – Universitate – Piața Victoriei.',
    originLabel: 'Berceni (Piața Sudului)',
    originCoords: { lat: 44.3925, lng: 26.1223 },
    destinationLabel: 'Piața Victoriei',
    destinationCoords: { lat: 44.4521, lng: 26.0861 },
    routeCoords: [
      { lat: 44.3925, lng: 26.1223 }, // Piata Sudului
      { lat: 44.4148, lng: 26.1046 }, // Tineretului
      { lat: 44.4272, lng: 26.1040 }, // Unirii
      { lat: 44.4357, lng: 26.1023 }, // Universitate
      { lat: 44.4447, lng: 26.0972 }, // Piata Romana
      { lat: 44.4521, lng: 26.0861 }, // Piata Victoriei
    ],
    departureTime: '08:05',
    arrivalTime: '08:33',
    daysOfWeek: [0, 1, 2, 3, 4],
    totalSeats: 3,
    availableSeats: 3,
    status: 'active',
    createdAt: '2026-11-28T08:15:00Z',
  },
  {
    id: 'ride-alex-upb-pipera-evening',
    driverId: 'user-cristian',
    driverName: 'Cristian Tudor',
    driverAvatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Cristian%20Tudor&backgroundColor=0d9488',
    driverRating: 4.88,
    driverReviewsCount: 39,
    carModel: 'Mazda 3',
    licensePlate: 'IF 88 COM',
    driverBio: 'Direct UPB Politehnica – Piața Victoriei – Aviatorilor – Pipera.',
    originLabel: 'UPB Politehnica (Rectorat)',
    originCoords: { lat: 44.4384, lng: 26.0517 },
    destinationLabel: 'Pipera Business Hub',
    destinationCoords: { lat: 44.4809, lng: 26.1157 },
    routeCoords: [
      { lat: 44.4384, lng: 26.0517 }, // UPB Politehnica
      { lat: 44.4426, lng: 26.0605 }, // Grozavesti
      { lat: 44.4521, lng: 26.0861 }, // Piata Victoriei
      { lat: 44.4667, lng: 26.0867 }, // Aviatorilor
      { lat: 44.4809, lng: 26.1157 }, // Pipera
    ],
    departureTime: '08:10',
    arrivalTime: '08:42',
    daysOfWeek: [0, 1, 2, 3, 4],
    totalSeats: 2,
    availableSeats: 2,
    status: 'active',
    createdAt: '2026-11-28T08:20:00Z',
  },
];

export const SEED_REWARDS: RewardItem[] = [
  {
    id: 'rew-fuel-50',
    partnerName: 'Combustibil',
    title: 'Voucher 50 RON Combustibil',
    description: 'Valabil la stațiile partenere de alimentare sau shop.',
    category: 'fuel',
    pointsCost: 2500,
    accentColor: 'var(--rose-text)',
  },
  {
    id: 'rew-coffee',
    partnerName: 'Cafenea',
    title: 'Cafea Espresso / Cappuccino',
    description: 'Un boost gratuit de dimineață înainte de birou sau facultate.',
    category: 'coffee',
    pointsCost: 350,
    accentColor: 'var(--metro-text)',
  },
  {
    id: 'rew-carwash',
    partnerName: 'Spălătorie Auto',
    title: 'Spălare Auto Standard',
    description: 'Program complet exterior + ceară activă la stațiile partenere.',
    category: 'auto',
    pointsCost: 1400,
    accentColor: 'light-dark(#0369a1, #38bdf8)',
  },
  {
    id: 'rew-eco-market',
    partnerName: 'Supermarket Eco',
    title: 'Voucher Eco 25 RON',
    description: 'Reducere instant la produsele bio și gustările zilnice.',
    category: 'shopping',
    pointsCost: 900,
    accentColor: 'var(--eco-text)',
  },
  {
    id: 'rew-parking-3h',
    partnerName: 'Parcare Urbană',
    title: '3 Ore Parcare Zonă Centrală',
    description: 'Cod QR pentru parcările publice partenere din oraș.',
    category: 'parking',
    pointsCost: 500,
    accentColor: 'var(--brand-text)',
  },
  {
    id: 'rew-auto-service',
    partnerName: 'Service Auto',
    title: '15% Reducere Revizie & Anvelope',
    description: 'Aplicabil la schimbul de sezon sau revizia periodică.',
    category: 'auto',
    pointsCost: 1800,
    accentColor: 'var(--relay)',
  },
];

export const SEED_REVIEWS: Review[] = [
  {
    id: 'rev-1',
    bookingId: 'seed-b-1',
    driverId: 'user-mihai',
    authorId: 'user-alex',
    authorName: 'Alexandru Ionescu',
    authorAvatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Alex%20Ionescu&backgroundColor=0d9488',
    rating: 5,
    comment: 'Super punctual la Lujerului, am ajuns în Victoriei în 20 de minute!',
    createdAt: '2026-11-20T09:00:00Z',
  },
  {
    id: 'rev-2',
    bookingId: 'seed-b-2',
    driverId: 'user-elena',
    authorId: 'user-alex',
    authorName: 'Alexandru Ionescu',
    authorAvatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Alex%20Ionescu&backgroundColor=0d9488',
    rating: 5,
    comment: 'Mașină curată, conducere foarte relaxată până în Pipera.',
    createdAt: '2026-11-22T09:15:00Z',
  },
  {
    id: 'rev-3',
    bookingId: 'seed-b-3',
    driverId: 'user-mihai',
    authorId: 'user-elena',
    authorName: 'Elena Marin',
    authorAvatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Elena%20Marin&backgroundColor=4f46e5',
    rating: 4.8,
    comment: 'Recomand cu încredere pentru naveta zilnică din Sector 6.',
    createdAt: '2026-11-25T18:00:00Z',
  },
];

export const SEED_BOOKINGS: Booking[] = [
  {
    id: 'booking-demo-pending',
    itineraryGroupId: 'grp-demo-1',
    legOrder: 1,
    totalLegs: 1,
    rideId: 'ride-mihai-militari-victoriei',
    driverId: 'user-mihai',
    driverName: 'Mihai Popescu',
    driverAvatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Mihai%20Popescu&backgroundColor=0284c7',
    carModel: 'Toyota Corolla Hybrid',
    licensePlate: 'B 118 OPH',
    passengerId: 'user-elena',
    passengerName: 'Elena Marin',
    passengerAvatarUrl: 'https://api.dicebear.com/9.x/initials/svg?seed=Elena%20Marin&backgroundColor=4f46e5',
    pickupLabel: 'UPB Politehnica',
    pickupCoords: { lat: 44.4355, lng: 26.0542 },
    dropoffLabel: 'Piața Victoriei',
    dropoffCoords: { lat: 44.4521, lng: 26.0861 },
    scheduledDeparture: '08:06',
    estimatedMinutes: 16,
    sharedKm: 4.2,
    pointsReward: 54,
    co2SavedKg: 0.61,
    routeSliceCoords: [
      { lat: 44.4355, lng: 26.0542 },
      { lat: 44.4426, lng: 26.0605 },
      { lat: 44.4472, lng: 26.0746 },
      { lat: 44.4521, lng: 26.0861 },
    ],
    status: 'pending',
    reviewedByPassenger: false,
    createdAt: '2026-12-03T19:30:00Z',
  },
];

export const SEED_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-seed-1',
    bookingId: 'booking-demo-pending',
    senderId: 'user-elena',
    senderName: 'Elena Marin',
    text: 'Bună Mihai! Mă poți prelua mâine dimineață din dreptul stației Politehnica?',
    createdAt: '2026-12-03T19:31:00Z',
  },
];

export const SEED_VOUCHERS: Voucher[] = [
  {
    id: 'vouch-seed-1',
    userId: 'user-mihai',
    rewardId: 'rew-coffee',
    title: 'Cafea Espresso / Cappuccino',
    partnerName: 'Cafenea',
    pointsSpent: 350,
    code: 'CMT-CAF-948210',
    redeemedAt: '2026-11-29T08:15:00Z',
    used: false,
  },
];
