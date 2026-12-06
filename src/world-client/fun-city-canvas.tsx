"use client"
/**
 * WebGL battlefield for 4FuN City. Kept as its own chunk so the rest of the
 * storefront ships without three.js or postprocessing.
 */
import { Canvas } from "@react-three/fiber"
import { Suspense } from "react"
import * as THREE from "three"
import { CityScene } from "./scene"

export default function FunCityCanvas({
  active,
  heroId,
  reduced,
  inputLocked,
  onOpenShop,
  onNearShop,
}: {
  active: boolean
  heroId: string
  reduced: boolean
  inputLocked: boolean
  onOpenShop: (id: string) => void
  onNearShop: (id: string | null) => void
}) {
  return (
    <Canvas
      className="fun-city-canvas"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      orthographic
      shadows
      dpr={[1, 2]}
      camera={{ position: [0, 30, 30], zoom: 20, near: 0.1, far: 1000 }}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      frameloop={active ? "always" : "never"}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.12
      }}
      aria-hidden="true"
    >
      <Suspense fallback={null}>
        <CityScene
          heroId={heroId}
          reduced={reduced}
          inputLocked={inputLocked}
          onOpenShop={onOpenShop}
          onNearShop={onNearShop}
        />
      </Suspense>
    </Canvas>
  )
}
