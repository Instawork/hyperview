import * as DomService from 'hyperview/src/services/dom';
import * as Helpers from 'hyperview/src/services/dom/helpers';
import * as Namespaces from 'hyperview/src/services/namespaces';
import * as NavigatorService from 'hyperview/src/services/navigator';
import * as Stylesheets from 'hyperview/src/services/stylesheets';
import * as UrlService from 'hyperview/src/services/url';
import type {
  DOMString,
  HvComponentOptions,
  OnUpdateCallbacks,
  RouteParams,
  ScreenState,
} from 'hyperview/src/types';
import type { DocState, Props } from './types';
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Context } from './context';
import { HvDocError } from './errors';
import HvElement from 'hyperview/src/components/hv-element';
import { LOCAL_NAME } from 'hyperview/src/types';
import LoadError from 'hyperview/src/components/load-error';
import Loading from 'hyperview/src/components/loading';
import { later } from 'hyperview/src/services';
import { useElementCache } from 'hyperview/src/contexts/element-cache';
import { useHyperview } from 'hyperview/src/contexts/hyperview';

export default (props: Props) => {
  // eslint-disable-next-line react/destructuring-assignment
  const { onUrlChange } = props;
  // <HACK>
  // In addition to storing the document on the react state, we keep a reference to it.
  // When performing batched updates on the DOM, we need to ensure every
  // update occurence operates on the latest DOM version. We cannot rely on `state` right after
  // setting it with `setState`, because React does not guarantee the new state to be immediately
  // available (see details here: https://reactjs.org/docs/react-component.html#setstate)
  // Whenever we need to access the document for reasons other than rendering, we should use
  // `localDoc`. When rendering, we should use `document`.
  const localDoc = useRef<Document | undefined>(undefined);

  // This is a temporary solution to ensure the url is available immediately while
  // external components are still triggering the loadUrl callback
  const localUrl = useRef<string | null | undefined>(null);
  // </HACK>

  const currentUrl = useRef<string | null | undefined>(null);
  const activeLoad = useRef<{ id: number; url: string } | null>(null);
  const lastLoadId = useRef(0);
  const pendingRouteUrl = useRef<string | null>(null);

  const [state, setState] = useState<DocState>({
    doc: undefined,
    elementError: null,
    error: null,
    loadingUrl: null,
    staleHeaderType: null,
    styles: null,
    url: null,
  });

  const {
    componentRegistry,
    entrypointUrl,
    errorScreen,
    fetch,
    onParseBefore,
    onParseAfter,
    onError,
    onUpdate,
    reload,
  } = useHyperview();

  const { getElement, removeElement } = useElementCache();

  const parser: DomService.Parser = useMemo(
    () =>
      new DomService.Parser(fetch, onParseBefore ?? null, onParseAfter ?? null),
    [fetch, onParseBefore, onParseAfter],
  );

  const parentDocState = useContext(Context);

  const loadUrl = useCallback(
    async (url?: string, notifyUrlChange = false) => {
      // Updates the state and calls the error handler
      const handleError = (err: Error, u?: string | null) => {
        if (notifyUrlChange) {
          pendingRouteUrl.current = null;
        }
        try {
          if (onError) {
            onError(err);
          }
        } finally {
          setState(prev => ({
            ...prev,
            error: err,
            loadingUrl: null,
            url: u ?? prev.url,
          }));
        }
      };

      const targetUrl = url ?? state.url;
      if (!targetUrl) {
        handleError(new HvDocError('No URL provided'), targetUrl);
        return;
      }
      const fullUrl = UrlService.getUrlFromHref(targetUrl, entrypointUrl);
      if (activeLoad.current?.url === fullUrl) {
        return;
      }
      activeLoad.current = { id: (lastLoadId.current += 1), url: fullUrl };
      const loadId = activeLoad.current.id;
      const isActiveLoad = () => activeLoad.current?.id === loadId;
      const params = props.route?.params ?? {};

      try {
        if (params.delay) {
          const delay =
            typeof params.delay === 'number'
              ? params.delay
              : parseInt(params.delay, 10);
          await later(delay);
          if (!isActiveLoad()) {
            return;
          }
        }

        const { doc, staleHeaderType } = await parser.loadDocument(fullUrl);
        if (!isActiveLoad()) {
          return;
        }

        const root = Helpers.getFirstChildTag(doc, LOCAL_NAME.DOC);
        if (root) {
          const navigatorElement: Element | null = Helpers.getFirstChildTag(
            root,
            LOCAL_NAME.NAVIGATOR,
          );

          // Navigator elements can be merged to allow for partial updates; screens do not
          const document = navigatorElement
            ? NavigatorService.mergeDocument(doc, localDoc.current ?? undefined)
            : doc;

          localDoc.current = document;
          localUrl.current = fullUrl;
          currentUrl.current = fullUrl;
          const stylesheets = Stylesheets.createStylesheets(doc);
          setState(prev => ({
            ...prev,
            doc: document,
            error: null,
            loadingUrl: null,
            staleHeaderType,
            styles: stylesheets,
            url: fullUrl,
          }));
          if (notifyUrlChange) {
            onUrlChange?.(fullUrl);
          }
        } else {
          // Invalid document
          localDoc.current = undefined;
          handleError(new HvDocError('No root element found'), targetUrl);
        }
      } catch (err: unknown) {
        if (!isActiveLoad()) {
          return;
        }
        // Error
        localDoc.current = undefined;
        handleError(err as Error, targetUrl);
      } finally {
        if (isActiveLoad()) {
          activeLoad.current = null;
          if (params.preloadScreen) {
            removeElement(params.preloadScreen);
          }
          if (params.behaviorElementId) {
            removeElement(params.behaviorElementId);
          }
        }
      }
    },

    [
      entrypointUrl,
      onError,
      onUrlChange,
      parser,
      props.route?.params,
      removeElement,
      state.url,
    ],
  );

  // Monitor prop changes
  useEffect(() => {
    if (state.loadingUrl) {
      // Handle force reload
      loadUrl(state.loadingUrl, true);
      return;
    }

    if (pendingRouteUrl.current) {
      const routeUrl = props.url
        ? UrlService.getUrlFromHref(props.url, entrypointUrl)
        : null;
      const pendingUrl = UrlService.getUrlFromHref(
        pendingRouteUrl.current,
        entrypointUrl,
      );
      if (routeUrl === pendingUrl) {
        pendingRouteUrl.current = null;
        currentUrl.current = routeUrl;
      }
      return;
    }

    if (props.url && !props.hasElement && !props.route?.params?.needsSubStack) {
      if (!currentUrl.current) {
        // Handle initial load
        loadUrl(props.url);
      } else if (
        UrlService.getUrlFromHref(props.url, entrypointUrl) !==
        UrlService.getUrlFromHref(currentUrl.current, entrypointUrl)
      ) {
        // Handle prop change
        loadUrl(props.url);
      }
      currentUrl.current = props.url;
    }
  }, [entrypointUrl, loadUrl, props, state.loadingUrl]);

  const getScreenState = useCallback(
    () => ({ ...state, url: localUrl.current }),
    [state],
  );
  const getDoc = useCallback(() => localDoc.current ?? undefined, [localDoc]);

  // TODO: HvDoc
  // This is a temporary solution required because each HvRoute creates a new HvDoc context
  // and we need to walk up the tree to find the closest loaded doc
  // Once we move HvDoc to the top of the hierarchy, we can remove this
  const getSourceDoc = useCallback(
    () => localDoc.current ?? parentDocState?.getSourceDoc?.(),
    [localDoc, parentDocState],
  );

  const getNavigation = useCallback(() => props.navigationProvider, [
    props.navigationProvider,
  ]);

  const setScreenState = useCallback(
    (newState: ScreenState) => {
      if (newState.doc !== undefined) {
        localDoc.current = newState.doc;
      }
      if (newState.url !== undefined && newState.url !== null) {
        localUrl.current = UrlService.getUrlFromHref(
          newState.url,
          entrypointUrl,
        );
      }
      setState(prev => ({
        ...prev,
        ...newState,
        doc: props.hasElement ? undefined : newState.doc ?? prev.doc,
      }));
    },
    [entrypointUrl, props.hasElement],
  );

  const setDoc = useCallback(
    (doc: Document) => {
      // TODO: HvDoc
      // This is a temporary solution required because each HvRoute creates a new HvDoc context
      // and we need to walk up the tree to find the closest loaded doc
      // Once we move HvDoc to the top of the hierarchy, we can remove this
      if (!localDoc.current) {
        // If this doc hasn't loaded content, use the higher level doc state
        parentDocState?.setDoc?.(doc);
      } else {
        setScreenState({ doc });
      }
    },
    [parentDocState, setScreenState],
  );

  const onUpdateCallbacksRef = useRef<OnUpdateCallbacks | undefined>(undefined);

  const onDocUpdate = useCallback(
    (
      href: DOMString | null | undefined,
      action: DOMString | null | undefined,
      element: Element,
      options: HvComponentOptions,
    ) => {
      onUpdate(href, action, element, {
        ...options,
        onUpdateCallbacks: onUpdateCallbacksRef.current,
      });
    },
    [onUpdate],
  );

  const onDocReload = useCallback(
    (url?: string | null) => {
      reload(url, {
        onUpdateCallbacks: onUpdateCallbacksRef.current,
      });
    },
    [reload],
  );

  const updateUrl = useCallback((url: string) => {
    pendingRouteUrl.current = url;
    setState(prev => ({
      ...prev,
      loadingUrl: url,
    }));
  }, []);

  const contextValue = useMemo(() => {
    onUpdateCallbacksRef.current = {
      clearElementError: () => {
        if (state.elementError) {
          setState(prev => ({
            ...prev,
            elementError: null,
          }));
        }
      },
      getDoc,
      getNavigation,
      getOnUpdate: () => onDocUpdate,
      getState: getScreenState,
      setState: setScreenState,
      updateUrl,
    };

    return {
      getDoc,
      getScreenState,
      getSourceDoc,
      onUpdate: onDocUpdate,
      onUpdateCallbacks: onUpdateCallbacksRef.current,
      reload: onDocReload,
      setDoc,
      setScreenState,
    };
  }, [
    getDoc,
    getNavigation,
    getScreenState,
    getSourceDoc,
    onDocUpdate,
    onDocReload,
    setDoc,
    setScreenState,
    state.elementError,
    updateUrl,
  ]);

  /**
   * Don't show loading screen if the doc is already loaded
   */
  const isLoading = useMemo(() => {
    return (
      !state.doc && !props.route?.params?.needsSubStack && !props.hasElement
    );
  }, [state.doc, props.hasElement, props.route?.params?.needsSubStack]);

  if (state.error) {
    const ErrorScreen = errorScreen || LoadError;
    return (
      <ErrorScreen
        back={() => props.navigationProvider?.backAction({} as RouteParams)}
        error={state.error}
        onPressReload={() =>
          contextValue.reload(state.url ?? props.route?.params?.url)
        }
        onPressViewDetails={(u: string | undefined) => {
          if (u) {
            props.navigationProvider?.openModalAction({
              url: u,
            } as RouteParams);
          }
        }}
      />
    );
  }

  if (isLoading) {
    if (props.route?.params?.preloadScreen) {
      const preloadElement = getElement(props.route?.params?.preloadScreen);
      if (preloadElement) {
        const [body] = Array.from(
          preloadElement.getElementsByTagNameNS(
            Namespaces.HYPERVIEW,
            'body',
          ) as HTMLCollectionOf<Element>,
        );
        const styleSheet = Stylesheets.createStylesheets(
          (preloadElement as unknown) as Document,
        );
        const component = (
          <HvElement
            element={body as Element}
            onUpdate={onDocUpdate}
            options={{ componentRegistry }}
            stylesheets={styleSheet}
          />
        );
        if (component) {
          return (
            <Loading
              cachedId={props.route?.params?.preloadScreen}
              preloadScreenComponent={component}
            />
          );
        }
      }
    }

    return (
      <Loading
        cachedId={props.route?.params?.behaviorElementId}
        routeElement={() => {
          const doc = getSourceDoc();
          return props.route?.params?.routeId && doc
            ? NavigatorService.getRouteById(doc, props.route?.params?.routeId)
            : undefined;
        }}
      />
    );
  }

  return (
    <Context.Provider value={contextValue}>{props.children}</Context.Provider>
  );
};
