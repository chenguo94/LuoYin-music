import { memo, useCallback, useEffect, useRef } from 'react'
import { Animated, Keyboard, Pressable, StyleSheet, View } from 'react-native'
import { setNavActiveId } from '@/core/common'
import { useI18n } from '@/lang'
import { useNavActiveId } from '@/store/common/hook'
import { Icon } from '@/components/common/Icon'
import Text from '@/components/common/Text'
import { useTheme } from '@/store/theme/hook'
import { useMotion } from '@/utils/useMotion'
import useAdaptiveLayout from '@/utils/hooks/useAdaptiveLayout'
import { useStandaloneSettingReturn } from '@/store/setting/navigation'

export const MOBILE_NAV = [
  { id: 'nav_search', icon: 'nav-search', label: 'mobile_search' },
  { id: 'nav_discover', icon: 'discover', label: 'mobile_discover' },
  { id: 'nav_songlist', icon: 'album', label: 'nav_songlist' },
  { id: 'nav_love', icon: 'user', label: 'mobile_library' },
] as const

// 未选中项的图标下沉量：视觉重心与整格居中，选中项回到高位 + 文字从下方滑出
const RISE = 6

interface NavItemProps {
  id: typeof MOBILE_NAV[number]['id']
  icon: typeof MOBILE_NAV[number]['icon']
  label: typeof MOBILE_NAV[number]['label']
  active: boolean
  onSelectTab: (id: typeof MOBILE_NAV[number]['id']) => void
}

const NavItem = memo(({ id, icon, label, active, onSelectTab }: NavItemProps) => {
  const { isCar } = useAdaptiveLayout()
  const theme = useTheme()
  const t = useI18n()
  const motion = useMotion()
  const activeColor = theme['q-accent-text']
  const inactiveColor = theme.isDark ? 'rgba(226, 232, 240, 0.72)' : '#4c5766'
  const iconShift = useRef(new Animated.Value(active ? 0 : RISE)).current
  const iconZoom = useRef(new Animated.Value(active ? 1.06 : 1)).current
  const labelShift = useRef(new Animated.Value(active ? 0 : 4)).current
  const labelFade = useRef(new Animated.Value(active ? 1 : 0)).current

  useEffect(() => {
    const target = active
      ? { shift: 0, zoom: 1.06, lShift: 0, lFade: 1 }
      : { shift: RISE, zoom: 1, lShift: 4, lFade: 0 }
    if (!motion) {
      iconShift.setValue(target.shift)
      iconZoom.setValue(target.zoom)
      labelShift.setValue(target.lShift)
      labelFade.setValue(target.lFade)
      return
    }
    const spring = (value: Animated.Value, toValue: number, damping = 26) => Animated.spring(value, {
      toValue,
      stiffness: 380,
      damping,
      mass: 0.7,
      useNativeDriver: true,
      isInteraction: false,
    })
    Animated.parallel([
      spring(iconShift, target.shift),
      spring(iconZoom, target.zoom),
      spring(labelShift, target.lShift, 22),
      spring(labelFade, target.lFade, 22),
    ]).start()
  }, [active, motion, iconShift, iconZoom, labelShift, labelFade])

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={t(label)}
      accessibilityState={{ selected: active }}
      onPress={() => { onSelectTab(id) }}
      style={[styles.touchTarget, isCar && { minHeight: 62 }]}
    >
      <View pointerEvents="none" style={styles.item}>
        <Animated.View style={[styles.iconFace, { transform: [{ translateY: iconShift }, { scale: iconZoom }] }]}>
          <Icon
            accessible={false}
            name={icon}
            selected={active}
            rawSize={isCar ? 25 : 21}
            color={active ? activeColor : inactiveColor}
          />
        </Animated.View>
        <Animated.View style={[styles.labelWrap, { opacity: labelFade, transform: [{ translateY: labelShift }] }]}>
          <Text
            style={styles.label}
            size={isCar ? 14 : 10.5}
            color={active ? activeColor : inactiveColor}
            numberOfLines={1}
          >
            {t(label)}
          </Text>
        </Animated.View>
      </View>
    </Pressable>
  )
})

export default memo(() => {
  const activeId = useNavActiveId()
  const { isCar } = useAdaptiveLayout()
  const theme = useTheme()
  const standaloneReturn = useStandaloneSettingReturn()
  const resolvedActiveId = activeId == 'nav_setting' && standaloneReturn ? standaloneReturn : activeId

  const handleSelectTab = useCallback((id: typeof MOBILE_NAV[number]['id']) => {
    Keyboard.dismiss()
    setNavActiveId(id)
  }, [])

  return (
    <View style={[
      styles.container,
      isCar && { minHeight: 68 },
      // 通栏半透明落地：滚动内容从图标行后面透出来，网易云式悬浮
      { backgroundColor: theme.isDark ? 'rgba(20, 24, 30, 0.88)' : 'rgba(250, 251, 253, 0.88)' },
    ]}>
      {MOBILE_NAV.map((item) => (
        <NavItem
          key={item.id}
          id={item.id}
          icon={item.icon}
          label={item.label}
          active={item.id == resolvedActiveId || (item.id == 'nav_love' && (resolvedActiveId == 'download' || resolvedActiveId == 'nav_setting'))}
          onSelectTab={handleSelectTab}
        />
      ))}
    </View>
  )
})

const styles = StyleSheet.create({
  container: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderTopLeftRadius: 14,
    borderTopRightRadius: 14,
  },
  touchTarget: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  item: {
    width: '100%',
    maxWidth: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconFace: {
    width: 40,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelWrap: {
    height: 15,
    marginTop: 1,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  label: {
    width: '100%',
    textAlign: 'center',
    fontWeight: '600',
  },
})
