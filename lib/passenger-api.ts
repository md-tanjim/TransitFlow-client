const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/+$/, "");

export interface LocationOption {
  id: string;
  slug: string;
  name: string;
  nameBangla?: string;
  type: string;
  city: string;
  district: string;
  division: string;
}

export interface PassengerTrip {
  id: string;
  operatorId: string;
  operatorName: string;
  routeId: string;
  routeName: string;
  busRegistration: string;
  serviceDate: string;
  tripDepartureAt: string;
  tripArrivalAt: string;
  boarding: {
    locationId: string;
    locationName: string;
    city: string;
    sequence: number;
    departureAt: string;
  };
  dropping: {
    locationId: string;
    locationName: string;
    city: string;
    sequence: number;
    arrivalAt: string;
  };
  baseFarePaisa: number;
  currency: "BDT";
  seatCategoryAdjustmentsPaisa: Record<string, number>;
  seatCapacity: number;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PassengerTripSearchResult {
  items: PassengerTrip[];
  pagination: Pagination;
}

export type PassengerSeatCategory = "STANDARD" | "PREMIUM" | "SLEEPER";

export interface PassengerSeat {
  seatId: string;
  label: string;
  category: PassengerSeatCategory;
  position: {
    x: number;
    y: number;
    width: number;
    height: number;
    rotation?: number;
    level?: 1 | 2;
  };
  available: boolean;
}

export interface PassengerTripSeatAvailability {
  tripId: string;
  operatorName: string;
  routeName: string;
  busRegistration: string;
  serviceDate: string;
  tripDepartureAt: string;
  tripArrivalAt: string;
  originLocationId: string;
  destinationLocationId: string;
  boarding: {
    locationId: string;
    locationName: string;
    city: string;
    sequence: number;
    departureAt: string;
  };
  dropping: {
    locationId: string;
    locationName: string;
    city: string;
    sequence: number;
    arrivalAt: string;
  };
  baseFarePaisa: number;
  currency: "BDT";
  seatCategoryAdjustmentsPaisa: Partial<Record<PassengerSeatCategory, number>>;
  seatLayout: {
    canvasWidth: number;
    canvasHeight: number;
  };
  seats: PassengerSeat[];
  seatCapacity: number;
  availableSeatCount: number;
}

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data?: T;
}

async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(API_BASE_URL + path, {
    method: "GET",
    credentials: "include",
    cache: "no-store",
    headers: { Accept: "application/json" },
    signal,
  });

  const payload = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new Error(payload.message || "The request could not be completed. Please try again.");
  }

  return payload.data;
}

export async function getActiveLocations(signal?: AbortSignal): Promise<LocationOption[]> {
  const result = await apiGet<{ items: LocationOption[] }>("/api/locations?page=1&limit=100", signal);
  return result.items;
}

export async function searchPassengerTrips(
  params: {
    originLocationId: string;
    destinationLocationId: string;
    serviceDate: string;
    page?: number;
    limit?: number;
  },
  signal?: AbortSignal,
): Promise<PassengerTripSearchResult> {
  const query = new URLSearchParams({
    originLocationId: params.originLocationId,
    destinationLocationId: params.destinationLocationId,
    serviceDate: params.serviceDate,
    page: String(params.page ?? 1),
    limit: String(params.limit ?? 20),
  });

  return apiGet<PassengerTripSearchResult>("/api/trips/search?" + query.toString(), signal);
}

export async function getPassengerTripSeatAvailability(
  params: {
    tripId: string;
    originLocationId: string;
    destinationLocationId: string;
  },
  signal?: AbortSignal,
): Promise<PassengerTripSeatAvailability> {
  const query = new URLSearchParams({
    originLocationId: params.originLocationId,
    destinationLocationId: params.destinationLocationId,
  });

  return apiGet<PassengerTripSeatAvailability>(
    "/api/trips/" + encodeURIComponent(params.tripId) + "/seats?" + query.toString(),
    signal,
  );
}


export interface CreatePassengerBookingInput {
  tripId: string;
  originLocationId: string;
  destinationLocationId: string;
  seats: Array<{
    seatId: string;
    travellerName: string;
    travellerPhone: string;
  }>;
}

export interface PassengerBooking {
  id: string;
  tripId: string;
  operatorId: string;
  createdByUserId: string;
  salesChannel: "ONLINE" | "COUNTER";
  originLocationId: string;
  destinationLocationId: string;
  fromSequence: number;
  toSequence: number;
  seats: Array<{
    seatId: string;
    seatLabel: string;
    seatCategory: PassengerSeatCategory;
    travellerName: string;
    travellerPhone: string;
    baseFarePaisa: number;
    categoryAdjustmentPaisa: number;
    totalFarePaisa: number;
  }>;
  currency: "BDT";
  totalAmountPaisa: number;
  status: "PENDING_PAYMENT" | "CONFIRMED" | "EXPIRED" | "CANCELLED";
  holdExpiresAt?: string;
  confirmedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export class PassengerApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "PassengerApiError";
    this.status = status;
    this.code = code;
  }
}

export async function createPassengerBooking(
  input: CreatePassengerBookingInput,
  signal?: AbortSignal,
): Promise<PassengerBooking> {
  const response = await fetch(API_BASE_URL + "/api/bookings", {
    method: "POST",
    credentials: "include",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
    signal,
  });

  const payload = (await response.json()) as ApiEnvelope<PassengerBooking> & {
    code?: string;
  };

  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new PassengerApiError(
      payload.message || "The booking could not be submitted. Please try again.",
      response.status,
      payload.code,
    );
  }

  return payload.data;
}
