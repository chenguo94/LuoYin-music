import { useEffect, useMemo, useRef } from 'react'
import { Animated, Easing, PanResponder } from 'react-native'

import { pop } from '@/navigation'
import commonState from '@/store/common/state'
import { useMotion } from '@/utils/useMotion'

interface Options {
  page: number
  onPageChange: (page: number) => void
  winWidth: number
  onPageMoving?: (moving: boolean) => void
}

// 详情页统一手势：横滑翻页与下滑收回共用同一条 PanResponder，在捕获阶段按方向判别
// （横=翻页跟手，纵=收回详情页），不再依赖 PagerView 的原生截胡，从机制上避免两套
// 手势打架。歌词页的纵向滚动留给歌词 FlatList：纵判别只在封面页生效。
export default ({ page, onPageChange, winWidth, onPageMoving }: Options) => {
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
          const finish = () => { void pop(commonState.componentIds.playDetail!) }
          if (!motion) { finish(); return }
          Animated.timing(dismissY, {
            toValue: 1400,
            duration: 240,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
            isInteraction: false,
          }).start(finish)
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
  }), [winWidth, motion, dragX, dismissY])

  return { dragX, dismissY, panHandlers: panResponder.panHandlers }
}
