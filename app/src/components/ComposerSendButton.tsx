import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { TOUCH_TARGET_SIZE } from '../constants/layout';
import { Glass } from './Glass';
import { Icon } from './Icon';
import { theme } from '../theme';

type ComposerSendButtonProps = {
  streaming: boolean;
  canSend: boolean;
  onSend: () => void;
  onStop: () => void;
};

export function ComposerSendButton({
  streaming,
  canSend,
  onSend,
  onStop,
}: ComposerSendButtonProps) {
  return (
    <Pressable
      onPress={streaming ? onStop : onSend}
      disabled={!streaming && !canSend}
      hitSlop={6}
    >
      <Glass interactive style={styles.circle}>
        <Icon
          name={streaming ? 'stop.fill' : 'arrow.up'}
          size={streaming ? 15 : 20}
          color={streaming || canSend ? theme.sendActive : theme.sendInactive}
        />
      </Glass>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: TOUCH_TARGET_SIZE,
    height: TOUCH_TARGET_SIZE,
    borderRadius: TOUCH_TARGET_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
