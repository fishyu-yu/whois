/**
 * 文件：src/lib/motion.ts
 * 用途：全站统一的 Apple 风格物理动效参数
 *
 * 约定：
 * - 所有非弹簧过渡统一使用 EASE_APPLE（快出慢停、零弹跳）。
 * - 共享布局过渡统一使用 SPRING_DAMPED（高阻尼，几乎无回弹）。
 */
import type { Transition, Variants } from "framer-motion"

/** `[0.22, 1, 0.36, 1]`：快出慢停、零弹跳。 */
export const EASE_APPLE: [number, number, number, number] = [0.22, 1, 0.36, 1]

/** 高阻尼弹簧：位置与尺寸变化时的默认物理参数。 */
export const SPRING_DAMPED: Transition = {
  type: "spring",
  stiffness: 360,
  damping: 32,
  mass: 0.9,
}

/** 共用时长（秒）。 */
export const DURATION = {
  press: 0.15,
  focus: 0.22,
  menu: 0.16,
  base: 0.42,
  fade: 0.15,
  drawer: 0.28,
  collapse: 0.32,
} as const

/** 列表/页面错峰入场间隔。 */
export const STAGGER = 0.05

/** 单个元素轻量上浮淡入。 */
export const fadeUpVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: DURATION.base, ease: EASE_APPLE } },
}

/** 错峰容器：子元素每隔 50ms 依次入场。 */
export const staggerContainerVariants: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: STAGGER } },
}
