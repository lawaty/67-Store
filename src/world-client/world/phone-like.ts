"use client"
import { useEffect, useState } from "react"

export function isPhoneLike(): boolean {
  if (typeof window === "undefined") return false
  const touch = (typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches) || navigator.maxTouchPoints > 0
  return touch && window.innerWidth <= 1000
}

export function usePhoneLike(): boolean {
  const [phone, setPhone] = useState(false)
  useEffect(() => {
    const update = () => setPhone(isPhoneLike())
    update()
    window.addEventListener("resize", update)
    return () => window.removeEventListener("resize", update)
  }, [])
  return phone
}
