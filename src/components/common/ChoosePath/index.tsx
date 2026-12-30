import { useState, useRef, forwardRef, useImperativeHandle } from 'react'
// import { StyleSheet, View, Text, StatusBar, ScrollView } from 'react-native'

// import { useGetter, useDispatch } from '@/store'
import List, { type ListType } from './List'

import ConfirmAlert, { type ConfirmAlertType } from '@/components/common/ConfirmAlert'
import { toast, TEMP_FILE_PATH, checkStoragePermissions, requestStoragePermission, confirmDialog } from '@/utils/tools'
import { useI18n } from '@/lang'
import { selectFile, unlink } from '@/utils/fs'
import { useUnmounted } from '@/utils/hooks'
import settingState from '@/store/setting/state'
import { log } from '@/utils/log'
import { updateSetting } from '@/core/common'
import { callbackErrorAsFallback, fallbackTipKey, persistFallbackOnFailure, showErrorCodeInFallbackDialog } from '@/utils/fileSelectorPolicy'

export interface ReadOptions {
  title: string
  isPersist?: boolean
  dirOnly?: boolean
  filter?: string[]
}
const initReadOptions = {}

interface ChoosePathProps {
  onConfirm: (path: string) => void
}

export interface ChoosePathType {
  show: (options: ReadOptions) => void
}

export default forwardRef<ChoosePathType, ChoosePathProps>(({
  onConfirm = () => {},
}: ChoosePathProps, ref) => {
  const t = useI18n()
  const listRef = useRef<ListType>(null)
  const confirmAlertRef = useRef<ConfirmAlertType>(null)
  const [deny, setDeny] = useState(false)
  const readOptions = useRef<ReadOptions>(initReadOptions as ReadOptions)
  const isUnmounted = useUnmounted()

  const handleOpenExternalStorage = async(options: ReadOptions) => {
    return checkStoragePermissions().then(isGranted => {
      readOptions.current = options
      if (isGranted) {
        listRef.current?.show(options.title, '', options.dirOnly, options.filter)
      } else {
        confirmAlertRef.current?.setVisible(true)
      }
    })
  }

  useImperativeHandle(ref, () => ({
    show(options) {
      if (!settingState.setting['common.useSystemFileSelector'] || options.dirOnly) {
        // if (options.isPersist) {
        void handleOpenExternalStorage(options)
        // } else {
        //   void selectManagedFolder().then((dir) => {
        //     if (!dir || isUnmounted.current) return
        //     listRef.current?.show(options.title, dir.path, options.dirOnly, options.filter)
        //   })
        // }
      } else {
        const onOk = (file: Awaited<ReturnType<typeof selectFile>>) => {
          // console.log(file)
          if (!file || isUnmounted.current) return
          if (options.filter && !options.filter.some(ext => file.data.toLowerCase().endsWith('.' + ext))) {
            toast(t('storage_file_no_match'), 'long')
            void unlink(file.data)
            return
          }
          onConfirm(file.data)
        }
        const onErr = (err: any) => {
          if (isUnmounted.current) return
          // Android（showErrorCodeInFallbackDialog=false）保持现行日志一行、
          // 弹窗原文案不带码、不访问 err.code（AGENTS.md:160 零变更）；
          // iOS 日志与弹窗带错误码（无码退 message，安全访问防二次抛错遮蔽弹窗）
          const detail = showErrorCodeInFallbackDialog ? (err?.code ?? err?.message ?? String(err)) : null
          if (detail == null) log.warn('open document failed: ' + err.message)
          else log.warn(`open document failed: ${detail} ${err?.message ?? ''}`)
          void confirmDialog({
            message: detail == null ? t(fallbackTipKey) : `${t(fallbackTipKey)}\n\n(${detail})`,
            bgClose: false,
          }).then((confirm) => {
            if (!confirm) {
              toast(t('disagree_tip'), 'long')
              return
            }
            // iOS 仅本次降级不落盘；Android 保持确认后永久落盘（顺序不变）
            if (persistFallbackOnFailure) updateSetting({ 'common.useSystemFileSelector': false })
            void handleOpenExternalStorage(options)
          })
        }
        const picker = selectFile({
          extTypes: options.filter,
          toPath: TEMP_FILE_PATH,
        })
        if (callbackErrorAsFallback) {
          // Android 原链：onOk 同步抛错仍进 onErr、无链尾 catch，语义不变
          void picker.then(onOk).catch(onErr)
        } else {
          // iOS：onErr 只接 selectFile 自身 reject，onOk 同步抛错只记日志不误报
          void picker.then(onOk, onErr).catch((err: any) => {
            log.error('file selector callback failed: ' + (err?.message ?? String(err)))
          })
        }
      }
    },
  }))

  const handleTipsCancel = () => {
    toast(t('disagree_tip'), 'long')
  }
  const handleTipsConfirm = () => {
    confirmAlertRef.current?.setVisible(false)
    void requestStoragePermission().then(result => {
      // console.log(result)
      setDeny(result == null)
      if (result) {
        listRef.current?.show(readOptions.current.title, '', readOptions.current.dirOnly, readOptions.current.filter)
      } else {
        toast(t('storage_permission_tip_disagree'), 'long')
      }
    })
  }
  const onPathConfirm = (path: string) => {
    listRef.current?.hide()
    onConfirm(path)
  }

  return (
    <>
      <List ref={listRef} onConfirm={onPathConfirm} />
      <ConfirmAlert
        ref={confirmAlertRef}
        onCancel={handleTipsCancel}
        onConfirm={handleTipsConfirm}
        bgHide={false}
        closeBtn={false}
        showConfirm={!deny}
        cancelText={t('disagree')}
        confirmText={t('agree')}
        text={t(deny ? 'storage_permission_tip_disagree_ask_again' : 'storage_permission_tip_request')} />
    </>
  )
})
