"use client"
import { useEffect, useRef } from "react"
import { RIVER, LANE, DUMMY_POSITIONS, WORLD } from "./world/map-layout"
import { SHOPS } from "./world/shops"
import { minimapState } from "./world/minimap-state"

function px(x: number, width: number): number {
  return ((x + WORLD.width / 2) / WORLD.width) * width
}

function pz(z: number, height: number): number {
  return ((z + WORLD.depth / 2) / WORLD.depth) * height
}

export function Minimap() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let frame = 0
    function draw() {
      const node = canvas.current
      if (node) {
        const context = node.getContext("2d")
        if (!context) return
        {
          const width = node.width
          const height = node.height
          context.clearRect(0, 0, width, height)
          context.fillStyle = "#0b2a1c"
          context.fillRect(0, 0, width, height)
          context.fillStyle = "#143d26"
          context.fillRect(px(-20, width), pz(-13, height), px(40, width) - px(0, width), pz(26, height) - pz(0, height))
          context.strokeStyle = "#2f6b3d"
          context.lineWidth = 1
          for (let index = 0; index < 4; index += 1) {
            context.beginPath()
            context.moveTo((width / 4) * index, 0)
            context.lineTo((width / 4) * index, height)
            context.stroke()
          }
          context.strokeStyle = "#38bdf8"
          context.lineWidth = 2
          context.beginPath()
          RIVER.forEach(([x, z], index) => {
            if (index === 0) context.moveTo(px(x, width), pz(z, height))
            else context.lineTo(px(x, width), pz(z, height))
          })
          context.stroke()
          context.strokeStyle = "#d6b37a"
          context.lineWidth = 2
          context.beginPath()
          LANE.forEach(([x, z], index) => {
            if (index === 0) context.moveTo(px(x, width), pz(z, height))
            else context.lineTo(px(x, width), pz(z, height))
          })
          context.stroke()
          for (const shop of SHOPS) {
            context.fillStyle = shop.enabled ? "#fbbf24" : "#64748b"
            context.beginPath()
            context.arc(px(shop.position[0], width), pz(shop.position[1], height), 3, 0, Math.PI * 2)
            context.fill()
          }
          context.fillStyle = "#fda4af"
          for (const [x, z] of DUMMY_POSITIONS) {
            context.beginPath()
            context.arc(px(x, width), pz(z, height), 2, 0, Math.PI * 2)
            context.fill()
          }
          minimapState.npcs.forEach((npc) => {
            if (!npc) return
            context.fillStyle = "#a5f3fc"
            context.beginPath()
            context.arc(px(npc.x, width), pz(npc.z, height), 2.4, 0, Math.PI * 2)
            context.fill()
          })
          const player = minimapState.player
          context.save()
          context.translate(px(player.x, width), pz(player.z, height))
          context.rotate(-(player.rotation ?? 0))
          context.fillStyle = "#f8fafc"
          context.beginPath()
          context.moveTo(0, -6)
          context.lineTo(4.5, 5)
          context.lineTo(0, 3)
          context.lineTo(-4.5, 5)
          context.closePath()
          context.fill()
          context.restore()
          context.strokeStyle = "rgba(255,255,255,.2)"
          context.strokeRect(0.5, 0.5, width - 1, height - 1)
        }
      }
      frame = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [])
  return <canvas ref={canvas} width={180} height={130} className="fun-minimap" aria-label="World map" role="img" />
}
