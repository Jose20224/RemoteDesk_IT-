export type HostHistoryOutcome =
  | "pending"
  | "active"
  | "rejected"
  | "cancelled"
  | "failed"
  | "completed"
  | "interrupted";

export type HostHistoryEntry = {
  requestId: string;
  requester: string;
  receivedAt: string;
  startedAt: string | null;
  endedAt: string | null;
  permission: string;
  outcome: HostHistoryOutcome;
  events: string[];
};

export type HostPermissionSet = {
  control: boolean;
  clipboard: boolean;
  files: boolean;
  chat: boolean;
};

export type HostHistoryStorage = Pick<Storage, "getItem" | "setItem">;

const storageKey = "hostHistory";
const maxEntries = 100;
const maxEvents = 50;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isOutcome(value: unknown): value is HostHistoryOutcome {
  return value === "pending" || value === "active" || value === "rejected" ||
    value === "cancelled" || value === "failed" || value === "completed" ||
    value === "interrupted";
}

function isEntry(value: unknown): value is HostHistoryEntry {
  if (!isRecord(value)) return false;
  return typeof value.requestId === "string" &&
    typeof value.requester === "string" &&
    typeof value.receivedAt === "string" &&
    (typeof value.startedAt === "string" || value.startedAt === null) &&
    (typeof value.endedAt === "string" || value.endedAt === null) &&
    typeof value.permission === "string" &&
    isOutcome(value.outcome) &&
    Array.isArray(value.events) &&
    value.events.every(event => typeof event === "string");
}

export function loadHostHistory(storage: HostHistoryStorage): HostHistoryEntry[] {
  const raw = storage.getItem(storageKey);
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isEntry).slice(0, maxEntries);
  } catch {
    return [];
  }
}

function saveHostHistory(storage: HostHistoryStorage, entries: HostHistoryEntry[]): void {
  storage.setItem(storageKey, JSON.stringify(entries.slice(0, maxEntries)));
}

function updateHostHistory(
  storage: HostHistoryStorage,
  requestId: string,
  update: (entry: HostHistoryEntry) => HostHistoryEntry
): HostHistoryEntry[] {
  const entries = loadHostHistory(storage);
  const index = entries.findIndex(entry => entry.requestId === requestId);
  if (index < 0) return entries;

  const next = entries.slice();
  next[index] = update(entries[index]);
  saveHostHistory(storage, next);
  return next;
}

function appendEvent(events: string[], event: string): string[] {
  return [...events, event].slice(-maxEvents);
}

export function recordHostRequest(
  storage: HostHistoryStorage,
  request: {requestId: string; name: string},
  receivedAt = new Date().toISOString()
): HostHistoryEntry[] {
  const entries = loadHostHistory(storage);
  if (entries.some(entry => entry.requestId === request.requestId)) return entries;

  const entry: HostHistoryEntry = {
    requestId: request.requestId,
    requester: request.name,
    receivedAt,
    startedAt: null,
    endedAt: null,
    permission: "Pendiente",
    outcome: "pending",
    events: ["Solicitud recibida"]
  };
  const next = [entry, ...entries].slice(0, maxEntries);
  saveHostHistory(storage, next);
  return next;
}

export function setHostRequestOutcome(
  storage: HostHistoryStorage,
  requestId: string,
  outcome: "rejected" | "cancelled" | "failed" | "interrupted",
  event: string,
  endedAt = new Date().toISOString()
): HostHistoryEntry[] {
  const labels = {
    rejected: "Rechazado",
    cancelled: "Cancelado",
    failed: "No iniciada",
    interrupted: "Interrumpida"
  };
  return updateHostHistory(storage, requestId, entry => ({
    ...entry,
    endedAt,
    permission: labels[outcome],
    outcome,
    events: appendEvent(entry.events, event)
  }));
}

export function hostPermissionLabel(permissions: HostPermissionSet): string {
  if (!permissions.control && !permissions.clipboard && !permissions.files && !permissions.chat) {
    return "Solo vista";
  }
  if (permissions.control && !permissions.clipboard && !permissions.files && !permissions.chat) {
    return "Control parcial";
  }
  if (permissions.control && permissions.clipboard && permissions.files && !permissions.chat) {
    return "Control total";
  }
  return "Personalizado";
}

export function startHostHistorySession(
  storage: HostHistoryStorage,
  requestId: string,
  permissions: HostPermissionSet,
  startedAt = new Date().toISOString()
): HostHistoryEntry[] {
  return updateHostHistory(storage, requestId, entry => ({
    ...entry,
    startedAt,
    permission: hostPermissionLabel(permissions),
    outcome: "active",
    events: appendEvent(entry.events, "Sesión iniciada")
  }));
}

export function recordHostHistoryEvent(
  storage: HostHistoryStorage,
  requestId: string,
  event: string
): HostHistoryEntry[] {
  return updateHostHistory(storage, requestId, entry => ({
    ...entry,
    events: appendEvent(entry.events, event)
  }));
}

export function finishHostHistorySession(
  storage: HostHistoryStorage,
  requestId: string,
  endedAt = new Date().toISOString()
): HostHistoryEntry[] {
  return updateHostHistory(storage, requestId, entry => ({
    ...entry,
    endedAt,
    outcome: "completed",
    events: appendEvent(entry.events, "Sesión finalizada")
  }));
}

export function interruptHostHistorySession(
  storage: HostHistoryStorage,
  requestId: string,
  endedAt = new Date().toISOString()
): HostHistoryEntry[] {
  return updateHostHistory(storage, requestId, entry => ({
    ...entry,
    endedAt,
    permission: "Interrumpida",
    outcome: "interrupted",
    events: appendEvent(entry.events, "Sesión interrumpida")
  }));
}

export function hostHistoryPermission(entry: HostHistoryEntry): {label: string; tone: string} {
  if (entry.outcome === "rejected") return {label: "Rechazado", tone: "rejected"};
  if (entry.outcome === "cancelled") return {label: "Cancelado", tone: "cancelled"};
  if (entry.outcome === "failed") return {label: "No iniciada", tone: "failed"};
  if (entry.outcome === "interrupted") return {label: "Interrumpida", tone: "failed"};
  if (entry.outcome === "pending") return {label: "Pendiente", tone: "pending"};
  return {
    label: entry.permission,
    tone: entry.permission === "Solo vista" ? "view" :
      entry.permission === "Control total" ? "full" :
      entry.permission === "Control parcial" ? "partial" : "custom"
  };
}

export function formatHostHistoryDuration(entry: HostHistoryEntry): string {
  if (!entry.startedAt || !entry.endedAt) return "—";
  const elapsed = Math.max(0, Math.floor((Date.parse(entry.endedAt) - Date.parse(entry.startedAt)) / 1000));
  if (!Number.isFinite(elapsed)) return "—";
  return `${Math.floor(elapsed / 60)}m ${elapsed % 60}s`;
}
