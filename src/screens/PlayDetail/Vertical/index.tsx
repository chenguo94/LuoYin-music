import { memo, useRef, useEffect, useState } from 'react'
import { Animated, View } from 'react-native'

import Header from './components/Header'
// import Aside from './components/Aside'
// import Main from './components/Main'
import Player from './Player'
import Pic from './Pic'
import Lyric from './Lyric'
import PlayBg from './PlayBg'
import useKeepLyricsAwake from '../useKeepLyricsAwake'
import useDetailPager from '../useDetailPager'
import type { PagedPlayerProps } from '../index'
import { createStyle } from '@/utils/tools'
import { useTheme } from '@/store/theme/hook'
import { useNavigationBarHeight } from '@/store/common/hook'
import { useI18n } from '@/lang'
import Button from '@/components/common/Button'
import { useMotion } from '@/utils/useMotion'
import { Q_UI } from '@/theme/ui'
import { useWindowSize } from '@/utils/hooks'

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
  const { width: winWidth, height: winHeight } = useWindowSize()
  const [pagerMoving, setPagerMoving] = useState(false)
  const lyricVisible = pageIndex == 1 || pagerMoving
  useKeepLyricsAwake(pageIndex == 1)

  // 横滑翻页与下滑收回同用一条 PanResponder（useDetailPager 内部按方向判别，
  // 纵向收回只在封面页生效，歌词页纵向滚动留给歌词 FlatList）
  const { dragX, dismissY, panHandlers } = useDetailPager({
    page: pageIndex,
    onPageChange,
    winWidth,
    winHeight,
    onPageMoving: setPagerMoving,
  })

  return (
    <Animated.View {...panHandlers} style={[styles.dismissWrap, { backgroundColor: theme['c-primary-bg'] }]}>
      {/* 背景不随下滑移动：拖动时露出的是模糊背景而非窗口黑底 */}
      <PlayBg lyricActive={pageIndex == 1} />
      <Animated.View style={[styles.dismissContent, { transform: [{ translateY: dismissY }] }]}>
        <Header />
        <View style={[styles.container, navBarHeight > 0 && { paddingBottom: Math.max(0, navBarHeight - 4) }]}>
          <View style={styles.pagerClip}>
            <Animated.View style={[styles.pagerRow, { transform: [{ translateX: dragX }] }]}>
              <View collapsable={false} style={styles.pagerPage}>
                <Pic componentId={componentId} />
              </View>
              <View collapsable={false} style={styles.pagerPage}>
                <Lyric active={lyricVisible} />
              </View>
            </Animated.View>
          </View>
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
                  onPress={() => { onPageChange(index) }}
                >
                  <PageDot active={active} />
                </Button>
              )
            })}
          </View>
          <Player />
        </View>
      </Animated.View>
    </Animated.View>
  )
})

const styles = createStyle({
  dismissWrap: {
    flex: 1,
    overflow: 'hidden',
  },
  dismissContent: {
    flex: 1,
  },
  container: {
    flex: 1,
    flexDirection: 'column',
  },
  pagerClip: {
    flex: 1,
    overflow: 'hidden',
  },
  pagerRow: {
    width: '200%',
    height: '100%',
    flexDirection: 'row',
  },
  pagerPage: {
    width: '50%',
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
