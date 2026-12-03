import type { GameState } from '~/types/game'

export function shouldAcceptRemoteState(current: GameState | null, incoming: GameState): boolean {
  if (!current) return true
  if (current.gameId !== incoming.gameId) return true
  return incoming.stateVersion >= current.stateVersion
}
