import * as React from 'react';
import {
  BottomTabBarProps,
  BottomTabNavigationOptions,
} from '@react-navigation/bottom-tabs';
import type { RouterConfigOptions } from '@react-navigation/routers';
import type { TabRouterOptions } from '@react-navigation/native';

export type Props = {
  id: string;
  backBehavior: 'none' | 'initialRoute' | 'history' | 'order';
  initialRouteName: string;
  children: React.ReactNode;
  screenOptions: BottomTabNavigationOptions;
  tabBar?: ((props: BottomTabBarProps) => React.ReactNode) | undefined;
};

export type TabOptions = TabRouterOptions & {
  entrypointUrl: string | undefined;
  getDoc?: () => Document | undefined;
  id: string;
};

export type RouterRenameOptions = RouterConfigOptions & {
  /**
   * List of routes whose key has changed even if they still have the same name.
   * This allows to remove screens declaratively.
   */
  routeKeyChanges: string[];
};
