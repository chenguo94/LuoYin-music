import { useRef, useState, useEffect } from 'react'
import { Animated, Easing, PanResponder, StyleSheet, View, type LayoutChangeEvent } from 'react-native'
import { navigations } from '@/navigation'
import { usePlayerMusicInfo } from '@/store/player/hook'
import { useGlassColors } from '@/components/common/GlassSurface'
import commonState from '@/store/common/state'
import playerState from '@/store/player/state'
import Text from '@/components/common/Text'
import { LIST_IDS } from '@/config/constant'
import Button from '@/components/common/Button'
import { useTrackChangeAnimation } from '@/components/player/useTrackChangeAnimation'
import useAdaptiveLayout from '@/utils/hooks/useAdaptiveLayout'
import { playNext, playPrev } from '@/core/player/player'
import { useInteractionMotion } from '@/utils/useMotion'

const SWIPE_THRESHOLD = 44
const MAX_DRAG_OFFSET = 52

// 跑马灯：溢出判定按实测宽度（onLayout），字符数对中英混排不可靠。
// 时序：固定显示5s → 匀速滚到底 → 停留3s → 滚回原位，仅一轮，不循环。
// 动画全部 useNativeDriver（UI线程执行，JS线程零帧开销），总开销=两枚定时器+两段线性动画，低端机可忽略。
const MARQUEE_DELAY = 5000
const MARQUEE_HOLD = 3000
const MARQUEE_SPEED = 40
const MARQUEE_GAP = 10

export default ({ isHome, onOpenDetail }: { isHome: boolean, onOpenDetail?: () => void }) => {
  const musicInfo = usePlayerMusicInfo()
  const colors = useGlassColors()
  const { isCar, wide } = useAdaptiveLayout()
  const motion = useInteractionMotion()
  const trackAnimation = useTrackChangeAnimation(musicInfo.id)
  const swipeX = useRef(new Animated.Value(0)).current
  const hasTrackRef = useRef(Boolean(musicInfo.id))
  hasTrackRef.current = Boolean(musicInfo.id)

  // 歌名跑马灯（仅标题行，歌手行不滚）
  const marqueeX = useRef(new Animated.Value(0)).current
  const [titleBoxW, setTitleBoxW] = useState(0)
  const [titleTextW, setTitleTextW] = useState(0)
  const marqueeTimers = useRef<Array<ReturnType<typeof setTimeout>>>([])

  const clearMarqueeTimers = () => {
    marqueeTimers.current.forEach(clearTimeout)
    marqueeTimers.current = []
  }

  const handleBoxLayout = (event: LayoutChangeEvent) => {
    setTitleBoxW(event.nativeEvent.layout.width)
  }

  const handleTextLayout = (event: LayoutChangeEvent) => {
    setTitleTextW(event.nativeEvent.layout.width)
  }

  useEffect(() => {
    clearMarqueeTimers()
    marqueeX.stopAnimation()
    marqueeX.setValue(0)
    if (!titleBoxW || !titleTextW || titleTextW <= titleBoxW + 2) return
    const distance = titleTextW - titleBoxW + MARQUEE_GAP
    const duration = Math.max(1200, Math.round(distance / MARQUEE_SPEED * 1000))
    const t1 = setTimeout(() => {
      Animated.timing(marqueeX, {
        toValue: -distance,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      }).start()
      const t2 = setTimeout(() => {
        const t3 = setTimeout(() => {
          Animated.timing(marqueeX, {
            toValue: 0,
            duration,
            easing: Easing.linear,
            useNativeDriver: true,
            isInteraction: false,
          }).start()
        }, MARQUEE_HOLD)
        marqueeTimers.current.push(t3)
      }, duration)
      marqueeTimers.current.push(t2)
    }, MARQUEE_DELAY)
    marqueeTimers.current.push(t1)
    return clearMarqueeTimers
  }, [musicInfo.id, titleBoxW, titleTextW, marqueeX])

  const snapBack = () => {
    if (!motion) {
      swipeX.setValue(0)
      return
    }
    Animated.spring(swipeX, {
      toValue: 0,
      speed: 22,
      bounciness: 5,
      useNativeDriver: true,
    }).start()
  }

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        hasTrackRef.current && Math.abs(gesture.dx) > 14 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.4,
      onPanResponderGrant: () => {
        swipeX.stopAnimation()
      },
      onPanResponderMove: (_, gesture) => {
        const clamped = Math.max(-MAX_DRAG_OFFSET, Math.min(MAX_DRAG_OFFSET, gesture.dx * 0.48))
        swipeX.setValue(clamped)
      },
      onPanResponderRelease: (_, gesture) => {
        if (Math.abs(gesture.dx) >= SWIPE_THRESHOLD || Math.abs(gesture.vx) >= 0.65) {
          if (gesture.dx < 0) void playNext()
          else void playPrev()
        }
        snapBack()
      },
      onPanResponderTerminate: snapBack,
    }),
  ).current

  const handlePress = () => {
    if (!musicInfo.id) return
    if (onOpenDetail) { onOpenDetail(); return }
    navigations.pushPlayDetailScreen(commonState.componentIds.home!)
  }

  const handleLongPress = () => {
    if (!isHome) return
    const listId = playerState.playMusicInfo.listId
    if (!listId || listId == LIST_IDS.DOWNLOAD) return
    global.app_event.jumpListPosition()
  }

  const title = musicInfo.id ? musicInfo.name : ''
  const singer = musicInfo.id ? musicInfo.singer : ''

  return (
    <Animated.View style={styles.swipeWrap} {...panResponder.panHandlers}>
      <Button
        ripple={null}
        accessibilityLabel={musicInfo.id ? `${title} · ${singer}` : global.i18n.t('play_detail_setting_title')}
        style={[styles.container, wide && { height: 56 }, isCar && { height: 64 }]}
        onLongPress={handleLongPress}
        onPress={handlePress}
        disabled={!musicInfo.id}
      >
        <Animated.View
          style={{
            opacity: trackAnimation.opacity,
            transform: [
              ...trackAnimation.transform,
              { translateX: swipeX },
            ],
          }}
        >
          <View style={styles.titleBox} onLayout={handleBoxLayout}>
            <Animated.View style={[styles.titleScroll, { transform: [{ translateX: marqueeX }] }]}>
              <Text
                onLayout={handleTextLayout}
                style={[styles.title, colors.shadow ? { textShadowColor: colors.shadow, textShadowOffset: { width: 0, height: 0.8 }, textShadowRadius: 1.8 } : null]}
                size={isCar ? 18 : wide ? 15 : 14}
                color={colors.primary}
                numberOfLines={1}
              >
                {title}
              </Text>
            </Animated.View>
          </View>
          <Text
            style={[styles.singer, colors.shadow ? { textShadowColor: colors.shadow, textShadowOffset: { width: 0, height: 0.8 }, textShadowRadius: 1.5 } : null]}
            size={isCar ? 13 : wide ? 12 : 11}
            color={colors.secondary}
            numberOfLines={1}
          >
            {singer}
          </Text>
        </Animated.View>
      </Button>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  swipeWrap: {
    width: '100%',
    minWidth: 0,
  },
  container: {
    width: '100%',
    overflow: 'hidden',
    minWidth: 0,
    height: 48,
    justifyContent: 'center',
  },
  title: {
    fontWeight: '700',
    letterSpacing: -0.15,
  },
  // titleBox 吃满可见宽度并裁切；titleScroll 收缩包住整段文字的原始宽度，
  // 供 onLayout 量出真实文本宽（对比 titleBoxW 判定溢出）
  titleBox: {
    overflow: 'hidden',
    minWidth: 0,
  },
  titleScroll: {
    alignSelf: 'flex-start',
    flexShrink: 0,
  },
  singer: {
    marginTop: 2,
    fontWeight: '500',
  },
})
