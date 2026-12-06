"use client"
import { useFrame } from "@react-three/fiber"
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react"
import * as THREE from "three"
import { DUMMY_POSITIONS, terrainHeight } from "./map-layout"
import { DUMMY_IDS, type CombatTarget } from "./combat"

export type DummyApi = {
  targets: () => CombatTarget[]
  hit: (ids: readonly string[]) => void
}

type DummyState = { health: number; down: boolean }

function Dummy({
  index,
  x,
  z,
  state,
  hitAt,
}: {
  index: number
  x: number
  z: number
  state: DummyState
  hitAt: React.RefObject<number[]>
}) {
  const group = useRef<THREE.Group>(null)
  useFrame(() => {
    if (!group.current) return
    if (state.down) {
      group.current.rotation.x = -Math.PI / 2
      group.current.rotation.z = 0
      return
    }
    group.current.rotation.x = 0
    const age = performance.now() / 1000 - hitAt.current[index]
    group.current.rotation.z = age < 0.38 ? Math.sin(age * 44) * 0.16 * (1 - age / 0.38) : 0
  })
  const y = terrainHeight(x, z)
  return (
    <group ref={group} position={[x, y, z]}>
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <cylinderGeometry args={[0.72, 0.88, 0.14, 16]} />
        <meshStandardMaterial color="#6d5333" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.9, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.12, 1.7, 8]} />
        <meshStandardMaterial color="#6b452b" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.35, 0]} castShadow>
        <capsuleGeometry args={[0.42, 0.58, 5, 10]} />
        <meshStandardMaterial color="#d9a441" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.98, 0]} castShadow>
        <sphereGeometry args={[0.4, 12, 12]} />
        <meshStandardMaterial color="#e8c26a" roughness={0.9} />
      </mesh>
      <mesh position={[0, 1.35, 0]} castShadow>
        <boxGeometry args={[1.35, 0.12, 0.12]} />
        <meshStandardMaterial color="#7c4a28" roughness={0.9} />
      </mesh>
      {[-0.65, 0.65].map((side) => (
        <mesh key={side} position={[side, 1.35, 0]} castShadow>
          <capsuleGeometry args={[0.07, 0.38, 4, 7]} />
          <meshStandardMaterial color="#d9a441" roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 1.62, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.27, 0.035, 6, 18]} />
        <meshStandardMaterial color="#b91c1c" roughness={0.7} />
      </mesh>
      <group position={[0, 2.58, 0]}>
        <mesh>
          <boxGeometry args={[1.1, 0.12, 0.06]} />
          <meshBasicMaterial color="#3f2a16" />
        </mesh>
        <mesh position={[-0.5 + (state.health / 3) * 0.5, 0, 0]}>
          <boxGeometry args={[Math.max(0.01, (state.health / 3) * 1.05), 0.09, 0.07]} />
          <meshBasicMaterial color={state.health > 1 ? "#4ade80" : "#f87171"} />
        </mesh>
      </group>
    </group>
  )
}

export const DummyField = forwardRef<DummyApi>(function DummyField(_props, ref) {
  const [states, setStates] = useState<DummyState[]>(() => DUMMY_POSITIONS.map(() => ({ health: 3, down: false })))
  const hitAt = useRef<number[]>(DUMMY_POSITIONS.map(() => 0))
  const timers = useRef<Array<ReturnType<typeof setTimeout> | null>>(DUMMY_POSITIONS.map(() => null))

  useEffect(() => {
    const slots = timers.current
    return () => {
      for (const timer of slots) if (timer !== null) clearTimeout(timer)
    }
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      targets: () =>
        DUMMY_POSITIONS.map(([x, z], index) => ({ id: DUMMY_IDS[index], x, z })).filter(
          (_, index) => !states[index].down,
        ),
      hit: (ids) => {
        const now = performance.now() / 1000
        const next = states.map((state, index) => {
          if (!ids.includes(DUMMY_IDS[index]) || state.down) return state
          hitAt.current[index] = now
          const health = Math.max(0, state.health - 1)
          if (health === 0 && timers.current[index] === null) {
            timers.current[index] = setTimeout(() => {
              setStates((current) => current.map((item, slot) => (slot === index ? { health: 3, down: false } : item)))
              timers.current[index] = null
            }, 6000)
          }
          return { health, down: health === 0 }
        })
        setStates(next)
      },
    }),
    [states],
  )

  return (
    <>
      {DUMMY_POSITIONS.map(([x, z], index) => (
        <Dummy key={DUMMY_IDS[index]} index={index} x={x} z={z} state={states[index]} hitAt={hitAt} />
      ))}
    </>
  )
})
