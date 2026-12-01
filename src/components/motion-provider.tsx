"use client"

import type { ReactNode } from "react"
import { MotionConfig } from "framer-motion"

/**
 * 全站动效配置：当系统开启“减弱动态效果”时，Framer Motion 自动跳过
 * 位移、旋转、缩放与布局动画，同时保留必要的透明度反馈。
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}
