import { useEffect, useState, type ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import ColorPalette, { Fonts, Radius } from '../colors';
import type { ModelStatus } from '../hooks/useMemeEngine';
import { AlertIcon, CheckIcon, ImageIcon, RegenerateIcon, TextModelIcon, type IconProps } from './icons';

/** A sliding segment for work with no measurable progress, such as loading into memory. */
function IndeterminateBar() {
  const [width, setWidth] = useState(0);
  const position = useSharedValue(0);

  useEffect(() => {
    position.value = withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.cubic) }), -1);
    return () => cancelAnimation(position);
  }, [position]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: -width * 0.35 + position.value * width * 1.35 }],
  }));

  return (
    <View style={styles.track} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.fill, styles.segment, style]} />
    </View>
  );
}

function ProgressBar({ progress }: { progress: number }) {
  const width = useSharedValue(progress);
  useEffect(() => {
    width.value = withTiming(progress, { duration: 250 });
  }, [progress, width]);
  const style = useAnimatedStyle(() => ({ width: `${width.value}%` }));
  return (
    <View style={styles.track}>
      <Animated.View style={[styles.fill, style]} />
    </View>
  );
}

const STATUS_TEXT: Record<ModelStatus['state'], (status: ModelStatus) => string> = {
  // Floor, so 99.6% is not shown as a finished 100%.
  downloading: (s) => `${Math.floor(s.progress)}%`,
  loading: () => 'Preparing…',
  ready: () => 'Ready',
  error: () => 'Failed',
};

function ModelRow({
  name,
  detail,
  Icon,
  status,
}: {
  name: string;
  detail: string;
  Icon: ComponentType<IconProps>;
  status: ModelStatus;
}) {
  const statusColor =
    status.state === 'ready'
      ? ColorPalette.success
      : status.state === 'error'
        ? ColorPalette.danger
        : ColorPalette.textSecondary;

  return (
    <View style={styles.row} accessible accessibilityLabel={`${name}: ${STATUS_TEXT[status.state](status)}`}>
      <View style={styles.rowHeader}>
        <View style={styles.iconBox}>
          <Icon color={ColorPalette.textSecondary} size={16} />
        </View>
        <View style={styles.rowTitles}>
          <Text style={styles.rowName}>{name}</Text>
          <Text style={styles.rowDetail}>{detail}</Text>
        </View>
        <View style={styles.rowStatus}>
          {status.state === 'ready' && <CheckIcon color={statusColor} size={15} strokeWidth={2.5} />}
          {status.state === 'error' && <AlertIcon color={statusColor} size={15} />}
          <Text style={[styles.rowStatusText, { color: statusColor }]}>{STATUS_TEXT[status.state](status)}</Text>
        </View>
      </View>
      {status.state === 'downloading' && <ProgressBar progress={status.progress} />}
      {status.state === 'loading' && <IndeterminateBar />}
      {status.state === 'error' && !!status.error && (
        <Text style={styles.errorText} numberOfLines={3}>
          {status.error}
        </Text>
      )}
    </View>
  );
}

interface ModelLoadingScreenProps {
  text: ModelStatus;
  image: ModelStatus;
  onRetry: () => void;
}

/** Download and load status of both models, shown until they can generate. */
export default function ModelLoadingScreen({ text, image, onRetry }: ModelLoadingScreenProps) {
  const failed = text.state === 'error' || image.state === 'error';
  return (
    <View style={styles.screen}>
      <Animated.View entering={FadeIn.duration(250)} style={styles.card}>
        <Text style={styles.title}>{failed ? 'Couldn’t load the AI models' : 'Getting the AI ready'}</Text>
        <Text style={styles.subtitle}>
          {failed
            ? 'Check your connection and try again. Finished downloads are kept.'
            : 'The first launch downloads the models once. After that, everything runs offline on your phone.'}
        </Text>
        <View style={styles.rows}>
          <ModelRow name="Text model" detail="Gemma 4 · writes captions" Icon={TextModelIcon} status={text} />
          <ModelRow name="Image model" detail="SDXS · draws pictures" Icon={ImageIcon} status={image} />
        </View>
        {failed && (
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={({ pressed }) => [styles.retry, pressed && styles.retryPressed]}
          >
            <RegenerateIcon color={ColorPalette.onAccent} size={16} strokeWidth={2.4} />
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    padding: 20,
    borderRadius: Radius.lg,
    backgroundColor: ColorPalette.surface,
    borderWidth: 1,
    borderColor: ColorPalette.border,
  },
  title: {
    fontFamily: Fonts.medium,
    fontSize: 18,
    color: ColorPalette.textPrimary,
  },
  subtitle: {
    fontFamily: Fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: ColorPalette.textSecondary,
    marginTop: 6,
  },
  rows: {
    marginTop: 20,
    gap: 18,
  },
  row: {
    gap: 10,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ColorPalette.surfaceRaised,
    marginRight: 12,
  },
  rowTitles: {
    flex: 1,
  },
  rowName: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    color: ColorPalette.textPrimary,
  },
  rowDetail: {
    fontFamily: Fonts.regular,
    fontSize: 12,
    color: ColorPalette.textMuted,
    marginTop: 2,
  },
  rowStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  rowStatusText: {
    fontFamily: Fonts.medium,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    backgroundColor: ColorPalette.surfaceRaised,
  },
  fill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: ColorPalette.accent,
  },
  segment: {
    width: '35%',
  },
  errorText: {
    fontFamily: Fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    color: ColorPalette.danger,
  },
  retry: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    marginTop: 22,
    borderRadius: Radius.md,
    backgroundColor: ColorPalette.accent,
  },
  retryPressed: {
    opacity: 0.85,
  },
  retryText: {
    fontFamily: Fonts.medium,
    fontSize: 15,
    color: ColorPalette.onAccent,
  },
});
