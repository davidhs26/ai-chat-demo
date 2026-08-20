import React, { useState } from 'react';
import {
  type LayoutChangeEvent,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AttachmentMenu } from './AttachmentMenu';
import { ComposerSendButton } from './ComposerSendButton';
import { ComposerThumbnails } from './ComposerThumbnails';
import { Glass } from './Glass';
import { useAttachments } from '../hooks/useAttachments';
import { TOUCH_TARGET_SIZE } from '../constants/layout';
import type { Attachment } from '../state/chatStore';
import { theme } from '../theme';

const INPUT_MAX_HEIGHT = 120;
const PILL_VERTICAL_PADDING = 6;

type ComposerProps = {
  onSubmit: (text: string, attachments: Attachment[]) => void;
  onStop: () => void;
  streaming: boolean;
  composerRef: React.RefObject<View | null>;
  onLayout: (event: LayoutChangeEvent) => void;
};

export const Composer = React.memo(function ({
  onSubmit,
  onStop,
  streaming,
  composerRef,
  onLayout,
}: ComposerProps) {
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState('');
  const { attachments, pickImages, removeAttachment, clearAttachments } =
    useAttachments();
  const canSend = value.trim().length > 0 || attachments.length > 0;

  const onSend = () => {
    if (!canSend) {
      return;
    }
    onSubmit(value, attachments);
    setValue('');
    clearAttachments();
  };

  // iOS can retain a multiline TextInput's expanded height after clearing it.
  // Keep its original one-line measurement, but do not use it to size the pill.
  const [oneLineHeight, setOneLineHeight] = useState<number>();
  const onInputLayout = (event: LayoutChangeEvent) => {
    const measured = Math.round(event.nativeEvent.layout.height);
    setOneLineHeight(current => current ?? measured);
  };
  const collapsedInputStyle =
    value.length === 0 && oneLineHeight != null
      ? { height: oneLineHeight }
      : undefined;

  return (
    <View
      ref={composerRef}
      onLayout={onLayout}
      style={[styles.container, { paddingBottom: insets.bottom + 8 }]}
    >
      <View style={styles.row}>
        <AttachmentMenu onPickPhotos={pickImages} />
        <View style={styles.inputPillWrap}>
          <Glass style={styles.inputPill}>
            <ComposerThumbnails
              attachments={attachments}
              onRemove={removeAttachment}
            />

            <TextInput
              value={value}
              onChangeText={setValue}
              onLayout={onInputLayout}
              autoFocus
              placeholder="Ask about Margelo"
              placeholderTextColor={theme.textSecondary}
              style={[styles.input, collapsedInputStyle]}
              multiline
            />
          </Glass>
        </View>

        <ComposerSendButton
          streaming={streaming}
          canSend={canSend}
          onSend={onSend}
          onStop={onStop}
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 12,
    paddingTop: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  inputPillWrap: {
    flex: 1,
  },
  inputPill: {
    minHeight: TOUCH_TARGET_SIZE,
    borderRadius: 24,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: PILL_VERTICAL_PADDING,
    overflow: 'hidden',
  },
  input: {
    fontSize: 16,
    color: theme.text,
    paddingVertical: 4,
    maxHeight: INPUT_MAX_HEIGHT,
  },
});
