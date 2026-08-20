import { useCallback, useRef, useState } from 'react';
import { useChatStore } from '../state/chatStore';

// Cap for the anchored user bubble's reserved size (~2 lines + padding), per
// legend-list's AI-chat example.
export const ANCHOR_MAX_SIZE = 2 * 21 + 32;

type UseChatScrollOptions = {
  messagesLength: number;
  scrollMessageToEnd: (options: {
    animated: boolean;
    closeKeyboard: boolean;
  }) => void;
};

export function useChatScroll({
  messagesLength,
  scrollMessageToEnd,
}: UseChatScrollOptions) {
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [following, setFollowing] = useState(false);
  const hasOverflowedRef = useRef(false);
  const [anchorIndex, setAnchorIndex] = useState<number | undefined>(undefined);

  const anchorHasImage = useChatStore(state =>
    anchorIndex != null
      ? (state.messages[anchorIndex]?.attachments?.length ?? 0) > 0
      : false,
  );

  const prepareForSend = useCallback(() => {
    hasOverflowedRef.current = false;
    setFollowing(false);
    setAnchorIndex(messagesLength);
  }, [messagesLength]);

  const onSubmitScroll = useCallback(
    (isFirstMessage: boolean) => {
      scrollMessageToEnd({ animated: !isFirstMessage, closeKeyboard: true });
    },
    [scrollMessageToEnd],
  );

  const onEndVisible = useCallback((visible: boolean) => {
    setShowScrollDown(!visible);
    // Back at the bottom after a manual scroll-up: re-arm tail-follow
    if (visible && hasOverflowedRef.current) {
      setFollowing(true);
    }
  }, []);

  const onScrollBeginDrag = useCallback(() => {
    if (hasOverflowedRef.current) {
      setFollowing(false);
    }
  }, []);

  const onAnchorSizeChanged = useCallback((size: number) => {
    if (size <= 0 && !hasOverflowedRef.current) {
      hasOverflowedRef.current = true;
      setFollowing(true);
    }
  }, []);

  const scrollToBottom = useCallback(() => {
    scrollMessageToEnd({ animated: true, closeKeyboard: false });
  }, [scrollMessageToEnd]);

  return {
    anchorIndex,
    anchorHasImage,
    following,
    showScrollDown,
    prepareForSend,
    onSubmitScroll,
    onEndVisible,
    onScrollBeginDrag,
    onAnchorSizeChanged,
    scrollToBottom,
  };
}
