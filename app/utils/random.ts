/**
 * Cryptographically secure random helpers for browser & Node environments.
 */
function getCrypto(): Crypto {
  if (typeof globalThis !== 'undefined' && globalThis.crypto) {
    return globalThis.crypto
  }
  throw new Error('Secure Web Crypto API is unavailable')
}

export function secureRandomInt(minInclusive: number, maxInclusive: number): number {
  const range = maxInclusive - minInclusive + 1
  if (range <= 0) {
    throw new Error(`Invalid range [${minInclusive}, ${maxInclusive}]`)
  }
  const cryptoObj = getCrypto()
  const maxUnbiased = Math.floor(0xffffffff / range) * range
  const buf = new Uint32Array(1)
  let val = 0
  do {
    cryptoObj.getRandomValues(buf)
    val = buf[0] ?? 0
  } while (val >= maxUnbiased)
  return minInclusive + (val % range)
}

export function rollCryptoDice(): [number, number] {
  return [secureRandomInt(1, 6), secureRandomInt(1, 6)]
}

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generateRoomCode(length = 6): string {
  let code = ''
  for (let i = 0; i < length; i++) {
    code += ROOM_CODE_ALPHABET[secureRandomInt(0, ROOM_CODE_ALPHABET.length - 1)]
  }
  return code
}

export function generateSecureId(prefix = 'id'): string {
  const cryptoObj = getCrypto()
  if (typeof cryptoObj.randomUUID === 'function') {
    return `${prefix}_${cryptoObj.randomUUID()}`
  }
  const bytes = new Uint8Array(16)
  cryptoObj.getRandomValues(bytes)
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  return `${prefix}_${hex}`
}

export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = secureRandomInt(0, i)
    const tmp = arr[i]!
    arr[i] = arr[j]!
    arr[j] = tmp
  }
  return arr
}
