import gsap from 'gsap'
import { CatmullRomCurve3, CubicBezierCurve3, Vector3 } from 'three'
import { animationPresentation, type AnimationContext } from '~/animations/animationState'
import {
  BOARD_LAYER_Y,
  getSpaceCenterWorld,
  getTokenFacingYaw,
  getTokenSlotWorldPosition,
} from '~/rendering/boardCoordinates'
import { POLICE_PICKUP_FLOOR, POLICE_PICKUP_SCALE } from '~/rendering/effectsManager'
import { audioService } from '~/services/audio.service'
import type { VisualGameEvent } from '~/types/game'

export async function runPoliceArrestAnimation(
  event: VisualGameEvent,
  ctx: AnimationContext,
): Promise<void> {
  const player = ctx.state.players.find((p) => p.id === event.playerId)
  if (!player || ctx.isCancelled()) return

  const from = event.fromSpaceId ?? player.position
  const jail = event.toSpaceId ?? 10
  const scene = ctx.scene
  const tokens = scene?.tokenRenderer
  const effects = scene?.effectsManager
  const center = getSpaceCenterWorld(from)
  const tokenStart = tokens?.getTokenWorldPosition(player.id) ?? new Vector3(center.x, center.y, center.z)
  const occupants = ctx.state.players.filter((p) => {
    if (p.bankrupt) return false
    if (p.id === player.id) return true
    const visual = animationPresentation.visualPositions[p.id] ?? p
    return visual.position === jail && visual.inJail
  })
  const cell = getTokenSlotWorldPosition(jail, occupants.indexOf(player), occupants.length, true)
  const start = new Vector3(tokenStart.x, 0, tokenStart.z)
  const end = new Vector3(cell.x, 0, cell.z)

  const arriveInCell = () => {
    ctx.setVisualLocation?.(player.id, jail, true)
    ctx.syncVisualState?.(true)
    tokens?.clearOverrideTransform(player.id)
    audioService.playSfx('jail_door')
  }

  const notice = { id: event.eventId, text: 'Bolissi chedk!', tone: 'red' as const }
  const canRenderEscort = scene?.tokenRenderer.group.visible && scene.effectsManager.group.visible
  if (!ctx.specialEventAnimations || ctx.skipCinematics || ctx.reducedMotion || !canRenderEscort) {
    animationPresentation.bannerToast = notice
    arriveInCell()
    return
  }

  const heading = (v: Vector3) => Math.atan2(v.x, v.z)
  const passengerScale = 0.72
  const bedOffset = 0.36 * POLICE_PICKUP_SCALE
  const bedHeight = POLICE_PICKUP_FLOOR + 0.26 * POLICE_PICKUP_SCALE - BOARD_LAYER_Y.TOKENS
  const inward = start.clone().negate().normalize()
  const pickup = start.clone().addScaledVector(inward, 0.44)
  const drop = end.clone().addScaledVector(end.clone().negate().normalize(), 0.43)
  const path = new CatmullRomCurve3(from === jail
    ? [pickup, pickup.clone().lerp(drop, 0.5).add(new Vector3(0.25, 0, 0)), drop]
    : [pickup, pickup.clone().multiplyScalar(0.76), drop.clone().multiplyScalar(0.76), drop])
  const launchDirection = path.getTangentAt(0)
  const arriveDirection = path.getTangentAt(1)
  const parked = pickup.clone().addScaledVector(launchDirection, bedOffset)
  const docked = drop.clone().addScaledVector(arriveDirection, bedOffset)
  const entrySide = new Vector3(inward.z, 0, -inward.x)
  const entry = new CubicBezierCurve3(
    parked.clone().addScaledVector(inward, 1.15).addScaledVector(entrySide, 0.65),
    parked.clone().addScaledVector(inward, 0.52).addScaledVector(entrySide, 0.65),
    parked.clone().addScaledVector(launchDirection, -0.30),
    parked,
  )
  const driverDoor = parked.clone().addScaledVector(entrySide, 0.29)
  const officerBeside = start.clone().addScaledVector(entrySide, 0.24)
  const officer = new Vector3()
  const point = new Vector3()
  const tangent = new Vector3()
  const cruiser = new Vector3()
  const phase = { t: 0 }
  const startYaw = getTokenFacingYaw(from, 'forward')
  const jailYaw = getTokenFacingYaw(jail, 'forward')
  const pickupYaw = heading(launchDirection)
  const unloadYaw = heading(arriveDirection)
  const turn = (a: number, b: number, t: number) => a + gsap.utils.wrap(-Math.PI, Math.PI, b - a) * t

  const showTruck = (position: Vector3, yaw: number, scale = 1) => {
    effects?.setPoliceScene({
      active: true, cruiserX: position.x, cruiserZ: position.z, cruiserYaw: yaw, scale,
    })
  }
  const showOfficer = (position: Vector3, yaw: number, lift = 0) => {
    effects?.setPoliceScene({
      active: true, officerX: position.x, officerZ: position.z, officerYaw: yaw, officerY: lift,
    })
  }

  animationPresentation.movingPlayerId = player.id
  animationPresentation.movingDisplaySpaceId = from
  tokens?.setOverrideTransform(player.id, start.x, 0, start.z, startYaw, false)

  await new Promise<void>((resolve) => {
    const timeline = gsap.timeline({ paused: true })
    let stopSiren: (() => void) | undefined
    const unsubscribe = ctx.onCancel?.(() => {
      timeline.kill()
      stopSiren?.()
      resolve()
    })
    const playPhase = (duration: number, ease: string, update: (t: number) => void) => {
      timeline.fromTo(phase, { t: 0 }, {
        t: 1, duration, ease, immediateRender: false, onUpdate: () => update(phase.t),
      })
    }

    timeline.call(() => { stopSiren = audioService.playSfx('siren') })
    playPhase(0.66, 'power2.out', (t) => {
      showTruck(entry.getPointAt(t, cruiser), heading(entry.getTangentAt(t, tangent)))
    })
    timeline.call(() => {
      animationPresentation.policeAlert = {
        active: true, playerId: player.id, playerName: player.name,
        reason: event.reason ?? notice.text, spaceId: from,
      }
      animationPresentation.bannerToast = notice
    })
    playPhase(0.36, 'sine.inOut', (t) => {
      showOfficer(officer.lerpVectors(driverDoor, officerBeside, t),
        heading(point.subVectors(officerBeside, driverDoor)), Math.sin(t * Math.PI * 2) ** 2 * 0.025)
    })
    playPhase(0.43, 'sine.inOut', (t) => {
      point.lerpVectors(start, pickup, t)
      tokens?.setOverrideTransform(player.id, point.x,
        bedHeight * t + Math.sin(t * Math.PI) * 0.22, point.z, turn(startYaw, pickupYaw, t), false,
        gsap.utils.interpolate(1, passengerScale, t))
      showOfficer(officer.lerpVectors(officerBeside, driverDoor, t),
        heading(point.subVectors(driverDoor, officerBeside)))
    })
    timeline.call(() => effects?.setPoliceScene({ active: true, hideOfficer: true }))
    playPhase(1.63, 'sine.inOut', (t) => {
      path.getPointAt(t, point)
      path.getTangentAt(t, tangent)
      const yaw = heading(tangent)
      cruiser.copy(point).addScaledVector(tangent, bedOffset)
      showTruck(cruiser, yaw)
      tokens?.setOverrideTransform(player.id, point.x, bedHeight, point.z, yaw, false, passengerScale)
    })
    playPhase(0.38, 'sine.inOut', (t) => {
      point.lerpVectors(drop, end, t)
      tokens?.setOverrideTransform(player.id, point.x,
        bedHeight * (1 - t) + Math.sin(t * Math.PI) * 0.15, point.z, turn(unloadYaw, jailYaw, t), false,
        gsap.utils.interpolate(passengerScale, 1, t))
    })
    timeline.call(() => {
      stopSiren?.()
      arriveInCell()
      animationPresentation.movingDisplaySpaceId = jail
      effects?.highlightTile(jail, '#f5c875', 0.55)
      tokens?.triggerLandingPulse(player.id)
    })
    const exitDirection = end.clone().negate().normalize()
    const exitYaw = heading(exitDirection)
    playPhase(0.4, 'power1.in', (t) => {
      const yaw = turn(unloadYaw, exitYaw, t)
      cruiser.copy(docked).addScaledVector(exitDirection, t * 0.35)
      showTruck(cruiser, yaw, 1 - t)
    })
    timeline.call(() => {
      unsubscribe?.()
      resolve()
    })
    if (!ctx.isCancelled()) timeline.timeScale(1 / Math.max(0.1, ctx.durationScale)).play()
  })

  if (ctx.isCancelled()) return
  effects?.setPoliceScene({ active: false })
  animationPresentation.movingPlayerId = null
  animationPresentation.movingDisplaySpaceId = null
  animationPresentation.policeAlert = null
}
