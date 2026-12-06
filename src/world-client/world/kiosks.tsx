"use client"
import { useFrame } from "@react-three/fiber"
import { useEffect, useMemo, useRef } from "react"
import * as THREE from "three"
import { Icon } from "@/app/icons"
import { terrainHeight } from "./map-layout"
import { SHOPS, type ShopSpec } from "./shops"
import { MerchantStall } from "./shop"
import { makeLabelTexture } from "./sprites"

function DiamondBazaar({ spec }: { spec: ShopSpec }) {
  const sign = useMemo(() => makeLabelTexture("MLBB", "#22d3ee"), [])
  return (
    <group position={[spec.position[0], terrainHeight(spec.position[0], spec.position[1]), spec.position[1]]} rotation={[0, spec.facing, 0]}>
      <MerchantStall />
      <sprite position={[0, 6.3, 0]} scale={[6.5, 1.6, 1]}>
        <spriteMaterial map={sign} transparent depthTest={false} />
      </sprite>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
        <ringGeometry args={[5.3, 5.7, 48]} />
        <meshBasicMaterial color="#fbbf24" transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

function NoticeBoard({ spec }: { spec: ShopSpec }) {
  const sign = useMemo(() => makeLabelTexture("NEWS", "#22d3ee"), [])
  return (
    <group position={[spec.position[0], terrainHeight(spec.position[0], spec.position[1]), spec.position[1]]} rotation={[0, spec.facing, 0]}>
      {[-1.7, 1.7].map((x) => (
        <mesh key={x} position={[x, 1.4, 0]} castShadow>
          <cylinderGeometry args={[0.12, 0.16, 2.8, 8]} />
          <meshStandardMaterial color="#6b452b" roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 2.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.2, 2.7, 0.24]} />
        <meshStandardMaterial color="#b98a51" roughness={0.9} />
      </mesh>
      <mesh position={[0, 4.05, 0]} castShadow>
        <boxGeometry args={[4.7, 0.22, 0.8]} />
        <meshStandardMaterial color="#7c4a28" roughness={0.9} />
      </mesh>
      {[
        [-1.2, 2.5, 0.8, "#fde68a"],
        [0.9, 1.9, -0.7, "#a5f3fc"],
        [-0.2, 1.3, 0.4, "#f9a8d4"],
      ].map(([x, y, rotation, color], index) => (
        <mesh key={index} position={[Number(x), Number(y), 0.2]} rotation={[0, 0, Number(rotation)]}>
          <planeGeometry args={[1.4, 0.9]} />
          <meshBasicMaterial color={String(color)} />
        </mesh>
      ))}
      <sprite position={[0, 5.1, 0]} scale={[4.2, 1.05, 1]}>
        <spriteMaterial map={sign} transparent depthTest={false} />
      </sprite>
    </group>
  )
}

function GamePortal({ spec }: { spec: ShopSpec }) {
  const label = spec.id.toUpperCase()
  const color = spec.id === "mlbb" ? "#22d3ee" : "#f59e0b"
  const sign = useMemo(() => makeLabelTexture(spec.enabled ? label : `${label} · SOON`, color), [label, color, spec.enabled])
  const ring = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (ring.current) ring.current.rotation.z = clock.elapsedTime * 0.18
  })
  return (
    <group position={[spec.position[0], terrainHeight(spec.position[0], spec.position[1]), spec.position[1]]} rotation={[0, spec.facing, 0]}>
      {[-1.8, 1.8].map((x) => (
        <mesh key={x} position={[x, 1.9, 0]} castShadow>
          <boxGeometry args={[0.3, 3.8, 0.3]} />
          <meshStandardMaterial color="#334155" emissive={color} emissiveIntensity={0.25} />
        </mesh>
      ))}
      <mesh position={[0, 3.9, 0]} castShadow>
        <boxGeometry args={[4.3, 0.3, 0.34]} />
        <meshStandardMaterial color="#334155" emissive={color} emissiveIntensity={0.4} />
      </mesh>
      <mesh ref={ring} position={[0, 2.1, 0]}>
        <torusGeometry args={[1.2, 0.06, 8, 40]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={spec.enabled ? 1.8 : 0.2} transparent opacity={spec.enabled ? 1 : 0.45} />
      </mesh>
      <mesh position={[0, 2.1, 0]}>
        <circleGeometry args={[1.08, 36]} />
        <meshBasicMaterial color={color} transparent opacity={spec.enabled ? 0.18 : 0.06} side={THREE.DoubleSide} />
      </mesh>
      {!spec.enabled ? (
        <>
          <mesh position={[0, 1.5, 0.08]} rotation={[0, 0, 0.6]}>
            <boxGeometry args={[3.8, 0.28, 0.12]} />
            <meshStandardMaterial color="#7c4a28" roughness={0.95} />
          </mesh>
          <mesh position={[0, 2.6, 0.08]} rotation={[0, 0, -0.6]}>
            <boxGeometry args={[3.8, 0.28, 0.12]} />
            <meshStandardMaterial color="#7c4a28" roughness={0.95} />
          </mesh>
        </>
      ) : null}
      <sprite position={[0, 5.1, 0]} scale={[6.5, 1.5, 1]}>
        <spriteMaterial map={sign} transparent depthTest={false} />
      </sprite>
    </group>
  )
}

function Kiosk({ spec }: { spec: ShopSpec }) {
  if (spec.variant === "bazaar") return <DiamondBazaar spec={spec} />
  return <GamePortal spec={spec} />
}

export function Kiosks({
  playerRef,
  onOpen,
  onNear,
}: {
  playerRef: React.RefObject<THREE.Group | null>
  onOpen: (id: string) => void
  onNear: (id: string | null) => void
}) {
  const near = useRef<string | null>(null)
  useFrame(() => {
    const player = playerRef.current
    if (!player) return
    const next = SHOPS.filter((shop) => shop.enabled).find((shop) => {
      const [x, z] = shop.position
      return Math.hypot(player.position.x - x, player.position.z - z) < shop.radius
    })
    const nextId = next?.id ?? null
    if (nextId !== near.current) {
      near.current = nextId
      onNear(nextId)
    }
  })
  useEffect(() => () => onNear(null), [onNear])
  return (
    <>
      {SHOPS.map((spec) => (
        <group
          key={spec.id}
          onClick={(event) => {
            event.stopPropagation()
            onOpen(spec.id)
          }}
          onPointerOver={() => {
            document.body.style.cursor = "pointer"
          }}
          onPointerOut={() => {
            document.body.style.cursor = ""
          }}
        >
          <Kiosk spec={spec} />
        </group>
      ))}
    </>
  )
}
