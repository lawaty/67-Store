"use client"
/**
 * Full-bleed 4FuN battlefield: daylight, an isometric lane map, a walkable
 * hero, a merchant shop, and a small roster of original characters.
 */
import { useThree } from "@react-three/fiber"
import { useMemo, useRef } from "react"
import * as THREE from "three"
import { CameraRig } from "./world/camera"
import { Effects } from "./world/effects"
import { Player, RosterNpcs } from "./world/heroes"
import { ROSTER, heroById } from "./world/roster"
import { Kiosks } from "./world/kiosks"
import { DummyField, type DummyApi } from "./world/dummies"
import type { CircleCollider } from "./world/colliders"
import { Bridge, GrassAndFlowers, Lane, River, Rocks, Terrain, Trees } from "./world/terrain"

export function CityScene({
  heroId,
  reduced,
  inputLocked,
  onOpenShop,
  onNearShop,
}: {
  heroId: string
  reduced: boolean
  inputLocked: boolean
  onOpenShop: (id: string) => void
  onNearShop: (id: string | null) => void
}) {
  const playerRef = useRef<THREE.Group>(null)
  const dynamic = useRef<Array<CircleCollider | null>>(Array.from({ length: ROSTER.length }, () => null))
  const dummyRef = useRef<DummyApi | null>(null)
  const width = useThree(({ size }) => size.width)
  const hero = heroById(heroId)

  return (
    <>
      <SkyDome />
      <Clouds />
      <fog attach="fog" args={["#cfe8f5", 45, 78]} />
      <ambientLight intensity={0.55} />
      <hemisphereLight args={["#dff4ff", "#3b5f2d", 0.9]} />
      <directionalLight
        position={[18, 28, 12]}
        intensity={2.6}
        color="#fff2d6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-near={1}
        shadow-camera-far={90}
        shadow-bias={-0.0002}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.75, 0]} receiveShadow>
        <planeGeometry args={[220, 220]} />
        <meshStandardMaterial color="#3f6732" roughness={1} />
      </mesh>
      <Terrain />
      <River />
      <Lane />
      <Bridge />
      <Trees />
      <Rocks />
      <GrassAndFlowers />
      <DummyField ref={dummyRef} />
      <Kiosks playerRef={playerRef} onOpen={onOpenShop} onNear={onNearShop} />
      <RosterNpcs selectedId={hero.id} reduced={reduced} dynamic={dynamic} />
      <Player hero={hero} playerRef={playerRef} reduced={reduced} inputLocked={inputLocked} dynamic={dynamic} dummyRef={dummyRef} />
      <CameraRig target={playerRef} />
      <Effects enabled={width >= 768 && !reduced} />
    </>
  )
}

function SkyDome() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          top: { value: new THREE.Color("#4aa8d8") },
          horizon: { value: new THREE.Color("#e8f4dd") },
        },
        vertexShader: `
          varying vec3 vWorld;
          void main() {
            vWorld = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 top;
          uniform vec3 horizon;
          varying vec3 vWorld;
          void main() {
            float h = clamp(normalize(vWorld).y * 0.5 + 0.5, 0.0, 1.0);
            gl_FragColor = vec4(mix(horizon, top, smoothstep(0.42, 0.92, h)), 1.0);
          }
        `,
      }),
    [],
  )
  return (
    <mesh scale={[220, 220, 220]} renderOrder={-1}>
      <sphereGeometry args={[1, 32, 16]} />
      <primitive object={material} attach="material" />
    </mesh>
  )
}

const CLOUDS: readonly [number, number, number, number][] = [
  [-28, 21, -24, 1.2],
  [18, 24, -34, 1.5],
  [34, 19, 8, 1.0],
  [-38, 23, 12, 1.35],
]

function Clouds() {
  return (
    <group>
      {CLOUDS.map(([x, y, z, scale], index) => (
        <group key={index} position={[x, y, z]} scale={scale}>
          <mesh>
            <sphereGeometry args={[2.2, 12, 8]} />
            <meshStandardMaterial color="#f8fafc" roughness={1} transparent opacity={0.85} />
          </mesh>
          <mesh position={[1.6, 0.25, 0.2]}>
            <sphereGeometry args={[1.5, 10, 7]} />
            <meshStandardMaterial color="#f1f5f9" roughness={1} transparent opacity={0.82} />
          </mesh>
          <mesh position={[-1.5, 0.15, -0.1]}>
            <sphereGeometry args={[1.35, 10, 7]} />
            <meshStandardMaterial color="#e2e8f0" roughness={1} transparent opacity={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

