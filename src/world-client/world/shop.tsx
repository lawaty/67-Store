"use client"
/**
 * The merchant's diamond plaza. Walking close raises the overlay prompt; the
 * stall, merchant, and crystals are all clickable and open the real top-up flow.
 */
import { useFrame } from "@react-three/fiber"
import { useEffect, useMemo, useRef, type RefObject } from "react"
import * as THREE from "three"
import { SHOP_POSITION, terrainHeight } from "./map-layout"
import { makeLabelTexture } from "./sprites"
import { KaykitAvatar } from "./heroes"

function DiamondCrystal({ position, scale = 1, color = "#67e8f9" }: { position: [number, number, number]; scale?: number; color?: string }) {
  return (
    <mesh position={position} scale={scale} castShadow>
      <octahedronGeometry args={[0.28, 0]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.8} metalness={0.55} roughness={0.15} />
    </mesh>
  )
}

function CardboardBox({
  position,
  rotation = 0,
  open = false,
}: {
  position: [number, number, number]
  rotation?: number
  open?: boolean
}) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.32, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.9, 0.64, 0.72]} />
        <meshStandardMaterial color="#bf8551" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.65, 0]} rotation={[0, 0, 0.02]} castShadow>
        <boxGeometry args={[0.12, 0.66, 0.74]} />
        <meshStandardMaterial color="#e7c08b" roughness={0.9} />
      </mesh>
      {open ? (
        <>
          <mesh position={[-0.5, 0.62, 0]} rotation={[0, 0, -0.55]}>
            <boxGeometry args={[0.75, 0.04, 0.7]} />
            <meshStandardMaterial color="#a96d3d" roughness={0.95} />
          </mesh>
          <mesh position={[0.5, 0.62, 0]} rotation={[0, 0, 0.55]}>
            <boxGeometry args={[0.75, 0.04, 0.7]} />
            <meshStandardMaterial color="#a96d3d" roughness={0.95} />
          </mesh>
          <DiamondCrystal position={[-0.18, 0.68, 0.08]} scale={0.7} />
          <DiamondCrystal position={[0.18, 0.72, -0.05]} scale={0.58} color="#fde68a" />
        </>
      ) : null}
    </group>
  )
}

export function MerchantStall() {
  return (
    <group>
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <cylinderGeometry args={[6.4, 6.8, 0.16, 28]} />
        <meshStandardMaterial color="#8f8a78" roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.18, 0]} receiveShadow>
        <cylinderGeometry args={[5.4, 5.6, 0.12, 28]} />
        <meshStandardMaterial color="#b1a68c" roughness={0.9} />
      </mesh>

      {[-3.1, 3.1].map((x) => (
        <group key={x}>
          <mesh position={[x, 2.1, -2.4]} castShadow>
            <cylinderGeometry args={[0.12, 0.16, 4.2, 8]} />
            <meshStandardMaterial color="#6b452b" roughness={0.9} />
          </mesh>
          <mesh position={[x, 2.1, 2.4]} castShadow>
            <cylinderGeometry args={[0.12, 0.16, 4.2, 8]} />
            <meshStandardMaterial color="#6b452b" roughness={0.9} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 4.3, 0]} castShadow>
        <boxGeometry args={[7.1, 0.32, 5.6]} />
        <meshStandardMaterial color="#b91c1c" roughness={0.82} />
      </mesh>
      {[-2.5, 0, 2.5].map((x) => (
        <mesh key={x} position={[x, 4.48, 0]} castShadow>
          <boxGeometry args={[0.55, 0.06, 5.7]} />
          <meshStandardMaterial color="#fef3c7" roughness={0.8} />
        </mesh>
      ))}

      <group position={[0, 0, 0.9]}>
        <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.6, 0.22, 1.7]} />
          <meshStandardMaterial color="#8b5e3b" roughness={0.9} />
        </mesh>
        {[-1.45, 1.45].map((x) => (
          <mesh key={x} position={[x, 0.55, 0]} castShadow>
            <boxGeometry args={[0.18, 1.1, 0.18]} />
            <meshStandardMaterial color="#6b452b" roughness={0.9} />
          </mesh>
        ))}
        <DiamondCrystal position={[-1.05, 1.38, 0.15]} scale={0.9} />
        <DiamondCrystal position={[-0.45, 1.32, -0.1]} scale={0.55} color="#fde68a" />
        <DiamondCrystal position={[0.35, 1.4, 0.05]} scale={0.75} />
        <DiamondCrystal position={[0.95, 1.3, -0.15]} scale={0.5} color="#e879f9" />
      </group>

      <group position={[0, 0, -1.35]} scale={0.95} rotation={[0, Math.PI, 0]}>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.72, 0.84, 32]} />
          <meshBasicMaterial color="#fbbf24" transparent opacity={0.18} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <KaykitAvatar model="/models/kaykit/Rogue_Hooded.glb?v=3" animation="sit" />
      </group>

      <CardboardBox position={[3.4, 0, 1.9]} rotation={-0.3} open />
      <CardboardBox position={[4.1, 0, 0.8]} rotation={0.5} />
      <CardboardBox position={[3.3, 0, -0.2]} rotation={0.15} open />
      <CardboardBox position={[-3.5, 0, 1.8]} rotation={0.4} />
      <CardboardBox position={[-3.9, 0, 0.5]} rotation={-0.2} open />
      <CardboardBox position={[-3.2, 0, -0.7]} rotation={0.2} />
      <DiamondCrystal position={[4.4, 0.9, 2.3]} scale={1.1} color="#fde68a" />

    </group>
  )
}

export function Shop({
  playerRef,
  onShop,
  onNear,
}: {
  playerRef: RefObject<THREE.Group | null>
  onShop: () => void
  onNear: (near: boolean) => void
}) {
  const sign = useMemo(() => makeLabelTexture("DIAMONDS", "#fbbf24"), [])
  const near = useRef(false)
  const y = terrainHeight(SHOP_POSITION[0], SHOP_POSITION[1])
  useFrame(() => {
    const player = playerRef.current
    if (!player) return
    const next = Math.hypot(player.position.x - SHOP_POSITION[0], player.position.z - SHOP_POSITION[1]) < 4.2
    if (next !== near.current) {
      near.current = next
      onNear(next)
    }
  })
  useEffect(() => () => onNear(false), [onNear])
  return (
    <group
      position={[SHOP_POSITION[0], y, SHOP_POSITION[1]]}
      onClick={(event) => {
        event.stopPropagation()
        onShop()
      }}
      onPointerOver={() => {
        document.body.style.cursor = "pointer"
      }}
      onPointerOut={() => {
        document.body.style.cursor = ""
      }}
    >
      <MerchantStall />
      <sprite position={[0, 6.3, 0]} scale={[5.2, 1.3, 1]}>
        <spriteMaterial map={sign} transparent depthTest={false} />
      </sprite>
      <pointLight position={[0, 3.4, 1.5]} intensity={12} distance={10} color="#fbbf24" />
    </group>
  )
}
