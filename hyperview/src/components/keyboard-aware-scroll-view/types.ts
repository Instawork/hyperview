import type { ScrollViewProps, TextInput } from 'react-native';
import type { ElementRef } from 'react';

export type Props = {
  children?: React.ReactNode;
  getTextInputRefs?: () =>
    | Array<ElementRef<typeof TextInput>>
    | null
    | undefined;
  onScroll?: ScrollViewProps['onScroll'];
  scrollToBottomOnKBShow?: boolean;
  scrollToInputAdditionalOffset?: number | null | undefined;
  startScrolledToBottom?: boolean;
};

export type State = {
  keyboardHeight: number;
  scrollBottomOnNextSizeChange: boolean;
};

export type ScrollToOptions = {
  animated: boolean;
  x: number;
  y: number;
};
