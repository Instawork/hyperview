import * as DomErrors from 'hyperview/src/services/dom/errors';
import * as Errors from './errors';
import * as Namespaces from 'hyperview/src/services/namespaces';
import * as Types from './types';
import { ID_CARD, ID_MODAL } from './types';
import {
  addStackRoute,
  buildParams,
  buildRequest,
  cleanHrefFragment,
  expandNestedNavigate,
  findNavigatorForRouteName,
  findPath,
  getChildElements,
  getNavAction,
  getNavigatorById,
  getRouteById,
  getRouteId,
  getSelectedNavRouteElement,
  getUrlFromHref,
  isNavigationElement,
  isUrlFragment,
  mergeDocument,
  removeStackRoute,
  setSelected,
  updateRouteHref,
  updateRouteUrlFromState,
  validateUrl,
} from './helpers';
import { CommonActions } from '@react-navigation/native';
import { DOMParser } from '@instawork/xmldom';
import { NAV_ACTIONS } from 'hyperview/src/types';
import type { NavigationState } from '@react-navigation/native';
import type { RouteParams } from 'hyperview/src/types';
import StateSource from './test.state.json';

/**
 * Test document response
 * Includes a navigator with two routes, the second of which is marked as selected
 */
const navDocSource =
  '<doc xmlns="https://hyperview.org/hyperview"><navigator id="navigator"><nav-route id="route1" href="/route1" /><nav-route id="route2" href="/route2" selected="true" /></navigator></doc>';

/**
 * Alternate test document response
 * Includes a navigator with two routes, neither of which is marked as selected
 */
const navDocSourceAlt =
  '<doc xmlns="https://hyperview.org/hyperview"><navigator id="navigator"><nav-route id="route1" href="/route1" /><nav-route id="route2" href="/route2" /></navigator></doc>';

/**
 * Test document with screen
 */
const screenDocSource =
  '<doc xmlns="https://hyperview.org/hyperview"><screen><body></body></screen></doc>';

/**
 * Test blank document
 */
const blankDoc = '<doc xmlns="https://hyperview.org/hyperview"></doc>';

/**
 * Test merge original document
 */
const mergeOriginalDoc = `
<doc xmlns="https://hyperview.org/hyperview">
  <navigator id="root-navigator" type="stack">
    <nav-route id="tabs-route">
      <navigator id="tabs-navigator" type="tab">
        <nav-route id="live-shifts-route" href="/biz-app-hub" selected="false"/>
        <nav-route id="shifts-route" href="/biz-app-shift-group-list" selected="true"/>
        <nav-route id="account-route" href="/biz_app/account"/>
      </navigator>
    </nav-route>
  </navigator>
</doc>
`;

/**
 * Test merge document with merging disabled
 * Expect this document to replace original
 */
const mergeSourceDisabledDoc = `
<doc xmlns="https://hyperview.org/hyperview">
  <navigator id="root-navigator" type="stack" merge="false">
    <nav-route id="tabs-route">
      <navigator id="tabs-navigator" type="tab" merge="false">
        <nav-route id="live-shifts-route" href="/biz-app-hub" selected="false"/>
        <nav-route id="shifts-route" href="/biz-app-shift-group-list" selected="true">
          <navigator id="shift-navigator" type="tab">
            <nav-route id="upcoming-shifts" href="/biz_app/gigs/groups" selected="false"/>
            <nav-route id="past-shifts" href="/biz_app/gigs/groups" selected="true"/>
          </navigator>
        </nav-route>
      </navigator>
    </nav-route>
  </navigator>
</doc>
`;

/**
 * Test merge document with merging enabled
 * Expect the merge to contain a merged document
 */
const mergeSourceEnabledDoc = `
<doc xmlns="https://hyperview.org/hyperview">
  <navigator id="root-navigator" type="stack" merge="true">
    <nav-route id="tabs-route">
      <navigator id="tabs-navigator" type="tab" merge="true">
        <nav-route id="live-shifts-route" href="/biz-app-hub" selected="false"/>
        <nav-route id="shifts-route" href="/biz-app-shift-group-list" selected="true">
          <navigator id="shift-navigator" type="tab">
            <nav-route id="upcoming-shifts" href="/biz_app/gigs/groups" selected="false"/>
            <nav-route id="past-shifts" href="/biz_app/gigs/groups" selected="true"/>
          </navigator>
        </nav-route>
      </navigator>
    </nav-route>
  </navigator>
</doc>
`;

/**
 * Test merge document with merging enabled and an alternate navigator type
 * Expect the merge to contain a merged document
 */
const mergeSourceEnabledTabToStackDoc = `
<doc xmlns="https://hyperview.org/hyperview">
  <navigator id="root-navigator" type="stack" merge="true">
    <nav-route id="tabs-route">
      <navigator id="tabs-navigator" type="stack" merge="true">
        <nav-route id="live-shifts-route2" href="/biz-app-hub" selected="false"/>
        <nav-route id="shifts-route2" href="/biz-app-shift-group-list" selected="true"/>
        <nav-route id="account-route2" href="/biz_app/account"/>
      </navigator>
    </nav-route>
  </navigator>
</doc>
`;

/**
 * Test stack navigator response
 * Includes a navigator with two routes, the second of which is marked as selected
 */
const navDocStackNavigatorSource =
  '<doc xmlns="https://hyperview.org/hyperview"><navigator id="navigator" type="stack"><nav-route id="route1" href="/route1" /><nav-route id="route2" href="/route2" selected="true" /></navigator></doc>';

/**
 * Parser used to parse the document
 */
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

describe('getChildElements', () => {
  it('should find 2 route elements', () => {
    const doc = parser.parseFromString(navDocSource);
    const navigators = doc.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'navigator',
    );
    const routes = getChildElements(navigators[0]);
    expect(routes.length).toEqual(2);
  });
  it('should find one element', () => {
    const doc = parser.parseFromString(blankDoc);
    expect(getChildElements(doc).length).toEqual(1);
  });
  it('should find no elements', () => {
    const doc = parser.parseFromString(blankDoc);
    const { firstChild } = doc;
    expect(getChildElements(firstChild as Element).length).toEqual(0);
  });
});

describe('isNavigationElement', () => {
  describe('navigator', () => {
    const doc = parser.parseFromString(navDocSource);
    it('should identify <navigator> as navigation element', () => {
      const navigators = doc.getElementsByTagNameNS(
        Namespaces.HYPERVIEW,
        'navigator',
      );
      expect(navigators.length).toBeGreaterThan(0);
      Array.from(navigators).forEach(navigator => {
        expect(isNavigationElement(navigator)).toBe(true);
      });
    });
    it('should identify <nav-route> as navigation element', () => {
      const navigators = doc.getElementsByTagNameNS(
        Namespaces.HYPERVIEW,
        'navigator',
      );
      const routes = getChildElements(navigators[0]);
      expect(routes.length).toBeGreaterThan(0);
      routes.forEach(route => {
        expect(isNavigationElement(route)).toBe(true);
      });
    });
  });
  describe('screen', () => {
    const doc = parser.parseFromString(screenDocSource);
    it('should not identify <screen> as navigation element', () => {
      const screens = doc.getElementsByTagNameNS(
        Namespaces.HYPERVIEW,
        'screen',
      );
      expect(screens.length).toBeGreaterThan(0);
      Array.from(screens).forEach(screen => {
        expect(isNavigationElement(screen)).toBe(false);
      });
    });
  });
});

describe('getSelectedNavRouteElement', () => {
  it('should find route2 as selected', () => {
    const doc = parser.parseFromString(navDocSource);
    const navigators = doc.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'navigator',
    );
    const selected = getSelectedNavRouteElement(navigators[0]);
    expect(selected?.getAttribute('id')).toEqual('route2');
  });
  it('should find nothing as selected', () => {
    const doc = parser.parseFromString(navDocSourceAlt);
    const navigators = doc.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'navigator',
    );
    const selected = getSelectedNavRouteElement(navigators[0]);
    expect(selected).toBeUndefined();
  });
  it('should not find an selected route', () => {
    const doc = parser.parseFromString(
      '<doc xmlns="https://hyperview.org/hyperview"><navigator id="navigator"></navigator></doc>',
    );
    const navigators = doc.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'navigator',
    );
    const selected = getSelectedNavRouteElement(navigators[0]);
    expect(selected).toBeUndefined();
  });
});

describe('setSelected', () => {
  const source = `
    <doc xmlns="https://hyperview.org/hyperview">
      <navigator id="tabs" type="tab">
        <nav-route id="first-route" href="/first" selected="true" />
        <nav-route id="second-route" href="/second" selected="false" />
      </navigator>
    </doc>
  `;

  it('does not update the document when the route is already selected', () => {
    const doc = parser.parseFromString(source);
    const setDoc = jest.fn();

    setSelected(doc, 'first-route', setDoc);

    expect(setDoc).not.toHaveBeenCalled();
  });

  it('updates the document when a different tab is selected', () => {
    const doc = parser.parseFromString(source);
    const setDoc = jest.fn();

    setSelected(doc, 'second-route', setDoc);

    expect(setDoc).toHaveBeenCalledTimes(1);
    const updatedDoc = setDoc.mock.calls[0][0] as Document;
    expect(
      getRouteById(updatedDoc, 'first-route')?.getAttribute(Types.KEY_SELECTED),
    ).toBe('false');
    expect(
      getRouteById(updatedDoc, 'second-route')?.getAttribute(
        Types.KEY_SELECTED,
      ),
    ).toBe('true');
  });
});

describe('isUrlFragment', () => {
  it('should identify `#url-test` as url fragment', () => {
    expect(isUrlFragment('#url-test')).toBe(true);
  });
  it('should not identify `url-test` as url fragment', () => {
    expect(isUrlFragment('url-test')).toBe(false);
  });
  it('should not identify `/url-test` as url fragment', () => {
    expect(isUrlFragment('/url-test')).toBe(false);
  });
  it('should not identify `` as url fragment', () => {
    expect(isUrlFragment('')).toBe(false);
  });
  it('should identify `#` as url fragment', () => {
    expect(isUrlFragment('#')).toBe(true);
  });
});

describe('cleanHrefFragment', () => {
  it('should remove starting # from `#url-test`', () => {
    expect(cleanHrefFragment('#url-test')).toEqual('url-test');
  });
  it('should not remove # from `/#url-test`', () => {
    expect(cleanHrefFragment('/#url-test')).toEqual('/#url-test');
  });
  it('should not change `url-test`', () => {
    expect(cleanHrefFragment('url-test')).toEqual('url-test');
  });
  it('should not change `/url-test`', () => {
    expect(cleanHrefFragment('/url-test')).toEqual('/url-test');
  });
  it('should not change ``', () => {
    expect(cleanHrefFragment('')).toEqual('');
  });
  it('should remove starting # from `#`', () => {
    expect(cleanHrefFragment('#')).toEqual('');
  });
});

describe('getUrlFromHref', () => {
  it('normalizes the origin while preserving path and query case', () => {
    expect(
      getUrlFromHref(
        'HTTPS://EXAMPLE.COM/Items?View=ACTIVE',
        'https://example.com/app',
      ),
    ).toEqual('https://example.com/Items?View=ACTIVE');
  });

  describe('with entrypoint', () => {
    const entrypoint = 'http://entrypoint';
    const entrypointReturn = 'http://entrypoint/';
    it('should concatenate entrypoint and cleaned url from `#url-test`', () => {
      expect(getUrlFromHref('#url-test', entrypoint)).toEqual(
        'http://entrypoint/url-test',
      );
    });
    it('should concatenate entrypoint and unchanged url from `url-test`', () => {
      expect(getUrlFromHref('url-test', entrypoint)).toEqual(
        'http://entrypoint/url-test',
      );
    });
    it('should concatenate entrypoint and url without double slash from `/url-test`', () => {
      expect(getUrlFromHref('/url-test', entrypoint)).toEqual(
        'http://entrypoint/url-test',
      );
    });
    it('should return entrypoint from url `#`', () => {
      expect(getUrlFromHref('#', entrypoint)).toEqual(entrypointReturn);
    });
    it('should return entrypoint from url ``', () => {
      expect(getUrlFromHref('', entrypoint)).toEqual(entrypointReturn);
    });
    it('should return entrypoint from null url', () => {
      expect(getUrlFromHref(null, entrypoint)).toEqual(entrypointReturn);
    });
    it('should return entrypoint from undefined url', () => {
      expect(getUrlFromHref(undefined, entrypoint)).toEqual(entrypointReturn);
    });
  });
  describe('without entrypoint', () => {
    const entrypoint = undefined;
    it('should return cleaned url from `#url-test`', () => {
      expect(getUrlFromHref('#url-test', entrypoint)).toEqual('url-test');
    });
    it('should return unchanged url from `url-test`', () => {
      expect(getUrlFromHref('url-test', entrypoint)).toEqual('url-test');
    });
    it('should return unchanged url from `/url-test`', () => {
      expect(getUrlFromHref('/url-test', entrypoint)).toEqual('/url-test');
    });
    it('should return `` from url `#`', () => {
      expect(getUrlFromHref('#', entrypoint)).toEqual('');
    });
    it('should return `` from url ``', () => {
      expect(getUrlFromHref('', entrypoint)).toEqual('');
    });
    it('should return `` from null url', () => {
      expect(getUrlFromHref(null, entrypoint)).toEqual('');
    });
    it('should return `` from undefined url', () => {
      expect(getUrlFromHref(undefined, entrypoint)).toEqual('');
    });
  });
});

describe('updateRouteUrlFromState', () => {
  it('updates a relative href when the expected url is equivalent and absolute', () => {
    const doc = parser.parseFromString(`
      <doc xmlns="https://hyperview.org/hyperview">
        <navigator id="root" type="stack">
          <nav-route id="details-route" href="/details" />
        </navigator>
      </doc>
    `);
    const setDoc = jest.fn();
    const state = {
      index: 0,
      key: 'root-stack',
      routeNames: ['details-route'],
      routes: [
        {
          key: 'details-route-key',
          name: 'details-route',
          params: {
            url: '/details?view=updated',
          },
        },
      ],
      stale: false,
      type: 'stack',
    } as NavigationState;

    updateRouteUrlFromState(
      doc,
      'details-route',
      state,
      'https://example.com/details',
      'https://example.com/app',
      setDoc,
    );

    expect(setDoc).toHaveBeenCalledTimes(1);
    const updatedDoc = setDoc.mock.calls[0][0] as Document;
    expect(
      getRouteById(updatedDoc, 'details-route')?.getAttribute(Types.KEY_HREF),
    ).toBe('/details?view=updated');
  });

  it('does not update when the expected url identifies a different route', () => {
    const doc = parser.parseFromString(`
      <doc xmlns="https://hyperview.org/hyperview">
        <navigator id="root" type="stack">
          <nav-route id="details-route" href="/details" />
        </navigator>
      </doc>
    `);
    const setDoc = jest.fn();
    const state = {
      index: 0,
      key: 'root-stack',
      routeNames: ['details-route'],
      routes: [
        {
          key: 'details-route-key',
          name: 'details-route',
          params: {
            url: '/details?view=updated',
          },
        },
      ],
      stale: false,
      type: 'stack',
    } as NavigationState;

    updateRouteUrlFromState(
      doc,
      'details-route',
      state,
      'https://example.com/other',
      'https://example.com/app',
      setDoc,
    );

    expect(setDoc).not.toHaveBeenCalled();
    expect(
      getRouteById(doc, 'details-route')?.getAttribute(Types.KEY_HREF),
    ).toBe('/details');
  });

  it('does not update when the state url is equivalent to the href', () => {
    const doc = parser.parseFromString(`
      <doc xmlns="https://hyperview.org/hyperview">
        <navigator id="root" type="stack">
          <nav-route id="details-route" href="/details" />
        </navigator>
      </doc>
    `);
    const setDoc = jest.fn();
    const state = {
      index: 0,
      key: 'root-stack',
      routeNames: ['details-route'],
      routes: [
        {
          key: 'details-route-key',
          name: 'details-route',
          params: {
            url: 'https://example.com/details',
          },
        },
      ],
      stale: false,
      type: 'stack',
    } as NavigationState;

    updateRouteUrlFromState(
      doc,
      'details-route',
      state,
      '/details',
      'https://example.com/app',
      setDoc,
    );

    expect(setDoc).not.toHaveBeenCalled();
    expect(
      getRouteById(doc, 'details-route')?.getAttribute(Types.KEY_HREF),
    ).toBe('/details');
  });
});

describe('updateRouteHref', () => {
  const baseUrl = 'https://example.com/app';
  const source = `
    <doc xmlns="https://hyperview.org/hyperview">
      <navigator id="root" type="stack">
        <nav-route id="details-route" href="/details" />
        <nav-route id="nested-route">
          <navigator id="nested" type="stack">
            <nav-route id="nested-child-route" href="/nested" />
          </navigator>
        </nav-route>
      </navigator>
    </doc>
  `;

  it('updates the href when it matches the expected url', () => {
    const doc = parser.parseFromString(source);
    const setDoc = jest.fn();

    updateRouteHref(doc, 'details-route', {
      baseUrl,
      expectedUrl: 'https://example.com/details',
      nextUrl: '/details?view=updated',
      setDoc,
    });

    expect(setDoc).toHaveBeenCalledTimes(1);
    const updatedDoc = setDoc.mock.calls[0][0] as Document;
    expect(
      getRouteById(updatedDoc, 'details-route')?.getAttribute(Types.KEY_HREF),
    ).toBe('/details?view=updated');
  });

  it('does not update when the href differs from the expected url', () => {
    const doc = parser.parseFromString(source);
    const setDoc = jest.fn();

    updateRouteHref(doc, 'details-route', {
      baseUrl,
      expectedUrl: '/other',
      nextUrl: '/details?view=updated',
      setDoc,
    });

    expect(setDoc).not.toHaveBeenCalled();
    expect(
      getRouteById(doc, 'details-route')?.getAttribute(Types.KEY_HREF),
    ).toBe('/details');
  });

  it('does not update when the next url is equivalent to the expected url', () => {
    const doc = parser.parseFromString(source);
    const setDoc = jest.fn();

    updateRouteHref(doc, 'details-route', {
      baseUrl,
      expectedUrl: '/details',
      nextUrl: 'https://example.com/details',
      setDoc,
    });

    expect(setDoc).not.toHaveBeenCalled();
    expect(
      getRouteById(doc, 'details-route')?.getAttribute(Types.KEY_HREF),
    ).toBe('/details');
  });

  it('does not update a route without an href', () => {
    const doc = parser.parseFromString(source);
    const setDoc = jest.fn();

    updateRouteHref(doc, 'nested-route', {
      baseUrl,
      expectedUrl: '/nested',
      nextUrl: '/nested?view=updated',
      setDoc,
    });

    expect(setDoc).not.toHaveBeenCalled();
    expect(
      getRouteById(doc, 'nested-route')?.hasAttribute(Types.KEY_HREF),
    ).toBe(false);
  });

  it('does not update when the route does not exist', () => {
    const doc = parser.parseFromString(source);
    const setDoc = jest.fn();

    updateRouteHref(doc, 'missing-route', {
      baseUrl,
      expectedUrl: '/details',
      nextUrl: '/details?view=updated',
      setDoc,
    });

    expect(setDoc).not.toHaveBeenCalled();
  });
});

describe('validateUrl', () => {
  describe('ignored', () => {
    const urls = ['url', '/url', '#url', '', '#', undefined];
    [NAV_ACTIONS.BACK, NAV_ACTIONS.CLOSE, NAV_ACTIONS.NAVIGATE].forEach(
      action => {
        describe(`action:${action}`, () => {
          it('should ignore object without url', () => {
            expect(() => validateUrl(action, {})).not.toThrow(
              Errors.HvNavigatorError,
            );
          });
          urls.forEach(url => {
            it(`should ignore url: ${url}`, () => {
              expect(() => validateUrl(action, { url })).not.toThrow(
                Errors.HvNavigatorError,
              );
            });
          });
        });
      },
    );
  });
  describe('processed', () => {
    [NAV_ACTIONS.PUSH, NAV_ACTIONS.NEW].forEach(action => {
      describe(`action:${action}`, () => {
        it('should throw when no url is present', () => {
          expect(() => validateUrl(action, {})).toThrow(
            Errors.HvNavigatorError,
          );
        });
        ['url', '/url', '#url'].forEach(url => {
          it(`should validate url:${url}`, () => {
            expect(() => validateUrl(action, { url })).not.toThrow(
              Errors.HvNavigatorError,
            );
          });
        });
        ['', '#', undefined, null].forEach(url => {
          it(`should not validate url:${url}`, () => {
            expect(() => validateUrl(action, {})).toThrow(
              Errors.HvNavigatorError,
            );
          });
        });
      });
    });
  });
});

describe('findPath', () => {
  const state = StateSource as NavigationState;
  describe('found', () => {
    const path = findPath(state, 'performance_2');
    it('should find the path 3 levels from the top', () => {
      expect(path.length).toEqual(3);
    });
    it('should start at home', () => {
      expect(path[0]).toEqual('screen_stack_root_home');
    });
    it('should find performance under home', () => {
      expect(path[1]).toEqual('performance');
    });
    it('should find performance_2 under performace', () => {
      expect(path[2]).toEqual('performance_2');
    });
  });
  describe('not found', () => {
    const path = findPath(state, 'to_be_found');
    it('should not find a path to `to_be_found`', () => {
      expect(path.length).toEqual(0);
    });
  });
});

describe('findNavigatorForRouteName', () => {
  it('finds the mounted navigator containing a nested route', () => {
    const state = {
      index: 1,
      key: 'root-stack',
      routeNames: ['tabs', 'card'],
      routes: [
        {
          key: 'tabs-key',
          name: 'tabs',
          state: {
            index: 0,
            key: 'tabs-state',
            routeNames: ['home', 'messages'],
            routes: [
              {
                key: 'home-key',
                name: 'home',
              },
              {
                key: 'messages-key',
                name: 'messages',
              },
            ],
            stale: false,
            type: 'tab',
          },
        },
        {
          key: 'card-key',
          name: 'card',
        },
      ],
      stale: false,
      type: 'stack',
    } as NavigationState;

    expect(findNavigatorForRouteName(state, 'messages')?.key).toBe(
      'tabs-state',
    );
    expect(findNavigatorForRouteName(state, 'missing')).toBeUndefined();
  });
});

describe('expandNestedNavigate', () => {
  it('expands bare nested navigation', () => {
    const state = StateSource as NavigationState;
    const action = CommonActions.navigate('performance_2');
    const expandedAction = expandNestedNavigate(state, action);

    expect(expandedAction).not.toBe(action);
    expect(expandedAction).toMatchObject({
      payload: {
        name: 'screen_stack_root_home',
        params: {
          params: {
            params: undefined,
            screen: 'performance_2',
          },
          screen: 'performance',
        },
        pop: true,
      },
    });
  });
});

// TODO getNavigatorAndPath
// - build navigator hierarchy

function isNavigateParam(
  p: RouteParams | Types.NavigateParams | undefined,
): p is Types.NavigateParams {
  return (p as Types.NavigateParams).screen !== undefined;
}

function isRouteParam(
  p: RouteParams | Types.NavigateParams | undefined,
): p is RouteParams {
  return (p as RouteParams).url !== undefined;
}

describe('buildParams', () => {
  describe('valid path', () => {
    // Expected response:
    //  {screen: 'a', params:
    //    {screen: 'b', params:
    //      {screen: 'c', params:
    //        {screen: 'd', params: {url: 'url'}}}}
    const path = ['a', 'b', 'c'];
    const params = buildParams('d', path, { url: 'url' });
    it('should return a value', () => {
      expect(params).not.toBeUndefined();
    });
    it('should contain `a` as first screen', () => {
      if (isNavigateParam(params)) {
        expect(params.screen).toEqual('a');
      } else {
        fail();
      }
    });
    it('should contain `b` as second screen', () => {
      if (isNavigateParam(params) && isNavigateParam(params?.params)) {
        expect(params.params.screen).toEqual('b');
      } else {
        fail();
      }
    });
    it('should contain `c` as third screen', () => {
      if (
        isNavigateParam(params) &&
        isNavigateParam(params?.params) &&
        isNavigateParam(params?.params?.params)
      ) {
        expect(params.params.params.screen).toEqual('c');
      } else {
        fail();
      }
    });
    it('should contain `d` as fourth screen', () => {
      if (
        isNavigateParam(params) &&
        isNavigateParam(params?.params) &&
        isNavigateParam(params?.params?.params) &&
        isNavigateParam(params?.params?.params?.params)
      ) {
        expect(params.params.params.params.screen).toEqual('d');
      } else {
        fail();
      }
    });
    it('should assign params to the last screen', () => {
      if (
        isNavigateParam(params) &&
        isNavigateParam(params?.params) &&
        isNavigateParam(params?.params?.params) &&
        isNavigateParam(params?.params?.params?.params) &&
        isRouteParam(params?.params?.params?.params?.params)
      ) {
        expect(params.params.params.params.params.url).toEqual('url');
      } else {
        fail();
      }
    });
  });
  describe('invalid path', () => {
    const path = [] as string[];
    const params = buildParams('a', path, { url: 'url' });
    it('should return a value', () => {
      expect(params).not.toBeUndefined();
    });
    it('should contain `a` as first screen', () => {
      if (isNavigateParam(params)) {
        expect(params.screen).toEqual('a');
      } else {
        fail();
      }
    });
    it('should assign params to the last screen', () => {
      if (isNavigateParam(params) && isRouteParam(params?.params)) {
        expect(params.params.url).toEqual('url');
      } else {
        fail();
      }
    });
  });
});

describe('getRouteId', () => {
  describe('fragment', () => {
    const urls = ['#url', '#'];
    describe('action:push', () => {
      urls.forEach(url => {
        it(`should not return route 'card' from url with fragment: ${url}`, () => {
          expect(getRouteId(NAV_ACTIONS.PUSH, url)).not.toEqual(ID_CARD);
        });
        it(`should return route id with fragment: ${url}`, () => {
          expect(getRouteId(NAV_ACTIONS.PUSH, url)).toEqual(
            cleanHrefFragment(url),
          );
        });
      });
    });

    describe('action:new', () => {
      urls.forEach(url => {
        it(`should not return type 'modal' from url with fragment: ${url}`, () => {
          expect(getRouteId(NAV_ACTIONS.NEW, url)).not.toEqual(ID_MODAL);
        });
        it(`should return route id with fragment: ${url}`, () => {
          expect(getRouteId(NAV_ACTIONS.NEW, url)).toEqual(
            cleanHrefFragment(url),
          );
        });
      });
    });
  });

  describe('non-fragment', () => {
    const urls = ['url', '/url', '', undefined];
    describe('action:push', () => {
      urls.forEach(url => {
        it(`should return type 'card' from url with non-fragment: ${url}`, () => {
          expect(getRouteId(NAV_ACTIONS.PUSH, url)).toEqual(ID_CARD);
        });
      });
    });

    describe('action:new', () => {
      urls.forEach(url => {
        it(`should return type 'modal' from url with non-fragment: ${url}`, () => {
          expect(getRouteId(NAV_ACTIONS.NEW, url)).toEqual(ID_MODAL);
        });
      });
    });
  });

  describe('processed', () => {
    [NAV_ACTIONS.BACK, NAV_ACTIONS.CLOSE, NAV_ACTIONS.NAVIGATE].forEach(
      action => {
        describe(`action:${action}`, () => {
          ['#url', '#'].forEach(url => {
            it(`should return cleaned url with fragment: ${url}`, () => {
              expect(getRouteId(action, url)).toEqual(url.slice(1));
            });
            it(`should not return type 'card' from url with fragment: ${url}`, () => {
              expect(getRouteId(action, url)).not.toEqual(ID_CARD);
            });
          });
          ['url', '/url', '', undefined].forEach(url => {
            it(`should return cleaned url with non-fragment: ${url}`, () => {
              expect(getRouteId(action, url)).toEqual(ID_CARD);
            });
            it(`should return type 'card' from url with non-fragment: ${url}`, () => {
              expect(getRouteId(action, url)).toEqual(ID_CARD);
            });
          });
        });
      },
    );
  });
});

describe('getNavAction', () => {
  describe('ignored', () => {
    const urls = ['url', '/url', '#url', '', '#', undefined];
    [
      NAV_ACTIONS.BACK,
      NAV_ACTIONS.CLOSE,
      NAV_ACTIONS.NAVIGATE,
      NAV_ACTIONS.NEW,
    ].forEach(action => {
      describe(`action:${action}`, () => {
        it('should ignore object without params', () => {
          expect(getNavAction(action)).toEqual(action);
        });
        it('should ignore object without url', () => {
          expect(getNavAction(action, {})).toEqual(action);
        });
        urls.forEach(url => {
          it(`should ignore url: ${url}`, () => {
            expect(getNavAction(action, { url })).toEqual(action);
          });
        });
      });
    });
  });
  describe('processed', () => {
    [NAV_ACTIONS.PUSH].forEach(action => {
      describe(`action:${action}`, () => {
        it('should ignore object without params', () => {
          expect(getNavAction(action)).toEqual(action);
        });
        it('should ignore object without url', () => {
          expect(getNavAction(action, {})).toEqual(action);
        });
        ['url', '/url', '', undefined, null].forEach(url => {
          it(`should ignore url: ${url}`, () => {
            expect(getNavAction(action)).toEqual(action);
          });
        });
        ['#url', '#'].forEach(url => {
          it(`should use navigation for url:${url}`, () => {
            expect(getNavAction(action, { url })).toEqual(NAV_ACTIONS.NAVIGATE);
          });
        });
      });
    });
  });
});

describe('buildRequest', () => {
  const actions = [
    NAV_ACTIONS.BACK,
    NAV_ACTIONS.CLOSE,
    NAV_ACTIONS.NAVIGATE,
    NAV_ACTIONS.NEW,
    NAV_ACTIONS.PUSH,
  ];
  describe('ignored', () => {
    actions.forEach(action => {
      describe(`action:${action}`, () => {
        const params = {
          url: 'url',
          // New actions are always modal
          ...(action === NAV_ACTIONS.NEW && { isModal: true }),
        };
        it('should ignore object without params', () => {
          expect(buildRequest(undefined, action, undefined)).toEqual([
            action,
            undefined,
            '',
            {},
          ]);
        });
        it('should ignore object without navigator', () => {
          expect(buildRequest(undefined, action, params)).toEqual([
            action,
            undefined,
            '',
            params,
          ]);
        });
      });
    });
  });
  describe('back', () => {
    const params = { url: 'url' };
    it('should ignore back actions', () => {
      expect(buildRequest(undefined, NAV_ACTIONS.BACK, params)).toEqual([
        NAV_ACTIONS.BACK,
        undefined,
        '',
        params,
      ]);
    });
  });
  // TODO buildRequest tests
  // - invalid navigator
  // - invalid path
  // - success
});

describe('mergeDocuments', () => {
  const originalDoc = parser.parseFromString(mergeOriginalDoc);
  const origNavigators = originalDoc.getElementsByTagNameNS(
    Namespaces.HYPERVIEW,
    'navigator',
  );
  const [origTabNavigator] = Array.from(origNavigators).filter(
    n => n.getAttribute('id') === 'tabs-navigator',
  );

  it('should contain a navigator called tabs-navigator', () => {
    expect(origTabNavigator).toBeDefined();
  });

  const origTabRoutes = getChildElements(origTabNavigator);

  it('should find 3 route elements on tab-navigator', () => {
    expect(origTabRoutes.length).toEqual(3);
  });

  it('should not contain a sub navigator for shifts-route', () => {
    const [origShiftRoute] = origTabRoutes.filter(
      n => n.getAttribute('id') === 'shifts-route',
    );
    expect(origShiftRoute.childNodes?.length).toEqual(0);
  });

  describe('merge documents with merge="false"', () => {
    // With merging disabled, the merge source should replace the original
    const mergeDoc = parser.parseFromString(mergeSourceDisabledDoc);
    const outputDoc = mergeDocument(mergeDoc, originalDoc);
    it('should merge successfully', () => {
      expect(outputDoc).toBeDefined();
    });

    const mergedNavigators = outputDoc.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'navigator',
    );
    const [mergedTabNavigator] = Array.from(mergedNavigators).filter(
      n => n.getAttribute('id') === 'tabs-navigator',
    );
    const mergedTabRoutes = getChildElements(mergedTabNavigator);
    it('should find 2 route elements on tabs-navigator', () => {
      expect(mergedTabRoutes.length).toEqual(2);
    });

    const [mergedshiftRoute] = mergedTabRoutes.filter(
      n => n.getAttribute('id') === 'shifts-route',
    );

    const shiftNavigators = mergedshiftRoute.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'navigator',
    );

    it('should have one navigator under shifts-route', () => {
      expect(shiftNavigators.length).toEqual(1);
    });

    const shiftNavRoutes = shiftNavigators[0].getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'nav-route',
    );
    it('should find 2 route elements under shifts-navigator', () => {
      expect(shiftNavRoutes.length).toEqual(2);
    });
  });

  describe('merge documents with merge="true"', () => {
    // With merging enabled, the docs should be merged
    const mergeDoc = parser.parseFromString(mergeSourceEnabledDoc);
    const outputDoc = mergeDocument(mergeDoc, originalDoc);
    it('should merge successfully', () => {
      expect(outputDoc).toBeDefined();
    });

    const mergedNavigators = outputDoc.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'navigator',
    );
    const [mergedTabNavigator] = Array.from(mergedNavigators).filter(
      n => n.getAttribute('id') === 'tabs-navigator',
    );
    const mergedTabRoutes = getChildElements(mergedTabNavigator);
    it('should find 3 route elements on tabs-navigator', () => {
      expect(mergedTabRoutes.length).toEqual(3);
    });

    const [mergedshiftRoute] = mergedTabRoutes.filter(
      n => n.getAttribute('id') === 'shifts-route',
    );

    const shiftNavigators = mergedshiftRoute.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'navigator',
    );

    it('should have one navigator under shifts-route', () => {
      expect(shiftNavigators.length).toEqual(1);
    });

    const shiftNavRoutes = shiftNavigators[0].getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'nav-route',
    );
    it('should find 2 route elements under shifts-navigator', () => {
      expect(shiftNavRoutes.length).toEqual(2);
    });
  });

  describe('merge screen with navigator', () => {
    // The incoming <screen> should replace the original <navigator>
    const mergeDoc = parser.parseFromString(screenDocSource);
    const outputDoc = mergeDocument(mergeDoc, originalDoc);
    it('should merge successfully', () => {
      expect(outputDoc).toBeDefined();
    });

    const mergedNavigators = outputDoc.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'navigator',
    );

    it('should find 0 navigators', () => {
      expect(mergedNavigators.length).toEqual(0);
    });

    const screens = outputDoc.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'screen',
    );

    it('should find 1 screen', () => {
      expect(screens.length).toEqual(1);
    });
  });

  describe('merge navigator with screen', () => {
    // The incoming <navigator> should replace the original <screen>
    const screenDoc = parser.parseFromString(screenDocSource);
    const outputDoc = mergeDocument(originalDoc, screenDoc);
    it('should merge successfully', () => {
      expect(outputDoc).toBeDefined();
    });

    const mergedNavigators = outputDoc.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'navigator',
    );
    it('should find 2 navigators', () => {
      expect(mergedNavigators.length).toEqual(2);
    });

    const screens = outputDoc.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'screen',
    );
    it('should find 0 screens', () => {
      expect(screens.length).toEqual(0);
    });
  });

  describe('merge documents with merge="true" and different nav types', () => {
    // With merging enabled, the docs should be merged, the tab navigator should replace the stack
    const mergeDoc = parser.parseFromString(mergeSourceEnabledTabToStackDoc);
    const outputDoc = mergeDocument(mergeDoc, originalDoc);

    it('should merge successfully', () => {
      expect(outputDoc).toBeDefined();
    });

    const mergedNavigators = outputDoc.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'navigator',
    );
    const [mergedTabNavigator] = Array.from(mergedNavigators).filter(
      n => n.getAttribute('id') === 'tabs-navigator',
    );
    const mergedTabRoutes = getChildElements(mergedTabNavigator);
    it('should find 3 route elements on tabs-navigator', () => {
      expect(mergedTabRoutes.length).toEqual(3);
    });
  });

  describe('merge documents with updated href', () => {
    const baseDoc = parser.parseFromString(`
<doc xmlns="https://hyperview.org/hyperview">
  <navigator id="root-navigator" type="stack">
    <nav-route id="tabs-route">
      <navigator id="tabs-navigator" type="tab" merge="true">
        <nav-route id="tab-a" href="/tab-a" selected="true"/>
        <nav-route id="tab-b" href="/tab-b" selected="false"/>
        <nav-route id="tab-c" href="/tab-c" selected="false"/>
      </navigator>
    </nav-route>
  </navigator>
</doc>
`);
    const mergeUpdatedHrefDoc = `
<doc xmlns="https://hyperview.org/hyperview">
  <navigator id="root-navigator" type="stack" merge="true">
    <nav-route id="tabs-route">
      <navigator id="tabs-navigator" type="tab" merge="true">
        <nav-route id="tab-a" href="/tab-a-updated" selected="false"/>
        <nav-route id="tab-b" selected="true"/>
        <nav-route id="tab-c" href=""/>
      </navigator>
    </nav-route>
  </navigator>
</doc>
`;
    const mergeDoc = parser.parseFromString(mergeUpdatedHrefDoc);
    const outputDoc = mergeDocument(mergeDoc, baseDoc);

    const mergedNavigators = outputDoc.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'navigator',
    );
    const [mergedRootNavigator] = Array.from(mergedNavigators).filter(
      n => n.getAttribute('id') === 'root-navigator',
    );
    const [mergedTabsRoute] = getChildElements(mergedRootNavigator).filter(
      n => n.getAttribute('id') === 'tabs-route',
    );
    const [mergedTabNavigator] = Array.from(mergedNavigators).filter(
      n => n.getAttribute('id') === 'tabs-navigator',
    );
    const mergedTabRoutes = getChildElements(mergedTabNavigator);

    it('should update href when incoming nav-route has a new href', () => {
      const [tabA] = mergedTabRoutes.filter(
        n => n.getAttribute('id') === 'tab-a',
      );
      expect(tabA.getAttribute('href')).toEqual('/tab-a-updated');
    });

    it('should preserve existing href when incoming nav-route omits href', () => {
      const [tabB] = mergedTabRoutes.filter(
        n => n.getAttribute('id') === 'tab-b',
      );
      expect(tabB.getAttribute('href')).toEqual('/tab-b');
    });

    it('should not add href when neither original nor incoming nav-route has href', () => {
      expect(mergedTabsRoute.hasAttribute('href')).toBe(false);
    });

    it('should update href to empty string when incoming nav-route explicitly sets href=""', () => {
      const [tabC] = mergedTabRoutes.filter(
        n => n.getAttribute('id') === 'tab-c',
      );
      expect(tabC.hasAttribute('href')).toBe(true);
      expect(tabC.getAttribute('href')).toEqual('');
    });

    it('should not mutate href on the original document', () => {
      const [baseTabNav] = Array.from(
        baseDoc.getElementsByTagNameNS(Namespaces.HYPERVIEW, 'navigator'),
      ).filter(n => n.getAttribute('id') === 'tabs-navigator');
      const [baseTabA] = getChildElements(baseTabNav).filter(
        n => n.getAttribute('id') === 'tab-a',
      );
      expect(baseTabA.getAttribute('href')).toEqual('/tab-a');
    });

    it('should add href when original nav-route had no href', () => {
      const addHrefDoc = parser.parseFromString(`
<doc xmlns="https://hyperview.org/hyperview">
  <navigator id="root-navigator" type="stack" merge="true">
    <nav-route id="tabs-route" href="/tabs" />
  </navigator>
</doc>
`);
      const merged = mergeDocument(addHrefDoc, baseDoc);
      const [rootNav] = Array.from(
        merged.getElementsByTagNameNS(Namespaces.HYPERVIEW, 'navigator'),
      ).filter(n => n.getAttribute('id') === 'root-navigator');
      const [tabsRoute] = getChildElements(rootNav).filter(
        n => n.getAttribute('id') === 'tabs-route',
      );
      expect(tabsRoute.getAttribute('href')).toEqual('/tabs');
    });
  });
});

describe('addStackRoute', () => {
  const doc = parser.parseFromString(navDocStackNavigatorSource);

  it('should find 2 route elements', () => {
    const navigators = doc.getElementsByTagNameNS(
      Namespaces.HYPERVIEW,
      'navigator',
    );
    const routes = getChildElements(navigators[0]);
    expect(routes.length).toEqual(2);
  });

  addStackRoute(
    doc,
    'test-route',
    { key: 'key1', name: 'card', params: { url: '/a/b/c' } },
    'route1',
    'http://foo.com',
  );

  const navigators = doc.getElementsByTagNameNS(
    Namespaces.HYPERVIEW,
    'navigator',
  );
  const routes = getChildElements(navigators[0]);

  it('should find 3 route elements', () => {
    expect(routes.length).toEqual(3);
  });

  it('should contain added route', () => {
    expect(routes[2].getAttribute('id')).toEqual('test-route');
  });

  removeStackRoute(doc, '/a/b/c', 'http://foo.com');
});

describe('getNavigatorById', () => {
  const doc = parser.parseFromString(mergeSourceDisabledDoc);

  it('should find navigator', () => {
    const navigator = getNavigatorById(doc, 'shift-navigator');
    expect(navigator).toBeDefined();
    if (navigator) {
      const routes = getChildElements(navigator);
      expect(routes.length).toEqual(2);
    }
  });
});
