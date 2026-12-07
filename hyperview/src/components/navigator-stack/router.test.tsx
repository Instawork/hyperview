import * as DomErrors from 'hyperview/src/services/dom/errors';
import { CommonActions } from '@react-navigation/native';
import { DOMParser } from '@instawork/xmldom';
import { Router } from './router';
import { createStackNavigationState } from 'hyperview/test/helpers/navigation';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useLocale: () => ({ direction: 'ltr' }),
}));

const parser = new DOMParser({
  errorHandler: {
    error: (error: string) => {
      throw new DomErrors.XMLParserError(error);
    },
    fatalError: (error: string) => {
      throw new DomErrors.XMLParserFatalError(error);
    },
    warning: (error: string) => {
      throw new DomErrors.XMLParserWarning(error);
    },
  },
  locator: {},
});

const routerOptions = {
  routeGetIdList: {
    card: undefined,
    modal: undefined,
    'tabs-route': undefined,
  },
  routeNames: ['tabs-route', 'card', 'modal'],
  routeParamList: {
    card: undefined,
    modal: undefined,
    'tabs-route': {
      id: 'tabs-route',
    },
  },
};

describe('custom stack router', () => {
  it('preserves the current state when the DOM has no routes', () => {
    const state = createStackNavigationState({
      index: 0,
      key: 'root-stack',
      routeNames: routerOptions.routeNames,
      routes: [
        {
          key: 'card-key',
          name: 'card',
        },
      ],
      stale: false,
      type: 'stack',
    });
    const router = Router({
      entrypointUrl: 'https://example.com',
      getDoc: () =>
        parser.parseFromString(
          '<doc xmlns="https://hyperview.org/hyperview" />',
        ),
      id: 'root-navigator',
    });

    expect(
      router.getStateForRouteNamesChange(state, {
        ...routerOptions,
        routeKeyChanges: [],
      }),
    ).toEqual(state);
  });

  it('preserves pushed routes when route names and urls are unchanged', () => {
    const state = createStackNavigationState({
      index: 1,
      key: 'root-stack',
      routeNames: routerOptions.routeNames,
      routes: [
        {
          key: 'tabs-route-key',
          name: 'tabs-route',
          params: {
            id: 'tabs-route',
          },
        },
        {
          key: 'card-key',
          name: 'card',
          params: {
            url: '/details',
          },
        },
      ],
      stale: false,
      type: 'stack',
    });
    const router = Router({
      entrypointUrl: 'https://example.com',
      getDoc: () =>
        parser.parseFromString(`
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root-navigator" type="stack">
              <nav-route id="tabs-route" />
            </navigator>
          </doc>
        `),
      id: 'root-navigator',
    });

    expect(
      router.getStateForRouteNamesChange(state, {
        ...routerOptions,
        routeKeyChanges: [],
      }),
    ).toBe(state);
  });

  it('rebuilds routes when route names change', () => {
    const state = createStackNavigationState({
      index: 0,
      key: 'root-stack',
      routeNames: routerOptions.routeNames,
      routes: [
        {
          key: 'tabs-route-key',
          name: 'tabs-route',
          params: {
            id: 'tabs-route',
          },
        },
      ],
      stale: false,
      type: 'stack',
    });
    const router = Router({
      entrypointUrl: 'https://example.com',
      getDoc: () =>
        parser.parseFromString(`
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root-navigator" type="stack">
              <nav-route id="tabs-route" />
              <nav-route id="details-route" href="/details" />
            </navigator>
          </doc>
        `),
      id: 'root-navigator',
    });
    const routeNames = ['tabs-route', 'details-route', 'card', 'modal'];

    const nextState = router.getStateForRouteNamesChange(state, {
      routeGetIdList: {
        ...routerOptions.routeGetIdList,
        'details-route': undefined,
      },
      routeKeyChanges: [],
      routeNames,
      routeParamList: {
        ...routerOptions.routeParamList,
        'details-route': {
          id: 'details-route',
          url: '/details',
        },
      },
    });

    expect(nextState).not.toBe(state);
    expect(nextState.routeNames).toEqual(routeNames);
    expect(nextState.routes.map(route => route.name)).toEqual([
      'tabs-route',
      'details-route',
    ]);
  });

  it('rebuilds a route when its normalized url changes', () => {
    const state = createStackNavigationState({
      index: 0,
      key: 'root-stack',
      routeNames: routerOptions.routeNames,
      routes: [
        {
          key: 'tabs-route-key',
          name: 'tabs-route',
          params: {
            id: 'tabs-route',
            url: '/details?view=one',
          },
        },
      ],
      stale: false,
      type: 'stack',
    });
    const router = Router({
      entrypointUrl: 'https://example.com',
      getDoc: () =>
        parser.parseFromString(`
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root-navigator" type="stack">
              <nav-route id="tabs-route" href="/details?view=two" />
            </navigator>
          </doc>
        `),
      id: 'root-navigator',
    });

    const nextState = router.getStateForRouteNamesChange(state, {
      ...routerOptions,
      routeKeyChanges: ['tabs-route'],
      routeParamList: {
        ...routerOptions.routeParamList,
        'tabs-route': {
          id: 'tabs-route',
          url: '/details?view=two',
        },
      },
    });

    expect(nextState).not.toBe(state);
    expect(nextState.routes[0]?.key).not.toBe('tabs-route-key');
    expect(nextState.routes[0]?.params).toEqual({
      id: 'tabs-route',
      url: '/details?view=two',
    });
  });

  it('preserves a route when its url changes to an equivalent form', () => {
    const state = createStackNavigationState({
      index: 0,
      key: 'root-stack',
      routeNames: routerOptions.routeNames,
      routes: [
        {
          key: 'tabs-route-key',
          name: 'tabs-route',
          params: {
            id: 'tabs-route',
            url: '/details',
          },
        },
      ],
      stale: false,
      type: 'stack',
    });
    const router = Router({
      entrypointUrl: 'https://example.com',
      getDoc: () =>
        parser.parseFromString(`
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root-navigator" type="stack">
              <nav-route id="tabs-route" href="https://example.com/details" />
            </navigator>
          </doc>
        `),
      id: 'root-navigator',
    });

    const nextState = router.getStateForRouteNamesChange(state, {
      ...routerOptions,
      routeKeyChanges: ['tabs-route'],
      routeParamList: {
        ...routerOptions.routeParamList,
        'tabs-route': {
          id: 'tabs-route',
          url: 'https://example.com/details',
        },
      },
    });

    expect(nextState).toBe(state);
  });

  it('routes a bare navigate through an unmounted HXML navigator', () => {
    const doc = parser.parseFromString(`
      <doc xmlns="https://hyperview.org/hyperview">
        <navigator id="root-navigator" type="stack">
          <nav-route id="tabs-route">
            <navigator id="tabs-navigator" type="tab">
              <nav-route id="shifts-route" href="/shifts" />
              <nav-route id="messages-route" href="/messages" />
            </navigator>
          </nav-route>
        </navigator>
        <navigator id="other-navigator" type="stack">
          <nav-route id="outside-route" href="/outside" />
        </navigator>
      </doc>
    `);
    const state = createStackNavigationState({
      index: 1,
      key: 'root-stack',
      routeNames: routerOptions.routeNames,
      routes: [
        {
          key: 'tabs-route-key',
          name: 'tabs-route',
          params: {
            id: 'tabs-route',
          },
        },
        {
          key: 'card-key',
          name: 'card',
        },
      ],
      stale: false,
      type: 'stack',
    });
    const router = Router({
      entrypointUrl: 'https://example.com',
      getDoc: () => doc,
      id: 'root-navigator',
    });

    expect(
      router.getStateForAction(
        state,
        CommonActions.navigate('messages-route'),
        routerOptions,
      ),
    ).toEqual({
      ...state,
      index: 0,
      routes: [
        {
          key: 'tabs-route-key',
          name: 'tabs-route',
          params: {
            id: 'tabs-route',
            params: undefined,
            screen: 'messages-route',
          },
          path: undefined,
        },
      ],
    });
    expect(
      router.getStateForAction(
        state,
        CommonActions.navigate('outside-route'),
        routerOptions,
      ),
    ).toBeNull();
  });
});
