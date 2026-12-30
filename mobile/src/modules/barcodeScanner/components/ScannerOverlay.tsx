/**
 * Scanner Viewfinder Overlay Component
 * Clean full-frame corner framing brackets below the header and above the bottom nav bar.
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Zap, ZapOff } from '../../../components/icons';
import { BackButton } from '../../../components/BackButton';
import { colors, typography, borderRadius } from '../../../theme';
import { playClickSound } from '../../../services/soundService';

const CORNER_SIZE = 32;
const CORNER_THICKNESS = 3.5;

export interface ScannerOverlayProps {
  torchOn: boolean;
  onToggleTorch: () => void;
  onClose: () => void;
  title?: string;
}

export const ScannerOverlay: React.FC<ScannerOverlayProps> = ({
  torchOn,
  onToggleTorch,
  onClose,
  title = 'Barcode Scanner',
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container} pointerEvents="box-none">
      {/* Top Controls Toolbar */}
      <View style={styles.topBar}>
        <BackButton
          color="#FFFFFF"
          onPress={onClose}
          accessibilityLabel="Back"
        />

        <View style={styles.titleContainer}>
          <Text style={styles.titleText}>{title}</Text>
        </View>

        <TouchableOpacity
          style={[styles.circleButton, torchOn && styles.circleButtonActive]}
          onPress={() => {
            playClickSound();
            onToggleTorch();
          }}
          accessibilityLabel={torchOn ? 'Turn flashlight off' : 'Turn flashlight on'}
          accessibilityRole="button"
        >
          {torchOn ? (
            <Zap color={colors.yellow} size={20} fill={colors.yellow} />
          ) : (
            <ZapOff color={colors.textSecondary} size={20} />
          )}
        </TouchableOpacity>
      </View>

      {/* Spacious 4-Corner Viewfinder spanning from below the header to above bottom nav */}
      <View
        style={[
          styles.frameArea,
          { paddingBottom: Math.max(insets.bottom, 20) + 28 },
        ]}
        pointerEvents="none"
      >
        <View style={styles.viewfinder}>
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
    zIndex: 10,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 10,
  },
  titleContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    fontSize: typography.sizes.base,
    fontFamily: typography.fonts.headingBold,
    color: colors.text,
    letterSpacing: 0.3,
  },
  circleButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(18, 18, 20, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  circleButtonActive: {
    backgroundColor: 'rgba(255, 214, 0, 0.2)',
    borderColor: colors.yellow,
  },
  frameArea: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 10,
  },
  viewfinder: {
    flex: 1,
    width: '100%',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: '#FFFFFF',
    borderWidth: CORNER_THICKNESS,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: borderRadius.md,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: borderRadius.md,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: borderRadius.md,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: borderRadius.md,
  },
});
