import type { DragEvent } from 'react';
import { useRef, useState } from 'react';

export default function useImageReorder(disabled: boolean) {
  const draggedKey = useRef<number | null>(null);
  const [dropKey, setDropKey] = useState<number | null>(null);
  const resetDrag = () => {
    draggedKey.current = null;
    setDropKey(null);
  };
  const dragProps = (
    keys: readonly number[],
    move: (from: number, to: number) => void,
    key: number,
    index: number,
  ) => ({
    draggable: !disabled,
    onDragStart: (event: DragEvent<HTMLLIElement>) => {
      if (disabled) return;
      draggedKey.current = key;
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(key));
    },
    onDragOver: (event: DragEvent<HTMLLIElement>) => {
      if (disabled || draggedKey.current === null) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      setDropKey(key);
    },
    onDrop: (event: DragEvent<HTMLLIElement>) => {
      event.preventDefault();
      const dragged = draggedKey.current;
      const from = dragged === null ? -1 : keys.indexOf(dragged);
      if (!disabled && from >= 0 && from !== index) move(from, index);
      resetDrag();
    },
    onDragEnd: resetDrag,
  });
  return { dropKey, dragProps };
}
