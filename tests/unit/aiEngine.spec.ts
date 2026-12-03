import { describe, expect, it } from 'vitest'
import { decideNextAIAction } from '~/engine/aiEngine'
import { applyAction, createNewGame } from '~/engine/gameEngine'

describe('Rule-Based AI Engine', () => {
  it('completes turns cleanly across Easy, Normal, and Hard difficulties using validated actions', () => {
    for (const diff of ['easy', 'normal', 'hard'] as const) {
      let state = createNewGame({
        mode: 'solo',
        players: [
          { id: 'ai1', name: 'Bot 1', characterId: 'engineer', isAI: true, aiDifficulty: diff },
          { id: 'ai2', name: 'Bot 2', characterId: 'hacker', isAI: true, aiDifficulty: diff },
        ],
      })

      for (let step = 0; step < 30; step++) {
        if (state.phase === 'GAME_OVER') break
        const action = decideNextAIAction(state)
        expect(action).not.toBeNull()
        if (!action) break
        const res = applyAction(state, action)
        expect(res.accepted).toBe(true)
        state = res.state
      }

      expect(state.turnNumber).toBeGreaterThan(1)
    }
  })
})
