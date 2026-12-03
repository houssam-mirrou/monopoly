import { NetworkMessageSchema, type NetworkMessage } from '~/networking/protocol'

export const MAX_MESSAGE_BYTES = 65536
export const MIN_USERNAME_LENGTH = 2
export const MAX_USERNAME_LENGTH = 20
export const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/

export function validatePlayerName(raw: string): {
  valid: boolean
  sanitized: string
  reason?: string
} {
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    return {
      valid: false,
      sanitized: '',
      reason: 'Player name cannot contain control characters.',
    }
  }
  const collapsed = raw.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim()
  if (!collapsed) {
    return {
      valid: false,
      sanitized: '',
      reason: 'Please enter a player name.',
    }
  }
  if (collapsed.length < MIN_USERNAME_LENGTH) {
    return {
      valid: false,
      sanitized: collapsed,
      reason: `Name must be at least ${MIN_USERNAME_LENGTH} characters.`,
    }
  }
  if (collapsed.length > MAX_USERNAME_LENGTH) {
    return {
      valid: false,
      sanitized: collapsed.slice(0, MAX_USERNAME_LENGTH),
      reason: `Name must be ${MAX_USERNAME_LENGTH} characters or fewer.`,
    }
  }
  return { valid: true, sanitized: collapsed }
}

export function sanitizeUsername(raw: string): string {
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned.slice(0, MAX_USERNAME_LENGTH)
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
}

export function isValidRoomCode(code: string): boolean {
  return ROOM_CODE_REGEX.test(code)
}

export function parseNetworkMessage(
  raw: unknown,
): { ok: true; message: NetworkMessage } | { ok: false; reason: string } {
  try {
    const serialized = typeof raw === 'string' ? raw : JSON.stringify(raw)
    if (!serialized || serialized.length > MAX_MESSAGE_BYTES) {
      return { ok: false, reason: 'Message exceeds maximum allowed size.' }
    }
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw
    const parsed = NetworkMessageSchema.safeParse(obj)
    if (!parsed.success) {
      return { ok: false, reason: parsed.error.issues[0]?.message ?? 'Invalid message schema.' }
    }
    return { ok: true, message: parsed.data }
  } catch {
    return { ok: false, reason: 'Malformed message payload.' }
  }
}

export class PeerRateLimiter {
  private timestamps = new Map<string, number[]>()

  constructor(
    private readonly maxMessages = 35,
    private readonly windowMs = 2000,
  ) {}

  allow(peerId: string, now = Date.now()): boolean {
    const history = this.timestamps.get(peerId) ?? []
    const cutoff = now - this.windowMs
    const recent = history.filter((t) => t > cutoff)
    if (recent.length >= this.maxMessages) {
      this.timestamps.set(peerId, recent)
      return false
    }
    recent.push(now)
    this.timestamps.set(peerId, recent)
    return true
  }

  clear(peerId: string): void {
    this.timestamps.delete(peerId)
  }
}
