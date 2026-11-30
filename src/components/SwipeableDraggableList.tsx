import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppStore } from '../store/useAppStore';
import { triggerLightHaptic, triggerMediumHaptic } from '../utils/haptics';

interface SwipeableDraggableRowProps {
  id: string;
  index: number;
  total: number;
  getRowHeight: (idx: number) => number;
  onMeasureHeight: (id: string, height: number) => void;
  onSwap: (fromIndex: number, toIndex: number) => void;
  onDelete: () => void;
  onDragStateChange: (dragging: boolean) => void;
  canSwipe?: boolean;
  canDrag?: boolean;
  children: (controls: {
    isDragging: boolean;
    startDrag: () => void;
    cancelPendingDrag: () => void;
    shouldIgnorePress: () => boolean;
  }) => React.ReactNode;
}

const SWIPE_OPEN_X = -86;
const SWIPE_AUTO_DELETE_X = -155;
const LONG_PRESS_MS = 280;

export const SwipeableDraggableRow: React.FC<SwipeableDraggableRowProps> = ({
  id,
  index,
  total,
  getRowHeight,
  onMeasureHeight,
  onSwap,
  onDelete,
  onDragStateChange,
  canSwipe = true,
  canDrag = true,
  children,
}) => {
  const { state, theme } = useAppStore();
  const hapticsOn = state.settings.vibrateEnabled;

  const [isDragging, setIsDragging] = useState(false);
  const [swipeOpen, setSwipeOpen] = useState(false);

  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;

  const indexRef = useRef(index);
  const totalRef = useRef(total);
  const draggingRef = useRef(false);
  const panActiveRef = useRef(false);
  const swipeOpenRef = useRef(false);
  const dragOriginYRef = useRef<number | null>(null);
  const dragStepOffsetRef = useRef(0);
  const lastDragEndedAtRef = useRef(0);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hapticsRef = useRef(hapticsOn);
  const canSwipeRef = useRef(canSwipe);
  const canDragRef = useRef(canDrag);
  const onSwapRef = useRef(onSwap);
  const onDeleteRef = useRef(onDelete);
  const onDragStateChangeRef = useRef(onDragStateChange);
  const getRowHeightRef = useRef(getRowHeight);

  useEffect(() => {
    indexRef.current = index;
    totalRef.current = total;
    hapticsRef.current = hapticsOn;
    canSwipeRef.current = canSwipe;
    canDragRef.current = canDrag;
    onSwapRef.current = onSwap;
    onDeleteRef.current = onDelete;
    onDragStateChangeRef.current = onDragStateChange;
    getRowHeightRef.current = getRowHeight;
  });

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    };
  }, []);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const closeSwipe = () => {
    swipeOpenRef.current = false;
    setSwipeOpen(false);
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: true,
      bounciness: 4,
    }).start();
  };

  const finishDrag = () => {
    clearLongPressTimer();
    if (!draggingRef.current) return;
    draggingRef.current = false;
    panActiveRef.current = false;
    dragOriginYRef.current = null;
    dragStepOffsetRef.current = 0;
    lastDragEndedAtRef.current = Date.now();
    setIsDragging(false);
    onDragStateChangeRef.current(false);
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        bounciness: 5,
      }),
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const activateDrag = () => {
    clearLongPressTimer();
    if (!canDragRef.current || totalRef.current <= 1) return;
    if (draggingRef.current) return;
    if (swipeOpenRef.current) closeSwipe();
    draggingRef.current = true;
    dragOriginYRef.current = null;
    dragStepOffsetRef.current = 0;
    setIsDragging(true);
    onDragStateChangeRef.current(true);
    triggerMediumHaptic(hapticsRef.current);
    Animated.spring(scale, {
      toValue: 1.02,
      useNativeDriver: true,
    }).start();
  };

  const scheduleDrag = () => {
    clearLongPressTimer();
    if (!canDragRef.current || totalRef.current <= 1) return;
    longPressTimerRef.current = setTimeout(() => {
      activateDrag();
    }, LONG_PRESS_MS);
  };

  const cancelPendingDrag = () => {
    clearLongPressTimer();
    if (draggingRef.current && !panActiveRef.current) {
      finishDrag();
    }
  };

  const triggerAnimatedDelete = () => {
    clearLongPressTimer();
    triggerMediumHaptic(hapticsRef.current);
    Animated.timing(translateX, {
      toValue: -360,
      duration: 180,
      useNativeDriver: true,
    }).start(() => {
      onDeleteRef.current();
    });
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => draggingRef.current,
        onStartShouldSetPanResponderCapture: () => draggingRef.current,
        onMoveShouldSetPanResponderCapture: (_, g) => {
          if (draggingRef.current) {
            // Mark panActive BEFORE stealing responder from inner Pressable
            // so Pressable's onPressOut won't cancel the active drag!
            panActiveRef.current = true;
            if (dragOriginYRef.current === null) {
              dragOriginYRef.current = g.moveY || g.y0;
            }
            return true;
          }
          if (Math.abs(g.dx) > 10 || Math.abs(g.dy) > 10) {
            clearLongPressTimer();
          }
          return false;
        },
        onMoveShouldSetPanResponder: (_, g) => {
          if (draggingRef.current) return true;
          if (!canSwipeRef.current) return false;
          const isHorizontal = Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.35;
          if (!isHorizontal) return false;
          clearLongPressTimer();
          return g.dx < -10 || (swipeOpenRef.current && g.dx > 10);
        },
        onPanResponderTerminationRequest: () => !draggingRef.current,
        onPanResponderGrant: (_, g) => {
          if (draggingRef.current) {
            panActiveRef.current = true;
            dragOriginYRef.current = g.moveY || g.y0;
          }
        },
        onPanResponderMove: (_, g) => {
          if (draggingRef.current) {
            panActiveRef.current = true;
            if (dragOriginYRef.current === null) {
              dragOriginYRef.current = g.moveY || g.y0;
            }
            const deltaFromOrigin = (g.moveY - dragOriginYRef.current) - dragStepOffsetRef.current;
            translateY.setValue(deltaFromOrigin);

            const curIdx = indexRef.current;
            const count = totalRef.current;

            if (deltaFromOrigin > 0 && curIdx < count - 1) {
              const nextH = getRowHeightRef.current(curIdx + 1);
              if (deltaFromOrigin > nextH * 0.5) {
                dragStepOffsetRef.current += nextH + 10;
                onSwapRef.current(curIdx, curIdx + 1);
                indexRef.current = curIdx + 1;
                triggerLightHaptic(hapticsRef.current);
                translateY.setValue(
                  g.moveY - dragOriginYRef.current - dragStepOffsetRef.current
                );
              }
            } else if (deltaFromOrigin < 0 && curIdx > 0) {
              const prevH = getRowHeightRef.current(curIdx - 1);
              if (deltaFromOrigin < -(prevH * 0.5)) {
                dragStepOffsetRef.current -= prevH + 10;
                onSwapRef.current(curIdx, curIdx - 1);
                indexRef.current = curIdx - 1;
                triggerLightHaptic(hapticsRef.current);
                translateY.setValue(
                  g.moveY - dragOriginYRef.current - dragStepOffsetRef.current
                );
              }
            }
            return;
          }

          // Horizontal swipe-left to delete
          const base = swipeOpenRef.current ? SWIPE_OPEN_X : 0;
          const nextX = Math.max(-200, Math.min(0, base + g.dx));
          translateX.setValue(nextX);
        },
        onPanResponderRelease: (_, g) => {
          clearLongPressTimer();
          if (draggingRef.current) {
            finishDrag();
            return;
          }

          const base = swipeOpenRef.current ? SWIPE_OPEN_X : 0;
          const finalX = base + g.dx;

          if (finalX < SWIPE_AUTO_DELETE_X || g.vx < -1.1) {
            triggerAnimatedDelete();
          } else if (finalX < -48) {
            swipeOpenRef.current = true;
            setSwipeOpen(true);
            Animated.spring(translateX, {
              toValue: SWIPE_OPEN_X,
              useNativeDriver: true,
              bounciness: 4,
            }).start();
          } else {
            closeSwipe();
          }
        },
        onPanResponderTerminate: () => {
          clearLongPressTimer();
          if (draggingRef.current) {
            finishDrag();
          } else {
            closeSwipe();
          }
        },
      }),
    []
  );

  const handleLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 0) onMeasureHeight(id, h);
  };

  const shouldIgnorePress = () =>
    draggingRef.current || Date.now() - lastDragEndedAtRef.current < 260;

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.wrapper,
        { overflow: isDragging ? 'visible' : 'hidden' },
        isDragging && { zIndex: 100, elevation: 12 },
      ]}
    >
      {/* Red Delete Track behind card (clipped cleanly inside wrapper) */}
      {canSwipe && !isDragging && (
        <View style={[styles.deleteTrack, { backgroundColor: theme.danger }]}>
          <Pressable
            onPress={triggerAnimatedDelete}
            style={styles.deleteActionBtn}
            accessibilityLabel="Delete item"
          >
            <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
            <Text style={styles.deleteText}>Delete</Text>
          </Pressable>
        </View>
      )}

      {/* Foreground Animated Row */}
      <Animated.View
        {...panResponder.panHandlers}
        style={[
          styles.foreground,
          {
            transform: [{ translateX }, { translateY }, { scale }],
          },
          isDragging && {
            shadowColor: '#000',
            shadowOpacity: 0.35,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
          },
        ]}
      >
        {swipeOpen ? (
          <Pressable onPress={closeSwipe}>
            {children({ isDragging, startDrag: scheduleDrag, cancelPendingDrag, shouldIgnorePress })}
          </Pressable>
        ) : (
          children({ isDragging, startDrag: scheduleDrag, cancelPendingDrag, shouldIgnorePress })
        )}
      </Animated.View>
    </View>
  );
};

interface SwipeableDraggableListProps<T extends { id: string }> {
  items: T[];
  onReorder: (nextItems: T[]) => void;
  onDelete: (id: string) => void;
  onDragStateChange: (dragging: boolean) => void;
  canSwipeItem?: (item: T) => boolean;
  canDragItem?: (item: T) => boolean;
  gap?: number;
  renderItem: (
    item: T,
    index: number,
    controls: {
      isDragging: boolean;
      startDrag: () => void;
      cancelPendingDrag: () => void;
      shouldIgnorePress: () => boolean;
    }
  ) => React.ReactNode;
}

export function SwipeableDraggableList<T extends { id: string }>({
  items,
  onReorder,
  onDelete,
  onDragStateChange,
  canSwipeItem,
  canDragItem,
  gap = 10,
  renderItem,
}: SwipeableDraggableListProps<T>) {
  const heightsRef = useRef<Map<string, number>>(new Map());

  const handleMeasureHeight = (id: string, height: number) => {
    heightsRef.current.set(id, height);
  };

  const getRowHeight = (idx: number) => {
    const item = items[idx];
    if (!item) return 72;
    return heightsRef.current.get(item.id) ?? 72;
  };

  const handleSwap = (fromIndex: number, toIndex: number) => {
    if (fromIndex < 0 || toIndex < 0 || fromIndex >= items.length || toIndex >= items.length) {
      return;
    }
    const next = [...items];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onReorder(next);
  };

  return (
    <View style={{ gap }}>
      {items.map((item, idx) => (
        <SwipeableDraggableRow
          key={item.id}
          id={item.id}
          index={idx}
          total={items.length}
          getRowHeight={getRowHeight}
          onMeasureHeight={handleMeasureHeight}
          onSwap={handleSwap}
          onDelete={() => onDelete(item.id)}
          onDragStateChange={onDragStateChange}
          canSwipe={canSwipeItem ? canSwipeItem(item) : true}
          canDrag={canDragItem ? canDragItem(item) : true}
        >
          {(controls) => renderItem(item, idx, controls)}
        </SwipeableDraggableRow>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    borderRadius: 14,
  },
  deleteTrack: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    overflow: 'hidden',
  },
  deleteActionBtn: {
    width: 86,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  deleteText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  foreground: {
    borderRadius: 14,
    userSelect: 'none',
  } as object,
});
