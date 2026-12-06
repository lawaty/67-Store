"use client"
/**
 * Original, data-driven chibi heroes. The selected roster entry is the player;
 * every other entry stands or patrols in the world.
 */
import { Trail, useAnimations, useGLTF } from "@react-three/drei"
import { useFrame } from "@react-three/fiber"
import { useEffect, useMemo, useRef, useState, type RefObject } from "react"
import * as THREE from "three"
import { PLAYER_SPAWN, WORLD, clamp, terrainHeight } from "./map-layout"
import { NPC_RADIUS, PLAYER_RADIUS, resolveMove, staticColliders, type CircleCollider } from "./colliders"
import { attackSpecFor, meleeHit } from "./combat"
import type { DummyApi } from "./dummies"
import { requestDash, touchInput } from "./touch-input"
import { getControls, normalizeKey, type ControlAction } from "./control-settings"
import { minimapState } from "./minimap-state"
import { cooldownState } from "./cooldown-state"
import { ROSTER, type HeroDefinition } from "./roster"
import { makeLabelTexture } from "./sprites"

const ACCESSORY = /(Sword|Shield|Axe|Crossbow|Spellbook|Wand|Knife|Dagger|Staff|Arrow|Quiver|Offhand)/i
const MODEL_PATHS = [
  "/models/kaykit/Knight.glb?v=3",
  "/models/kaykit/Mage.glb?v=3",
  "/models/kaykit/Rogue.glb?v=3",
  "/models/kaykit/Barbarian.glb?v=3",
  "/models/kaykit/Rogue_Hooded.glb?v=3",
] as const

export type AvatarAnimation = "idle" | "walk" | "sit" | "attack" | "cast" | "wave" | "dash"

/** KayKit CC0 character retargeted to a consistent 2.15-unit height. */
export function KaykitAvatar({
  model,
  scale = 1,
  animation = "idle",
}: {
  model: string
  scale?: number
  animation?: AvatarAnimation
}) {
  const group = useRef<THREE.Group>(null)
  const { scene, animations } = useGLTF(model)
  const { actions } = useAnimations(animations, group)
  const normalized = useMemo(() => {
    scene.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return
      child.castShadow = true
      child.receiveShadow = true
      if (ACCESSORY.test(child.name)) child.visible = false
    })
    scene.updateMatrixWorld(true)
    const box = new THREE.Box3()
    scene.traverse((child) => {
      if (child instanceof THREE.Mesh && child.visible) box.expandByObject(child)
    })
    const size = box.getSize(new THREE.Vector3())
    const factor = 2.5 / (size.y || 2.4)
    return { scene, factor, offset: -box.min.y * factor }
  }, [scene])

  useEffect(() => {
    const clip =
      animation === "sit"
        ? "Sit_Chair_Idle"
        : animation === "walk"
          ? "Walking_A"
          : animation === "attack"
            ? "1H_Melee_Attack_Slice_Horizontal"
            : animation === "cast"
              ? "Spellcast_Shoot"
              : animation === "wave"
                ? "Cheer"
                : animation === "dash"
                  ? "Walking_A"
                  : "Idle"
    const next = actions[clip]
    if (!next) return
    next.reset()
    next.setEffectiveTimeScale(animation === "attack" || animation === "cast" ? 1.65 : 1)
    next.fadeIn(0.18).play()
    return () => {
      next.fadeOut(0.18)
    }
  }, [actions, animation])

  return (
    <group ref={group} scale={scale}>
      <group scale={normalized.factor} position={[0, normalized.offset, 0]}>
        <primitive object={normalized.scene} />
      </group>
    </group>
  )
}

function Nameplate({ name, color }: { name: string; color: string }) {
  const texture = useMemo(() => makeLabelTexture(name, color), [name, color])
  return (
    <sprite position={[0, 2.95, 0]} scale={[2.8, 0.7, 1]}>
      <spriteMaterial map={texture} transparent depthTest={false} />
    </sprite>
  )
}

function SlashEffect({ color }: { color: string }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const phase = (clock.elapsedTime * 4.2) % 1
    ref.current.rotation.z = -1.15 + phase * 2.3
    ref.current.scale.setScalar(0.9 + phase * 0.55)
  })
  return (
    <mesh ref={ref} position={[0, 1.3, -1.05]}>
      <ringGeometry args={[0.65, 1.8, 32, 1, 0, 2.3]} />
      <meshBasicMaterial color={color} transparent opacity={0.72} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}

function GroundRing({ color }: { color: string }) {
  return (
    <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.72, 0.84, 32]} />
      <meshBasicMaterial color={color} transparent opacity={0.18} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}

function AttackRange({
  hero,
  playerRef,
  dummyRef,
  scale,
}: {
  hero: HeroDefinition
  playerRef: RefObject<THREE.Group | null>
  dummyRef: RefObject<DummyApi | null>
  scale: number
}) {
  const ring = useRef<THREE.Mesh>(null)
  const spec = attackSpecFor(hero)
  const radius = spec.range / scale
  useFrame(() => {
    const material = ring.current?.material
    if (!(material instanceof THREE.MeshBasicMaterial)) return
    const player = playerRef.current
    const targets = dummyRef.current?.targets() ?? []
    const inRange =
      player !== null &&
      targets.some(
        (target) =>
          meleeHit(player.position.x, player.position.z, player.rotation.y, spec, [target]).length > 0,
      )
    material.color.set(inRange ? "#4ade80" : "#67e8f9")
    material.opacity = inRange ? 0.3 : 0.13
  })
  return (
    <mesh ref={ring} position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius - 0.05, radius, 64]} />
      <meshBasicMaterial color="#67e8f9" transparent opacity={0.13} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  )
}

function HeroAvatar({
  hero,
  reduced = false,
  moving = false,
  attacking = false,
  dashing = false,
}: {
  hero: HeroDefinition
  reduced?: boolean
  moving?: boolean
  attacking?: boolean
  dashing?: boolean
}) {
  const action = attacking
    ? attackSpecFor(hero).clip === "cast"
      ? "cast"
      : "attack"
    : dashing
      ? "dash"
      : reduced
        ? "idle"
        : moving
          ? "walk"
          : "idle"
  return (
    <group>
      <GroundRing color={hero.color} />
      <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.6, 20]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.32} />
      </mesh>
      <KaykitAvatar model={hero.model} scale={1} animation={action} />
      <Nameplate name={hero.name} color={hero.color} />
    </group>
  )
}

export function RosterNpcs({
  selectedId,
  reduced,
  dynamic,
}: {
  selectedId: string
  reduced: boolean
  dynamic: RefObject<Array<CircleCollider | null>>
}) {
  return (
    <>
      {ROSTER.map((hero, slot) =>
        hero.id !== selectedId ? <Npc key={hero.id} hero={hero} index={slot} slot={slot} reduced={reduced} dynamic={dynamic} /> : null,
      )}
    </>
  )
}

function Npc({
  hero,
  index,
  slot,
  reduced,
  dynamic,
}: {
  hero: HeroDefinition
  index: number
  slot: number
  reduced: boolean
  dynamic: RefObject<Array<CircleCollider | null>>
}) {
  const group = useRef<THREE.Group>(null)
  const base = useMemo(() => {
    const [x, z] = hero.home
    return new THREE.Vector3(x, terrainHeight(x, z), z)
  }, [hero])
  useFrame(({ clock }) => {
    if (!group.current) return
    if (!reduced) {
      const t = clock.elapsedTime
      const phase = index * 1.7
      group.current.position.x = base.x + Math.sin(t * 0.25 + phase) * 2.1
      group.current.position.z = base.z + Math.cos(t * 0.2 + phase) * 1.4
      group.current.position.y = terrainHeight(group.current.position.x, group.current.position.z)
      group.current.rotation.y = Math.sin(t * 0.25 + phase) * 0.6
    }
    dynamic.current[slot] = { kind: "circle", x: group.current.position.x, z: group.current.position.z, r: NPC_RADIUS }
    minimapState.npcs[slot] = { x: group.current.position.x, z: group.current.position.z }
  })
  useEffect(() => () => {
    dynamic.current[slot] = null
    minimapState.npcs[slot] = null
  }, [dynamic, slot])
  return (
    <group ref={group} position={base} scale={hero.scale}>
      <HeroAvatar hero={hero} reduced={reduced} />
    </group>
  )
}

function turnedToward(player: THREE.Group, dx: number, dz: number, delta: number) {
  const heading = Math.atan2(-dx, -dz)
  let turn = heading - player.rotation.y
  turn = Math.atan2(Math.sin(turn), Math.cos(turn))
  player.rotation.y += turn * Math.min(1, delta * 7)
}

const WALK_SPEED = 3.4
const DASH_SPEED = 12
const DASH_MS = 190
const DASH_COOLDOWN_MS = 2500

export function Player({
  hero,
  playerRef,
  reduced,
  inputLocked,
  dynamic,
  dummyRef,
}: {
  hero: HeroDefinition
  playerRef: RefObject<THREE.Group | null>
  reduced: boolean
  inputLocked: boolean
  dynamic: RefObject<Array<CircleCollider | null>>
  dummyRef: RefObject<DummyApi | null>
}) {
  const colliders = useMemo(staticColliders, [])
  const keys = useRef(new Set<ControlAction>())
  const lastMoveDir = useRef(new THREE.Vector2(0, 0))
  const dashDirection = useRef(new THREE.Vector2(0, -1))
  const [moving, setMoving] = useState(false)
  const [attacking, setAttacking] = useState(false)
  const [dashing, setDashing] = useState(false)
  const movingRef = useRef(false)
  const lastAttack = useRef(0)
  const attackTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dashTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dashUntil = useRef(0)
  const dashReady = useRef(0)

  useEffect(() => () => {
    if (attackTimer.current !== null) clearTimeout(attackTimer.current)
    if (dashTimer.current !== null) clearTimeout(dashTimer.current)
  }, [])

  const attack = () => {
    if (inputLocked) return
    const now = performance.now()
    const spec = attackSpecFor(hero)
    if (now < lastAttack.current) return
    lastAttack.current = now + spec.cooldown * 1000
    setAttacking(true)
    if (attackTimer.current !== null) clearTimeout(attackTimer.current)
    attackTimer.current = setTimeout(() => setAttacking(false), 360)
    const player = playerRef.current
    if (!player || !dummyRef.current) return
    const hits = meleeHit(player.position.x, player.position.z, player.rotation.y, spec, dummyRef.current.targets())
    if (hits.length > 0) dummyRef.current.hit(hits)
  }

  useEffect(() => {
    if (inputLocked) {
      keys.current.clear()
      return
    }
    const typing = (event: KeyboardEvent) => {
      const node = event.target as HTMLElement | null
      return typeof node?.closest === "function" && Boolean(node.closest("input, textarea, select, [contenteditable='true']"))
    }
    const down = (event: KeyboardEvent) => {
      if (typing(event)) return
      const controls = getControls()
      const key = normalizeKey(event.key)
      const movement = (["forward", "back", "left", "right"] as const).find((action) => controls[action] === key)
      if (movement) {
        event.preventDefault()
        keys.current.add(movement)
      }
      if (key === controls.attack && !event.repeat) {
        event.preventDefault()
        attack()
      }
      if (key === controls.dash && !event.repeat) {
        event.preventDefault()
        requestDash()
      }
    }
    const up = (event: KeyboardEvent) => {
      const controls = getControls()
      const key = normalizeKey(event.key)
      const movement = (["forward", "back", "left", "right"] as const).find((action) => controls[action] === key)
      if (movement) keys.current.delete(movement)
    }
    const onAttack = () => attack()
    window.addEventListener("keydown", down)
    window.addEventListener("keyup", up)
    window.addEventListener("fun-attack", onAttack)
    return () => {
      window.removeEventListener("keydown", down)
      window.removeEventListener("keyup", up)
      window.removeEventListener("fun-attack", onAttack)
    }
  }, [hero, inputLocked])

  useFrame((_, delta) => {
    const player = playerRef.current
    if (!player) return
    const now = performance.now()
    const spec = attackSpecFor(hero)
    cooldownState.attackTotal = spec.cooldown
    cooldownState.attackRemaining = Math.max(0, (lastAttack.current - now) / 1000)
    cooldownState.dashTotal = DASH_COOLDOWN_MS / 1000
    cooldownState.dashRemaining = Math.max(0, (dashReady.current - now) / 1000)
    if (inputLocked) {
      touchInput.dashRequested = false
      return
    }
    let dx = 0
    let dz = 0
    if (keys.current.has("left")) dx -= 1
    if (keys.current.has("right")) dx += 1
    if (keys.current.has("forward")) dz -= 1
    if (keys.current.has("back")) dz += 1

    const joyLength = Math.hypot(touchInput.x, touchInput.z)
    if (joyLength > 0.08) {
      dx = touchInput.x
      dz = touchInput.z
    }
    const inputLength = Math.hypot(dx, dz)
    if (inputLength > 0.08) {
      lastMoveDir.current.set(dx / inputLength, dz / inputLength)
    }

    if (touchInput.dashRequested) {
      if (now >= dashReady.current) {
        touchInput.dashRequested = false
        const hasLast = lastMoveDir.current.lengthSq() > 0.01
        dashDirection.current.set(
          inputLength > 0.08 ? dx / inputLength : hasLast ? lastMoveDir.current.x : -Math.sin(player.rotation.y),
          inputLength > 0.08 ? dz / inputLength : hasLast ? lastMoveDir.current.y : -Math.cos(player.rotation.y),
        )
        dashUntil.current = now + DASH_MS
        dashReady.current = now + DASH_COOLDOWN_MS
        setDashing(true)
        if (dashTimer.current !== null) clearTimeout(dashTimer.current)
        dashTimer.current = setTimeout(() => setDashing(false), DASH_MS + 80)
      } else if (now - touchInput.dashRequestedAt > 200) {
        touchInput.dashRequested = false
      }
    }

    const extra = dynamic.current.filter((item): item is CircleCollider => item !== null)
    const beforeX = player.position.x
    const beforeZ = player.position.z
    let moved = false

    if (now < dashUntil.current) {
      const direction = dashDirection.current
      const next = resolveMove(beforeX, beforeZ, direction.x * DASH_SPEED * delta, direction.y * DASH_SPEED * delta, PLAYER_RADIUS, colliders, extra)
      player.position.x = next.x
      player.position.z = next.z
      turnedToward(player, direction.x, direction.y, delta)
      moved = Math.hypot(next.x - beforeX, next.z - beforeZ) > 0.002
    } else if (dx !== 0 || dz !== 0) {
      const length = Math.hypot(dx, dz)
      const step = WALK_SPEED * delta
      const next = resolveMove(beforeX, beforeZ, (dx / length) * step, (dz / length) * step, PLAYER_RADIUS, colliders, extra)
      player.position.x = next.x
      player.position.z = next.z
      turnedToward(player, dx, dz, delta)
      moved = Math.hypot(next.x - beforeX, next.z - beforeZ) > 0.002
    }

    if (moved !== movingRef.current) {
      movingRef.current = moved
      setMoving(moved)
    }
    player.position.x = clamp(player.position.x, WORLD.play.minX, WORLD.play.maxX)
    player.position.z = clamp(player.position.z, WORLD.play.minZ, WORLD.play.maxZ)
    player.position.y = terrainHeight(player.position.x, player.position.z)
    minimapState.player = { x: player.position.x, z: player.position.z, rotation: player.rotation.y }
  })



  return (
    <>
      <group ref={playerRef} position={[PLAYER_SPAWN[0], terrainHeight(PLAYER_SPAWN[0], PLAYER_SPAWN[1]), PLAYER_SPAWN[1]]} scale={hero.scale}>
        <AttackRange hero={hero} playerRef={playerRef} dummyRef={dummyRef} scale={hero.scale} />
        <HeroAvatar hero={hero} reduced={reduced} moving={moving} attacking={attacking} dashing={dashing} />
        {attacking ? <SlashEffect color={hero.color} /> : null}
      </group>
      {dashing ? (
        <Trail target={playerRef as RefObject<THREE.Object3D>} width={1.4} length={5} color="#67e8f9" attenuation={(value) => value * value}>
          <mesh visible={false}>
            <sphereGeometry args={[0.05, 6, 6]} />
            <meshBasicMaterial />
          </mesh>
        </Trail>
      ) : null}
    </>
  )
}

for (const path of MODEL_PATHS) {
  useGLTF.preload(path)
}
