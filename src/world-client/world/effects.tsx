"use client"
import { Bloom, EffectComposer, SMAA, Vignette } from "@react-three/postprocessing"

/** Desktop-only post stack; the scene stays readable without it on mobile. */
export function Effects({ enabled }: { enabled: boolean }) {
  if (!enabled) return null
  return (
    <EffectComposer multisampling={0}>
      <Bloom intensity={0.55} luminanceThreshold={0.82} mipmapBlur />
      <Vignette offset={0.18} darkness={0.48} eskil={false} />
      <SMAA />
    </EffectComposer>
  )
}
