/* eslint-disable react-hooks/immutability, react-hooks/set-state-in-effect --
   Reanimated shared values are mutable by design inside gesture/worklet
   callbacks, and this editor intentionally resets its local state when a new
   photo opens. Both patterns are correct here; the React Compiler lint rules
   cannot see through them. */
import { Feather } from "@expo/vector-icons";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Button from "./Button";

type PhotoEditorProps = {
  uri: string | null; // the photo to edit. null = editor is closed
  kind?: "product" | "logo";
  onDone: (uri: string) => void; // called with the finished (cropped) photo
  onCancel: () => void;
};

type Photo = { uri: string; width: number; height: number };

// The most a photo can be zoomed in (4 = four times bigger)
const MAX_ZOOM = 4;

// The crop shapes a vendor can pick for a product photo.
// ratio = width divided by height (1 = a square, 0.8 = a bit taller than wide)
const CROP_SHAPES = [
  { label: "1:1", ratio: 1 },
  { label: "4:5", ratio: 4 / 5 },
  { label: "3:4", ratio: 3 / 4 },
  { label: "4:3", ratio: 4 / 3 },
  { label: "16:9", ratio: 16 / 9 },
];

// Keeps a number between a minimum and a maximum.
// The "worklet" line lets this function run on the UI thread, where
// the gestures run, so the photo follows your finger smoothly.
function clamp(value: number, min: number, max: number) {
  "worklet";
  return Math.min(Math.max(value, min), max);
}

// Opens a photo and saves it as a fresh JPEG.
// Doing this first also fixes phone photos that are secretly "sideways".
async function loadPhoto(uri: string): Promise<Photo> {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const saved = await image.saveAsync({
    format: SaveFormat.JPEG,
    compress: 0.9,
  });

  return { uri: saved.uri, width: saved.width, height: saved.height };
}

export default function PhotoEditor({
  uri,
  kind = "product",
  onDone,
  onCancel,
}: PhotoEditorProps) {
  const { width } = useWindowDimensions();

  // ---- Crop shape ----
  // Logos are always square. Products can pick a shape.
  const [ratio, setRatio] = useState(1);

  // ---- Sizes ----
  // BOX is the biggest square the crop frame may fit into.
  // The frame (frameWidth x frameHeight) is the part the customer will see.
  // Everything outside it is dimmed.
  const BOX = Math.min(width - 48, 420);
  const canvasHeight = BOX + 40;
  const frameWidth = ratio >= 1 ? BOX : BOX * ratio;
  const frameHeight = ratio >= 1 ? BOX / ratio : BOX;
  const frameTop = (canvasHeight - frameHeight) / 2;
  const frameLeft = (width - frameWidth) / 2;

  // ---- Photo state ----
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [turns, setTurns] = useState(0); // how many quarter turns (90°) so far
  const [busy, setBusy] = useState(false);

  // After 1 or 3 quarter turns the photo is "sideways":
  // its width and height swap places.
  const sideways = turns % 2 === 1;
  const photoWidth = photo ? (sideways ? photo.height : photo.width) : 0;
  const photoHeight = photo ? (sideways ? photo.width : photo.height) : 0;

  // At zoom 1 the photo just covers the frame (like "cover" in CSS).
  const base = photo
    ? Math.max(frameWidth / photoWidth, frameHeight / photoHeight)
    : 1;

  // The size of the photo as it looks on screen (after any turns)
  const shownWidth = photo ? photoWidth * base : frameWidth;
  const shownHeight = photo ? photoHeight * base : frameHeight;

  // ---- Zoom, position and turning ----
  // "Shared values" are special variables that gestures can change very
  // fast, without re-drawing the whole screen each time.
  // The "saved" ones remember where the photo was when a gesture started.
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);
  const rotation = useSharedValue(0); // in degrees, animated
  const trackWidth = useSharedValue(1); // width of the zoom slider

  // Stops the photo from being dragged so far that the frame shows empty space.
  function keepInside() {
    "worklet";
    const maxX = (shownWidth * scale.value - frameWidth) / 2;
    const maxY = (shownHeight * scale.value - frameHeight) / 2;
    x.value = clamp(x.value, -maxX, maxX);
    y.value = clamp(y.value, -maxY, maxY);
  }

  // Used by the slider and the + / - buttons
  function setZoom(newZoom: number) {
    "worklet";
    scale.value = clamp(newZoom, 1, MAX_ZOOM);
    keepInside();
    savedScale.value = scale.value;
    savedX.value = x.value;
    savedY.value = y.value;
  }

  // Puts the photo back in the middle at zoom 1
  function resetPosition() {
    scale.value = 1;
    savedScale.value = 1;
    x.value = 0;
    y.value = 0;
    savedX.value = 0;
    savedY.value = 0;
  }

  // When a new photo arrives, prepare it for editing
  useEffect(() => {
    if (!uri) return;

    let cancelled = false;
    setPhoto(null);
    setTurns(0);
    setRatio(1);
    rotation.value = 0;
    resetPosition();

    loadPhoto(uri)
      .then((loaded) => {
        if (!cancelled) setPhoto(loaded);
      })
      .catch(() => {
        Alert.alert("Couldn't open photo", "Please try another photo.");
        onCancel();
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uri]);

  // ---- Gestures ----
  // Drag with one finger to move the photo
  const pan = Gesture.Pan()
    .onUpdate((e) => {
      x.value = savedX.value + e.translationX;
      y.value = savedY.value + e.translationY;
      keepInside();
    })
    .onEnd(() => {
      savedX.value = x.value;
      savedY.value = y.value;
    });

  // Pinch with two fingers to zoom
  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = clamp(savedScale.value * e.scale, 1, MAX_ZOOM);
      keepInside();
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      savedX.value = x.value;
      savedY.value = y.value;
    });

  // Drag or tap on the slider to zoom
  function moveSlider(position: number) {
    "worklet";
    setZoom(1 + clamp(position / trackWidth.value, 0, 1) * (MAX_ZOOM - 1));
  }

  const sliderGesture = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      moveSlider(e.x);
    })
    .onUpdate((e) => {
      moveSlider(e.x);
    });

  // Pan and pinch can happen at the same time
  const photoGesture = Gesture.Simultaneous(pan, pinch);

  // ---- Animated styles (how the photo and slider look right now) ----
  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { scale: scale.value },
      { rotate: `${rotation.value}deg` },
    ],
  }));

  const fillStyle = useAnimatedStyle(() => ({
    width: ((scale.value - 1) / (MAX_ZOOM - 1)) * trackWidth.value,
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    left: ((scale.value - 1) / (MAX_ZOOM - 1)) * trackWidth.value - 10,
  }));

  // ---- Buttons ----
  function pickShape(newRatio: number) {
    // A new shape means a new frame, so start from the middle again
    resetPosition();
    setRatio(newRatio);
  }

  function rotate() {
    if (!photo) return;

    // Start from the middle, then turn a quarter (90°) smoothly.
    // We aim for an exact number of quarter turns, so tapping fast stays tidy.
    resetPosition();
    setTurns(turns + 1);
    rotation.value = withTiming((turns + 1) * 90, { duration: 300 });
  }

  function reset() {
    resetPosition();
    setTurns(0);
    rotation.value = 0;
  }

  // Cut out exactly what's inside the frame and save it
  async function finish() {
    if (!photo || busy) return;
    setBusy(true);

    try {
      // How much bigger the photo is on screen than in real pixels
      const s = scale.value;
      const factor = photoWidth / (shownWidth * s);

      // The frame's size and position, converted to real photo pixels
      const cropWidth = Math.min(Math.round(frameWidth * factor), photoWidth);
      const cropHeight = Math.min(
        Math.round(frameHeight * factor),
        photoHeight
      );
      const originX = clamp(
        Math.round(((shownWidth * s - frameWidth) / 2 - x.value) * factor),
        0,
        photoWidth - cropWidth
      );
      const originY = clamp(
        Math.round(((shownHeight * s - frameHeight) / 2 - y.value) * factor),
        0,
        photoHeight - cropHeight
      );

      // Products are saved at most 1080px wide, logos at 600px
      const outputWidth = Math.min(cropWidth, kind === "logo" ? 600 : 1080);

      // Steps run in order: turn first, then cut out the shape, then shrink
      const context = ImageManipulator.manipulate(photo.uri);
      if (turns % 4 !== 0) context.rotate((turns % 4) * 90);
      context.crop({
        originX,
        originY,
        width: cropWidth,
        height: cropHeight,
      });
      context.resize({ width: outputWidth });

      const image = await context.renderAsync();
      const saved = await image.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.85,
      });

      onDone(saved.uri);
    } catch {
      Alert.alert("Error", "Couldn't save the photo. Please try again.");
    }

    setBusy(false);
  }

  return (
    <Modal
      visible={uri !== null}
      animationType="slide"
      onRequestClose={onCancel}
    >
      {/* Gestures inside a Modal need their own GestureHandlerRootView */}
      <GestureHandlerRootView style={styles.root}>
        {/* Top bar */}
        <View style={styles.topBar}>
          <Pressable onPress={onCancel} style={styles.closeButton}>
            <Feather name="x" size={24} color="white" />
          </Pressable>
          <Text style={styles.title}>
            {kind === "logo" ? "Edit logo" : "Edit photo"}
          </Text>
          <View style={styles.closeButton} />
        </View>

        {/* The photo area */}
        <GestureDetector gesture={photoGesture}>
          <View style={[styles.canvas, { width, height: canvasHeight }]}>
            {photo ? (
              <Animated.Image
                source={{ uri: photo.uri }}
                style={[
                  {
                    position: "absolute",
                    width: photo.width * base,
                    height: photo.height * base,
                    left: (width - photo.width * base) / 2,
                    top: (canvasHeight - photo.height * base) / 2,
                  },
                  imageStyle,
                ]}
              />
            ) : (
              <ActivityIndicator
                style={StyleSheet.absoluteFill}
                size="large"
                color="white"
              />
            )}

            {/* Dim everything outside the frame */}
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <View
                style={[styles.dim, { top: 0, left: 0, right: 0, height: frameTop }]}
              />
              <View
                style={[styles.dim, { bottom: 0, left: 0, right: 0, height: frameTop }]}
              />
              <View
                style={[
                  styles.dim,
                  { top: frameTop, left: 0, width: frameLeft, height: frameHeight },
                ]}
              />
              <View
                style={[
                  styles.dim,
                  { top: frameTop, right: 0, width: frameLeft, height: frameHeight },
                ]}
              />

              {/* The frame outline (a circle guide for logos) */}
              <View
                style={{
                  position: "absolute",
                  top: frameTop,
                  left: frameLeft,
                  width: frameWidth,
                  height: frameHeight,
                  borderWidth: 2,
                  borderColor: "white",
                  borderRadius: kind === "logo" ? frameWidth / 2 : 4,
                }}
              />

              {/* Grid lines (thirds) to help line up a product */}
              {kind === "product" &&
                [1, 2].map((n) => (
                  <View key={`v${n}`}>
                    <View
                      style={[
                        styles.gridLine,
                        {
                          left: frameLeft + (frameWidth / 3) * n,
                          top: frameTop,
                          width: 1,
                          height: frameHeight,
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.gridLine,
                        {
                          top: frameTop + (frameHeight / 3) * n,
                          left: frameLeft,
                          height: 1,
                          width: frameWidth,
                        },
                      ]}
                    />
                  </View>
                ))}
            </View>
          </View>
        </GestureDetector>

        <Text style={styles.hint}>Pinch to zoom · drag to move</Text>

        {/* Crop shape (products only; logos are always square) */}
        {kind === "product" ? (
          <View style={styles.shapeRow}>
            {CROP_SHAPES.map((shape) => (
              <Pressable
                key={shape.label}
                style={[
                  styles.shapeChip,
                  ratio === shape.ratio && styles.shapeChipSelected,
                ]}
                onPress={() => pickShape(shape.ratio)}
              >
                <Text
                  style={[
                    styles.shapeText,
                    ratio === shape.ratio && styles.shapeTextSelected,
                  ]}
                >
                  {shape.label}
                </Text>
              </Pressable>
            ))}
          </View>
        ) : (
          <Text style={styles.subHint}>Your logo shows as a circle on your store</Text>
        )}

        {/* Zoom slider */}
        <View style={styles.zoomRow}>
          <Pressable onPress={() => setZoom(scale.value - 0.5)} hitSlop={10}>
            <Feather name="minus" size={22} color="white" />
          </Pressable>

          <GestureDetector gesture={sliderGesture}>
            <View
              style={styles.trackArea}
              onLayout={(e) => {
                trackWidth.value = e.nativeEvent.layout.width;
              }}
            >
              <View style={styles.track}>
                <Animated.View style={[styles.trackFill, fillStyle]} />
              </View>
              <Animated.View style={[styles.thumb, thumbStyle]} />
            </View>
          </GestureDetector>

          <Pressable onPress={() => setZoom(scale.value + 0.5)} hitSlop={10}>
            <Feather name="plus" size={22} color="white" />
          </Pressable>
        </View>

        {/* Rotate and Reset */}
        <View style={styles.tools}>
          <Pressable style={styles.tool} onPress={rotate}>
            <View style={styles.toolCircle}>
              <Feather name="rotate-cw" size={22} color="white" />
            </View>
            <Text style={styles.toolLabel}>Rotate</Text>
          </Pressable>

          <Pressable style={styles.tool} onPress={reset}>
            <View style={styles.toolCircle}>
              <Feather name="refresh-ccw" size={22} color="white" />
            </View>
            <Text style={styles.toolLabel}>Reset</Text>
          </Pressable>
        </View>

        <View style={styles.bottom}>
          <Button title="Done" onPress={finish} loading={busy} />
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#0B0F0C",
  },

  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 48,
    paddingHorizontal: 8,
    height: 92,
  },

  closeButton: {
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },

  title: {
    fontSize: 17,
    fontWeight: "bold",
    color: "white",
  },

  canvas: {
    backgroundColor: "black",
    overflow: "hidden",
  },

  dim: {
    position: "absolute",
    backgroundColor: "rgba(0, 0, 0, 0.65)",
  },

  gridLine: {
    position: "absolute",
    backgroundColor: "rgba(255, 255, 255, 0.45)",
  },

  hint: {
    textAlign: "center",
    fontSize: 14,
    color: "#D1D5DB",
    marginTop: 12,
  },

  subHint: {
    textAlign: "center",
    fontSize: 13,
    color: "#9CA3AF",
    marginTop: 12,
    height: 36,
  },

  shapeRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
  },

  shapeChip: {
    height: 36,
    minWidth: 56,
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: "#1F2937",
    justifyContent: "center",
    alignItems: "center",
  },

  shapeChipSelected: {
    backgroundColor: "#86EFAC",
  },

  shapeText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#E5E7EB",
  },

  shapeTextSelected: {
    color: "#0B0F0C",
  },

  zoomRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 28,
    marginTop: 8,
  },

  trackArea: {
    flex: 1,
    height: 40,
    justifyContent: "center",
  },

  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "#374151",
  },

  trackFill: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "#86EFAC",
  },

  thumb: {
    position: "absolute",
    top: 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "white",
  },

  tools: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 36,
    marginTop: 4,
  },

  tool: {
    alignItems: "center",
    gap: 6,
  },

  toolCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#1F2937",
    justifyContent: "center",
    alignItems: "center",
  },

  toolLabel: {
    fontSize: 13,
    color: "#E5E7EB",
  },

  bottom: {
    marginTop: "auto",
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
});
