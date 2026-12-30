import { memo, useRef, useEffect, useMemo } from 'react'
import { Animated, Easing, PanResponder, View } from 'react-native'

import Header from './components/Header'
// import Aside from './components/Aside'
// import Main from './components/Main'
import Player from './Player'
import PagerView from 'react-native-pager-view'
import Pic from './Pic'
import Lyric from './Lyric'
import PlayBg from './PlayBg'
import useKeepLyricsAwake from '../useKeepLyricsAwake'
import useLyricPager from '../useLyricPager'
import type { PagedPlayerProps } from '../index'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useNavigationBarHeight } from '@/store/common/hook'
import { useI18n } from '@/lang'
import Button from '@/components/common/Button'
import { useMotion } from '@/utils/useMotion'
import { Q_UI } from '@/theme/ui'
import { pop } from '@/navigation'
import commonState from '@/store/common/state'

const PageDot = ({ active }: { active: boolean }) => {
  const theme = useTheme()
  const motion = useMotion()
  const progress = useRef(new Animated.Value(active ? 1 : 0)).current
  useEffect(() => {
    progress.stopAnimation()
    if (motion) Animated.spring(progress, { toValue: active ? 1 : 0, ...Q_UI.motion.settle, useNativeDriver: false }).start()
    else progress.setValue(active ? 1 : 0)
    return () => { progress.stopAnimation() }
  }, [active, motion, progress])
  return <Animated.View style={{
    width: progress.interpolate({ inputRange: [0, 1], outputRange: [4, 14], extrapolate: 'clamp' }),
    height: 4,
    borderRadius: 2,
    backgroundColor: progress.interpolate({ inputRange: [0, 1], outputRange: [String(theme['q-outline']), String(theme['q-text-primary'])], extrapolate: 'clamp' }),
  }} />
}

export default memo(({ componentId, page: pageIndex, onPageChange }: PagedPlayerProps) => {
  const t = useI18n()
  const theme = useTheme()
  const navBarHeight = useNavigationBarHeight()
  const pagerViewRef = useRef<PagerView>(null)
  const { lyricVisible, onPageScrollStateChanged } = useLyricPager(pageIndex)
  useKeepLyricsAwake(pageIndex == 1)
  const motion = useMotion()

  // 下滑收回：跟手拖动整屏，松手超过阈值(130px或下甩速度0.6)滑出并pop，否则弹回。
  // 捕获阶段在封面页先认领纵向拖动（dy>dx*1.4），盖过 PagerView 原生截胡与进度条等子层，
  // 大部分区域都能生效；左划进歌词页走横向判别不受影响。歌词页的 FlatList 先认领垂直手势，
  // 下滑仍是滚动歌词。动画全程原生驱动。
  const dismissY = useRef(new Animated.Value(0)).current
  const dismissPan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => pageIndex == 0 && gesture.dy > 14 && gesture.dy > Math.abs(gesture.dx) * 1.4,
    onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 14 && gesture.dy > Math.abs(gesture.dx) * 1.4,
    onPanResponderGrant: () => { dismissY.stopAnimation() },
    onPanResponderMove: (_, gesture) => { dismissY.setValue(Math.max(0, gesture.dy)) },
    onPanResponderRelease: (_, gesture) => {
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
    },
    onPanResponderTerminate: () => {
      Animated.spring(dismissY, { toValue: 0, stiffness: 320, damping: 30, useNativeDriver: true }).start()
    },
  }), [dismissY, motion, pageIndex])

  return (
    <Animated.View {...dismissPan.panHandlers} style={[styles.dismissWrap, { backgroundColor: theme['c-primary-bg'], transform: [{ translateY: dismissY }] }]}>
      <PlayBg lyricActive={pageIndex == 1} />
      <Header />
      <View style={[styles.container, navBarHeight > 0 && { paddingBottom: Math.max(0, navBarHeight - 4) }]}>
        <PagerView
          ref={pagerViewRef}
          initialPage={pageIndex}
          offscreenPageLimit={1}
          onPageSelected={({ nativeEvent }) => { onPageChange(nativeEvent.position) }}
          onPageScrollStateChanged={onPageScrollStateChanged}
          style={styles.pagerView}
        >
          <View collapsable={false} {...dismissPan.panHandlers}>
            <Pic componentId={componentId} />
          </View>
          <View collapsable={false}>
            <Lyric active={lyricVisible} />
          </View>
        </PagerView>
        <View style={styles.pageIndicator}>
          {[t('play_detail_page_cover'), t('play_detail_page_lyric')].map((label, index) => {
            const active = pageIndex == index
            return (
              <Button
                key={label}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: active }}
                style={styles.pageIndicatorItem}
                ripple={null}
                onPress={() => { pagerViewRef.current?.setPage(index) }}
              >
                <PageDot active={active} />
              </Button>
            )
          })}
        </View>
        <Player />
      </View>
    </Animated.View>
  )
})

const styles = createStyle({
  dismissWrap: {
    flex: 1,
  },
  container: {
    flex: 1,
    flexDirection: 'column',
  },
  pagerView: {
    flex: 1,
  },
  pageIndicator: {
    height: 24,
    alignSelf: 'center',
    flexDirection: 'row',
  },
  pageIndicatorItem: {
    width: 36,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
