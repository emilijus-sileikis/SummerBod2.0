import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
} from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { useAppStore } from '../store/useAppStore';
import { triggerLightHaptic, triggerMediumHaptic } from '../utils/haptics';

const SWIPE_OPEN_X = -88;
const SWIPE_AUTO_DELETE_X = -155;
const LONG_PRESS_MS = 280;

interface DragSession {
  id: string;
  fromIndex: number;
  hoverIndex: number;
  itemStride: number; // height + gap of dragged item
}

interface RowProps {
  id: string;
  index: number;
  total: number;
  dragSession: DragSession | null;
  isSwipeOpen: boolean;
  canSwipe: boolean;
  canDrag: boolean;
  onMeasureHeight: (id: string, height: number) => void;
  onStartDrag: (id: string, index: number) => void;
  onDragMove: (translationY: number) => void;
  onEndDrag: () => void;
  onSwipeOpenChange: (id: string | null) => void;
  onDelete: () => void;
  children: (controls: {
    isDragging: boolean;
    shouldIgnorePress: () => boolean;
  }) => React.ReactNode;
}

const NativeSwipeableDraggableRow: React.FC<RowProps> = ({
  id,
  index,
  total,
  dragSession,
  isSwipeOpen,
  canSwipe,
  canDrag,
  onMeasureHeight,
  onStartDrag,
  onDragMove,
  onEndDrag,
  onSwipeOpenChange,
  onDelete,
  children,
}) => {
  const { state, theme } = useAppStore();
  const hapticsOn = state.settings.vibrateEnabled;

  const isThisDragging = dragSession?.id === id;
  const anyDragging = dragSession !== null;

  const translateX = useRef(new Animated.Value(0)).current;
  const dragY = useRef(new Animated.Value(0)).current;
  const shiftY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;

  const swipeBaseXRef = useRef(0);
  const lastGestureAtRef = useRef(0);
  const draggingRef = useRef(false);

  // Sync external swipe close (when another row opens or drag starts)
  useEffect(() => {
    if (!isSwipeOpen && swipeBaseXRef.current !== 0) {
      swipeBaseXRef.current = 0;
      Animated.timing(translateX, {
        toValue: 0,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [isSwipeOpen, translateX]);

  // Animate sibling displacement smoothly during drag — zero React array mutations mid-drag!
  useEffect(() => {
    if (!dragSession || dragSession.id === id) {
      shiftY.setValue(0);
      return;
    }
    const { fromIndex, hoverIndex, itemStride } = dragSession;
    let targetShift = 0;
    if (fromIndex < hoverIndex && index > fromIndex && index <= hoverIndex) {
      targetShift = -itemStride;
    } else if (fromIndex > hoverIndex && index >= hoverIndex && index < fromIndex) {
      targetShift = itemStride;
    }
    Animated.timing(shiftY, {
      toValue: targetShift,
      duration: 150,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [dragSession, id, index, shiftY]);

  const closeSwipe = () => {
    swipeBaseXRef.current = 0;
    onSwipeOpenChange(null);
    Animated.timing(translateX, {
      toValue: 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const triggerDelete = () => {
    triggerMediumHaptic(hapticsOn);
    onSwipeOpenChange(null);
    Animated.timing(translateX, {
      toValue: -380,
      duration: 170,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      onDelete();
    });
  };

  // Native Android Long-Press → Vertical Drag gesture (runs on native UI thread!)
  const dragGesture = usePanGesture({
    enabled: canDrag && total > 1,
    activateAfterLongPress: LONG_PRESS_MS,
    disableReanimated: true,
    runOnJS: true,
    onActivate: () => {
      draggingRef.current = true;
      lastGestureAtRef.current = Date.now();
      if (swipeBaseXRef.current !== 0) {
        swipeBaseXRef.current = 0;
        translateX.setValue(0);
        onSwipeOpenChange(null);
      }
      dragY.setValue(0);
      triggerMediumHaptic(hapticsOn);
      Animated.timing(scale, {
        toValue: 1.025,
        duration: 130,
        useNativeDriver: true,
      }).start();
      onStartDrag(id, index);
    },
    onUpdate: (e) => {
      if (!draggingRef.current) return;
      dragY.setValue(e.translationY);
      onDragMove(e.translationY);
    },
    onFinalize: () => {
      if (!draggingRef.current) return;
      draggingRef.current = false;
      lastGestureAtRef.current = Date.now();
      dragY.setValue(0);
      Animated.timing(scale, {
        toValue: 1,
        duration: 120,
        useNativeDriver: true,
      }).start();
      onEndDrag();
    },
  });

  // Native Android Horizontal Swipe-Left to Delete (locks out vertical scroll cleanly!)
  const swipeGesture = usePanGesture({
    enabled: canSwipe && !anyDragging,
    activeOffsetX: [-16, 16],
    failOffsetY: [-14, 14],
    disableReanimated: true,
    runOnJS: true,
    onActivate: () => {
      lastGestureAtRef.current = Date.now();
      if (!isSwipeOpen) {
        onSwipeOpenChange(null);
      }
    },
    onUpdate: (e) => {
      const nextX = Math.max(-190, Math.min(0, swipeBaseXRef.current + e.translationX));
      translateX.setValue(nextX);
    },
    onDeactivate: (e) => {
      lastGestureAtRef.current = Date.now();
      const finalX = swipeBaseXRef.current + e.translationX;
      if (finalX < SWIPE_AUTO_DELETE_X || e.velocityX < -750) {
        triggerDelete();
      } else if (finalX < -44) {
        swipeBaseXRef.current = SWIPE_OPEN_X;
        onSwipeOpenChange(id);
        Animated.timing(translateX, {
          toValue: SWIPE_OPEN_X,
          duration: 160,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      } else {
        closeSwipe();
      }
    },
  });

  // Competing native gestures: immediate horizontal swipe OR 280ms long-press drag
  const composedGesture = useCompetingGestures(swipeGesture, dragGesture);

  const handleLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 0) onMeasureHeight(id, h);
  };

  const shouldIgnorePress = () =>
    draggingRef.current || Date.now() - lastGestureAtRef.current < 260;

  return (
    <View
      onLayout={handleLayout}
      style={[
        styles.wrapper,
        { overflow: isThisDragging ? 'visible' : 'hidden' },
        isThisDragging && { zIndex: 999, elevation: 16 },
      ]}
    >
      {/* Red Delete Track underneath — cleanly clipped inside rounded card */}
      {canSwipe && !anyDragging && (
        <View style={[styles.deleteTrack, { backgroundColor: theme.danger }]}>
          <Pressable
            onPress={triggerDelete}
            style={styles.deleteActionBtn}
            accessibilityLabel="Delete item"
          >
            <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
            <Text style={styles.deleteText}>Delete</Text>
          </Pressable>
        </View>
      )}

      <GestureDetector gesture={composedGesture}>
        <Animated.View
          style={[
            styles.foreground,
            {
              transform: [
                { translateX },
                { translateY: isThisDragging ? dragY : shiftY },
                { scale },
              ],
            },
            isThisDragging && {
              shadowColor: '#000000',
              shadowOpacity: 0.4,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 8 },
            },
          ]}
        >
          {isSwipeOpen ? (
            <Pressable onPress={closeSwipe}>
              {children({ isDragging: isThisDragging, shouldIgnorePress })}
            </Pressable>
          ) : (
            children({ isDragging: isThisDragging, shouldIgnorePress })
          )}
        </Animated.View>
      </GestureDetector>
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
  const { state } = useAppStore();
  const hapticsOn = state.settings.vibrateEnabled;

  const heightsRef = useRef<Map<string, number>>(new Map());
  const sessionRef = useRef<DragSession | null>(null);
  const itemsRef = useRef(items);
  const onReorderRef = useRef(onReorder);
  const hapticsRef = useRef(hapticsOn);
  const [dragSession, setDragSession] = useState<DragSession | null>(null);
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);

  useEffect(() => {
    itemsRef.current = items;
    onReorderRef.current = onReorder;
    hapticsRef.current = hapticsOn;
  });

  const handleMeasureHeight = (id: string, height: number) => {
    heightsRef.current.set(id, height);
  };

  const handleStartDrag = (id: string, index: number) => {
    setOpenSwipeId(null);
    const h = heightsRef.current.get(id) ?? 72;
    const next: DragSession = {
      id,
      fromIndex: index,
      hoverIndex: index,
      itemStride: h + gap,
    };
    sessionRef.current = next;
    setDragSession(next);
    onDragStateChange(true);
  };

  const handleDragMove = (translationY: number) => {
    const sess = sessionRef.current;
    if (!sess) return;
    const currentItems = itemsRef.current;

    // Compute exact slot center Y coordinates using measured row heights
    const centers: number[] = [];
    let cursor = 0;
    for (let i = 0; i < currentItems.length; i++) {
      const h = heightsRef.current.get(currentItems[i].id) ?? 72;
      centers.push(cursor + h / 2);
      cursor += h + gap;
    }

    const draggedCenter = centers[sess.fromIndex] + translationY;

    let bestIndex = sess.fromIndex;
    let bestDist = Math.abs(draggedCenter - centers[sess.fromIndex]);
    for (let i = 0; i < centers.length; i++) {
      const d = Math.abs(draggedCenter - centers[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIndex = i;
      }
    }

    if (bestIndex !== sess.hoverIndex) {
      triggerLightHaptic(hapticsRef.current);
      const updated: DragSession = { ...sess, hoverIndex: bestIndex };
      sessionRef.current = updated;
      setDragSession(updated);
    }
  };

  const handleEndDrag = () => {
    const sess = sessionRef.current;
    sessionRef.current = null;
    setDragSession(null);
    onDragStateChange(false);

    const currentItems = itemsRef.current;
    if (
      sess &&
      sess.hoverIndex !== sess.fromIndex &&
      sess.fromIndex >= 0 &&
      sess.fromIndex < currentItems.length &&
      sess.hoverIndex >= 0 &&
      sess.hoverIndex < currentItems.length
    ) {
      const next = [...currentItems];
      const [moved] = next.splice(sess.fromIndex, 1);
      next.splice(sess.hoverIndex, 0, moved);
      onReorderRef.current(next);
    }
  };

  return (
    <View style={{ gap }}>
      {items.map((item, idx) => (
        <NativeSwipeableDraggableRow
          key={item.id}
          id={item.id}
          index={idx}
          total={items.length}
          dragSession={dragSession}
          isSwipeOpen={openSwipeId === item.id}
          canSwipe={canSwipeItem ? canSwipeItem(item) : true}
          canDrag={canDragItem ? canDragItem(item) : true}
          onMeasureHeight={handleMeasureHeight}
          onStartDrag={handleStartDrag}
          onDragMove={handleDragMove}
          onEndDrag={handleEndDrag}
          onSwipeOpenChange={setOpenSwipeId}
          onDelete={() => onDelete(item.id)}
        >
          {(controls) => renderItem(item, idx, controls)}
        </NativeSwipeableDraggableRow>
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
    width: 88,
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
