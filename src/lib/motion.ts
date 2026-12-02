"use client"

import { useSyncExternalStore } from "react"

export const MOTION_EASE = [0.22, 1, 0.36, 1] as const
const preference = "(prefers-reduced-motion: reduce)"

function subscribe(notify: () => void) {
  const media = window.matchMedia(preference)
  media.addEventListener("change", notify)
  return () => media.removeEventListener("change", notify)
}

export function useMotionReduced() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(preference).matches, () => true)
}
