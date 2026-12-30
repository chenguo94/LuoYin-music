import { useEffect, useMemo, useRef } from 'react'
import { Animated, Easing, PanResponder } from 'react-native'

import { pop } from '@/navigation'
import commonState from '@/store/common/state'
import { useMotion } from '@/utils/useMotion'

interface Options {
  page: number
  onPageChange: (page: number) => void
  winWidth: number
  winHeight: number
  onPageMoving?: (moving: boolean) => void
}

// 转场底板恢复参数，与 navigation.ts getPlayDetailAnimations 的 backdrop 保持一致
const BACKDROP_SCALE = 0.94
const BACKDROP_ALPHA = 0.55

// 详情页统一手势：横滑翻页与下滑收回共用同一条 PanResponder，在捕获阶段按方向判别
// （横=翻页跟手，纵=收回详情页），不再依赖 PagerView 的原生截胡，从机制上避免两套
// 手势打架。歌词页的纵向滚动留给歌词 FlatList：纵判别只在封面页生效。
export default ({ page, onPageChange, winWidth, winHeight, onPageMoving }: Options) => {
  const motion = useMotion()
  const dragX = useRef(new Animated.Value(0)).current
  const dismissY = useRef(new Animated.Value(0)).current
  const pageRef = useRef(page)
  const modeRef = useRef<'page' | 'dismiss'>('page')
  const baseRef = useRef(0)
  const onPageChangeRef = useRef(onPageChange)
  onPageChangeRef.current = onPageChange
  const onPageMovingRef = useRef(onPageMoving)
  onPageMovingRef.current = onPageMoving

  // 父级推进页序（圆点点击等）时跟随动画；自身滑动触发的变化已带动画，跳过二次赋值
  useEffect(() => {
    if (page === pageRef.current) return
    pageRef.current = page
    if (!motion) {
      dragX.setValue(-winWidth * page)
      return
    }
    Animated.timing(dragX, {
      toValue: -winWidth * page,
      duration: 220,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
      isInteraction: false,
    }).start()
  }, [page, winWidth, motion, dragX])

  const panResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => {
      if (Math.abs(gesture.dx) < 10 && Math.abs(gesture.dy) < 10) return false
      if (Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4) {
        modeRef.current = 'page'
        return true
      }
      if (pageRef.current == 0 && gesture.dy > 14 && gesture.dy > Math.abs(gesture.dx) * 1.4) {
        modeRef.current = 'dismiss'
        return true
      }
      return false
    },
    onPanResponderGrant: () => {
      if (modeRef.current == 'page') {
        dragX.stopAnimation()
        baseRef.current = -winWidth * pageRef.current
        onPageMovingRef.current?.(true)
      } else {
        dismissY.stopAnimation()
      }
    },
    onPanResponderMove: (_, gesture) => {
      if (modeRef.current == 'page') {
        let offset = baseRef.current + gesture.dx
        if (offset > 0) offset = 0
        if (offset < -winWidth) offset = -winWidth
        dragX.setValue(offset)
      } else {
        dismissY.setValue(Math.max(0, gesture.dy))
      }
    },
    onPanResponderRelease: (_, gesture) => {
      if (modeRef.current == 'page') {
        onPageMovingRef.current?.(false)
        const current = pageRef.current
        const flip = Math.abs(gesture.dx) > winWidth * 0.25 || Math.abs(gesture.vx) > 0.5
        let target = current
        if (flip && current == 0 && gesture.dx < 0) target = 1
        if (flip && current == 1 && gesture.dx > 0) target = 0
        if (target != current) {
          pageRef.current = target
          onPageChangeRef.current(target)
        }
        if (!motion) {
          dragX.setValue(-winWidth * target)
          return
        }
        Animated.timing(dragX, {
          toValue: -winWidth * target,
          duration: 220,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
          isInteraction: false,
        }).start()
      } else {
        const shouldDismiss = gesture.dy > 130 || gesture.vy > 0.6
        if (shouldDismiss) {
          // 方案A：跳过JS滑出段，pop 转场原生单条动画直接从手指位置接着演——
          // 内容层自带 dismissY 偏移，原生 exit 只需补完剩余行程（0→剩余距离），
          // 与 Home 底板恢复（scale 0.94 / alpha 0.55 → 1）同帧同框，无黑屏真空期。
          // 开销：松手后零 JS 动画，仅一次桥调用。
          const currentY = Math.max(0, gesture.dy)
          const remaining = Math.max(1, winHeight - currentY)
          const duration = Math.round(Math.min(320, Math.max(140, remaining / 2)))
          const ease = { type: 'fastOutSlowIn' } as const
          void pop(commonState.componentIds.playDetail!, {
            animations: {
              pop: {
                content: {
                  exit: {
                    translationY: { from: 0, to: remaining, duration, interpolation: ease },
                  },
                  enter: {
                    scaleX: { from: BACKDROP_SCALE, to: 1, duration, interpolation: ease },
                    scaleY: { from: BACKDROP_SCALE, to: 1, duration, interpolation: ease },
                    alpha: { from: BACKDROP_ALPHA, to: 1, duration, interpolation: ease },
                  },
                },
              },
            },
          })
        } else {
          if (!motion) { dismissY.setValue(0); return }
          Animated.spring(dismissY, {
            toValue: 0,
            stiffness: 320,
            damping: 30,
            useNativeDriver: true,
          }).start()
        }
      }
    },
    onPanResponderTerminate: () => {
      if (modeRef.current == 'page') {
        onPageMovingRef.current?.(false)
        dragX.setValue(-winWidth * pageRef.current)
      } else {
        Animated.spring(dismissY, { toValue: 0, stiffness: 320, damping: 30, useNativeDriver: true }).start()
      }
    },
  }), [winWidth, winHeight, motion, dragX, dismissY])

  return { dragX, dismissY, panHandlers: panResponder.panHandlers }
}
