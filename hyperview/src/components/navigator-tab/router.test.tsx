import type {
  ParamListBase,
  TabNavigationState,
} from '@react-navigation/native';
import { Router } from './router';

const routerOptions = {
  routeGetIdList: {
    'messages-route': undefined,
    'shifts-route': undefined,
  },
  routeNames: ['shifts-route', 'messages-route'],
  routeParamList: {
    'messages-route': {
      id: 'messages-route',
      url: '/messages',
    },
    'shifts-route': {
      id: 'shifts-route',
      url: '/shifts?view=two',
    },
  },
};

const createState = (shiftsUrl: string): TabNavigationState<ParamListBase> => ({
  history: [{ key: 'shifts-key', type: 'route' }],
  index: 0,
  key: 'tabs',
  preloadedRouteKeys: [],
  routeNames: routerOptions.routeNames,
  routes: [
    {
      key: 'shifts-key',
      name: 'shifts-route',
      params: {
        id: 'shifts-route',
        url: shiftsUrl,
      },
    },
    {
      key: 'messages-key',
      name: 'messages-route',
      params: {
        id: 'messages-route',
        url: '/messages',
      },
    },
  ],
  stale: false,
  type: 'tab',
});

const router = Router({
  entrypointUrl: 'https://example.com',
  id: 'tabs-navigator',
});

describe('custom tab router', () => {
  it('preserves the state when a route already shows the target url', () => {
    const state = createState('https://example.com/shifts?view=two');

    expect(
      router.getStateForRouteNamesChange(state, {
        ...routerOptions,
        routeKeyChanges: ['shifts-route'],
      }),
    ).toBe(state);
  });

  it('updates the params of a route whose url changes and keeps its key', () => {
    const state = createState('https://example.com/shifts?view=one');

    const nextState = router.getStateForRouteNamesChange(state, {
      ...routerOptions,
      routeKeyChanges: ['shifts-route'],
    });

    expect(nextState).not.toBe(state);
    expect(nextState.routes[0]?.key).toBe('shifts-key');
    expect(nextState.routes[0]?.params).toEqual({
      id: 'shifts-route',
      url: '/shifts?view=two',
    });
    expect(nextState.routes[1]).toBe(state.routes[1]);
  });

  it('rebuilds routes when route names change', () => {
    const state = createState('https://example.com/shifts?view=two');
    const routeNames = [...routerOptions.routeNames, 'profile-route'];

    const nextState = router.getStateForRouteNamesChange(state, {
      routeGetIdList: {
        ...routerOptions.routeGetIdList,
        'profile-route': undefined,
      },
      routeKeyChanges: ['shifts-route'],
      routeNames,
      routeParamList: {
        ...routerOptions.routeParamList,
        'profile-route': {
          id: 'profile-route',
          url: '/profile',
        },
      },
    });

    expect(nextState.routeNames).toEqual(routeNames);
    expect(nextState.routes.map(route => route.key)).toEqual([
      'shifts-key',
      'messages-key',
      expect.stringMatching(/^profile-route-/),
    ]);
  });
});
