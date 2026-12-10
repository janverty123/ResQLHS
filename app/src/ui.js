// Shared building blocks built on the tokens in theme.js:
// Screen, Reveal, Card, SectionTitle, Button (AppButton), Chip, ListItem,
// IconTile, EmptyState, Loading, Banner, Header, BrandMark, TextField,
// PendingTag, ConfirmModal, ProgressRing. Using them keeps every screen consistent.
import { useState } from 'react';
import {
  View, Text, Pressable, ScrollView, RefreshControl, ActivityIndicator, Modal, StyleSheet, TextInput, Platform,
} from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { MaterialCommunityIcons as Icon } from '@expo/vector-icons';
import Svg, { Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  colors, spacing, radius, elevation, type, tabular, MIN_TOUCH, pressedStyle, webCursor,
} from './theme';

// ---------- Layout ----------

// Scrolling page with optional pull-to-refresh.
export function Screen({ children, onRefresh, refreshing = false, contentStyle }) {
  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.screen, contentStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} /> : undefined
      }
    >
      {children}
    </ScrollView>
  );
}

// Fades and slides its children in once when they first appear.
// `index` staggers items. Skipped when the phone/browser asks for reduced motion.
export function Reveal({ children, index = 0, style }) {
  const reduce = useReducedMotion();
  return (
    <Animated.View
      entering={reduce ? undefined : FadeInDown.duration(160)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

export function Card({ children, style, onPress, tone, accessibilityLabel }) {
  const toneStyle = tone === 'primary' ? styles.cardPrimary : tone === 'flat' ? styles.cardFlat : null;
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        style={({ pressed }) => [styles.card, toneStyle, webCursor, style, pressed && pressedStyle]}
      >
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, toneStyle, style]}>{children}</View>;
}

// Section label with optional icon and a right-side element.
export function SectionTitle({ icon, children, right }) {
  return (
    <View style={styles.sectionRow}>
      {icon ? <Icon name={icon} size={20} color={colors.primary} /> : null}
      <Text style={styles.sectionText} accessibilityRole="header" numberOfLines={1}>
        {children}
      </Text>
      {right ? <View style={{ marginLeft: 'auto' }}>{right}</View> : null}
    </View>
  );
}

// Round icon on a soft colored tile. Used as the leading image of rows.
export function IconTile({ icon, size = 44, bg = colors.primarySoft, fg = colors.primary, round }) {
  return (
    <View
      style={{
        width: size, height: size, borderRadius: round ? size / 2 : radius.md, backgroundColor: bg,
        alignItems: 'center', justifyContent: 'center',
      }}
    >
      <Icon name={icon} size={size * 0.55} color={fg} />
    </View>
  );
}

// ---------- Buttons ----------

const VARIANTS = {
  primary: { bg: colors.primary, fg: '#fff', border: colors.primary },
  danger: { bg: colors.danger, fg: '#fff', border: colors.danger },
  success: { bg: colors.success, fg: '#fff', border: colors.success },
  outline: { bg: colors.surface, fg: colors.primary, border: colors.primary },
  soft: { bg: colors.primarySoft, fg: colors.primaryText, border: colors.primarySoft },
  ghost: { bg: 'transparent', fg: colors.primary, border: 'transparent' },
  light: { bg: '#fff', fg: colors.ink, border: '#fff' }, // for dark backgrounds
  ghostLight: { bg: 'transparent', fg: '#fff', border: 'transparent' },
};

// A big button (at least 56 dp tall) with an optional icon and a pressed state.
export function AppButton({ title, icon, onPress, variant = 'primary', loading, disabled, big, style }) {
  const v = VARIANTS[variant] || VARIANTS.primary;
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: v.bg, borderColor: v.border },
        variant === 'primary' || variant === 'danger' || variant === 'success' ? elevation.low : null,
        big && styles.btnBig,
        off && styles.btnOff,
        webCursor,
        style,
        pressed && pressedStyle,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={big ? 32 : 22} color={v.fg} /> : null}
          <Text style={[styles.btnText, { color: v.fg, marginLeft: icon ? spacing.sm : 0 }, big && styles.btnTextBig]} numberOfLines={2}>
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}
export const Button = AppButton;

// ---------- Labels ----------

// Yellow label shown on every school-owned safety text.
export function PendingTag({ style }) {
  return (
    <View style={[styles.pending, style]} accessible accessibilityLabel="Pending DRRM approval">
      <Icon name="clock-alert-outline" size={14} color="#000" />
      <Text style={styles.pendingText}>PENDING DRRM APPROVAL</Text>
    </View>
  );
}

// Named color pairs so screens never invent their own.
export const TONES = {
  neutral: { bg: '#EEF0E6', fg: colors.muted },
  info: { bg: colors.primarySoft, fg: colors.primaryText },
  success: { bg: colors.successSoft, fg: colors.successText },
  warning: { bg: colors.warningSoft, fg: colors.warningText },
  danger: { bg: colors.dangerSoft, fg: colors.dangerText },
  orange: { bg: colors.orangeSoft, fg: colors.orangeText },
};

// Small rounded label with an icon (never color alone). Use tone, or bg/fg.
export function Chip({ icon, text, tone = 'info', bg, fg }) {
  const t = TONES[tone] || TONES.info;
  const f = fg || t.fg;
  return (
    <View style={[styles.chip, { backgroundColor: bg || t.bg }]}>
      {icon ? <Icon name={icon} size={16} color={f} /> : null}
      <Text style={[styles.chipText, { color: f, marginLeft: icon ? 6 : 0 }]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

// One row in a list: leading icon, title, optional subtitle, optional right side.
// Long text is cut with "..." instead of breaking the layout.
export function ListItem({ leading, title, subtitle, trailing, onPress, last }) {
  const body = (
    <>
      {leading}
      <View style={styles.liText}>
        <Text style={styles.liTitle} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={styles.liSub} numberOfLines={2}>{subtitle}</Text> : null}
      </View>
      {trailing ? <View style={{ marginLeft: spacing.md, flexShrink: 1, maxWidth: '48%' }}>{trailing}</View> : null}
    </>
  );
  const rowStyle = [styles.li, !last && styles.liDivider];
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [rowStyle, webCursor, pressed && { opacity: 0.7 }]}>
        {body}
      </Pressable>
    );
  }
  return <View style={rowStyle}>{body}</View>;
}

// ---------- States ----------

export function EmptyState({ icon, title, text, action }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Icon name={icon} size={36} color={colors.primary} />
      </View>
      {title ? <Text style={styles.emptyTitle}>{title}</Text> : null}
      {text ? <Text style={styles.emptyText}>{text}</Text> : null}
      {action ? <View style={{ marginTop: spacing.lg, alignSelf: 'stretch' }}>{action}</View> : null}
    </View>
  );
}

export function Loading({ text }) {
  return (
    <View style={styles.empty} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={colors.primary} />
      {text ? <Text style={styles.emptyText}>{text}</Text> : null}
    </View>
  );
}

// Message bar: error, warning, success or info. Icon + text, optional retry.
export function Banner({ tone = 'danger', icon, text, onRetry, style }) {
  const t = TONES[tone] || TONES.danger;
  const iconName = icon || (tone === 'danger' ? 'alert-circle' : tone === 'success' ? 'check-circle' : tone === 'warning' ? 'wifi-off' : 'information');
  return (
    <View style={[styles.banner, { backgroundColor: t.bg }, style]} accessibilityRole={tone === 'danger' ? 'alert' : undefined}>
      <Icon name={iconName} size={20} color={t.fg} />
      <Text style={[styles.bannerText, { color: t.fg }]}>{text}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} hitSlop={10} accessibilityRole="button" accessibilityLabel="Try again">
          <Text style={[styles.bannerAction, { color: t.fg }]}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// ---------- Brand and header ----------

// The ResQLHS mark: a shield with a house on rounded navy.
export function BrandMark({ size = 72, inverse }) {
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size * 0.3,
        backgroundColor: inverse ? colors.surface : colors.ink, alignItems: 'center', justifyContent: 'center',
      }}
      accessible
      accessibilityLabel="ResQLHS logo"
    >
      <Icon name="shield-home" size={size * 0.58} color={inverse ? colors.ink : '#fff'} />
    </View>
  );
}

// Top bar for screens that are not inside a navigator (landing, sign in).
export function Header({ title, onBack, right, dark = false }) {
  const insets = useSafeAreaInsets();
  const fg = dark ? '#fff' : colors.text;
  return (
    <View style={[styles.header, { paddingTop: insets.top + spacing.sm }, dark && { backgroundColor: colors.ink }]}>
      {onBack ? (
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={({ pressed }) => [styles.backBtn, webCursor, pressed && { opacity: 0.6 }]}>
          <Icon name="arrow-left" size={26} color={fg} />
          <Text style={[styles.backText, { color: fg }]}>Back</Text>
        </Pressable>
      ) : null}
      {title ? <Text style={[styles.headerTitle, { color: fg }]} numberOfLines={1}>{title}</Text> : null}
      {right ? <View style={{ marginLeft: 'auto' }}>{right}</View> : null}
    </View>
  );
}

// Text field with label, icon, focus ring and optional right element.
export function TextField({ label, icon, right, style, ...inputProps }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={style}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <View style={[styles.field, focused && styles.fieldFocus]}>
        {icon ? <Icon name={icon} size={22} color={focused ? colors.primary : colors.subtle} /> : null}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.subtle}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.fieldInput, Platform.OS === 'web' && { outlineStyle: 'none' }]}
          {...inputProps}
        />
        {right}
      </View>
    </View>
  );
}

// ---------- Dialog and progress ----------

// Our own confirm box with big buttons.
export function ConfirmModal({ title, text, confirmLabel, busy, error, danger = true, onConfirm, onCancel }) {
  return (
    <Modal transparent animationType="fade" onRequestClose={busy ? undefined : onCancel} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.modal} accessibilityViewIsModal>
          <View style={{ alignSelf: 'center' }}>
            <IconTile
              icon={danger ? 'bell-alert' : 'help-circle-outline'}
              size={64}
              round
              bg={danger ? colors.dangerSoft : colors.primarySoft}
              fg={danger ? colors.danger : colors.primary}
            />
          </View>
          <Text style={styles.modalTitle}>{title}</Text>
          {text ? <Text style={styles.modalText}>{text}</Text> : null}
          {error ? <Banner tone="danger" text={error} style={{ marginBottom: spacing.md }} /> : null}
          <AppButton title={confirmLabel} variant={danger ? 'danger' : 'primary'} loading={busy} onPress={onConfirm} />
          <AppButton title="Cancel" variant="ghost" disabled={busy} onPress={onCancel} style={{ marginTop: spacing.sm }} />
        </View>
      </View>
    </Modal>
  );
}

// Circle that fills as more students check in. value/total are numbers.
export function ProgressRing({ value, total, size = 130, color = colors.success, label }) {
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = total > 0 ? Math.min(1, value / total) : 0;
  return (
    <View
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      accessible
      accessibilityLabel={`${value} of ${total} ${label || 'checked in'}`}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={stroke} fill="none" />
        {ratio > 0 ? (
          <Circle
            cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
            strokeDasharray={`${c * ratio} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      <Text style={[{ fontSize: size / 4, fontWeight: '800', color: colors.text }, tabular]} numberOfLines={1} adjustsFontSizeToFit>
        {value}/{total}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  card: {
    backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.lg,
    borderWidth: 1, borderColor: colors.border,
  },
  cardPrimary: { backgroundColor: colors.ink, borderColor: colors.ink },
  cardFlat: { elevation: 0, boxShadow: undefined },
  sectionRow: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  sectionText: { ...type.heading, color: colors.text, marginLeft: spacing.sm, flexShrink: 1 },
  btn: {
    minHeight: MIN_TOUCH, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: spacing.lg,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
  },
  btnBig: { minHeight: 80, borderRadius: radius.lg },
  btnOff: { opacity: 0.45 },
  btnText: { ...type.heading, marginLeft: spacing.sm, flexShrink: 1, textAlign: 'center' },
  btnTextBig: { fontSize: 24, lineHeight: 30, fontWeight: '800' },
  pending: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', backgroundColor: colors.warning,
    borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
  },
  pendingText: { color: '#000', fontSize: 12, lineHeight: 16, fontWeight: '800', marginLeft: 4 },
  chip: {
    alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill,
    paddingHorizontal: spacing.md, paddingVertical: 6, maxWidth: '100%',
  },
  chipText: { ...type.caption, marginLeft: 6, flexShrink: 1 },
  li: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingVertical: spacing.md },
  liDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  liText: { flex: 1, marginLeft: spacing.md, minWidth: 0 },
  liTitle: { ...type.bodyStrong, color: colors.text },
  liSub: { ...type.small, color: colors.muted, marginTop: 2 },
  empty: { alignItems: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl },
  emptyIcon: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center',
  },
  emptyTitle: { ...type.heading, color: colors.text, textAlign: 'center', marginTop: spacing.lg },
  emptyText: { ...type.body, color: colors.muted, textAlign: 'center', marginTop: spacing.sm },
  banner: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, padding: spacing.md },
  bannerText: { ...type.bodyStrong, flex: 1, marginLeft: spacing.sm },
  bannerAction: { ...type.bodyStrong, textDecorationLine: 'underline', marginLeft: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, paddingBottom: spacing.md, minHeight: 56 },
  backBtn: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH, paddingRight: spacing.md },
  backText: { ...type.bodyStrong, marginLeft: spacing.xs },
  headerTitle: { ...type.heading, flexShrink: 1 },
  fieldLabel: { ...type.caption, color: colors.muted, marginBottom: 6 },
  field: {
    flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH, borderWidth: 2, borderColor: colors.border,
    borderRadius: radius.md, paddingHorizontal: spacing.md, backgroundColor: colors.surface,
  },
  fieldFocus: { borderColor: colors.primary },
  fieldInput: { flex: 1, fontSize: 18, color: colors.text, marginHorizontal: spacing.sm, paddingVertical: spacing.sm },
  overlay: { flex: 1, backgroundColor: 'rgba(23,62,59,0.62)', justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  modal: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.xl, width: '100%', maxWidth: 400, ...elevation.high },
  modalTitle: { ...type.title, color: colors.text, textAlign: 'center', marginTop: spacing.lg },
  modalText: { ...type.body, color: colors.muted, textAlign: 'center', marginVertical: spacing.md },
});
