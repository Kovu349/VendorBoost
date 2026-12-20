import { Feather } from "@expo/vector-icons";
import { ComponentRef, useEffect, useRef, useState } from "react";
import {
  Image,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { colors } from "../../lib/theme";

type ImageCarouselProps = {
  images: string[];
  height: number;
  dimmed?: boolean;
  autoPlayMs?: number;
  emptyIconSize?: number;
};

// Simple swipeable + auto-scrolling image carousel with dot indicators.
// The first image in the list is the cover image.
export default function ImageCarousel({
  images,
  height,
  dimmed = false,
  autoPlayMs = 2000,
  emptyIconSize = 28,
}: ImageCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [width, setWidth] = useState(0);
  const [paused, setPaused] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const safeIndex = images.length > 0 ? activeIndex % images.length : 0;

  // Auto-advance every 2 seconds when there are multiple images and user isn't touching
  useEffect(() => {
    if (images.length <= 1 || width === 0 || paused) return;

    const timer = setTimeout(() => {
      const next = (safeIndex + 1) % images.length;
      setActiveIndex(next);
      scrollRef.current?.scrollTo({ x: next * width, animated: true });
    }, autoPlayMs);

    return () => clearTimeout(timer);
  }, [safeIndex, images.length, width, paused, autoPlayMs]);

  function handleLayout(event: LayoutChangeEvent) {
    setWidth(event.nativeEvent.layout.width);
  }

  function handleMomentumEnd(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (width === 0) return;
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    setActiveIndex(index);
    setPaused(false);
  }

  if (images.length === 0) {
    return (
      <View style={[styles.container, { height }]}>
        <Feather
          name="image"
          size={emptyIconSize}
          color={colors.inputBorder}
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, { height }]} onLayout={handleLayout}>
      {width > 0 ? (
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onTouchStart={() => setPaused(true)}
          onMomentumScrollEnd={handleMomentumEnd}
          onScrollEndDrag={() => setPaused(false)}
          scrollEventThrottle={16}
        >
          {images.map((uri, index) => (
            <Image
              key={`${uri}-${index}`}
              source={{ uri }}
              style={[
                styles.image,
                { width, height },
                dimmed && styles.dimmed,
              ]}
            />
          ))}
        </ScrollView>
      ) : null}

      {/* Little dots showing which image is currently visible */}
      {images.length > 1 ? (
        <View style={styles.dotsRow}>
          {images.map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                index === safeIndex ? styles.dotActive : styles.dotInactive,
              ]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    backgroundColor: colors.divider,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    position: "relative",
  },

  image: {
    resizeMode: "cover",
  },

  dimmed: {
    opacity: 0.4,
  },

  dotsRow: {
    position: "absolute",
    bottom: 8,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 5,
  },

  dot: {
    height: 6,
    borderRadius: 3,
  },

  dotActive: {
    width: 14,
    backgroundColor: "#FFFFFF",
  },

  dotInactive: {
    width: 6,
    backgroundColor: "rgba(255, 255, 255, 0.55)",
  },
});
