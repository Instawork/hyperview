import type { NavigationProp, ParamListBase } from '@react-navigation/native';
import React, { useEffect, useRef } from 'react';
import {
  getAccessoryContentElement,
  getBottomAccessoryKey,
  isLiquidGlassSupported,
} from '../../Core/BottomTabView/helpers';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { HvComponentProps } from 'hyperview';
import { View } from 'react-native';
import { namespaceURI } from '../BottomTabBar/constants';
import { renderChildren } from 'hyperview';
import styles from './styles';
import { useBottomTabBarContext } from '../../Contexts';

// Nearest navigator with a registered bottom tab bar; valid only while focused.
const getTabRouteKey = (
  getElementProps: (navigator: string) => HvComponentProps | undefined,
  navigation?: NavigationProp<ParamListBase>,
): string | undefined => {
  if (!navigation) {
    return undefined;
  }
  const navigatorId = navigation.getId();
  if (navigatorId && getElementProps(navigatorId)) {
    const state = navigation.getState();
    return state.routes[state.index].key;
  }
  return getTabRouteKey(getElementProps, navigation.getParent());
};

/**
 * Registers the accessory with its tab while focused so the native tab view
 * can render its content. Behaviors render here, hidden, so they bind once.
 * Both contents are mounted at once, so they hold only display elements and
 * press behaviors. Other behaviors, like load or on-event, go on the accessory
 * itself and run once.
 */
const BottomAccessory = (props: HvComponentProps) => {
  const {
    getElementProps,
    removeElementProps,
    setElementProps,
  } = useBottomTabBarContext();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const isFocused = useIsFocused();
  const tabRouteKey =
    isLiquidGlassSupported() && isFocused && getElementProps
      ? getTabRouteKey(getElementProps, navigation)
      : undefined;
  // Re-register only on a new element, stylesheets or tab, to avoid loops.
  const latestProps = useRef(props);
  latestProps.current = props;

  useEffect(() => {
    if (!tabRouteKey) {
      return undefined;
    }
    const key = getBottomAccessoryKey(tabRouteKey);
    const registeredProps = latestProps.current;
    setElementProps?.(key, registeredProps);
    return () => removeElementProps?.(key, registeredProps);
  }, [
    props.element,
    props.stylesheets,
    removeElementProps,
    setElementProps,
    tabRouteKey,
  ]);

  const children = renderChildren(
    props.element,
    props.stylesheets,
    props.onUpdate,
    props.options,
  );

  if (!isLiquidGlassSupported()) {
    const regular = getAccessoryContentElement(props.element, 'regular');
    return (
      <>
        {children}
        {regular
          ? renderChildren(
              regular,
              props.stylesheets,
              props.onUpdate,
              props.options,
            )
          : null}
      </>
    );
  }

  return (
    <View pointerEvents="none" style={styles.hidden}>
      {children}
    </View>
  );
};

BottomAccessory.namespaceURI = namespaceURI;
BottomAccessory.localName = 'bottom-accessory';
BottomAccessory.supportsHyperRef = true;

export { BottomAccessory };
