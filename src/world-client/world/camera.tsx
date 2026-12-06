"use client"
import { useFrame, useThree } from "@react-three/fiber"
import { useEffect, useMemo, type RefObject } from "react"
import * as THREE from "three"
import { MAP, VIEW_HEIGHT, framing } from "./framing"
import { usePhoneLike } from "./phone-like"

/** Fixed pitch, clamped follow: the map edge never enters the frame. */
export function CameraRig({ target }: { target: RefObject<THREE.Group | null> }) {
  const { camera, size } = useThree()
  const phone = usePhoneLike()
  const center = useMemo(() => new THREE.Vector3(), [])
  const wanted = useMemo(() => new THREE.Vector3(), [])
  const look = useMemo(() => new THREE.Vector3(), [])
  const bounds = useMemo(() => framing(size, MAP, phone ? 20 : VIEW_HEIGHT), [phone, size])

  useEffect(() => {
    if (!(camera instanceof THREE.OrthographicCamera)) return
    camera.zoom = bounds.zoom
    camera.updateProjectionMatrix()
  }, [camera, bounds.zoom])

  useFrame((_, delta) => {
    const player = target.current
    if (!player) return
    center.set(
      THREE.MathUtils.clamp(player.position.x, -bounds.clampX, bounds.clampX),
      player.position.y,
      THREE.MathUtils.clamp(player.position.z, -bounds.clampZ, bounds.clampZ),
    )
    wanted.set(center.x, center.y + 30, center.z + 30)
    camera.position.lerp(wanted, Math.min(1, delta * 2.4))
    look.set(center.x, center.y + 0.4, center.z)
    camera.lookAt(look)
  })
  return null
}
