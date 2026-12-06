import * as THREE from "three"

/** Canvas-backed labels keep the scene free of external fonts and textures. */
export function makeLabelTexture(text: string, accent = "#fbbf24"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas")
  canvas.width = 512
  canvas.height = 128
  const context = canvas.getContext("2d")
  if (context) {
    context.fillStyle = "rgba(4, 12, 22, 0.82)"
    context.beginPath()
    context.roundRect(8, 10, 496, 108, 26)
    context.fill()
    context.strokeStyle = accent
    context.lineWidth = 6
    context.beginPath()
    context.roundRect(8, 10, 496, 108, 26)
    context.stroke()
    context.fillStyle = "#f8fafc"
    context.font = "700 58px sans-serif"
    context.textAlign = "center"
    context.textBaseline = "middle"
    context.fillText(text, 256, 67)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.minFilter = THREE.LinearFilter
  return texture
}
