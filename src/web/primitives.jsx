import React, { forwardRef, useImperativeHandle, useRef } from 'react';
import { createPortal } from 'react-dom';

const omit = (source, keys) => Object.fromEntries(
  Object.entries(source).filter(([key]) => !keys.includes(key))
);

function flattenStyle(style) {
  if (!style) return {};
  if (Array.isArray(style)) return style.reduce((result, item) => ({ ...result, ...flattenStyle(item) }), {});
  return style;
}

function toCssStyle(style) {
  const source = flattenStyle(style);
  const result = {};
  const horizontal = ['marginHorizontal', 'paddingHorizontal'];
  const vertical = ['marginVertical', 'paddingVertical'];
  const ignored = new Set([
    'elevation', 'shadowColor', 'shadowOffset', 'shadowOpacity', 'shadowRadius',
    'includeFontPadding', 'textAlignVertical', 'backfaceVisibility',
  ]);

  Object.entries(source).forEach(([key, value]) => {
    if (horizontal.includes(key)) {
      const property = key.startsWith('margin') ? 'margin' : 'padding';
      result[`${property}Left`] = value;
      result[`${property}Right`] = value;
      return;
    }
    if (vertical.includes(key)) {
      const property = key.startsWith('margin') ? 'margin' : 'padding';
      result[`${property}Top`] = value;
      result[`${property}Bottom`] = value;
      return;
    }
    if (ignored.has(key) || value === undefined || value === null) return;
    if (key === 'textDecorationLine') {
      result.textDecoration = value;
      return;
    }
    if ((key === 'lineHeight' || key === 'letterSpacing') && typeof value === 'number') {
      result[key] = `${value}px`;
      return;
    }
    if (key === 'transform' && Array.isArray(value)) {
      result.transform = value.map((item) => {
        const [transform, amount] = Object.entries(item)[0] || [];
        const cssAmount = /^translate/.test(transform) && typeof amount === 'number' ? `${amount}px` : amount;
        return transform ? `${transform}(${cssAmount})` : '';
      }).join(' ');
      return;
    }
    result[key] = value;
  });

  if (source.shadowColor) {
    const offset = source.shadowOffset || { width: 0, height: 2 };
    const blur = source.shadowRadius || 6;
    const opacity = source.shadowOpacity ?? 0.15;
    result.boxShadow = `${offset.width || 0}px ${offset.height || 0}px ${blur}px ${source.shadowColor}${source.shadowColor.startsWith('#') ? '' : ''}`;
    if (source.shadowColor.startsWith('#') && source.shadowColor.length === 7) {
      const alpha = Math.round(opacity * 255).toString(16).padStart(2, '0');
      result.boxShadow = `${offset.width || 0}px ${offset.height || 0}px ${blur}px ${source.shadowColor}${alpha}`;
    }
  }
  return result;
}

export const StyleSheet = {
  create: (styles) => styles,
  flatten: flattenStyle,
  hairlineWidth: 1,
  absoluteFillObject: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
};

export const Platform = {
  OS: 'web',
  select: (options) => options?.web ?? options?.default,
};

export const Dimensions = {
  get: () => ({ width: window.innerWidth, height: window.innerHeight, scale: window.devicePixelRatio || 1, fontScale: 1 }),
  addEventListener: (event, listener) => {
    window.addEventListener('resize', listener);
    return { remove: () => window.removeEventListener('resize', listener) };
  },
};

export const View = forwardRef(function View({ children, style, pointerEvents, ...props }, ref) {
  return (
    <div
      ref={ref}
      style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', ...toCssStyle(style), ...(pointerEvents ? { pointerEvents } : {}) }}
      {...omit(props, ['onPress', 'activeOpacity', 'testID', 'onStartShouldSetResponder', 'onMoveShouldSetResponder', 'enabled', 'behavior', 'keyboardVerticalOffset'])}
    >
      {children}
    </div>
  );
});

export const Text = forwardRef(function Text({ children, style, numberOfLines, ...props }, ref) {
  const flattenedStyle = flattenStyle(style);
  const truncation = numberOfLines ? {
    overflow: 'hidden',
    display: '-webkit-box',
    WebkitLineClamp: numberOfLines,
    WebkitBoxOrient: 'vertical',
  } : {};
  return (
    <div
      ref={ref}
      style={{ boxSizing: 'border-box', display: flattenedStyle.flexDirection ? 'flex' : 'block', ...toCssStyle(style), ...truncation }}
      {...omit(props, ['onPress', 'ellipsizeMode', 'allowFontScaling', 'testID'])}
    >
      {children}
    </div>
  );
});

export const TouchableOpacity = forwardRef(function TouchableOpacity({
  children,
  style,
  onPress,
  onLongPress,
  activeOpacity,
  ...props
}, ref) {
  return (
    <button
      ref={ref}
      type="button"
      onClick={onPress}
      style={{
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'stretch',
        justifyContent: 'flex-start',
        border: 0,
        padding: 0,
        margin: 0,
        background: 'transparent',
        color: 'inherit',
        font: 'inherit',
        textAlign: 'inherit',
        cursor: props.disabled ? 'default' : 'pointer',
        ...toCssStyle(style),
      }}
      {...omit(props, ['onPressIn', 'onPressOut', 'hitSlop', 'testID', 'delayLongPress'])}
    >
      {children}
    </button>
  );
});

export const TextInput = forwardRef(function TextInput({
  style,
  onChangeText,
  secureTextEntry,
  multiline,
  keyboardType,
  editable,
  autoCapitalize,
  onSubmitEditing,
  returnKeyType,
  ...props
}, ref) {
  const Element = multiline ? 'textarea' : 'input';
  const inputMode = keyboardType === 'numeric' || keyboardType === 'phone-pad'
    ? 'numeric'
    : keyboardType === 'email-address' ? 'email' : undefined;
  const handleKeyDown = (event) => {
    props.onKeyPress?.({ nativeEvent: { key: event.key } });
    if (event.key === 'Enter' && !multiline && onSubmitEditing) {
      event.preventDefault();
      onSubmitEditing({ nativeEvent: { text: event.currentTarget.value } });
    }
  };
  return (
    <Element
      ref={ref}
      type={secureTextEntry ? 'password' : keyboardType === 'email-address' ? 'email' : 'text'}
      inputMode={inputMode}
      autoCapitalize={autoCapitalize}
      readOnly={editable === false}
      onChange={(event) => onChangeText?.(event.target.value)}
      onKeyDown={handleKeyDown}
      style={{
        boxSizing: 'border-box',
        minWidth: 0,
        padding: 0,
        color: 'inherit',
        font: 'inherit',
        background: 'transparent',
        border: 0,
        outline: 'none',
        resize: 'none',
        ...toCssStyle(style),
      }}
      {...omit(props, ['onKeyPress', 'onSubmitEditing', 'returnKeyType', 'placeholderTextColor', 'blurOnSubmit', 'selectTextOnFocus', 'multiline', 'autoCorrect'])}
    />
  );
});

export const ScrollView = forwardRef(function ScrollView({
  children,
  style,
  contentContainerStyle,
  horizontal,
  refreshControl,
  onScroll,
  ...props
}, forwardedRef) {
  const innerRef = useRef(null);
  useImperativeHandle(forwardedRef, () => ({
    scrollTo: ({ x = 0, y = 0, animated = true } = {}) => innerRef.current?.scrollTo({ left: x, top: y, behavior: animated ? 'smooth' : 'auto' }),
    scrollToEnd: ({ animated = true } = {}) => innerRef.current?.scrollTo({ top: innerRef.current.scrollHeight, behavior: animated ? 'smooth' : 'auto' }),
    getScrollResponder: () => innerRef.current,
  }));
  const handleScroll = (event) => onScroll?.({
    nativeEvent: {
      contentOffset: { x: event.currentTarget.scrollLeft, y: event.currentTarget.scrollTop },
      contentSize: { width: event.currentTarget.scrollWidth, height: event.currentTarget.scrollHeight },
      layoutMeasurement: { width: event.currentTarget.clientWidth, height: event.currentTarget.clientHeight },
    },
  });
  return (
    <div
      ref={innerRef}
      onScroll={handleScroll}
      style={{
        boxSizing: 'border-box',
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        overflowY: horizontal ? 'hidden' : 'auto',
        overflowX: horizontal ? 'auto' : 'hidden',
        WebkitOverflowScrolling: 'touch',
        ...toCssStyle(style),
      }}
      {...omit(props, ['showsVerticalScrollIndicator', 'showsHorizontalScrollIndicator', 'keyboardShouldPersistTaps', 'scrollEventThrottle', 'nestedScrollEnabled', 'persistentScrollbar'])}
    >
      <div style={{ boxSizing: 'border-box', display: 'flex', flexDirection: horizontal ? 'row' : 'column', minHeight: horizontal ? undefined : '100%', ...toCssStyle(contentContainerStyle) }}>
        {refreshControl?.props?.refreshing && <div className="web-refresh-status">Actualizando…</div>}
        {children}
      </div>
    </div>
  );
});

export const FlatList = forwardRef(function FlatList({
  data = [],
  renderItem,
  keyExtractor,
  ListHeaderComponent,
  ListFooterComponent,
  ListEmptyComponent,
  ItemSeparatorComponent,
  columnWrapperStyle,
  numColumns = 1,
  contentContainerStyle,
  style,
  refreshing,
  onRefresh,
  onEndReached,
  onEndReachedThreshold = 120,
  ...props
}, ref) {
  const items = Array.isArray(data) ? data : [];
  const rows = [];
  for (let index = 0; index < items.length; index += numColumns) {
    rows.push(items.slice(index, index + numColumns).map((item, columnIndex) => ({
      item,
      index: index + columnIndex,
    })));
  }
  const renderItemSeparator = () => ItemSeparatorComponent
    ? (typeof ItemSeparatorComponent === 'function' ? <ItemSeparatorComponent /> : ItemSeparatorComponent)
    : null;
  return (
    <ScrollView
      ref={ref}
      style={style}
      contentContainerStyle={contentContainerStyle}
      onScroll={onEndReached ? (event) => {
        const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
        if (contentOffset.y + layoutMeasurement.height >= contentSize.height - onEndReachedThreshold) onEndReached();
      } : undefined}
      {...props}
    >
      {ListHeaderComponent ? (typeof ListHeaderComponent === 'function' ? <ListHeaderComponent /> : ListHeaderComponent) : null}
      {refreshing && onRefresh ? <button className="web-refresh-button" type="button" onClick={onRefresh}>Actualizar</button> : null}
      {items.length === 0 && ListEmptyComponent
        ? (typeof ListEmptyComponent === 'function' ? <ListEmptyComponent /> : ListEmptyComponent)
        : numColumns > 1
          ? rows.map((row, rowIndex) => (
            <React.Fragment key={`row-${rowIndex}`}>
              <div style={{ display: 'flex', ...toCssStyle(columnWrapperStyle) }}>
                {row.map(({ item, index }) => (
                  <React.Fragment key={keyExtractor ? keyExtractor(item, index) : item?.id ?? item?.id_cita ?? index}>
                    {renderItem({ item, index })}
                  </React.Fragment>
                ))}
              </div>
              {rowIndex < rows.length - 1 ? renderItemSeparator() : null}
            </React.Fragment>
          ))
          : items.map((item, index) => (
            <React.Fragment key={keyExtractor ? keyExtractor(item, index) : item?.id ?? item?.id_cita ?? index}>
              {renderItem({ item, index })}
              {index < items.length - 1 ? renderItemSeparator() : null}
            </React.Fragment>
          ))
      }
      {ListFooterComponent ? (typeof ListFooterComponent === 'function' ? <ListFooterComponent /> : ListFooterComponent) : null}
    </ScrollView>
  );
});

export function Modal({ visible, children, transparent = false, onRequestClose, statusBarTranslucent, ...props }) {
  if (!visible || typeof document === 'undefined') return null;
  const content = (
    <div
      role="dialog"
      aria-modal="true"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onRequestClose?.();
      }}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', overflow: 'auto', ...(transparent ? {} : { background: '#fff' }), ...toCssStyle(props.style) }}
    >
      {children}
    </div>
  );
  return createPortal(content, document.body);
}

export function ActivityIndicator({ size = 'small', color = '#0047a6', style, animating = true }) {
  if (!animating) return null;
  const dimension = size === 'large' ? 36 : typeof size === 'number' ? size : 20;
  return <span aria-label="Cargando" className="web-spinner" style={{ width: dimension, height: dimension, borderTopColor: color, ...toCssStyle(style) }} />;
}

export const RefreshControl = () => null;
export const KeyboardAvoidingView = View;
export const SafeAreaView = View;

export const Alert = {
  alert(title, message = '', buttons = [{ text: 'Aceptar' }]) {
    if (buttons.length > 1) {
      const confirmed = window.confirm(`${title}\n\n${message}`);
      const button = buttons[confirmed ? 0 : buttons.length - 1];
      button?.onPress?.();
      return;
    }
    window.alert(`${title}${message ? `\n\n${message}` : ''}`);
    buttons[0]?.onPress?.();
  },
};

export const Keyboard = {
  dismiss: () => document.activeElement?.blur?.(),
  addListener: (eventName, listener) => {
    const handler = () => listener({ endCoordinates: { height: window.visualViewport?.height ? window.innerHeight - window.visualViewport.height : 0 } });
    const event = eventName.toLowerCase().includes('show') ? 'focusin' : 'focusout';
    window.addEventListener(event, handler);
    return { remove: () => window.removeEventListener(event, handler) };
  },
};

export const Linking = { openURL: (url) => window.open(url, '_blank', 'noopener,noreferrer') };
export const Share = {
  share: async ({ message, title, url }) => {
    if (navigator.share) return navigator.share({ title, text: message, url });
    await navigator.clipboard.writeText([message, url].filter(Boolean).join('\n'));
    return { action: 'sharedAction' };
  },
};

export function Switch({ value, onValueChange, disabled, ...props }) {
  return <input type="checkbox" checked={Boolean(value)} onChange={(event) => onValueChange?.(event.target.checked)} disabled={disabled} {...props} />;
}

export const StatusBar = {
  setBarStyle: () => {},
  setBackgroundColor: () => {},
  currentHeight: 0,
};
