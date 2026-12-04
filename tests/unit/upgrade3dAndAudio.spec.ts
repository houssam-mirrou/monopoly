import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { CentralizedAnimationManager } from '~/animations/animationManager'
import { animationPresentation } from '~/animations/animationState'
import { BOARD_SPACES } from '~/data/board'
import { CHARACTERS, CHARACTER_LIST } from '~/data/characters'
import { TOKEN_LIST } from '~/data/tokens'
import { applyAction, createNewGame } from '~/engine/gameEngine'
import {
  getSpaceCenterWorld,
  getHousePlotWorldPosition,
  getBuildingModelPath,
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
  it('ships distinct local artwork for every purchasable space', () => {
    const properties = BOARD_SPACES.filter((space) => space.price !== undefined)
    expect(properties).toHaveLength(28)
    const images = properties.map((space) => {
      expect(space.image, space.name).toMatch(/^\/images\//)
      const art = fs.readFileSync(path.join(process.cwd(), 'public', space.image!))
      const thumbnail = path.join(process.cwd(), 'public/images/properties/thumbnails', `${path.parse(space.image!).name}.webp`)
      expect(fs.existsSync(thumbnail), space.name).toBe(true)
      expect(art.length, space.name).toBeGreaterThan(1000)
      return createHash('sha256').update(art).digest('hex')
    })
    expect(new Set(images).size).toBe(properties.length)
  })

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

  it('keeps visual position on origin tile during dice roll and reconciles on completion or skip', async () => {
    const mgr = new CentralizedAnimationManager()
    mgr.reset()

    const g0 = createNewGame({
      mode: 'local',
      rules: { auctionOnDecline: false },
      players: [
        { name: 'Alice', characterId: CHARACTER_LIST[0]!.id, isAI: false },
        { name: 'Bob', characterId: CHARACTER_LIST[1]!.id, isAI: false },
      ],
    })
    const p0 = g0.players[0]!
    mgr.seedInitialState(g0)

    expect(animationPresentation.visualPositions[p0.id]).toEqual({ position: 0, inJail: false })

    const rollRes = applyAction(g0, {
      actionId: 'act_roll_5',
      playerId: p0.id,
      gameId: g0.gameId,
      expectedStateVersion: g0.stateVersion,
      payload: { type: 'ROLL_DICE', dice: [2, 3] },
    })
    expect(rollRes.accepted).toBe(true)
    // Authoritative position updates immediately to 5
    expect(rollRes.state.players[0]!.position).toBe(5)

    // Enqueue with full animations active
    mgr.syncAndEnqueue(rollRes.state, {
      durationScale: 1,
      diceAnimations: true,
      movementAnimations: true,
      specialEventAnimations: true,
      skipCinematics: false,
      reducedMotion: false,
    })

    // Immediately while dice are rolling, visual position MUST still be 0 (never teleported to 5!)
    expect(animationPresentation.isAnimating).toBe(true)
    expect(animationPresentation.diceRolling).toBe(true)
    expect(animationPresentation.visualPositions[p0.id]).toEqual({ position: 0, inJail: false })
    expect(animationPresentation.displayedDice).toBeNull()
    expect(mgr.buildVisualState(rollRes.state).players[0]!.position).toBe(0)

    // Explicit cancel / skip reconciles visual position and displayed dice immediately
    mgr.skipAll()
    expect(animationPresentation.isAnimating).toBe(false)
    expect(animationPresentation.diceRolling).toBe(false)
    expect(animationPresentation.visualPositions[p0.id]).toEqual({ position: 5, inJail: false })
    expect(animationPresentation.displayedDice).toEqual({ die1: 2, die2: 3 })

    // Re-enqueuing the same state does NOT replay seen movement events
    mgr.syncAndEnqueue(rollRes.state, {
      durationScale: 1,
      diceAnimations: true,
      movementAnimations: true,
      specialEventAnimations: true,
      skipCinematics: false,
      reducedMotion: false,
    })
    expect(animationPresentation.isAnimating).toBe(false)

    // Disabled animations snap cleanly on subsequent move (decline -> end turn -> roll)
    const decRes = applyAction(rollRes.state, {
      actionId: 'act_dec_5',
      playerId: p0.id,
      gameId: rollRes.state.gameId,
      expectedStateVersion: rollRes.state.stateVersion,
      payload: { type: 'DECLINE_PROPERTY', spaceId: 5 },
    })
    const endRes = applyAction(decRes.state, {
      actionId: 'act_end_turn',
      playerId: p0.id,
      gameId: decRes.state.gameId,
      expectedStateVersion: decRes.state.stateVersion,
      payload: { type: 'END_TURN' },
    })
    const rollRes3 = applyAction(endRes.state, {
      actionId: 'act_roll_b',
      playerId: endRes.state.players[1]!.id,
      gameId: endRes.state.gameId,
      expectedStateVersion: endRes.state.stateVersion,
      payload: { type: 'ROLL_DICE', dice: [1, 4] },
    })
    expect(rollRes3.accepted).toBe(true)
    mgr.syncAndEnqueue(rollRes3.state, {
      durationScale: 1,
      diceAnimations: false,
      movementAnimations: false,
      specialEventAnimations: false,
      skipCinematics: true,
      reducedMotion: true,
    })
    await new Promise((r) => setTimeout(r, 30))
    expect(animationPresentation.visualPositions[rollRes3.state.players[1]!.id]).toEqual({
      position: 5,
      inJail: false,
    })
    expect(animationPresentation.displayedDice).toEqual({ die1: 1, die2: 4 })
    mgr.reset()
  })
  it('leaves four separate house plots inside the board perimeter on every side', () => {
    expect(getBuildingModelPath(false)).toBe('/models/buildings/house.glb')
    expect(getBuildingModelPath(true)).toBe('/models/buildings/hotel.glb')
    for (const space of [1, 11, 21, 31]) {
      const tile = getSpaceCenterWorld(space)
      const tokenSlot = getTokenSlotWorldPosition(space, 0, 1)
      const plots = Array.from({ length: 4 }, (_, index) => getHousePlotWorldPosition(space, index, false))
      for (const [index, plot] of plots.entries()) {
        expect(Math.hypot(plot.x, plot.z)).toBeLessThan(Math.hypot(tile.x, tile.z))
        expect(Math.hypot(plot.x - tokenSlot.x, plot.z - tokenSlot.z)).toBeGreaterThan(0.65)
        if (index > 0) {
          const previous = plots[index - 1]!
          expect(Math.hypot(plot.x - previous.x, plot.z - previous.z)).toBeCloseTo(0.23)
        }
      }
      const hotel = getHousePlotWorldPosition(space, 0, true)
      expect(hotel.x).toBeCloseTo((plots[0]!.x + plots[3]!.x) / 2)
      expect(hotel.z).toBeCloseTo((plots[0]!.z + plots[3]!.z) / 2)
    }
  })

  it('drops the queued walk and arrest when a host snapshot arrives in a hidden tab', async () => {
    const manager = new CentralizedAnimationManager()
    const origin = createNewGame({
      mode: 'local',
      players: [
        { name: 'Nadia', characterId: CHARACTER_LIST[0]!.id, isAI: false },
        { name: 'Youssef', characterId: CHARACTER_LIST[1]!.id, isAI: false },
      ],
    })
    const player = origin.players[0]!
    player.position = 27
    manager.seedInitialState(origin)

    const result = applyAction(origin, {
      actionId: 'roll_into_arrest',
      playerId: player.id,
      gameId: origin.gameId,
      expectedStateVersion: origin.stateVersion,
      payload: { type: 'ROLL_DICE', dice: [1, 2] },
    })
    expect(result.accepted).toBe(true)
    const opts = {
      durationScale: 1, diceAnimations: true, movementAnimations: true,
      specialEventAnimations: true, skipCinematics: false, reducedMotion: false,
    }

    try {
      manager.syncAndEnqueue(result.state, opts)
      expect(animationPresentation.visualPositions[player.id]).toEqual({ position: 27, inJail: false })
      expect(animationPresentation.diceRolling).toBe(true)

      vi.stubGlobal('document', { hidden: true })
      manager.syncAndEnqueue(result.state, opts)
      expect(animationPresentation.isAnimating).toBe(false)
      expect(animationPresentation.diceRolling).toBe(false)
      expect(animationPresentation.visualPositions[player.id]).toEqual({ position: 10, inJail: true })

      vi.unstubAllGlobals()
      manager.syncAndEnqueue(result.state, opts)
      await Promise.resolve()
      expect(animationPresentation.policeAlert).toBeNull()
      expect(animationPresentation.isAnimating).toBe(false)
      expect(animationPresentation.visualPositions[player.id]).toEqual({ position: 10, inJail: true })
    } finally {
      vi.unstubAllGlobals()
      manager.reset()
    }
  })

})
