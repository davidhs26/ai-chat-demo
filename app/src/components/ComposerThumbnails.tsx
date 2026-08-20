import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { NitroImage } from 'react-native-nitro-image';
import { Icon } from './Icon';
import type { Attachment } from '../state/chatStore';

const THUMBS_ANIM_MS = 220;

type ComposerThumbnailsProps = {
  attachments: Attachment[];
  onRemove: (index: number) => void;
};

export function ComposerThumbnails({
  attachments,
  onRemove,
}: ComposerThumbnailsProps) {
  const hasAttachments = attachments.length > 0;
  const [thumbsContentHeight, setThumbsContentHeight] = useState(0);

  const thumbsStyle = useAnimatedStyle(() => ({
    height: withTiming(hasAttachments ? thumbsContentHeight : 0, {
      duration: THUMBS_ANIM_MS,
      easing: Easing.inOut(Easing.ease),
    }),
    opacity: withTiming(hasAttachments ? 1 : 0, {
      duration: THUMBS_ANIM_MS,
      easing: Easing.inOut(Easing.ease),
    }),
  }));

  // Keep the last non-empty attachment list so the thumbnails stay mounted
  // while the pill collapses.
  const [displayedAttachments, setDisplayedAttachments] = useState(attachments);
  if (hasAttachments && displayedAttachments !== attachments) {
    setDisplayedAttachments(attachments);
  }

  return (
    <Animated.View
      style={[styles.thumbsClip, thumbsStyle]}
      pointerEvents={hasAttachments ? 'auto' : 'none'}
    >
      <View
        style={styles.thumbs}
        onLayout={event => {
          const nextHeight = Math.ceil(event.nativeEvent.layout.height);
          setThumbsContentHeight(current =>
            Math.abs(current - nextHeight) <= 1 ? current : nextHeight,
          );
        }}
      >
        {displayedAttachments.map((attachment, index) => (
          <View key={`${attachment.uri}:${index}`} style={styles.thumbWrap}>
            <NitroImage
              image={{ filePath: attachment.uri }}
              style={styles.thumb}
            />
            <Pressable
              style={styles.thumbRemove}
              hitSlop={8}
              onPress={() => onRemove(index)}
            >
              <View style={styles.thumbRemoveBadge}>
                <Icon name="xmark" size={11} color="#FFFFFF" />
              </View>
            </Pressable>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  thumbsClip: {
    overflow: 'hidden',
  },
  thumbs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingTop: 2,
    paddingBottom: 8,
  },
  thumbWrap: {
    width: 120,
    height: 120,
    borderRadius: 18,
    overflow: 'hidden',
  },
  thumb: {
    width: 120,
    height: 120,
    borderRadius: 16,
  },
  thumbRemove: {
    position: 'absolute',
    top: 6,
    right: 6,
  },
  thumbRemoveBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
