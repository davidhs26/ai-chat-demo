import { useCallback, useState } from 'react';

export function useReasoningSheet() {
  const [reasoning, setReasoning] = useState<string | null>(null);

  const openReasoning = useCallback((text: string) => {
    setReasoning(text);
  }, []);

  const dismissReasoning = useCallback(() => {
    setReasoning(null);
  }, []);

  return { reasoning, openReasoning, dismissReasoning };
}
