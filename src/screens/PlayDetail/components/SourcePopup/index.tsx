import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { ScrollView } from 'react-native'
import Popup, { type PopupType, type PopupProps } from '@/components/common/Popup'
import { useI18n } from '@/lang'

import SettingPlayQuality from '../SettingPopup/settings/SettingPlayQuality'

export interface SourcePopupProps extends Omit<PopupProps, 'children'> {
  direction: 'vertical' | 'horizontal'
}

export interface SourcePopupType {
  show: () => void
}

// 音源与音质独立面板：线路状态、平台切换与音质档位从播放器设置中拆出，
// 由左上角音源徽章直达（播放器设置走右上角滑杆入口）。
export default forwardRef<SourcePopupType, SourcePopupProps>(({ direction, ...props }, ref) => {
  const [visible, setVisible] = useState(false)
  const popupRef = useRef<PopupType>(null)
  const t = useI18n()

  useImperativeHandle(ref, () => ({
    show() { setVisible(true) },
  }))
  useEffect(() => { popupRef.current?.setVisible(visible) }, [visible])

  return (
    visible
      ? (
        <Popup ref={popupRef} title={t('play_detail_source_title')} {...props} transient onHide={() => { setVisible(false); props.onHide?.() }}>
          <ScrollView keyboardShouldPersistTaps="handled">
            <SettingPlayQuality />
          </ScrollView>
        </Popup>
        )
      : null
  )
})
