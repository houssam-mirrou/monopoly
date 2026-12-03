import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { CHARACTERS, CHARACTER_LIST } from '~/data/characters'
import { TOKEN_LIST } from '~/data/tokens'
import { applyAction, createNewGame } from '~/engine/gameEngine'
import {
  getSpaceCenterWorld,
  getTokenFacingYaw,
  getTokenSlotWorldPosition,
  supportsWebGL,
} from '~/rendering/boardCoordinates'
import {
  getDiceQuaternionForValue,
  getTopFaceFromQuaternion,
  type DieValue,
} from '~/rendering/diceRenderer'
import { audioService } from '~/services/audio.service'
import type { CharacterId } from '~/types/game'

describe('Empire City v2 Upgrade — 8 Players, 12 Characters/GLBs, 3D Math, Step Movement, Police & Audio', () => {
  it('provides 12 unique characters, 12 unique tokens, valid local portraits, 16 GLB models, and audio WAV files', () => {
    expect(CHARACTER_LIST).toHaveLength(12)
    expect(TOKEN_LIST).toHaveLength(12)

    const defaultTokenIds = new Set(CHARACTER_LIST.map((c) => c.defaultTokenId))
    expect(defaultTokenIds.size).toBe(12)

    const root = process.cwd()
    for (const c of CHARACTER_LIST) {
      const imgPath = path.join(root, 'public', c.image.replace(/^\//, ''))
      expect(fs.existsSync(imgPath), `Missing character image: ${imgPath}`).toBe(true)
    }

    for (const t of TOKEN_LIST) {
      const glbPath = path.join(root, 'public', t.modelPath.replace(/^\//, ''))
      expect(fs.existsSync(glbPath), `Missing token GLB: ${glbPath}`).toBe(true)
      expect(fs.statSync(glbPath).size).toBeGreaterThan(1000)
    }

    for (const rel of [
      'models/npcs/police_officer.glb',
      'models/npcs/police_cruiser.glb',
      'models/buildings/house.glb',
      'models/buildings/hotel.glb',
      'sounds/bgm_menu.wav',
      'sounds/bgm_lobby.wav',
      'sounds/bgm_game.wav',
      'sounds/bgm_victory.wav',
      'sounds/siren.wav',
      'sounds/jail_door.wav',
      'sounds/ui_click.wav',
    ]) {
      const p = path.join(root, 'public', rel)
      expect(fs.existsSync(p), `Missing asset: ${p}`).toBe(true)
    }
  })

  it('initializes an 8-player game with distinct characters, tokens, and full turn rotation', () => {
    const eightIds: CharacterId[] = [
      'businessman',
      'engineer',
      'hacker',
      'investor',
      'racer',
      'royal',
      'captain',
      'astronaut',
    ]
    let state = createNewGame({
      mode: 'local',
      players: eightIds.map((characterId, i) => ({
        name: `Mogul_${i + 1}`,
        characterId,
        tokenId: CHARACTERS[characterId].defaultTokenId,
        isAI: i > 0,
      })),
    })

    expect(state.version).toBe(2)
    expect(state.players).toHaveLength(8)
    expect(new Set(state.players.map((p) => p.tokenId)).size).toBe(8)

    for (let seat = 0; seat < 8; seat++) {
      const active = state.players[state.currentPlayerIndex]!
      expect(active.seatIndex).toBe(seat)
      const rollRes = applyAction(state, {
        actionId: `roll-${seat}`,
        playerId: active.id,
        gameId: state.gameId,
        payload: { type: 'ROLL_DICE', dice: [1, 2] },
      })
      expect(rollRes.accepted).toBe(true)
      state = rollRes.state

      if (state.phase === 'PROPERTY_DECISION') {
        const decl = applyAction(state, {
          actionId: `decl-${seat}`,
          playerId: active.id,
          gameId: state.gameId,
          payload: { type: 'DECLINE_PROPERTY', spaceId: state.players[state.currentPlayerIndex]!.position },
        })
        state = decl.state
        while (state.phase === 'AUCTION' && state.auction) {
          const bidderId = state.auction.activeBidderIds[0]!
          state = applyAction(state, {
            actionId: `pass-${seat}-${bidderId}`,
            playerId: bidderId,
            gameId: state.gameId,
            payload: { type: 'PASS_AUCTION' },
          }).state
        }
      } else if (state.phase === 'CARD_REVEAL') {
        state = applyAction(state, {
          actionId: `card-${seat}`,
          playerId: active.id,
          gameId: state.gameId,
          payload: { type: 'ACKNOWLEDGE_CARD' },
        }).state
      }

      if (state.phase === 'MANAGEMENT') {
        state = applyAction(state, {
          actionId: `end-${seat}`,
          playerId: active.id,
          gameId: state.gameId,
          payload: { type: 'END_TURN' },
        }).state
      }
    }
    expect(state.currentPlayerIndex).toBe(0)
    expect(state.round).toBe(2)
  })

  it('emits ordered 5-space step-by-step path [1, 2, 3, 4, 5] on a roll of 5 from GO', () => {
    const state = createNewGame({
      mode: 'solo',
      players: [
        { id: 'p1', name: 'P1', characterId: 'racer', isAI: false },
        { id: 'p2', name: 'P2', characterId: 'chef', isAI: true },
      ],
    })

    const res = applyAction(state, {
      actionId: 'roll-5',
      playerId: 'p1',
      gameId: state.gameId,
      payload: { type: 'ROLL_DICE', dice: [2, 3] },
    })

    expect(res.accepted).toBe(true)
    const diceEv = res.state.visualEvents.find((e) => e.type === 'DICE_ROLLED')
    const moveStart = res.state.visualEvents.find((e) => e.type === 'PLAYER_MOVEMENT_STARTED')
    const moveDone = res.state.visualEvents.find((e) => e.type === 'PLAYER_MOVEMENT_COMPLETED')

    expect(diceEv?.dice).toEqual([2, 3])
    expect(moveStart?.fromSpaceId).toBe(0)
    expect(moveStart?.toSpaceId).toBe(5)
    expect(moveStart?.path).toEqual([1, 2, 3, 4, 5])
    expect(moveDone?.spaceId).toBe(5)
    expect(res.state.players[0]!.position).toBe(5)
  })

  it('emits PLAYER_ARRESTED & PLAYER_SENT_TO_JAIL on Go To Jail (space 30) and NOT on Just Visiting (space 10)', () => {
    let state = createNewGame({
      mode: 'solo',
      players: [
        { id: 'p1', name: 'Suspect', characterId: 'hacker', isAI: false },
        { id: 'p2', name: 'Witness', characterId: 'captain', isAI: true },
      ],
    })

    const visitRes = applyAction(state, {
      actionId: 'visit-10',
      playerId: 'p1',
      gameId: state.gameId,
      payload: { type: 'ROLL_DICE', dice: [6, 4] },
    })
    expect(visitRes.state.players[0]!.position).toBe(10)
    expect(visitRes.state.players[0]!.inJail).toBe(false)
    expect(visitRes.state.visualEvents.some((e) => e.type === 'PLAYER_ARRESTED')).toBe(false)

    state = visitRes.state
    state = applyAction(state, {
      actionId: 'end-p1',
      playerId: 'p1',
      gameId: state.gameId,
      payload: { type: 'END_TURN' },
    }).state

    state.players[1]!.position = 25
    const arrestRes = applyAction(state, {
      actionId: 'goto-jail-30',
      playerId: 'p2',
      gameId: state.gameId,
      payload: { type: 'ROLL_DICE', dice: [2, 3] },
    })

    expect(arrestRes.state.players[1]!.position).toBe(10)
    expect(arrestRes.state.players[1]!.inJail).toBe(true)
    const arrestEv = arrestRes.state.visualEvents.find((e) => e.type === 'PLAYER_ARRESTED')
    const sentEv = arrestRes.state.visualEvents.find((e) => e.type === 'PLAYER_SENT_TO_JAIL')
    expect(arrestEv?.fromSpaceId).toBe(30)
    expect(arrestEv?.toSpaceId).toBe(10)
    expect(sentEv?.playerId).toBe('p2')
  })

  it('guarantees 3D die quaternions place the exact authoritative value 1..6 facing straight UP (+Y)', () => {
    for (const val of [1, 2, 3, 4, 5, 6] as DieValue[]) {
      for (const yaw of [0, 0.35, -0.7, 1.57, 2.8]) {
        const q = getDiceQuaternionForValue(val, yaw)
        expect(getTopFaceFromQuaternion(q)).toBe(val)
      }
    }
  })

  it('computes 8 distinct non-overlapping 3D token slot coordinates on the same tile & checks clockwise yaw', () => {
    const pts = Array.from({ length: 8 }, (_, idx) => getTokenSlotWorldPosition(5, idx, 8, false))
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const dist = Math.hypot(pts[i]!.x - pts[j]!.x, pts[i]!.z - pts[j]!.z)
        expect(dist).toBeGreaterThan(0.18)
      }
    }

    const jailSpot = getTokenSlotWorldPosition(10, 0, 1, true)
    const visitSpot = getTokenSlotWorldPosition(10, 0, 1, false)
    expect(Math.hypot(jailSpot.x - visitSpot.x, jailSpot.z - visitSpot.z)).toBeGreaterThan(0.4)

    const goCenter = getSpaceCenterWorld(0)
    const parkCenter = getSpaceCenterWorld(20)
    expect(goCenter.x).toBeCloseTo(-parkCenter.x, 2)
    expect(goCenter.z).toBeCloseTo(-parkCenter.z, 2)
    expect(Math.abs(getTokenFacingYaw(5, 'backward') - getTokenFacingYaw(5, 'forward'))).toBeCloseTo(
      Math.PI,
      4,
    )
    expect(typeof supportsWebGL()).toBe('boolean')
  })

  it('preserves saved slider volumes when Mute All is toggled on and off in AudioService', () => {
    audioService.applySettings({
      masterVolume: 0.9,
      musicVolume: 0.7,
      sfxVolume: 0.8,
      uiVolume: 0.6,
      musicEnabled: true,
      sfxEnabled: true,
      uiSfxEnabled: true,
      muted: true,
    })

    const mutedSnap = audioService.getStateSnapshot()
    expect(mutedSnap.muted).toBe(true)
    expect(mutedSnap.masterVolume).toBe(0.9)
    expect(mutedSnap.musicVolume).toBe(0.7)
    expect(mutedSnap.sfxVolume).toBe(0.8)
    expect(mutedSnap.effectiveMusicVolume).toBe(0)
    expect(mutedSnap.effectiveGameplaySfxVolume).toBe(0)
    expect(mutedSnap.effectiveUiSfxVolume).toBe(0)

    audioService.applySettings({
      masterVolume: 0.9,
      musicVolume: 0.7,
      sfxVolume: 0.8,
      uiVolume: 0.6,
      musicEnabled: true,
      sfxEnabled: true,
      uiSfxEnabled: true,
      muted: false,
    })

    const unmutedSnap = audioService.getStateSnapshot()
    expect(unmutedSnap.muted).toBe(false)
    expect(unmutedSnap.effectiveMusicVolume).toBeCloseTo(0.63, 4)
    expect(unmutedSnap.effectiveGameplaySfxVolume).toBeCloseTo(0.72, 4)
    expect(unmutedSnap.effectiveUiSfxVolume).toBeCloseTo(0.54, 4)
  })
})
