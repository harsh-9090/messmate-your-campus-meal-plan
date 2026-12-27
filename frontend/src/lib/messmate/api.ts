// Thin fetch wrapper around the MessMate Express backend.
// Reads VITE_API_URL (e.g. http://localhost:4000/api/v1).
// Attaches the JWT access token stored in the auth store.

import type {
  Member,
  Plan,
  MealWindow,
  Meal,
  ScanResult,
  ScanLog,
  MealUsageDay,
  Payment,
  Menu,
  DashboardNotification,
  MealSkip,
  HeadcountReport,
  UnratedMeal,
  RatingsAnalytics,
  GuestPass,
  BrandConfig,
} from "./types";

const BASE_URL =
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_API_URL) ||
  "http://localhost:4000/api/v1";

let getToken: () => string | null = () => null;
let setToken: (token: string) => void = () => {};
let onUnauthorized: () => void = () => {};
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const refreshRes = await fetch(`${BASE_URL}/auth/refresh`, {
          method: "POST",
          credentials: "include",
        });
        if (!refreshRes.ok) return null;
        const { accessToken } = await refreshRes.json();
        setToken(accessToken);
        return accessToken as string;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}
export function configureApi(opts: {
  getToken: () => string | null;
  setToken: (token: string) => void;
  onUnauthorized: () => void;
}) {
  getToken = opts.getToken;
  setToken = opts.setToken;
  onUnauthorized = opts.onUnauthorized;
}

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request<T>(
  path: string,
  init: RequestInit & {
    auth?: boolean;
    raw?: boolean;
    _retry?: boolean;
    query?: Record<string, any>;
  } = {},
): Promise<T> {
  const { auth = true, raw = false, _retry = false, headers, query, ...rest } = init;
  const h: Record<string, string> = { "Content-Type": "application/json", ...(headers as any) };
  if (auth) {
    const tok = getToken();
    if (tok) h.Authorization = `Bearer ${tok}`;
  }

  let fullPath = path;
  if (query) {
    const q = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v != null) q.set(k, String(v));
    });
    fullPath += (path.includes("?") ? "&" : "?") + q.toString();
  }

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${fullPath}`, { ...rest, headers: h, credentials: "include" });
  } catch (e: any) {
    throw new ApiError(`Cannot reach API at ${BASE_URL}. Is the backend running?`, 0);
  }

  // Deduplicated silent token refresh on 401 (prevents concurrent refresh storms)
  if (res.status === 401 && auth && !_retry) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      return request<T>(path, { ...init, _retry: true });
    }
    onUnauthorized();
  }

  if (!res.ok) {
    let body: any = null;
    try {
      body = await res.json();
    } catch {}
    throw new ApiError(body?.error || `Request failed (${res.status})`, res.status, body);
  }
  if (raw) return res as unknown as T;
  if (res.status === 204) return undefined as unknown as T;
  return (await res.json()) as T;
}

// ---------- Auth ----------
export const authApi = {
  login: (memberId: string, password: string, rememberMe = true) =>
    request<{
      accessToken: string;
      user: { id: string; name: string; role: "admin" | "staff" | "member"; emailVerified?: boolean };
    }>("/auth/login", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ memberId, password, rememberMe }),
    }),
  verifyEmail: (otp: string) =>
    request<{ ok: true; message: string }>("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ otp }),
    }),
  resendVerification: () =>
    request<{ ok: true; message: string }>("/auth/resend-verification", {
      method: "POST",
    }),
  me: () => request<Member>("/auth/me"),
  logout: () => request<{ ok: true }>("/auth/logout", { method: "POST", auth: false }),
  register: (data: any) =>
    request<{ ok: true; message: string }>("/auth/register", {
      method: "POST",
      auth: false,
      body: JSON.stringify(data),
    }),
  requestEmailOTP: (newEmail: string, memberId: string, name: string) =>
    request<{ ok: true; message: string }>("/auth/request-email-change-otp", {
      method: "POST",
      body: JSON.stringify({ newEmail, memberId, name }),
    }),
  forgotPassword: (memberId: string) =>
    request<{ ok: boolean; message: string }>("/auth/forgot-password", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ memberId }),
    }),
  resetPassword: (memberId: string, token: string, newPassword: string) =>
    request<{ ok: boolean; message: string }>("/auth/reset-password", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ memberId, token, newPassword }),
    }),
};

// ---------- Members ----------
export interface MemberListResponse {
  items: Member[];
  total: number;
  page: number;
  limit: number;
}
export const membersApi = {
  list: (
    params: {
      search?: string;
      status?: string;
      planId?: string;
      page?: number;
      limit?: number;
      sortBy?: string;
      sortOrder?: string;
    } = {},
  ) => {
    const q = new URLSearchParams();
    if (params.search) q.set("search", params.search);
    if (params.status && params.status !== "all") q.set("status", params.status);
    if (params.planId && params.planId !== "all") q.set("planId", params.planId);
    if (params.sortBy) q.set("sortBy", params.sortBy);
    if (params.sortOrder) q.set("sortOrder", params.sortOrder);
    q.set("page", String(params.page ?? 1));
    q.set("limit", String(params.limit ?? 100));
    return request<MemberListResponse>(`/members?${q.toString()}`);
  },
  getBirthdaysToday: () => request<Member[]>("/members/birthdays/today"),
  dues: () => request<Member[]>("/members/dues"),
  getHistory: (id: string) => request<any[]>(`/members/${id}/history`),
  get: (id: string) => request<Member>(`/members/${id}`),
  create: (data: {
    name: string;
    email: string;
    password: string;
    mobile?: string;
    college: string;
    dob: string;
    planId: string;
    meals: Meal[];
    startDate: string;
    amountPaid?: number;
    paymentMethod?: string;
    role?: string;
  }) => request<Member>("/members", { method: "POST", body: JSON.stringify(data) }),
  update: (
    id: string,
    patch: Partial<{
      name: string;
      email: string;
      mobile: string;
      password: string;
      college: string;
      dob: string;
      photoUrl: string;
      otp: string;
    }>,
  ) => request<Member>(`/members/${id}`, { method: "PUT", body: JSON.stringify(patch) }),
  remove: (id: string) => request<{ ok: true }>(`/members/${id}`, { method: "DELETE" }),
  markLeft: (id: string, data?: { reason?: string }) =>
    request<Member>(`/members/${id}/left`, {
      method: "PUT",
      body: JSON.stringify(data || {}),
    }),
  bulkMarkLeft: (memberIds: string[], data?: { reason?: string }) =>
    request<{ ok: boolean; count: number; affectedIds: string[] }>(`/members/bulk-left`, {
      method: "PUT",
      body: JSON.stringify({ memberIds, ...data }),
    }),
  reactivate: (id: string) =>
    request<Member>(`/members/${id}/reactivate`, { method: "PUT" }),
  renew: (
    id: string,
    data: {
      planId?: string;
      amountPaid?: number;
      paymentMethod?: string;
      applyAbsenceCredits?: boolean;
      startDate?: string;
    },
  ) => request(`/members/${id}/renew`, { method: "PUT", body: JSON.stringify(data) }),
  getAbsenceCredits: (id: string) =>
    request<{
      totalCreditDays: number;
      streaks: Array<{ start: string; end: string; length: number; credit: number }>;
    }>(`/members/${id}/absence-credits`),
  addPayment: (id: string, amountPaid: number, paymentMethod = "Cash") =>
    request(`/members/${id}/payment`, {
      method: "PUT",
      body: JSON.stringify({ amountPaid, paymentMethod }),
    }),
  changePlan: (id: string, data: { planId: string; meals: Meal[]; startDate?: string }) =>
    request(`/members/${id}/plan`, { method: "PUT", body: JSON.stringify(data) }),
  exportCsv: async () => {
    const tok = getToken();
    const res = await fetch(`${BASE_URL}/members/export`, {
      headers: tok ? { Authorization: `Bearer ${tok}` } : {},
      credentials: "include",
    });
    if (!res.ok) throw new ApiError("Export failed", res.status);
    return res.blob();
  },
  getMyWrapped: (id: string) => 
    request<{
      totalMeals: number;
      favoriteMeal: string;
      savings: number;
      uniqueDays: number;
    }>(`/members/${id}/wrapped`),
};

// ---------- Payments ----------
export const paymentsApi = {
  list: (params: { limit?: number; offset?: number } = {}) =>
    request<Payment[]>("/payments", { query: params }),
  remove: (id: string) => request<{ ok: true }>(`/payments/${id}`, { method: "DELETE" }),
};

// ---------- Config ----------
export const configApi = {
  listPlans: () => request<Plan[]>("/config/plans"),
  updatePlan: (planId: string, patch: Partial<Plan>) =>
    request<Plan>(`/config/plans/${planId}`, { method: "PUT", body: JSON.stringify(patch) }),
  createPlan: (plan: Plan & { isActive?: boolean }) =>
    request<Plan>("/config/plans", { method: "POST", body: JSON.stringify(plan) }),
  removePlan: (planId: string) =>
    request<{ ok: true }>(`/config/plans/${planId}`, { method: "DELETE" }),
  listWindows: (signal?: AbortSignal) => request<MealWindow[]>("/config/windows", { signal }),
  updateWindow: (meal: Meal, startTime: string, endTime: string, guestPrice?: number) =>
    request<MealWindow>(`/config/windows/${meal}`, {
      method: "PUT",
      body: JSON.stringify({ startTime, endTime, guestPrice }),
    }),
  factoryReset: () =>
    request<{ ok: true; message: string }>("/config/factory-reset", { method: "POST" }),
  getBrandConfig: (signal?: AbortSignal) =>
    request<BrandConfig>("/config/brand", { auth: false, signal }),
  updateBrandConfig: (data: BrandConfig) => request<BrandConfig>("/config/brand", { method: "PUT", body: JSON.stringify(data) }),
};

// ---------- QR ----------
export const qrApi = {
  token: () => request<{ tokens: Record<string, string>; date: string }>("/qr/token"),
};

// ---------- Scan ----------
export const scanApi = {
  validate: (qrToken: string, meal: Meal) =>
    request<ScanResult>("/scan/validate", {
      method: "POST",
      body: JSON.stringify({ qrToken, meal }),
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(3000) : undefined
    }),
  lookup: (query: string) =>
    request<Member>(`/scan/lookup?query=${encodeURIComponent(query)}`),
  manualValidate: (memberId: string, meal: Meal) =>
    request<ScanResult>("/scan/manual", {
      method: "POST",
      body: JSON.stringify({ memberId, meal }),
    }),
  logs: (
    params: {
      date?: string;
      memberId?: string;
      status?: string;
      code?: string;
      limit?: number;
    } = {},
  ) => {
    const q = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v != null && v !== "") q.set(k, String(v));
    });
    return request<ScanLog[]>(`/scan/logs?${q.toString()}`);
  },
  syncData: () => request<any>("/scan/sync-data"),
  bulkSync: (logs: any[]) => request<{ syncedIds: string[] }>("/scan/bulk-sync", {
    method: "POST",
    body: JSON.stringify({ logs }),
    signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined
  }),
};

// ---------- Usage / Reports ----------
export const usageApi = {
  today: () => request<MealUsageDay[]>("/usage/today"),
  summaryToday: () =>
    request<{ Breakfast: number; Lunch: number; Dinner: number; total: number }>(
      "/usage/summary/today",
    ),
  forMember: (memberId: string, params: { from?: string; to?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.from) q.set("from", params.from);
    if (params.to) q.set("to", params.to);
    return request<MealUsageDay[]>(`/usage/${memberId}?${q.toString()}`);
  },
};

export const reportsApi = {
  overview: () =>
    request<{
      totalMembers: number;
      activePaid: number;
      expired: number;
      unpaidCount: number;
      activeRevenue: number;
      unpaidDues: number;
      byPlan: { planId: string; planLabel: string; count: number }[];
    }>("/reports/overview"),
  getDailyStats: () =>
    request<{
      new_members: number;
      renewed_members: number;
      expired_members: number;
      collection: number;
      new_list: Member[];
      renewed_list: Member[];
      expired_list: Member[];
    }>("/reports/stats"),
  getFinance: (params: { period?: "day" | "month" | "year" | "all"; date?: string } = {}) =>
    request<{
      summary: { total_revenue: number; total_dues: number; tx_count: number; total_renewals: number };
      monthly: { month: string; revenue: number }[];
      methods: { name: string; value: number }[];
      plans: { name: string; value: number }[];
      renewals_trend: { period_label: string; renewals_count: number; renewals_revenue: number }[];
    }>("/reports/finance", { query: params }),
  daily: (date?: string) =>
    request<{
      date: string;
      meals: Record<Meal, number>;
      allowed: number;
      denied: number;
      total: number;
      denialBreakdown: Record<string, number>;
    }>("/reports/daily", { query: { date } }),
  weekly: () =>
    request<{
      days: { date: string; meals: number }[];
      estimatedMonthlyRevenue: number;
    }>("/reports/weekly"),
  monthly: (month?: string) =>
    request<{
      month: string;
      totalMeals: number;
      days: number;
      meals: Record<Meal, number>;
    }>(`/reports/monthly${month ? `?month=${month}` : ""}`),
  yearly: (year?: string) =>
    request<{
      year: string;
      totalMeals: number;
      days: number;
      meals: Record<Meal, number>;
    }>(`/reports/yearly${year ? `?year=${year}` : ""}`),
  expiring: (days = 7) => request<Member[]>(`/reports/expiring?days=${days}`),
  exportDailyCsv: async (date?: string) => {
    const tok = getToken();
    const res = await fetch(`${BASE_URL}/reports/export?type=daily${date ? `&date=${date}` : ""}`, {
      headers: tok ? { Authorization: `Bearer ${tok}` } : {},
      credentials: "include",
    });
    if (!res.ok) throw new ApiError("Export failed", res.status);
    return res.blob();
  },
  getDailyTrend: (days: number = 7) =>
    request<{ date: string; Breakfast: number; Lunch: number; Dinner: number }[]>(`/reports/daily-trend?days=${days}`),
  remindBulk: (memberIds: string[]) =>
    request<{ ok: boolean; notifiedCount: number }>("/reports/expiring/remind-bulk", {
      method: "POST",
      body: JSON.stringify({ memberIds }),
    }),
};

export const staffApi = {
  list: () => request<Member[]>("/staff"),
  create: (data: Partial<Member> & { password?: string }) =>
    request<Member>("/staff", { method: "POST", body: JSON.stringify(data) }),
  update: (id: string, data: Partial<Member> & { password?: string }) =>
    request<Member>(`/staff/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  remove: (id: string) => request<{ ok: boolean }>(`/staff/${id}`, { method: "DELETE" }),
};

export const menusApi = {
  list: (params: { date?: string; startDate?: string; endDate?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.date) q.set("date", params.date);
    if (params.startDate) q.set("startDate", params.startDate);
    if (params.endDate) q.set("endDate", params.endDate);
    return request<Menu[]>(`/menus?${q.toString()}`);
  },
  save: (data: { date: string; meal: string; dietType?: "Veg" | "Non-Veg"; items: string[]; notes?: string }) =>
    request<Menu>("/menus", { method: "POST", body: JSON.stringify(data) }),
  remove: (id: number) => request<{ ok: boolean }>(`/menus/${id}`, { method: "DELETE" }),
};

export const notificationsApi = {
  list: () => request<DashboardNotification[]>("/notifications"),
  listAll: () => request<DashboardNotification[]>("/notifications/all"),
  create: (data: Partial<DashboardNotification>) =>
    request<DashboardNotification>("/notifications", { method: "POST", body: JSON.stringify(data) }),
  update: (id: number, data: Partial<DashboardNotification>) =>
    request<DashboardNotification>(`/notifications/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  remove: (id: number) => request<{ ok: boolean }>(`/notifications/${id}`, { method: "DELETE" }),
};

export const skipsApi = {
  listMySkips: (startDate?: string, endDate?: string) => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    return request<MealSkip[]>("/skips", { query: params });
  },
  toggleSkip: (date: string, meal: Meal, skip: boolean) =>
    request<{ ok: boolean; date: string; meal: Meal; skipped: boolean }>("/skips/toggle", {
      method: "POST",
      body: JSON.stringify({ date, meal, skip }),
    }),
  setVacation: (startDate: string, endDate: string, cancel: boolean) =>
    request<{ ok: boolean; message: string }>("/skips/vacation", {
      method: "POST",
      body: JSON.stringify({ startDate, endDate, cancel }),
    }),
  getHeadcount: (startDate?: string, endDate?: string) => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    return request<HeadcountReport[]>("/skips/headcount", { query: params });
  },
};

export const ratingsApi = {
  getUnrated: () => request<UnratedMeal[]>("/ratings/status"),
  submit: (data: {
    date: string;
    meal: Meal;
    ratings: Array<{ dish_name: string; rating: number }>;
    comments?: string;
    is_anonymous: boolean;
  }) => request<{ ok: boolean }>("/ratings", { method: "POST", body: JSON.stringify(data) }),
  getAnalytics: () => request<RatingsAnalytics>("/ratings/analytics"),
};

export const guestPassesApi = {
  create: (data: { guestName?: string; date: string; meal: Meal }) =>
    request<GuestPass>("/guest-passes", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  myPasses: () => request<GuestPass[]>("/guest-passes/my-passes"),
  listPending: () => request<GuestPass[]>("/guest-passes/pending"),
  listAll: () => request<GuestPass[]>("/guest-passes"),
  approve: (id: string) =>
    request<GuestPass>(`/guest-passes/${id}/approve`, {
      method: "PATCH",
    }),
  getPublicPass: (token: string) =>
    request<GuestPass & { host_name: string }>(`/guest-passes/public/${token}`, {
      auth: false,
    }),
  issueWalkIn: (data: { guestName: string; guestEmail?: string; guestMobile?: string; date: string; meal: Meal }) =>
    request<GuestPass>("/guest-passes/walk-in", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  deletePass: (id: string) =>
    request<{ message: string }>(`/guest-passes/${id}`, {
      method: "DELETE",
    }),
};

export const pushApi = {
  getVapidKey: () => request<{ publicKey: string }>("/push/vapid-key"),
  subscribe: (subscription: any) =>
    request<{ ok: boolean }>("/push/subscribe", {
      method: "POST",
      body: JSON.stringify(subscription),
    }),
  unsubscribe: (endpoint: string) =>
    request<{ ok: boolean }>("/push/unsubscribe", {
      method: "POST",
      body: JSON.stringify({ endpoint }),
    }),
};

// ---------- Member Bootstrap ----------
export interface MemberBootstrapResponse {
  date: string;
  member: Member;
  windows: MealWindow[];
  brandConfig: BrandConfig;
  menus: Menu[];
  notifications: DashboardNotification[];
  skips: MealSkip[];
  recentLogs: ScanLog[];
  unratedMeals: UnratedMeal[];
  pendingRenewal: RenewalRequest | null;
  wrapped: { totalMeals: number; favoriteMeal: string; savings: number; uniqueDays: number };
  qr: {
    status: number;
    data?: {
      tokens: Record<string, string>;
      blockedMeals: string[];
      skippedMeals: string[];
      holidayReason: string;
      date: string;
    };
    error?: { error?: string; reason?: string };
  } | null;
}

export const memberBootstrapApi = {
  get: () => request<MemberBootstrapResponse>("/member/bootstrap"),
};

// ---------- Renewal Requests ----------
import type { RenewalRequest } from "./types";
export const renewalsApi = {
  list: () => request<RenewalRequest[]>("/renewals"),
  getPendingCount: () => request<{ count: number }>("/renewals/pending-count"),
  getMyRequest: () => request<RenewalRequest | null>("/renewals/my"),
  create: (data: { planId: string; startDate: string }) =>
    request<RenewalRequest>("/renewals/my", { method: "POST", body: JSON.stringify(data) }),
  approve: (id: string, amountPaid: number) =>
    request<{ ok: boolean; message: string }>(`/renewals/${id}/approve`, {
      method: "POST",
      body: JSON.stringify({ amountPaid }),
    }),
  reject: (id: string) =>
    request<{ ok: boolean; message: string }>(`/renewals/${id}/reject`, { method: "POST" }),
};

