import * as Components from 'hyperview/src/services/components';
import * as Logging from 'hyperview/src/services/logging';
import type {
  BottomTabView,
  BottomTabBarProps as RNBottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import type {
  NavigationAction,
  NavigationState,
  Route as NavigatorRoute,
} from '@react-navigation/native';
import React, { ComponentType } from 'react';
import type { Props as LoadingProps } from 'hyperview/src/components/loading';
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import type { RefreshControlProps } from 'react-native';
import type { XResponseStaleReason } from 'hyperview/src/services/dom';

export type DOMString = string;
export type NamespaceURI = string;

export const LOCAL_NAME = {
  ANIMATED: 'animated',
  BEHAVIOR: 'behavior',
  BODY: 'body',
  DATE_FIELD: 'date-field',
  DIALOG_TITLE: 'dialog-title',
  DOC: 'doc',
  FORM: 'form',
  HEADER: 'header',
  IMAGE: 'image',
  ITEM: 'item',
  ITEMS: 'items',
  LABEL: 'label',
  LIST: 'list',
  MESSAGE: 'message',
  MODIFIER: 'modifier',
  NAV_ROUTE: 'nav-route',
  NAVIGATOR: 'navigator',
  OFFSET: 'offset',
  OPTION: 'option',
  PICKER_FIELD: 'picker-field',
  PICKER_ITEM: 'picker-item',
  POSITION: 'position',
  SCREEN: 'screen',
  SECTION: 'section',
  SECTION_LIST: 'section-list',
  SECTION_TITLE: 'section-title',
  SELECT_MULTIPLE: 'select-multiple',
  SELECT_SINGLE: 'select-single',
  SPINNER: 'spinner',
  STYLE: 'style',
  STYLES: 'styles',
  SUBJECT: 'subject',
  SWITCH: 'switch',
  TEXT: 'text',
  TEXT_FIELD: 'text-field',
  TITLE: 'title',
  URL: 'url',
  VIEW: 'view',
  WEB_VIEW: 'web-view',
} as const;

export const NODE_TYPE = {
  ATTRIBUTE_NODE: 2,
  CDATA_SECTION_NODE: 4,
  COMMENT_NODE: 8,
  DOCUMENT_FRAGMENT_NODE: 11,
  DOCUMENT_NODE: 9,
  DOCUMENT_TYPE_NODE: 10,
  ELEMENT_NODE: 1,
  ENTITY_NODE: 6,
  ENTITY_REFERENCE_NODE: 5,
  NOTATION_NODE: 12,
  PROCESSING_INSTRUCTION_NODE: 7,
  TEXT_NODE: 3,
} as const;

export type NodeType = typeof NODE_TYPE[keyof typeof NODE_TYPE];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type StyleSheet = any;

export type StyleSheets = {
  regular: StyleSheet;
  selected: StyleSheet;
  pressed: StyleSheet;
  focused: StyleSheet;
  pressedSelected: StyleSheet;
};

export type HvComponentOptions = {
  behaviorElement?: Element | null | undefined;
  componentRegistry?: Components.Registry;
  delay?: DOMString | null | undefined;
  focused?: boolean | null | undefined;
  hideIndicatorIds?: DOMString | null | undefined;
  staleHeaderType?: XResponseStaleReason;
  once?: DOMString | null | undefined;
  onEnd?: (() => void | null | undefined) | null | undefined;
  onSelect?: (value?: DOMString | null | undefined) => void | null | undefined;
  onToggle?: (value?: DOMString | null | undefined) => void | null | undefined;
  preformatted?: boolean | null | undefined;
  pressed?: boolean | null | undefined;
  pressedSelected?: boolean | null | undefined;
  registerInputHandler?: (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ref?: React.ElementRef<any> | null | undefined,
  ) => void;
  screenUrl?: string | object | undefined;
  selected?: boolean | null | undefined;
  skipHref?: boolean | null | undefined;
  skipTestId?: boolean | null | undefined;
  showIndicatorIds?: DOMString | null | undefined;
  styleAttr?: DOMString | null | undefined;
  syncId?: DOMString | null | undefined;
  syncMethod?: DOMString | null | undefined;
  targetId?: DOMString | null | undefined;
  inlineFormattingContext?: [Node[], string[]] | null | undefined;
  verb?: DOMString | null | undefined;
  custom?: boolean;
  newElement?: Element | null | undefined;
  showIndicatorId?: string | null | undefined;
  onUpdateCallbacks?: OnUpdateCallbacks;
  isRouteLoading?: boolean;
  nativeHeaderActive?: boolean;
};

export type HvComponentOnUpdate = (
  href: DOMString | null | undefined,
  action: DOMString | null | undefined,
  element: Element,
  options: HvComponentOptions,
) => void;

export type HvComponentProps = {
  element: Element;
  onUpdate: HvComponentOnUpdate;
  options: HvComponentOptions;
  stylesheets: StyleSheets;
};

type HvComponentStatics = {
  getFormInputValues?: (element: Element) => Array<[string, string]>;
  localName: string;
  localNameAliases?: Array<string>;
  namespaceURI: NamespaceURI;
  supportsHyperRef?: boolean;
};

export type HvComponent = (
  | React.ComponentClass<HvComponentProps, unknown>
  | React.FunctionComponent<HvComponentProps>
) &
  HvComponentStatics;

export type HvGetRoot = () => Document | undefined;

export type HvUpdateRoot = (root: Document, updateStylesheet?: boolean) => void;

export type HvBehavior = {
  action: string;
  callback: (
    element: Element,
    onUpdate: HvComponentOnUpdate,
    getRoot: HvGetRoot,
    updateRoot: HvUpdateRoot,
  ) => void;
};

export type BehaviorRegistry = {
  [key: string]: HvBehavior;
};

// https://hyperview.org/docs/reference_behavior_attributes
export const BEHAVIOR_ATTRIBUTES = {
  ACTION: 'action',
  DELAY: 'delay',
  EVENT_NAME: 'event-name',
  HIDE_DURING_LOAD: 'hide-during-load',
  HREF: 'href',
  HREF_STYLE: 'href-style',
  IMMEDIATE: 'immediate',
  NetworkRetryAction: 'network-retry-action',
  NetworkRetryEvent: 'network-retry-event',
  NEW_VALUE: 'new-value',
  ONCE: 'once',
  SHOW_DURING_LOAD: 'show-during-load',
  SYNC_ID: 'sync-id',
  SYNC_METHOD: 'sync-method',
  TARGET: 'target',
  TRIGGER: 'trigger',
  VERB: 'verb',
} as const;

// https://hyperview.org/docs/reference_behavior_attributes#trigger
export const TRIGGERS = Object.freeze({
  BACK: 'back',
  DESELECT: 'deselect',
  LOAD: 'load',
  LOAD_STALE_ERROR: 'load-stale-error',
  LONG_PRESS: 'longPress',
  ON_EVENT: 'on-event',
  PRESS: 'press',
  PRESS_IN: 'pressIn',
  PRESS_OUT: 'pressOut',
  REFRESH: 'refresh',
  SELECT: 'select',
  VISIBLE: 'visible',
});

// https://hyperview.org/docs/reference_behavior_attributes#action
export const ACTIONS = {
  APPEND: 'append',
  BACK: 'back',
  CLOSE: 'close',
  DEEP_LINK: 'deep-link',
  DISPATCH_EVENT: 'dispatch-event',
  NAVIGATE: 'navigate',
  NEW: 'new',
  PREPEND: 'prepend',
  PUSH: 'push',
  RELOAD: 'reload',
  REPLACE: 'replace',
  REPLACE_INNER: 'replace-inner',
  SELECT_ALL: 'select-all',
  SWAP: 'swap',
  UNSELECT_ALL: 'unselect-all',
} as const;

export const SYNC_METHODS = {
  DROP: 'drop',
  REPLACE: 'replace',
} as const;
export type SyncMethod = typeof SYNC_METHODS[keyof typeof SYNC_METHODS];

export const NO_OP = Symbol('NO_OP');

/**
 * Definition of the available navigator types
 */
export const NAVIGATOR_TYPE = {
  STACK: 'stack',
  TAB: 'tab',
} as const;

export const NAV_ACTIONS = {
  BACK: ACTIONS.BACK,
  CLOSE: ACTIONS.CLOSE,
  DEEP_LINK: ACTIONS.DEEP_LINK,
  NAVIGATE: ACTIONS.NAVIGATE,
  NEW: ACTIONS.NEW,
  PUSH: ACTIONS.PUSH,
} as const;

export type NavAction = typeof NAV_ACTIONS[keyof typeof NAV_ACTIONS];

export const UPDATE_ACTIONS = {
  APPEND: ACTIONS.APPEND,
  PREPEND: ACTIONS.PREPEND,
  REPLACE: ACTIONS.REPLACE,
  REPLACE_INNER: ACTIONS.REPLACE_INNER,
} as const;

export type UpdateAction = typeof UPDATE_ACTIONS[keyof typeof UPDATE_ACTIONS];

export type ListenerEvent = {
  data:
    | {
        closing?: boolean;
        state?: NavigationState;
      }
    | undefined;
  preventDefault: () => void;
};

type ListenerCallback = (event: ListenerEvent) => void;

/**
 * Minimal representation of the 'NavigationProp' used by react-navigation
 */
export type NavigationProps = {
  navigate: (options: object) => void;
  dispatch: (action: NavigationAction) => void;
  goBack: () => void;
  getState: () => NavigationState | undefined;
  getParent: (id?: string) => NavigationProps | undefined;
  addListener: (eventName: string, callback: ListenerCallback) => () => void;
  isFocused: () => boolean;
};

export type RouteParams = {
  behaviorElementId?: number | null;
  delay?: number;
  id?: string;
  isModal?: boolean;
  isModalHost?: boolean;
  modalHostRouteKeyPath?: string[];
  modalHostRouteName?: string;
  needsSubStack?: boolean;
  parentModalHostRouteName?: string;
  preloadScreen?: number | null;
  ownerRouteKey?: string;
  routeId?: string;
  targetId?: string;
  url?: DOMString;
};

export type RouteProps = NavigatorRoute<string, RouteParams | undefined>;

export type Fetch = (
  input: RequestInfo | URL,
  init?: RequestInit | undefined,
) => Promise<Response>;

export type BehaviorOptions = {
  newElement?: Element;
  behaviorElement?: Element;
  showIndicatorId?: string;
  delay?: number;
  targetId?: string;
};

export type NavigationProvider = {
  backAction: (params?: RouteParams | undefined) => void;
  navigate: (
    href: string,
    action: NavAction,
    element: Element,
    componentRegistry: Components.Registry,
    opts: BehaviorOptions,
    stateUrl?: string | null,
    doc?: Document,
  ) => void;
  openModalAction: (params: RouteParams) => void;
};

export type OnUpdateCallbacks = {
  clearElementError: () => void;
  getNavigation: () => NavigationProvider;
  getOnUpdate: () => HvComponentOnUpdate;
  getDoc: () => Document | undefined;
  getState: () => ScreenState;
  setState: (state: ScreenState) => void;
  updateUrl: (url: string) => void;
};

export type ScreenState = {
  doc?: Document;
  elementError?: Error | null;
  error?: Error | null;
  staleHeaderType?: XResponseStaleReason | null;
  styles?: StyleSheets | null;
  url?: string | null;
};

export type ElementErrorComponentProps = {
  error: Error;
  onPressReload: () => void;
  onPressClose: () => void;
};

export type ErrorScreenProps = {
  back: () => void;
  error: Error | null | undefined;
  onPressReload: () => void;
  onPressViewDetails: (uri: string) => void;
};

export type ExperimentalFeatures = {
  /**
   * @deprecated
   */
  navStateMutationsDelay?: number;
};

export type FormatDate = (
  date: Date | null | undefined,
  format: string | undefined,
) => string | undefined;

type BottomTabBarProps = RNBottomTabBarProps & {
  id: string;
};

type BottomTabBarComponent = (
  props: BottomTabBarProps,
) => React.JSX.Element | null;

export type HeaderCallbacks = {
  getElementById: (elementId: string) => Element | undefined;
  onChangeText: (elementId: string, value: string) => void;
  onPress: (elementId: string) => void;
  onTrigger: (trigger: 'blur' | 'focus' | 'submit', elementId: string) => void;
  renderItem: (element: Element) => React.ReactElement | null | string;
};

export type HeaderViewProps = HeaderCallbacks & {
  children: React.ReactElement;
  element: Element;
  isRouteLoading?: boolean;
};

type HeaderViewComponent = ComponentType<HeaderViewProps> & {
  useOptions?: (
    element: Element | undefined,
    callbacks: HeaderCallbacks,
  ) => NativeStackNavigationOptions | undefined;
};

export type NavigationComponents = {
  BottomTabBar?: BottomTabBarComponent;
  BottomTabView?: typeof BottomTabView;
  HeaderView?: HeaderViewComponent;
};

/**
 * All of the props used by hyperview
 */
export type Props = {
  behaviors?: HvBehavior[];
  components?: HvComponent[];
  elementErrorComponent?: ComponentType<ElementErrorComponentProps>;
  entrypointUrl: string;
  errorScreen?: ComponentType<ErrorScreenProps>;
  experimentalFeatures?: ExperimentalFeatures;
  fetch: Fetch;
  formatDate: FormatDate;
  loadingScreen?: ComponentType<LoadingProps>;
  logger?: Logging.Logger;
  navigationComponents?: NavigationComponents;
  onError?: (error: Error) => void;
  onParseAfter?: (url: string) => void;
  onParseBefore?: (url: string) => void;
  onRouteBlur?: (route: RouteProps) => void;
  onRouteFocus?: (route: RouteProps) => void;
  refreshControl?: ComponentType<RefreshControlProps>;
};
