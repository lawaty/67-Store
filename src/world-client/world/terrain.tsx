"use client"
/**
 * Procedural MOBA island: sculpted grass, carved river with moving water,
 * a dirt lane, a plank bridge, and instanced foliage and rocks.
 */
import { useFrame } from "@react-three/fiber"
import { useLayoutEffect, useMemo, useRef } from "react"
import * as THREE from "three"
import {
  BRIDGE,
  FLOWERS,
  GRASS,
  LANE,
  RIVER,
  ROCKS,
  TREES,
  WORLD,
  clamp,
  laneDistance,
  riverDistance,
  terrainHeight,
} from "./map-layout"

type Point = readonly [number, number]

function ribbonGeometry(points: readonly Point[], width: number, y: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, y, z)))
  const segments = 120
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let index = 0; index <= segments; index += 1) {
    const t = index / segments
    const point = curve.getPoint(t)
    const tangent = curve.getTangent(t)
    const side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize().multiplyScalar(width / 2)
    positions.push(point.x + side.x, point.y, point.z + side.z)
    positions.push(point.x - side.x, point.y, point.z - side.z)
    uvs.push(0, t * 3, 1, t * 3)
    if (index < segments) {
      const base = index * 2
      indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function makeWaterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 256
  canvas.height = 256
  const context = canvas.getContext("2d")
  if (context) {
    const gradient = context.createLinearGradient(0, 0, 256, 256)
    gradient.addColorStop(0, "#0e7490")
    gradient.addColorStop(0.5, "#38bdf8")
    gradient.addColorStop(1, "#0e7490")
    context.fillStyle = gradient
    context.fillRect(0, 0, 256, 256)
    context.strokeStyle = "rgba(224, 242, 254, 0.5)"
    context.lineWidth = 3
    for (let line = 0; line < 12; line += 1) {
      context.beginPath()
      context.moveTo(0, 12 + line * 22)
      for (let x = 0; x <= 256; x += 16) {
        context.lineTo(x, 12 + line * 22 + Math.sin(x * 0.06 + line) * 5)
      }
      context.stroke()
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.repeat.set(5, 2)
  return texture
}

export function Terrain() {
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(WORLD.width, WORLD.depth, 96, 72)
    geo.rotateX(-Math.PI / 2)
    const positions = geo.attributes.position
    const colors: number[] = []
    const grassA = new THREE.Color("#4f8a3a")
    const grassB = new THREE.Color("#79a94a")
    const grassC = new THREE.Color("#9fbf58")
    const dirt = new THREE.Color("#c49a62")
    const rock = new THREE.Color("#6f7568")
    const bank = new THREE.Color("#8b7d5c")
    const color = new THREE.Color()

    for (let index = 0; index < positions.count; index += 1) {
      const x = positions.getX(index)
      const z = positions.getZ(index)
      const y = terrainHeight(x, z)
      positions.setY(index, y)

      const noise = Math.sin(x * 0.34) * Math.cos(z * 0.29) * 0.5 + 0.5
      color.copy(grassA).lerp(grassB, noise * 0.8).lerp(grassC, Math.max(0, y) * 0.08)
      if (laneDistance(x, z) < 3.1) color.lerp(dirt, 0.72)
      if (riverDistance(x, z) < 5.4) color.lerp(bank, 0.5)
      if (y > 3.5) color.lerp(rock, clamp((y - 3.5) / 5, 0, 0.85))
      colors.push(color.r, color.g, color.b)
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    return geo
  }, [])

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.96} metalness={0.02} />
    </mesh>
  )
}

export function River() {
  const texture = useMemo(makeWaterTexture, [])
  const water = useMemo(() => ribbonGeometry(RIVER, 7.2, -0.1), [])
  const foam = useMemo(() => ribbonGeometry(RIVER, 8.2, -0.04), [])
  useFrame(({ clock }) => {
    texture.offset.x = clock.elapsedTime * 0.035
    texture.offset.y = Math.sin(clock.elapsedTime * 0.25) * 0.04
  })
  return (
    <group>
      <mesh geometry={water} receiveShadow>
        <meshStandardMaterial map={texture} color="#4fc3e8" roughness={0.18} metalness={0.25} transparent opacity={0.94} />
      </mesh>
      <mesh geometry={foam}>
        <meshBasicMaterial color="#d9f99d" transparent opacity={0.14} side={THREE.DoubleSide} />
      </mesh>
    </group>
  )
}

export function Lane() {
  const geometry = useMemo(() => ribbonGeometry(LANE, 4.2, 0.055), [])
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial color="#d6b37a" roughness={0.92} />
    </mesh>
  )
}

export function Bridge() {
  return (
    <group position={[BRIDGE[0], 0.05, BRIDGE[1]]} rotation={[0, -0.42, 0]}>
      {Array.from({ length: 9 }, (_, index) => (
        <mesh key={index} position={[0, 0.02, (index - 4) * 0.62]} castShadow receiveShadow>
          <boxGeometry args={[5.4, 0.14, 0.52]} />
          <meshStandardMaterial color={index % 2 === 0 ? "#91633d" : "#7c5234"} roughness={0.9} />
        </mesh>
      ))}
      {[-2.55, 2.55].map((side) => (
        <group key={side}>
          <mesh position={[side, 0.62, -2.5]} castShadow>
            <boxGeometry args={[0.2, 1.2, 0.2]} />
            <meshStandardMaterial color="#6f452c" roughness={0.9} />
          </mesh>
          <mesh position={[side, 0.62, 2.5]} castShadow>
            <boxGeometry args={[0.2, 1.2, 0.2]} />
            <meshStandardMaterial color="#6f452c" roughness={0.9} />
          </mesh>
          <mesh position={[side, 1.12, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.09, 0.09, 5.2, 8]} />
            <meshStandardMaterial color="#8a5a38" roughness={0.9} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function useInstances<T extends THREE.Object3D>(
  count: number,
  place: (index: number, dummy: T) => void,
) {
  const ref = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const dummy = new THREE.Object3D() as T
    for (let index = 0; index < count; index += 1) {
      place(index, dummy)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }, [count, place])
  return ref
}

export function Trees() {
  const trunk = useInstances<THREE.Object3D>(TREES.length, (index, dummy) => {
    const tree = TREES[index]
    dummy.position.set(tree.x, terrainHeight(tree.x, tree.z) + 0.8 * tree.scale, tree.z)
    dummy.rotation.set(0, tree.rotation, 0)
    dummy.scale.setScalar(tree.scale)
  })
  const leaves = useInstances<THREE.Object3D>(TREES.length, (index, dummy) => {
    const tree = TREES[index]
    dummy.position.set(tree.x, terrainHeight(tree.x, tree.z) + 2.25 * tree.scale, tree.z)
    dummy.rotation.set(0, tree.rotation, 0)
    dummy.scale.set(tree.scale * 1.25, tree.scale * 1.25, tree.scale * 1.25)
  })
  useLayoutEffect(() => {
    const mesh = leaves.current
    if (!mesh) return
    const color = new THREE.Color()
    for (let index = 0; index < TREES.length; index += 1) {
      color.set(index % 3 === 0 ? "#2f6b3d" : index % 3 === 1 ? "#3f7f43" : "#5a9445")
      mesh.setColorAt(index, color)
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [leaves])
  return (
    <group>
      <instancedMesh ref={trunk} args={[undefined, undefined, TREES.length]} castShadow>
        <cylinderGeometry args={[0.18, 0.28, 1.6, 6]} />
        <meshStandardMaterial color="#6b4b2e" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={leaves} args={[undefined, undefined, TREES.length]} castShadow>
        <coneGeometry args={[1.15, 2.6, 7]} />
        <meshStandardMaterial color="#4c8b4a" roughness={0.9} flatShading />
      </instancedMesh>
    </group>
  )
}

export function Rocks() {
  const ref = useInstances<THREE.Object3D>(ROCKS.length, (index, dummy) => {
    const rock = ROCKS[index]
    dummy.position.set(rock.x, terrainHeight(rock.x, rock.z) + 0.25 * rock.scale, rock.z)
    dummy.rotation.set(0.1 * rock.tone, rock.rotation, 0.08 * rock.tone)
    dummy.scale.set(rock.scale, rock.scale * 0.65, rock.scale * 0.85)
  })
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const color = new THREE.Color()
    for (let index = 0; index < ROCKS.length; index += 1) {
      color.set(index % 2 === 0 ? "#7b8175" : "#66705f")
      mesh.setColorAt(index, color)
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [ref])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, ROCKS.length]} castShadow receiveShadow>
      <dodecahedronGeometry args={[0.85, 0]} />
      <meshStandardMaterial color="#777d70" roughness={0.95} flatShading />
    </instancedMesh>
  )
}

export function GrassAndFlowers() {
  const grassRef = useInstances<THREE.Object3D>(GRASS.length, (index, dummy) => {
    const blade = GRASS[index]
    dummy.position.set(blade.x, terrainHeight(blade.x, blade.z) + 0.18, blade.z)
    dummy.rotation.set(0, blade.rotation, 0)
    dummy.scale.set(0.6 + blade.scale * 0.6, 0.5 + blade.scale * 0.9, 0.6 + blade.scale * 0.6)
  })
  const flowerRef = useInstances<THREE.Object3D>(FLOWERS.length, (index, dummy) => {
    const flower = FLOWERS[index]
    dummy.position.set(flower.x, terrainHeight(flower.x, flower.z) + 0.32, flower.z)
    dummy.rotation.set(0, flower.rotation, 0)
    dummy.scale.setScalar(0.9 + flower.scale * 0.7)
  })
  useLayoutEffect(() => {
    const flowers = flowerRef.current
    if (!flowers) return
    const color = new THREE.Color()
    for (let index = 0; index < FLOWERS.length; index += 1) {
      color.set(index % 3 === 0 ? "#f9a8d4" : index % 3 === 1 ? "#fde68a" : "#c4b5fd")
      flowers.setColorAt(index, color)
    }
    if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true
  }, [flowerRef])
  return (
    <group>
      <instancedMesh ref={grassRef} args={[undefined, undefined, GRASS.length]}>
        <coneGeometry args={[0.09, 0.8, 4]} />
        <meshStandardMaterial color="#5e9b47" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={flowerRef} args={[undefined, undefined, FLOWERS.length]}>
        <sphereGeometry args={[0.11, 6, 6]} />
        <meshStandardMaterial color="#f9a8d4" roughness={0.8} />
      </instancedMesh>
    </group>
  )
}
