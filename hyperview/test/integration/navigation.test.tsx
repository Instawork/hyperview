import * as Events from 'hyperview/src/services/events';
import * as NavigatorService from 'hyperview/src/services/navigator';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import type { HvBehavior } from 'hyperview/src/types';
import Hyperview from 'hyperview/src/hyperview';
import { Pressable } from 'react-native';
import React from 'react';
import { fetchFactory } from 'hyperview/test/helpers/fetch';

jest.mock('hyperview/src/services/navigator', () => {
  const actual = jest.requireActual('hyperview/src/services/navigator');
  return {
    ...actual,
    mergeDocument: jest.fn(actual.mergeDocument),
    removeStackRoute: jest.fn(actual.removeStackRoute),
  };
});

const mockMergeDocument = jest.mocked(NavigatorService.mergeDocument);
const mockRemoveStackRoute = jest.mocked(NavigatorService.removeStackRoute);

const getRootNavigationState = (
  navigationRef: ReturnType<typeof createNavigationContainerRef>,
) => {
  const state = navigationRef.getRootState();
  if (!state) {
    throw new Error('Expected root navigation state');
  }
  return state;
};

describe('Hyperview navigation sequences', () => {
  const formatDate = jest.fn();

  test.each(['new', 'push'])(
    'runs adjacent close and %s load behaviors as one transition',
    async action => {
      const navigationRef = createNavigationContainerRef();
      const mockFetch = fetchFactory([
        [
          'http://myapp.com/navigation-sequence-document',
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <navigator id="root" type="stack">
                <nav-route
                  id="home"
                  href="http://myapp.com/navigation-sequence-home"
                />
              </navigator>
            </doc>
          `,
        ],
        [
          'http://myapp.com/navigation-sequence-home',
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <screen>
                <body>
                  <behavior
                    trigger="load"
                    action="new"
                    href="http://myapp.com/navigation-sequence-proxy"
                    once="true"
                  />
                  <text id="home">Home</text>
                </body>
              </screen>
            </doc>
          `,
        ],
        [
          'http://myapp.com/navigation-sequence-proxy',
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <screen>
                <body>
                  <behavior trigger="load" action="close" once="true" />
                  <behavior
                    trigger="load"
                    action="${action}"
                    href="http://myapp.com/navigation-sequence-destination"
                    once="true"
                  />
                  <text id="proxy">Proxy</text>
                </body>
              </screen>
            </doc>
          `,
        ],
        [
          'http://myapp.com/navigation-sequence-destination',
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <screen>
                <body>
                  <text id="destination">Destination</text>
                </body>
              </screen>
            </doc>
          `,
        ],
      ]);

      await render(
        <NavigationContainer ref={navigationRef}>
          <Hyperview
            entrypointUrl="http://myapp.com/navigation-sequence-document"
            fetch={mockFetch}
            formatDate={formatDate}
          />
        </NavigationContainer>,
      );

      await waitFor(
        () => {
          expect(screen.getByTestId('destination')).toBeOnTheScreen();
          expect(screen.queryByTestId('proxy')).not.toBeOnTheScreen();
        },
        { timeout: 2000 },
      );
      const rootState = getRootNavigationState(navigationRef);
      expect(rootState.routes.map(route => route.name)).toEqual([
        'home',
        action === 'new' ? 'modal' : 'card',
      ]);
      expect(rootState.routeNames).toEqual(['home', 'card', 'modal']);
      expect(rootState.index).toBe(1);
    },
  );

  test('runs adjacent close and push press behaviors as one transition', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/community-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route id="home" href="http://myapp.com/community-home" />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/community-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior
                  trigger="load"
                  action="new"
                  href="http://myapp.com/community-intro"
                  once="true"
                />
                <text id="home">Home</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/community-intro',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view id="get-started">
                  <behavior action="close" />
                  <behavior href="http://myapp.com/community-form" />
                  <text>Get started</text>
                </view>
                <text id="intro">Intro</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/community-form',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="community-form">Community form</text>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/community-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('get-started')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('get-started'));

    await waitFor(() => {
      expect(screen.getByTestId('community-form')).toBeOnTheScreen();
      expect(screen.queryByTestId('intro')).not.toBeOnTheScreen();
    });
    const rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['home', 'card']);
    expect(rootState.index).toBe(1);
  });

  test('closes a named route marked as a modal', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/named-modal-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route id="home" href="http://myapp.com/named-modal-home" />
              <nav-route
                id="welcome"
                href="http://myapp.com/named-modal-welcome"
                modal="true"
              />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/named-modal-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="home">Home</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/named-modal-welcome',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view id="close-welcome" action="close">
                  <text>Close welcome</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/named-modal-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('close-welcome')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('close-welcome'));

    await waitFor(() => {
      expect(screen.getByTestId('home')).toBeOnTheScreen();
      expect(screen.queryByTestId('close-welcome')).not.toBeOnTheScreen();
    });
    const rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['home']);
    expect(rootState.index).toBe(0);
  });

  test('closes an entire flow containing nested modals through back behaviors', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/nested-modal-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route id="home" href="http://myapp.com/nested-modal-home" />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/nested-modal-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view
                  id="open-first-modal"
                  action="new"
                  href="http://myapp.com/nested-modal-first"
                >
                  <text>Open first modal</text>
                </view>
                <text id="home">Home</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/nested-modal-first',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior
                  trigger="on-event"
                  event-name="close-flow"
                  action="close"
                />
                <view
                  id="open-second-modal"
                  action="new"
                  href="http://myapp.com/nested-modal-second"
                >
                  <text>Open second modal</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/nested-modal-second',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior
                  trigger="on-event"
                  event-name="close-flow"
                  action="close"
                />
                <view
                  id="open-third-modal"
                  action="new"
                  href="http://myapp.com/nested-modal-third"
                >
                  <text>Open third modal</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/nested-modal-third',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view id="back-behaviors">
                  <behavior
                    action="hide"
                    target="back-behaviors"
                    trigger="back"
                  />
                  <behavior action="close" trigger="back" />
                  <behavior action="close" trigger="back" />
                  <behavior action="close" trigger="back" />
                </view>
                <behavior
                  trigger="on-event"
                  event-name="close-flow"
                  action="close"
                />
                <view id="close-modal-flow">
                  <behavior
                    action="dispatch-event"
                    event-name="close-flow"
                  />
                  <text>Close modal flow</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/nested-modal-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('open-first-modal')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-first-modal'));
    await waitFor(() => {
      expect(screen.getByTestId('open-second-modal')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-second-modal'));
    await waitFor(() => {
      expect(screen.getByTestId('open-third-modal')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-third-modal'));
    await waitFor(() => {
      expect(screen.getByTestId('close-modal-flow')).toBeOnTheScreen();
    });
    await act(() => navigationRef.goBack());

    await waitFor(() => {
      expect(screen.getByTestId('home')).toBeOnTheScreen();
      expect(screen.queryByTestId('close-modal-flow')).not.toBeOnTheScreen();
    });
    const rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['home']);
    expect(rootState.index).toBe(0);
  });

  test('closes a modal after pushing within it', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/push-in-modal-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route
                id="home"
                href="http://myapp.com/push-in-modal-home"
              />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/push-in-modal-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view
                  id="open-modal"
                  action="new"
                  href="http://myapp.com/push-in-modal-step-one"
                >
                  <text>Open modal</text>
                </view>
                <text id="home">Home</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/push-in-modal-step-one',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view
                  id="push"
                  action="push"
                  href="http://myapp.com/push-in-modal-step-two"
                >
                  <text>Push</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/push-in-modal-step-two',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view id="close" action="close">
                  <text>Close</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/push-in-modal-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('open-modal')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-modal'));
    await waitFor(() => {
      expect(screen.getByTestId('push')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('push'));
    await waitFor(() => {
      expect(screen.getByTestId('close')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('close'));

    await waitFor(() => {
      expect(screen.getByTestId('home')).toBeOnTheScreen();
      expect(screen.queryByTestId('close')).not.toBeOnTheScreen();
    });
    const rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['home']);
    expect(rootState.index).toBe(0);
  });

  test('unwinds a pushed screen and modal through an event', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/push-then-modal-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route
                id="home"
                href="http://myapp.com/push-then-modal-home"
              />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/push-then-modal-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view
                  id="push"
                  action="push"
                  href="http://myapp.com/push-then-modal-card"
                >
                  <text>Push</text>
                </view>
                <text id="home">Home</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/push-then-modal-card',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior
                  trigger="on-event"
                  event-name="push-done"
                  action="back"
                />
                <view
                  id="open-modal"
                  action="new"
                  href="http://myapp.com/push-then-modal-done"
                >
                  <text>Open modal</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/push-then-modal-done',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior
                  trigger="on-event"
                  event-name="push-done"
                  action="back"
                />
                <behavior
                  trigger="load"
                  delay="10"
                  action="dispatch-event"
                  event-name="push-done"
                  once="true"
                />
                <text id="done">Done</text>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/push-then-modal-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('push')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('push'));
    await waitFor(() => {
      expect(screen.getByTestId('open-modal')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-modal'));

    await waitFor(() => {
      expect(screen.getByTestId('home')).toBeOnTheScreen();
      expect(screen.queryByTestId('done')).not.toBeOnTheScreen();
    });
    const rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['home']);
    expect(rootState.index).toBe(0);
  });

  test('loads a replacement URL once before updating its route', async () => {
    const navigationRef = createNavigationContainerRef();
    const getCurrentUrl = () =>
      (navigationRef.getCurrentRoute() as
        | { params?: { url?: string } }
        | undefined)?.params?.url;
    let resolveDestination: (body: string) => void = () => undefined;
    const destinationBody = new Promise<string>(resolve => {
      resolveDestination = resolve;
    });
    const destinationUrl = 'http://myapp.com/replacement-destination';
    const destinationXml = `
      <doc xmlns="https://hyperview.org/hyperview">
        <screen>
          <body>
            <text id="destination">Destination</text>
          </body>
        </screen>
      </doc>
    `;
    const destinationRouteUrls: Array<string | undefined> = [];
    const mockFetch = jest.fn(async url => {
      if (url.includes('replacement-document')) {
        return new Response(
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <navigator id="root" type="stack">
                <nav-route id="home" href="http://myapp.com/replacement-home" />
              </navigator>
            </doc>
          `,
          { status: 200 },
        );
      }
      if (url.includes('replacement-home')) {
        return new Response(
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <screen>
                <body>
                  <view
                    id="load-destination"
                    action="reload"
                    href="${destinationUrl}"
                  />
                </body>
              </screen>
            </doc>
          `,
          { status: 200 },
        );
      }
      if (url.includes(destinationUrl)) {
        destinationRouteUrls.push(getCurrentUrl());
        return new Response(await destinationBody, { status: 200 });
      }
      return new Response('Not found', { status: 404 });
    });

    await render(
      <>
        <NavigationContainer ref={navigationRef}>
          <Hyperview
            entrypointUrl="http://myapp.com/replacement-document"
            fetch={mockFetch}
            formatDate={formatDate}
          />
        </NavigationContainer>
        <Pressable
          onPress={() => resolveDestination(destinationXml)}
          testID="resolve-destination"
        />
      </>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('load-destination')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('load-destination'));

    await waitFor(() => {
      expect(
        mockFetch.mock.calls.filter(([url]) => url === destinationUrl),
      ).toHaveLength(1);
    });
    expect(getCurrentUrl()).not.toBe(destinationUrl);

    await fireEvent.press(screen.getByTestId('resolve-destination'));

    await waitFor(() => {
      expect(screen.getByTestId('destination')).toBeOnTheScreen();
      expect(getCurrentUrl()).toBe(destinationUrl);
    });
    expect(destinationRouteUrls).toEqual(['http://myapp.com/replacement-home']);
    expect(
      mockFetch.mock.calls.filter(([url]) => url === destinationUrl),
    ).toHaveLength(1);
  });

  it('resets the route hierarchy when the entrypoint changes', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/logged-out-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route id="intro" href="http://myapp.com/intro" />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/intro',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior
                  trigger="load"
                  action="new"
                  href="http://myapp.com/login"
                  once="true"
                />
                <text id="intro">Intro</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/login',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="login">Login</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/logged-in-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route id="welcome" href="http://myapp.com/welcome" />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/welcome',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="welcome">Welcome</text>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    const view = await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/logged-out-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('login')).toBeOnTheScreen();
    });

    await view.rerender(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/logged-in-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('welcome')).toBeOnTheScreen();
      expect(screen.queryByTestId('login')).not.toBeOnTheScreen();
    });
    const rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['welcome']);
    expect(rootState.index).toBe(0);
  });

  test('removes a background modal-flow route without popping newer modals', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/background-modal-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route
                id="home"
                href="http://myapp.com/background-modal-home"
              />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/background-modal-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view
                  id="open-flow"
                  action="new"
                  href="http://myapp.com/background-modal-redirect"
                >
                  <text>Open flow</text>
                </view>
                <text id="home">Home</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/background-modal-redirect',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior
                  trigger="load"
                  action="new"
                  href="http://myapp.com/background-modal-recommendations"
                />
                <behavior
                  trigger="load"
                  action="new"
                  href="http://myapp.com/background-modal-webview"
                  delay="10"
                />
                <behavior trigger="load" action="back" delay="50" />
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/background-modal-recommendations',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="recommendations">Recommendations</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/background-modal-webview',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="webview">Webview</text>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/background-modal-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('open-flow')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-flow'));

    await waitFor(
      () => {
        expect(screen.getByTestId('webview')).toBeOnTheScreen();
        expect(screen.queryByTestId('recommendations')).not.toBeOnTheScreen();
        expect(
          getRootNavigationState(navigationRef).routes.map(
            route => (route.params as { url?: string } | undefined)?.url,
          ),
        ).toEqual([
          'http://myapp.com/background-modal-home',
          'http://myapp.com/background-modal-recommendations',
          'http://myapp.com/background-modal-webview',
        ]);
      },
      { timeout: 2000 },
    );
    expect(getRootNavigationState(navigationRef).index).toBe(2);
  });

  test('keeps an independently opened modal when a background modal closes', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/independent-modal-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route
                id="home"
                href="http://myapp.com/independent-modal-home"
              />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/independent-modal-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior
                  trigger="on-event"
                  event-name="open-independent-modal"
                  action="new"
                  href="http://myapp.com/independent-modal-newer"
                />
                <view
                  id="open-background"
                  action="new"
                  href="http://myapp.com/independent-modal-background"
                >
                  <text>Open background</text>
                </view>
                <text id="home">Home</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/independent-modal-background',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior
                  trigger="on-event"
                  event-name="close-background-modal"
                  action="close"
                />
                <view
                  id="open-independent"
                  action="dispatch-event"
                  event-name="open-independent-modal"
                >
                  <text>Open independent</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/independent-modal-newer',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="independent">Independent modal</text>
                <view
                  id="close-background"
                  action="dispatch-event"
                  event-name="close-background-modal"
                >
                  <text>Close background</text>
                </view>
                <view id="close-independent" action="close">
                  <text>Close independent</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/independent-modal-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('open-background')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-background'));
    await waitFor(() => {
      expect(screen.getByTestId('open-independent')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-independent'));
    await waitFor(() => {
      expect(screen.getByTestId('independent')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('close-background'));

    await waitFor(() => {
      expect(screen.getByTestId('independent')).toBeOnTheScreen();
      expect(screen.queryByTestId('open-independent')).not.toBeOnTheScreen();
      expect(screen.queryByTestId('home')).not.toBeOnTheScreen();
    });
    let rootState = getRootNavigationState(navigationRef);
    expect(
      rootState.routes.map(
        route => (route.params as { url?: string } | undefined)?.url,
      ),
    ).toEqual([
      'http://myapp.com/independent-modal-home',
      'http://myapp.com/independent-modal-newer',
    ]);
    expect(rootState.index).toBe(1);

    await fireEvent.press(screen.getByTestId('close-independent'));
    await waitFor(() => {
      expect(screen.getByTestId('home')).toBeOnTheScreen();
      expect(screen.queryByTestId('independent')).not.toBeOnTheScreen();
    });
    rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['home']);
    expect(rootState.index).toBe(0);
  });

  test('completes delayed work before closing its route', async () => {
    const completed = jest.fn();
    const started = jest.fn();
    const behaviors: HvBehavior[] = [
      {
        action: 'redux',
        callback: element => {
          if (element.getAttribute('phase') === 'begin') {
            started();
          } else {
            completed(element.getAttribute('phase'));
          }
        },
      },
    ];
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/login-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route id="home" href="http://myapp.com/login-home" />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/login-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior
                  trigger="load"
                  action="new"
                  href="http://myapp.com/login-response"
                  once="true"
                />
                <text id="home">Home</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/login-response',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior trigger="load" action="redux" phase="begin" />
                <behavior
                  trigger="on-event"
                  event-name="save-local-auth-token-end"
                  action="redux"
                  phase="complete"
                />
                <behavior
                  trigger="on-event"
                  event-name="save-local-auth-token-end"
                  action="close"
                />
                <behavior
                  trigger="on-event"
                  event-name="save-local-auth-token-end"
                  action="redux"
                  phase="configuration"
                />
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer>
        <Hyperview
          behaviors={behaviors}
          entrypointUrl="http://myapp.com/login-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(started).toHaveBeenCalledTimes(1);
    });
    await act(() => Events.dispatch('save-local-auth-token-end'));

    await waitFor(() => {
      expect(completed).toHaveBeenNthCalledWith(1, 'complete');
      expect(completed).toHaveBeenNthCalledWith(2, 'configuration');
      expect(screen.getByTestId('home')).toBeOnTheScreen();
    });
  });

  test.each(['back', 'close'])(
    'reloads the underlying route while a modal performs %s',
    async action => {
      const mockFetch = fetchFactory([
        [
          'http://myapp.com/event-reload-document',
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <navigator id="root" type="stack">
                <nav-route
                  id="home"
                  href="http://myapp.com/event-reload-home"
                />
              </navigator>
            </doc>
          `,
        ],
        [
          'http://myapp.com/event-reload-home',
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <screen>
                <body>
                  <view
                    id="open-details"
                    action="push"
                    href="http://myapp.com/event-reload-details"
                  >
                    <text>Open details</text>
                  </view>
                  <text id="home">Home</text>
                </body>
              </screen>
            </doc>
          `,
        ],
        [
          'http://myapp.com/event-reload-details',
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <screen>
                <body>
                  <behavior
                    trigger="on-event"
                    event-name="details-updated"
                    action="reload"
                    href="http://myapp.com/event-reload-refreshed"
                    once="true"
                  />
                  <behavior
                    trigger="load"
                    action="new"
                    href="http://myapp.com/event-reload-modal"
                    once="true"
                  />
                  <text id="details">Details</text>
                </body>
              </screen>
            </doc>
          `,
        ],
        [
          'http://myapp.com/event-reload-modal',
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <screen>
                <body>
                  <behavior
                    trigger="load"
                    action="dispatch-event"
                    event-name="details-updated"
                    once="true"
                  />
                  <behavior
                    trigger="load"
                    action="${action}"
                    once="true"
                  />
                  <text id="modal">Modal</text>
                </body>
              </screen>
            </doc>
          `,
        ],
        [
          'http://myapp.com/event-reload-refreshed',
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <screen>
                <body>
                  <text id="refreshed-details">Refreshed details</text>
                </body>
              </screen>
            </doc>
          `,
        ],
      ]);

      const navigationRef = createNavigationContainerRef();

      await render(
        <NavigationContainer ref={navigationRef}>
          <Hyperview
            entrypointUrl="http://myapp.com/event-reload-document"
            fetch={mockFetch}
            formatDate={formatDate}
          />
        </NavigationContainer>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('open-details')).toBeOnTheScreen();
      });
      await fireEvent.press(screen.getByTestId('open-details'));

      await waitFor(() => {
        expect(screen.getByTestId('refreshed-details')).toBeOnTheScreen();
        expect(screen.queryByTestId('modal')).not.toBeOnTheScreen();
        expect(screen.queryByTestId('home')).not.toBeOnTheScreen();
      });
      const rootState = getRootNavigationState(navigationRef);
      expect(rootState.routes.map(route => route.name)).toEqual([
        'home',
        'card',
      ]);
      expect(rootState.index).toBe(1);
    },
  );

  test('retires a welcome modal when navigating into a tab route', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/welcome-tabs-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root-navigator" type="stack">
              <nav-route id="tabs-route">
                <navigator id="tabs-navigator" type="tab" merge="true">
                  <nav-route id="home-route" href="http://myapp.com/welcome-tabs-home" />
                  <nav-route id="messages-route" href="http://myapp.com/welcome-tabs-messages" />
                </navigator>
              </nav-route>
              <nav-route id="welcome" href="http://myapp.com/welcome-tabs-welcome" modal="true" />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/welcome-tabs-welcome',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="welcome">Congrats</text>
                <view action="close" href="#" id="continue">
                  <text>Continue</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/welcome-tabs-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="home">Home</text>
                <view action="navigate" href="#messages-route" id="go-messages">
                  <text>Messages</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/welcome-tabs-messages',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="messages">Messages</text>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/welcome-tabs-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('continue')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('continue'));

    await waitFor(() => {
      expect(screen.getByTestId('home')).toBeOnTheScreen();
    });
    expect(screen.queryByTestId('welcome')).not.toBeOnTheScreen();
    let rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['tabs-route']);
    expect(rootState.index).toBe(0);

    await fireEvent.press(screen.getByTestId('go-messages'));

    await waitFor(() => {
      expect(screen.getByTestId('messages')).toBeOnTheScreen();
    });
    expect(screen.queryByTestId('welcome')).not.toBeOnTheScreen();
    rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['tabs-route']);
    expect(rootState.index).toBe(0);
  });

  test('retargets a tab behind a pushed card without removing the card', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/tab-retarget-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root-navigator" type="stack">
              <nav-route id="tabs-route">
                <navigator id="tabs-navigator" type="tab">
                  <nav-route id="home-route" href="http://myapp.com/tab-retarget-home" />
                  <nav-route id="messages-route" href="http://myapp.com/tab-retarget-messages" />
                </navigator>
              </nav-route>
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/tab-retarget-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior
                  action="navigate"
                  event-name="retarget-messages"
                  href="#messages-route"
                  trigger="on-event"
                />
                <text id="home">Home</text>
                <view
                  action="push"
                  href="http://myapp.com/tab-retarget-card"
                  id="push-card"
                >
                  <text>Push card</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/tab-retarget-card',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="card">Card</text>
                <view
                  action="dispatch-event"
                  event-name="retarget-messages"
                  id="go-messages"
                >
                  <text>Go to messages</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/tab-retarget-messages',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="messages">Messages</text>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/tab-retarget-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('push-card')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('push-card'));
    await waitFor(() => {
      expect(screen.getByTestId('go-messages')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('go-messages'));

    await waitFor(() => {
      const rootState = getRootNavigationState(navigationRef);
      const tabsState = rootState.routes[0].state;
      expect(tabsState?.routes[tabsState.index ?? 0]?.name).toBe(
        'messages-route',
      );
    });
    expect(screen.getByTestId('card')).toBeOnTheScreen();
    let rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual([
      'tabs-route',
      'card',
    ]);
    expect(rootState.index).toBe(1);

    await act(() => navigationRef.goBack());

    await waitFor(() => {
      expect(screen.getByTestId('messages')).toBeOnTheScreen();
      expect(screen.queryByTestId('card')).not.toBeOnTheScreen();
    });
    rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['tabs-route']);
    expect(rootState.index).toBe(0);
  });

  test('keeps the screen under a modal when a pushed child close races an event close', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/leave-flow-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route id="home" href="http://myapp.com/leave-flow-home" />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/leave-flow-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view
                  id="open-details"
                  action="new"
                  href="http://myapp.com/leave-flow-details"
                >
                  <text>Open details</text>
                </view>
                <text id="home">Home</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/leave-flow-details',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="details">Gig details</text>
                <view
                  id="open-options"
                  action="new"
                  href="http://myapp.com/leave-flow-options"
                >
                  <text>Open options</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/leave-flow-options',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior
                  trigger="on-event"
                  event-name="leave-done"
                  action="close"
                />
                <view
                  id="open-form"
                  action="push"
                  href="http://myapp.com/leave-flow-form"
                >
                  <text>Open form</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/leave-flow-form',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <behavior
                  trigger="load"
                  action="dispatch-event"
                  event-name="leave-done"
                  once="true"
                />
                <text id="form">Leave form</text>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/leave-flow-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('open-details')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-details'));
    await waitFor(() => {
      expect(screen.getByTestId('details')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-options'));
    await waitFor(() => {
      expect(screen.getByTestId('open-form')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-form'));

    await waitFor(() => {
      expect(screen.getByTestId('details')).toBeOnTheScreen();
      expect(screen.queryByTestId('home')).not.toBeOnTheScreen();
      expect(screen.queryByTestId('form')).not.toBeOnTheScreen();
    });
    const rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual([
      'home',
      'modal',
    ]);
    expect(rootState.index).toBe(1);
  });

  test('triggers a load behavior once when a route is first shown', async () => {
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/load-once-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route id="home" href="http://myapp.com/load-once-home" />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/load-once-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view id="slot">
                  <behavior
                    action="replace-inner"
                    href="http://myapp.com/load-once-fragment"
                    target="slot"
                    trigger="load"
                  />
                </view>
                <text id="home">Home</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/load-once-fragment',
        `
          <view xmlns="https://hyperview.org/hyperview">
            <text id="fragment">Fragment</text>
          </view>
        `,
      ],
    ]);

    await render(
      <NavigationContainer>
        <Hyperview
          entrypointUrl="http://myapp.com/load-once-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('fragment')).toBeOnTheScreen();
    });

    const fragmentRequests = mockFetch.mock.calls.filter(([url]) =>
      String(url).includes('load-once-fragment'),
    );
    expect(fragmentRequests).toHaveLength(1);
  });

  test('does not re-trigger a load behavior when returning to a route', async () => {
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/load-return-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route id="home" href="http://myapp.com/load-return-home" />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/load-return-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view id="slot">
                  <behavior
                    action="replace-inner"
                    href="http://myapp.com/load-return-fragment"
                    target="slot"
                    trigger="load"
                  />
                </view>
                <view
                  action="push"
                  href="http://myapp.com/load-return-detail"
                  id="open-detail"
                >
                  <text>Open detail</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/load-return-detail',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view action="back" href="#" id="go-back">
                  <text>Go back</text>
                </view>
                <text id="detail">Detail</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/load-return-fragment',
        `
          <view xmlns="https://hyperview.org/hyperview">
            <text id="fragment">Fragment</text>
          </view>
        `,
      ],
    ]);

    const navigationRef = createNavigationContainerRef();

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/load-return-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('open-detail')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-detail'));
    await waitFor(() => {
      expect(screen.getByTestId('detail')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('go-back'));
    await waitFor(() => {
      expect(screen.getByTestId('open-detail')).toBeOnTheScreen();
    });

    const fragmentRequests = mockFetch.mock.calls.filter(([url]) =>
      String(url).includes('load-return-fragment'),
    );
    expect(fragmentRequests).toHaveLength(1);
    const rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['home']);
    expect(rootState.index).toBe(0);
  });

  test('continues repeated close removals through registered back behaviors', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/back-close-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route id="home" href="http://myapp.com/back-close-home" />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/back-close-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view
                  action="new"
                  href="http://myapp.com/back-close-guarded"
                  id="open-guarded"
                >
                  <text>Open guarded screen</text>
                </view>
                <text id="home">Home</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/back-close-guarded',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view id="back-behaviors">
                  <behavior
                    action="hide"
                    target="back-behaviors"
                    trigger="back"
                  />
                  <behavior action="close" trigger="back" />
                  <behavior
                    action="dispatch-event"
                    event-name="payment-success-close"
                    trigger="back"
                  />
                </view>
                <view id="close">
                  <behavior
                    action="dispatch-event"
                    event-name="payment-success-close"
                  />
                  <behavior action="close" />
                  <text>Close</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/back-close-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('open-guarded')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-guarded'));
    await waitFor(() => {
      expect(screen.getByTestId('close')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('close'));

    await waitFor(() => {
      expect(screen.getByTestId('home')).toBeOnTheScreen();
      expect(screen.queryByTestId('close')).not.toBeOnTheScreen();
    });
    let rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['home']);
    expect(rootState.index).toBe(0);

    await fireEvent.press(screen.getByTestId('open-guarded'));
    await waitFor(() => {
      expect(screen.getByTestId('close')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('close'));
    await waitFor(() => {
      expect(screen.getByTestId('home')).toBeOnTheScreen();
      expect(screen.queryByTestId('close')).not.toBeOnTheScreen();
    });
    rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['home']);
    expect(rootState.index).toBe(0);
  });

  test('blocks route removal while a visible back behavior is registered', async () => {
    const guardedUrl = 'http://myapp.com/back-behavior-guarded';
    mockRemoveStackRoute.mockClear();
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/back-behavior-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route id="home" href="http://myapp.com/back-behavior-home" />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/back-behavior-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view
                  action="push"
                  href="http://myapp.com/back-behavior-guarded"
                  id="open-guarded"
                >
                  <text>Open guarded screen</text>
                </view>
                <text id="home">Home</text>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/back-behavior-guarded',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view id="back-behavior">
                  <behavior
                    action="hide"
                    target="back-behavior"
                    trigger="back"
                  />
                  <text>Back behavior</text>
                </view>
                <text id="guarded">Guarded screen</text>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/back-behavior-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('open-guarded')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-guarded'));
    await waitFor(() => {
      expect(screen.getByTestId('guarded')).toBeOnTheScreen();
    });

    let rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['home', 'card']);
    expect(rootState.index).toBe(1);

    await act(() => navigationRef.goBack());

    rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['home', 'card']);
    expect(rootState.index).toBe(1);

    await waitFor(() => {
      expect(screen.getByTestId('guarded')).toBeOnTheScreen();
      expect(screen.queryByTestId('back-behavior')).not.toBeOnTheScreen();
    });
    rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['home', 'card']);
    expect(rootState.index).toBe(1);

    await act(() => navigationRef.goBack());

    await waitFor(() => {
      expect(screen.getByTestId('home')).toBeOnTheScreen();
      expect(screen.queryByTestId('guarded')).not.toBeOnTheScreen();
    });
    rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['home']);
    expect(rootState.index).toBe(0);
    const guardedRemovals = mockRemoveStackRoute.mock.calls.filter(
      ([, routeUrl]) => routeUrl === guardedUrl,
    ).length;
    expect(guardedRemovals).toBe(1);
  });

  test('removes a covering card when navigating to a tab route', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/tab-unwind-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root-navigator" type="stack">
              <nav-route id="tabs-route">
                <navigator id="tabs-navigator" type="tab">
                  <nav-route id="home-route" href="http://myapp.com/tab-unwind-home" />
                  <nav-route id="messages-route" href="http://myapp.com/tab-unwind-messages" />
                </navigator>
              </nav-route>
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/tab-unwind-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="home">Home</text>
                <view
                  action="push"
                  href="http://myapp.com/tab-unwind-card"
                  id="open-card"
                >
                  <text>Open card</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/tab-unwind-card',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="card">Card</text>
                <view action="navigate" href="#messages-route" id="go-messages">
                  <text>Go to messages</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/tab-unwind-messages',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="messages">Messages</text>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/tab-unwind-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('open-card')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-card'));
    await waitFor(() => {
      expect(screen.getByTestId('go-messages')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('go-messages'));

    await waitFor(() => {
      expect(screen.getByTestId('messages')).toBeOnTheScreen();
      expect(screen.queryByTestId('card')).not.toBeOnTheScreen();
    });
    const rootState = getRootNavigationState(navigationRef);
    expect(rootState.routes.map(route => route.name)).toEqual(['tabs-route']);
    expect(rootState.index).toBe(0);
    const tabsState = rootState.routes[0].state;
    expect(tabsState?.routes[tabsState.index ?? 0]?.name).toBe(
      'messages-route',
    );
  });

  test('cleans a guarded background route removed by a multi-pop', async () => {
    const guardedUrl = 'http://myapp.com/background-guarded';
    mockRemoveStackRoute.mockClear();
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/background-guard-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route id="home" href="http://myapp.com/background-guard-home" />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/background-guard-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="home">Home</text>
                <view action="push" href="${guardedUrl}" id="open-guarded">
                  <text>Open guarded route</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        guardedUrl,
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <view id="back-guard">
                  <behavior action="hide" target="back-guard" trigger="back" />
                </view>
                <view
                  action="push"
                  href="http://myapp.com/background-guard-foreground"
                  id="open-foreground"
                >
                  <text>Open foreground route</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        'http://myapp.com/background-guard-foreground',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="foreground">Foreground</text>
                <view action="navigate" href="#home" id="return-home">
                  <text>Return home</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/background-guard-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('open-guarded')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-guarded'));
    await waitFor(() => {
      expect(screen.getByTestId('open-foreground')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-foreground'));
    await waitFor(() => {
      expect(screen.getByTestId('return-home')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('return-home'));

    await waitFor(() => {
      expect(screen.getByTestId('home')).toBeOnTheScreen();
      expect(screen.queryByTestId('foreground')).not.toBeOnTheScreen();
    });
    const guardedRemovals = mockRemoveStackRoute.mock.calls.filter(
      ([, routeUrl]) => routeUrl === guardedUrl,
    ).length;
    expect(guardedRemovals).toBe(1);
  });

  test('cleans a route once when back behaviors hide its guard and close', async () => {
    const guardedUrl = 'http://myapp.com/hide-close-guarded';
    mockRemoveStackRoute.mockClear();
    const navigationRef = createNavigationContainerRef();
    const mockFetch = fetchFactory([
      [
        'http://myapp.com/hide-close-document',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <navigator id="root" type="stack">
              <nav-route id="home" href="http://myapp.com/hide-close-home" />
            </navigator>
          </doc>
        `,
      ],
      [
        'http://myapp.com/hide-close-home',
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="home">Home</text>
                <view action="new" href="${guardedUrl}" id="open-guarded">
                  <text>Open guarded route</text>
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
      [
        guardedUrl,
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text id="guarded">Guarded</text>
                <view id="back-guard">
                  <behavior action="hide" target="back-guard" trigger="back" />
                  <behavior action="close" trigger="back" />
                </view>
              </body>
            </screen>
          </doc>
        `,
      ],
    ]);

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/hide-close-document"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('open-guarded')).toBeOnTheScreen();
    });
    await fireEvent.press(screen.getByTestId('open-guarded'));
    await waitFor(() => {
      expect(screen.getByTestId('guarded')).toBeOnTheScreen();
    });
    await act(() => navigationRef.goBack());

    await waitFor(() => {
      expect(screen.getByTestId('home')).toBeOnTheScreen();
      expect(screen.queryByTestId('guarded')).not.toBeOnTheScreen();
    });
    const guardedRemovals = mockRemoveStackRoute.mock.calls.filter(
      ([, routeUrl]) => routeUrl === guardedUrl,
    ).length;
    expect(guardedRemovals).toBe(1);
  });

  test('reuses an open dynamic modal after reload when navigated again with a non-canonical url', async () => {
    const rawModalUrl = 'https://Foo.myapp.com/modal';
    const canonicalModalUrl = 'https://foo.myapp.com/modal';
    const navigationRef = createNavigationContainerRef<
      Record<string, { url?: string } | undefined>
    >();
    const getRoutes = () => {
      const state = navigationRef.getRootState();
      if (!state) {
        throw new Error('Expected root navigation state');
      }
      return state.routes;
    };
    const mockFetch = jest.fn(
      fetchFactory([
        [
          'https://foo.myapp.com/app',
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <navigator id="root" type="stack">
                <nav-route id="home" href="https://Foo.myapp.com/home" />
              </navigator>
            </doc>
          `,
        ],
        [
          'https://foo.myapp.com/home',
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <screen>
                <body>
                  <text id="home">Home</text>
                </body>
              </screen>
            </doc>
          `,
        ],
        [
          canonicalModalUrl,
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <screen>
                <body>
                  <behavior
                    trigger="on-event"
                    event-name="reload-modal"
                    action="reload"
                    href="#"
                  />
                  <text id="modal-sheet">Modal sheet</text>
                </body>
              </screen>
            </doc>
          `,
        ],
      ]),
    );

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="https://Foo.myapp.com/app"
          fetch={mockFetch}
          formatDate={formatDate}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('home')).toBeOnTheScreen();
    });

    await act(() => {
      navigationRef.navigate('modal', { url: rawModalUrl });
    });

    await waitFor(() => {
      expect(screen.getByTestId('modal-sheet')).toBeOnTheScreen();
    });
    expect(getRoutes()).toHaveLength(2);

    const countModalFetches = () =>
      mockFetch.mock.calls.filter(([u]) => u === canonicalModalUrl).length;
    expect(countModalFetches()).toBe(1);

    await act(() => {
      Events.dispatch('reload-modal');
    });

    await waitFor(() => {
      expect(countModalFetches()).toBe(2);
      expect(
        (getRoutes()[1]?.params as { url?: string } | undefined)?.url,
      ).toBe(canonicalModalUrl);
    });

    await act(() => {
      navigationRef.navigate('modal', { url: rawModalUrl });
    });

    expect(getRoutes()).toHaveLength(2);
    expect(countModalFetches()).toBe(2);
  });

  test('keeps reloaded tab content when returning via custom tab bar navigation.navigate(route)', async () => {
    const navigationRef = createNavigationContainerRef();
    const tab1Url = 'http://myapp.com/bottom-tabbar/tab-1.xml';
    const tab1ReloadedUrl = 'http://myapp.com/bottom-tabbar/tab-1-reloaded.xml';
    const tab2Url = 'http://myapp.com/bottom-tabbar/tab-2.xml';
    const mockFetch = jest.fn(
      fetchFactory([
        [
          'http://myapp.com/bottom-tabbar/index.xml',
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <navigator id="custom-stack" type="stack">
                <nav-route id="custom-bottom-tabs-route">
                  <navigator id="custom-bottom-tabs-navigator" type="tab">
                    <nav-route id="custom-bottom-tabs-tab-1" href="/bottom-tabbar/tab-1.xml" />
                    <nav-route id="custom-bottom-tabs-tab-2" href="/bottom-tabbar/tab-2.xml" />
                  </navigator>
                </nav-route>
              </navigator>
            </doc>
          `,
        ],
        [
          tab1Url,
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <screen>
                <body>
                  <text id="tab-1-initial">This is the content for tab 1.</text>
                  <behavior
                    trigger="on-event"
                    event-name="bottom-tabbar/tab-1/reload"
                    action="reload"
                    href="/bottom-tabbar/tab-1-reloaded.xml"
                  />
                </body>
              </screen>
            </doc>
          `,
        ],
        [
          tab1ReloadedUrl,
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <screen>
                <body>
                  <text id="tab-1-reloaded">This is the content for tab 1 after reload.</text>
                  <behavior
                    trigger="on-event"
                    event-name="bottom-tabbar/tab-1/reload"
                    action="reload"
                    href="/bottom-tabbar/tab-1-reloaded.xml"
                  />
                </body>
              </screen>
            </doc>
          `,
        ],
        [
          tab2Url,
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <screen>
                <body>
                  <text id="tab-2-content">This is the content for tab 2.</text>
                  <view id="reload-tab-1">
                    <behavior
                      action="dispatch-event"
                      event-name="bottom-tabbar/tab-1/reload"
                    />
                    <text>Reload tab 1</text>
                  </view>
                </body>
              </screen>
            </doc>
          `,
        ],
      ]),
    );

    const CustomTabBar = (tabBarProps: {
      navigation: { navigate: (name: string) => void };
    }) => (
      <>
        <Pressable
          onPress={() =>
            tabBarProps.navigation.navigate('custom-bottom-tabs-tab-1')
          }
          testID="custom-tab-1"
        />
        <Pressable
          onPress={() =>
            tabBarProps.navigation.navigate('custom-bottom-tabs-tab-2')
          }
          testID="custom-tab-2"
        />
      </>
    );

    await render(
      <NavigationContainer ref={navigationRef}>
        <Hyperview
          entrypointUrl="http://myapp.com/bottom-tabbar/index.xml"
          fetch={mockFetch}
          formatDate={formatDate}
          navigationComponents={{ BottomTabBar: CustomTabBar }}
        />
      </NavigationContainer>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('tab-1-initial')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByTestId('custom-tab-2'));
    await waitFor(() => {
      expect(screen.getByTestId('reload-tab-1')).toBeOnTheScreen();
    });

    await fireEvent.press(screen.getByTestId('reload-tab-1'));
    await waitFor(() => {
      const rootState = getRootNavigationState(navigationRef);
      const tab1Route = rootState.routes[0]?.state?.routes[0];
      expect((tab1Route?.params as { url?: string } | undefined)?.url).toBe(
        tab1ReloadedUrl,
      );
      expect(
        mockFetch.mock.calls.filter(([u]) => u === tab1ReloadedUrl),
      ).toHaveLength(1);
    });

    await fireEvent.press(screen.getByTestId('custom-tab-1'));
    await waitFor(() => {
      expect(screen.getByTestId('tab-1-reloaded')).toBeOnTheScreen();
    });

    expect(mockFetch.mock.calls.filter(([u]) => u === tab1Url)).toHaveLength(1);
    expect(screen.queryByTestId('tab-1-initial')).not.toBeOnTheScreen();
  });

  const makeApp = (
    entrypointUrl: string,
    fetch: jest.Mock,
    navigationRef: ReturnType<typeof createNavigationContainerRef>,
  ) => (
    <NavigationContainer ref={navigationRef}>
      <Hyperview
        entrypointUrl={entrypointUrl}
        fetch={fetch}
        formatDate={formatDate}
      />
    </NavigationContainer>
  );

  const screenXml = (body: string) =>
    `<doc xmlns="https://hyperview.org/hyperview"><screen><body>${body}</body></screen></doc>`;

  const textScreenXml = (id: string, label: string) =>
    screenXml(`<text id="${id}">${label}</text>`);

  const routeUrl = (route?: { params?: object }) =>
    (route?.params as { url?: string } | undefined)?.url;

  const getTabsState = (
    navigationRef: ReturnType<typeof createNavigationContainerRef>,
  ) => getRootNavigationState(navigationRef).routes[0].state;

  const activeRouteName = (state?: {
    index?: number;
    routes: { name: string }[];
  }) => state?.routes[state.index ?? -1]?.name;

  const countFetches = (mockFetch: jest.Mock, url: string) =>
    mockFetch.mock.calls.filter(([u]) => u === url).length;

  const buildTwoTabRootXml = ({
    barHref,
    barSelected,
    rootBehaviors = '',
    rootMerge = false,
  }: {
    barHref: string;
    barSelected: boolean;
    rootBehaviors?: string;
    rootMerge?: boolean;
  }) => `
    <doc xmlns="https://hyperview.org/hyperview">
      <navigator id="root-navigator" type="stack"${
        rootMerge ? ' merge="true"' : ''
      }>
        ${rootBehaviors}
        <nav-route id="tabs-route">
          <navigator id="tabs-navigator" type="tab" merge="true">
            <nav-route id="foo-route" href="/foo" selected="${!barSelected}" />
            <nav-route id="bar-route" href="${barHref}" selected="${barSelected}" />
          </navigator>
        </nav-route>
      </navigator>
    </doc>
  `;

  const mergeReloadBehaviorXml =
    '<behavior trigger="on-event" event-name="merge-nav" action="reload" href="https://example.com/merge-update" />';

  test('reloads a mounted tab route when a merged navigator updates its href', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = jest.fn(
      fetchFactory([
        [
          'https://example.com/app',
          buildTwoTabRootXml({
            barHref: '/sample?mode=one',
            barSelected: true,
            rootBehaviors: mergeReloadBehaviorXml,
          }),
        ],
        [
          'https://example.com/merge-update',
          buildTwoTabRootXml({
            barHref: '/sample?mode=two',
            barSelected: true,
            rootMerge: true,
          }),
        ],
        [
          'https://example.com/sample?mode=one',
          textScreenXml('mode-one-screen', 'Mode One'),
        ],
        [
          'https://example.com/sample?mode=two',
          textScreenXml('mode-two-screen', 'Mode Two'),
        ],
      ]),
    );

    await render(makeApp('https://example.com/app', mockFetch, navigationRef));

    await waitFor(() => {
      expect(screen.getByTestId('mode-one-screen')).toBeOnTheScreen();
    });

    const beforeTabs = getTabsState(navigationRef);
    const beforeBarRoute = beforeTabs?.routes[1];
    expect(beforeTabs?.index).toBe(1);
    expect(routeUrl(beforeBarRoute)).toBe('/sample?mode=one');

    await act(() => {
      Events.dispatch('merge-nav');
    });

    await waitFor(() => {
      expect(screen.getByTestId('mode-two-screen')).toBeOnTheScreen();
    });

    const afterTabs = getTabsState(navigationRef);
    const afterBarRoute = afterTabs?.routes[1];
    expect(afterTabs?.key).toBe(beforeTabs?.key);
    expect(afterTabs?.index).toBe(1);
    expect(afterTabs?.routes.map(r => r.name)).toEqual([
      'foo-route',
      'bar-route',
    ]);
    expect(afterBarRoute?.key).toBe(beforeBarRoute?.key);
    expect(routeUrl(afterBarRoute)).toBe('/sample?mode=two');
    expect(countFetches(mockFetch, 'https://example.com/sample?mode=one')).toBe(
      1,
    );
    expect(countFetches(mockFetch, 'https://example.com/sample?mode=two')).toBe(
      1,
    );
  });

  test('updates an unvisited lazy tab href before first mount', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = jest.fn(
      fetchFactory([
        [
          'https://example.com/app',
          buildTwoTabRootXml({
            barHref: '/sample?mode=one',
            barSelected: false,
            rootBehaviors: mergeReloadBehaviorXml,
          }),
        ],
        [
          'https://example.com/merge-update',
          buildTwoTabRootXml({
            barHref: '/sample?mode=two',
            barSelected: false,
            rootMerge: true,
          }),
        ],
        [
          'https://example.com/foo',
          screenXml(
            '<text id="foo-screen">Foo</text><view action="navigate" href="#bar-route" id="go-bar"><text>Go to bar</text></view>',
          ),
        ],
        [
          'https://example.com/sample?mode=two',
          textScreenXml('mode-two-screen', 'Mode Two'),
        ],
      ]),
    );

    await render(makeApp('https://example.com/app', mockFetch, navigationRef));

    await waitFor(() => {
      expect(screen.getByTestId('foo-screen')).toBeOnTheScreen();
    });

    const beforeKey = getTabsState(navigationRef)?.routes[1]?.key;

    await act(() => {
      Events.dispatch('merge-nav');
    });

    await waitFor(() => {
      const barRoute = getTabsState(navigationRef)?.routes[1];
      expect(routeUrl(barRoute)).toBe('/sample?mode=two');
      expect(barRoute?.key).toBe(beforeKey);
    });

    await fireEvent.press(screen.getByTestId('go-bar'));

    await waitFor(() => {
      expect(screen.getByTestId('mode-two-screen')).toBeOnTheScreen();
    });

    expect(countFetches(mockFetch, 'https://example.com/sample?mode=one')).toBe(
      0,
    );
    expect(countFetches(mockFetch, 'https://example.com/sample?mode=two')).toBe(
      1,
    );
  });

  test('preserves both selected tab and href change in a single merge', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = jest.fn(
      fetchFactory([
        [
          'https://example.com/app',
          buildTwoTabRootXml({
            barHref: '/sample?mode=one',
            barSelected: false,
            rootBehaviors: mergeReloadBehaviorXml,
          }),
        ],
        [
          'https://example.com/merge-update',
          buildTwoTabRootXml({
            barHref: '/sample?mode=three',
            barSelected: true,
            rootMerge: true,
          }),
        ],
        ['https://example.com/foo', textScreenXml('foo-screen', 'Foo')],
        [
          'https://example.com/sample?mode=three',
          textScreenXml('mode-three-screen', 'Mode Three'),
        ],
      ]),
    );

    await render(makeApp('https://example.com/app', mockFetch, navigationRef));

    await waitFor(() => {
      expect(screen.getByTestId('foo-screen')).toBeOnTheScreen();
    });

    const beforeTabs = getTabsState(navigationRef);
    const beforeBarKey = beforeTabs?.routes[1]?.key;

    await act(() => {
      Events.dispatch('merge-nav');
    });

    await waitFor(() => {
      expect(screen.getByTestId('mode-three-screen')).toBeOnTheScreen();
    });

    const afterTabs = getTabsState(navigationRef);
    expect(afterTabs?.key).toBe(beforeTabs?.key);
    expect(afterTabs?.index).toBe(1);
    expect(afterTabs?.routes[1]?.key).toBe(beforeBarKey);
    expect(routeUrl(afterTabs?.routes[1])).toBe('/sample?mode=three');
    expect(
      countFetches(mockFetch, 'https://example.com/sample?mode=three'),
    ).toBe(1);
  });

  test('preserves a manually selected tab through an unrelated root merge', async () => {
    const navigationRef = createNavigationContainerRef();
    const mockFetch = jest.fn(
      fetchFactory([
        [
          'https://example.com/app',
          buildTwoTabRootXml({
            barHref: '/sample',
            barSelected: false,
            rootBehaviors: mergeReloadBehaviorXml,
          }),
        ],
        [
          'https://example.com/merge-update',
          `
            <doc xmlns="https://hyperview.org/hyperview">
              <navigator id="root-navigator" type="stack" merge="true">
                <nav-route id="modal-route" href="/modal" modal="true" />
              </navigator>
            </doc>
          `,
        ],
        ['https://example.com/foo', textScreenXml('foo-screen', 'Foo')],
        [
          'https://example.com/sample',
          textScreenXml('sample-screen', 'Sample'),
        ],
        ['https://example.com/modal', textScreenXml('modal-screen', 'Modal')],
      ]),
    );

    await render(makeApp('https://example.com/app', mockFetch, navigationRef));

    await waitFor(() => {
      expect(screen.getByTestId('foo-screen')).toBeOnTheScreen();
    });

    await act(() => {
      navigationRef.navigate('bar-route' as never);
    });

    await waitFor(() => {
      expect(screen.getByTestId('sample-screen')).toBeOnTheScreen();
    });

    await act(() => {
      Events.dispatch('merge-nav');
    });

    await waitFor(() => {
      expect(screen.getByTestId('modal-screen')).toBeOnTheScreen();
    });

    expect(activeRouteName(getTabsState(navigationRef))).toBe('bar-route');
  });

  describe('non-merge root href and tab selection reconciliation', () => {
    const buildTabsRootXml = ({
      extraRoutes = '',
      itemsHref = '/items',
      rootBehaviors = '',
      rootMerge = false,
      selected = 'home-route',
    }: {
      extraRoutes?: string;
      itemsHref?: string;
      rootBehaviors?: string;
      rootMerge?: boolean;
      selected?: string;
    } = {}) => `
      <doc xmlns="https://hyperview.org/hyperview">
        <navigator id="root-navigator" type="stack"${
          rootMerge ? ' merge="true"' : ''
        }>
          ${rootBehaviors}
          <nav-route id="tabs-route">
            <navigator id="tabs-navigator" type="tab" merge="true">
              <nav-route id="home-route" href="/home" selected="${
                selected === 'home-route'
              }" />
              <nav-route id="explore-route" href="/explore" selected="${
                selected === 'explore-route'
              }" />
              <nav-route id="items-route" href="${itemsHref}" selected="${
      selected === 'items-route'
    }" />
              <nav-route id="inbox-route" href="/inbox" selected="${
                selected === 'inbox-route'
              }" />
              <nav-route id="settings-route" href="/settings" selected="${
                selected === 'settings-route'
              }" />
            </navigator>
          </nav-route>
          ${extraRoutes}
        </navigator>
      </doc>
    `;

    const initialAppRootXml = buildTabsRootXml();
    const activeItemsDeepLinkRootXml = buildTabsRootXml({
      itemsHref: '/items?view=active',
      selected: 'items-route',
    });
    const alternateModalDeepLinkRootXml = buildTabsRootXml({
      extraRoutes:
        '<nav-route id="modal-route" href="/modal/one" modal="true" />',
      itemsHref: '/items?view=archive',
      selected: 'items-route',
    });
    const inboxReplayRootXml = buildTabsRootXml({
      rootBehaviors:
        '<behavior trigger="load" action="dispatch-event" event-name="inbox-root-loaded" />',
      selected: 'inbox-route',
    });

    const routeDocumentResponses: Record<string, string> = {
      'https://example.com/home': textScreenXml('home-screen', 'Home'),
      'https://example.com/inbox': textScreenXml('inbox-screen', 'Inbox'),
      'https://example.com/items': screenXml(
        '<behavior trigger="on-event" event-name="reload-items-recent" action="reload" href="/items?filter=recent" /><text id="items-screen">Items</text>',
      ),
      'https://example.com/items?filter=recent': textScreenXml(
        'recent-items-screen',
        'Recent',
      ),
      'https://example.com/items?view=active': textScreenXml(
        'active-items-screen',
        'Active',
      ),
      'https://example.com/items?view=archive': textScreenXml(
        'archive-items-screen',
        'Archive',
      ),
      'https://example.com/modal/one': screenXml(
        '<text id="modal-screen">Modal</text><view id="close-modal" action="close"><text>Close</text></view>',
      ),
      'https://example.com/settings': textScreenXml(
        'settings-screen',
        'Settings',
      ),
    };

    const createExactFetch = (responses: Record<string, string>) =>
      jest.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        const body = responses[url];
        return body !== undefined
          ? new Response(body, { status: 200 })
          : new Response(`Not found: ${url}`, { status: 404 });
      });

    const expectedTabOrder = [
      'home-route',
      'explore-route',
      'items-route',
      'inbox-route',
      'settings-route',
    ];

    const getLastSourceDoc = () => {
      const lastResult = mockMergeDocument.mock.results.at(-1);
      if (!lastResult || lastResult.type !== 'return') {
        throw new Error('Expected mergeDocument to have returned a document');
      }
      return lastResult.value as Document;
    };

    beforeEach(() => {
      mockMergeDocument.mockClear();
    });

    test('reloads a mounted tab route when a non-merge root updates its href', async () => {
      const navigationRef = createNavigationContainerRef();
      const mockFetch = createExactFetch({
        ...routeDocumentResponses,
        'https://example.com/app': initialAppRootXml,
        'https://example.com/deep-link/active': activeItemsDeepLinkRootXml,
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(navigationRef.isReady()).toBe(true);
        expect(screen.getByTestId('home-screen')).toBeOnTheScreen();
      });

      await act(() => {
        navigationRef.navigate('items-route' as never);
      });

      await waitFor(() => {
        expect(screen.getByTestId('items-screen')).toBeOnTheScreen();
      });

      const beforeRoot = getRootNavigationState(navigationRef);
      const [beforeTabsRoute] = beforeRoot.routes;
      const beforeTabs = beforeTabsRoute.state;
      const beforeItemsKey = beforeTabs?.routes[2]?.key;
      const defaultFetchCountBefore = countFetches(
        mockFetch,
        'https://example.com/items',
      );

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/active',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('active-items-screen')).toBeOnTheScreen();
      });

      const sourceDoc = getLastSourceDoc();
      const rootNav = NavigatorService.getNavigatorById(
        sourceDoc,
        'root-navigator',
      );
      const tabsNav = NavigatorService.getNavigatorById(
        sourceDoc,
        'tabs-navigator',
      );
      const itemsRouteEl = NavigatorService.getRouteById(
        sourceDoc,
        'items-route',
      );
      expect(rootNav?.getAttribute('merge')).toBeFalsy();
      expect(tabsNav?.getAttribute('merge')).toBe('true');
      expect(itemsRouteEl?.getAttribute('href')).toBe('/items?view=active');
      expect(itemsRouteEl?.getAttribute('selected')).toBe('true');

      const afterRoot = getRootNavigationState(navigationRef);
      const [afterTabsRoute] = afterRoot.routes;
      const afterTabs = afterTabsRoute.state;
      expect(activeRouteName(afterRoot)).toBe('tabs-route');
      expect(afterTabsRoute.key).toBe(beforeTabsRoute.key);
      expect(routeUrl(afterTabsRoute)).toBeUndefined();
      expect(afterTabs?.key).toBe(beforeTabs?.key);
      expect(afterTabs?.routes.map(r => r.name)).toEqual(expectedTabOrder);
      expect(activeRouteName(afterTabs)).toBe('items-route');
      expect(afterTabs?.routes[2]?.key).toBe(beforeItemsKey);
      expect(routeUrl(afterTabs?.routes[2])).toBe('/items?view=active');
      expect(
        countFetches(mockFetch, 'https://example.com/items?view=active'),
      ).toBe(1);
      expect(countFetches(mockFetch, 'https://example.com/items')).toBe(
        defaultFetchCountBefore,
      );
    });

    test('updates an unvisited lazy tab href when a non-merge root selects it', async () => {
      const navigationRef = createNavigationContainerRef();
      const mockFetch = createExactFetch({
        ...routeDocumentResponses,
        'https://example.com/app': initialAppRootXml,
        'https://example.com/deep-link/active': activeItemsDeepLinkRootXml,
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(navigationRef.isReady()).toBe(true);
        expect(screen.getByTestId('home-screen')).toBeOnTheScreen();
      });

      expect(countFetches(mockFetch, 'https://example.com/items')).toBe(0);

      const beforeTabs = getTabsState(navigationRef);
      const beforeItemsKey = beforeTabs?.routes[2]?.key;

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/active',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('active-items-screen')).toBeOnTheScreen();
      });

      const afterTabs = getTabsState(navigationRef);
      expect(afterTabs?.key).toBe(beforeTabs?.key);
      expect(afterTabs?.routes.map(r => r.name)).toEqual(expectedTabOrder);
      expect(activeRouteName(afterTabs)).toBe('items-route');
      expect(afterTabs?.routes[2]?.key).toBe(beforeItemsKey);
      expect(routeUrl(afterTabs?.routes[2])).toBe('/items?view=active');
      expect(countFetches(mockFetch, 'https://example.com/items')).toBe(0);
      expect(
        countFetches(mockFetch, 'https://example.com/items?view=active'),
      ).toBe(1);
    });

    test('opens a stack modal and reveals the updated tab href after dismissal', async () => {
      const navigationRef = createNavigationContainerRef();
      const mockFetch = createExactFetch({
        ...routeDocumentResponses,
        'https://example.com/app': initialAppRootXml,
        'https://example.com/deep-link/modal': alternateModalDeepLinkRootXml,
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(navigationRef.isReady()).toBe(true);
        expect(screen.getByTestId('home-screen')).toBeOnTheScreen();
      });

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/modal',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('modal-screen')).toBeOnTheScreen();
      });

      expect(
        NavigatorService.getRouteById(
          getLastSourceDoc(),
          'items-route',
        )?.getAttribute('href'),
      ).toBe('/items?view=archive');
      const openRoot = getRootNavigationState(navigationRef);
      expect(activeRouteName(openRoot)).toBe('modal-route');
      expect(routeUrl(openRoot.routes[openRoot.index])).toBe('/modal/one');
      expect(countFetches(mockFetch, 'https://example.com/modal/one')).toBe(1);

      await fireEvent.press(screen.getByTestId('close-modal'));

      await waitFor(() => {
        expect(screen.getByTestId('archive-items-screen')).toBeOnTheScreen();
        expect(screen.queryByTestId('modal-screen')).not.toBeOnTheScreen();
      });

      const closedRoot = getRootNavigationState(navigationRef);
      const closedTabs = closedRoot.routes[0].state;
      expect(activeRouteName(closedRoot)).toBe('tabs-route');
      expect(activeRouteName(closedTabs)).toBe('items-route');
      expect(routeUrl(closedTabs?.routes[2])).toBe('/items?view=archive');
      expect(
        countFetches(mockFetch, 'https://example.com/items?view=archive'),
      ).toBe(1);
      expect(countFetches(mockFetch, 'https://example.com/items')).toBe(0);
    });

    test.each([
      [
        'tab href',
        'https://example.com/deep-link/active',
        activeItemsDeepLinkRootXml,
        '/items?view=active',
        'active-items-screen',
        false,
      ],
      [
        'modal + tab href',
        'https://example.com/deep-link/modal',
        alternateModalDeepLinkRootXml,
        '/items?view=archive',
        'archive-items-screen',
        true,
      ],
    ])(
      'converges on direct first document while navigation is unready (%s)',
      async (
        _label,
        entrypoint,
        rootXml,
        expectedHref,
        expectedTestId,
        hasModal,
      ) => {
        const navigationRef = createNavigationContainerRef();
        let readyWhenRootFetched = true;
        const exactFetch = createExactFetch({
          ...routeDocumentResponses,
          [entrypoint]: rootXml,
        });
        const mockFetch = jest.fn(async (input: RequestInfo | URL) => {
          if (String(input) === entrypoint) {
            readyWhenRootFetched = navigationRef.isReady();
          }
          return exactFetch(input);
        });

        await render(makeApp(entrypoint, mockFetch, navigationRef));

        expect(readyWhenRootFetched).toBe(false);

        if (hasModal) {
          await waitFor(() => {
            expect(screen.getByTestId('modal-screen')).toBeOnTheScreen();
          });
          expect(
            NavigatorService.getRouteById(
              getLastSourceDoc(),
              'items-route',
            )?.getAttribute('href'),
          ).toBe(expectedHref);
          await fireEvent.press(screen.getByTestId('close-modal'));
        }

        await waitFor(() => {
          expect(screen.getByTestId(expectedTestId)).toBeOnTheScreen();
        });

        if (!hasModal) {
          expect(
            NavigatorService.getRouteById(
              getLastSourceDoc(),
              'items-route',
            )?.getAttribute('href'),
          ).toBe(expectedHref);
        }
        const tabsState = getTabsState(navigationRef);
        expect(activeRouteName(tabsState)).toBe('items-route');
        expect(routeUrl(tabsState?.routes[2])).toBe(expectedHref);
        expect(
          countFetches(mockFetch, `https://example.com${expectedHref}`),
        ).toBe(1);
        expect(countFetches(mockFetch, 'https://example.com/items')).toBe(0);
      },
    );

    test('replays unchanged selected tab on identical root document after manual tab switch', async () => {
      const navigationRef = createNavigationContainerRef();
      const inboxLoadSpy = jest.fn();
      const events: string[] = [];
      const handleInboxLoaded = (eventName: string) => {
        if (eventName === 'inbox-root-loaded') {
          inboxLoadSpy();
          events.push('Inbox root loaded');
        }
      };
      Events.subscribe(handleInboxLoaded);

      try {
        const mockFetch = createExactFetch({
          ...routeDocumentResponses,
          'https://example.com/app': initialAppRootXml,
          'https://example.com/deep-link/inbox?ts=1': inboxReplayRootXml,
          'https://example.com/deep-link/inbox?ts=2': inboxReplayRootXml,
        });

        const view = await render(
          makeApp('https://example.com/app', mockFetch, navigationRef),
        );

        await waitFor(() => {
          expect(screen.getByTestId('home-screen')).toBeOnTheScreen();
        });

        await view.rerender(
          makeApp(
            'https://example.com/deep-link/inbox?ts=1',
            mockFetch,
            navigationRef,
          ),
        );

        await waitFor(() => {
          expect(inboxLoadSpy).toHaveBeenCalledTimes(1);
          expect(screen.getByTestId('inbox-screen')).toBeOnTheScreen();
        });
        expect(events).toEqual(['Inbox root loaded']);

        const firstTabs = getTabsState(navigationRef);
        const firstTabKey = firstTabs?.key;
        const firstRouteKeys = firstTabs?.routes.map(r => r.key);
        expect(activeRouteName(firstTabs)).toBe('inbox-route');
        expect(routeUrl(firstTabs?.routes[3])).toBe('/inbox');

        await act(() => {
          navigationRef.navigate('settings-route' as never);
        });

        await waitFor(() => {
          expect(screen.getByTestId('settings-screen')).toBeOnTheScreen();
        });

        const inboxFetchBaseline = countFetches(
          mockFetch,
          'https://example.com/inbox',
        );
        const dispatchSpy = jest.spyOn(navigationRef, 'dispatch');

        await view.rerender(
          makeApp(
            'https://example.com/deep-link/inbox?ts=2',
            mockFetch,
            navigationRef,
          ),
        );

        await waitFor(() => {
          expect(inboxLoadSpy).toHaveBeenCalledTimes(2);
          expect(activeRouteName(getTabsState(navigationRef))).toBe(
            'inbox-route',
          );
        });

        expect(events).toEqual(['Inbox root loaded', 'Inbox root loaded']);
        expect(screen.getByTestId('inbox-screen')).toBeOnTheScreen();

        const sourceDoc = getLastSourceDoc();
        const rootNav = NavigatorService.getNavigatorById(
          sourceDoc,
          'root-navigator',
        );
        const tabsNav = NavigatorService.getNavigatorById(
          sourceDoc,
          'tabs-navigator',
        );
        const inboxRouteEl = NavigatorService.getRouteById(
          sourceDoc,
          'inbox-route',
        );
        expect(rootNav?.getAttribute('merge')).toBeFalsy();
        expect(tabsNav?.getAttribute('merge')).toBe('true');
        expect(inboxRouteEl?.getAttribute('selected')).toBe('true');
        expect(inboxRouteEl?.getAttribute('href')).toBe('/inbox');

        const secondTabs = getTabsState(navigationRef);
        expect(secondTabs?.key).toBe(firstTabKey);
        expect(secondTabs?.routes.map(r => r.name)).toEqual(expectedTabOrder);
        expect(secondTabs?.routes.map(r => r.key)).toEqual(firstRouteKeys);
        expect(routeUrl(secondTabs?.routes[3])).toBe('/inbox');
        expect(countFetches(mockFetch, 'https://example.com/inbox')).toBe(
          inboxFetchBaseline,
        );
        expect(
          dispatchSpy.mock.calls.filter(
            ([action]) =>
              typeof action === 'object' &&
              action !== null &&
              'type' in action &&
              action.type === 'SET_PARAMS',
          ),
        ).toHaveLength(0);
        dispatchSpy.mockRestore();
      } finally {
        Events.unsubscribe(handleInboxLoaded);
      }
    });

    test('treats equivalent relative and absolute URLs as a no-op', async () => {
      const navigationRef = createNavigationContainerRef();
      const mockFetch = createExactFetch({
        ...routeDocumentResponses,
        'https://example.com/app': buildTabsRootXml({
          itemsHref: 'https://example.com/items?view=active',
          selected: 'items-route',
        }),
        'https://example.com/deep-link/active': activeItemsDeepLinkRootXml,
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(screen.getByTestId('active-items-screen')).toBeOnTheScreen();
      });

      const beforeItemsKey = getTabsState(navigationRef)?.routes[2]?.key;

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/active',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(
          countFetches(mockFetch, 'https://example.com/deep-link/active'),
        ).toBe(1);
      });

      const afterTabs = getTabsState(navigationRef);
      expect(afterTabs?.routes[2]?.key).toBe(beforeItemsKey);
      expect(routeUrl(afterTabs?.routes[2])).toBe(
        'https://example.com/items?view=active',
      );
      expect(
        countFetches(mockFetch, 'https://example.com/items?view=active'),
      ).toBe(1);
    });

    test('does not bounce back navigation-driven URL changes on unchanged declarative rerender', async () => {
      const navigationRef = createNavigationContainerRef();
      const mockFetch = createExactFetch({
        ...routeDocumentResponses,
        'https://example.com/app': initialAppRootXml,
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(screen.getByTestId('home-screen')).toBeOnTheScreen();
      });

      await act(() => {
        navigationRef.navigate('items-route' as never);
      });

      await waitFor(() => {
        expect(screen.getByTestId('items-screen')).toBeOnTheScreen();
      });

      await act(() => {
        Events.dispatch('reload-items-recent');
      });

      await waitFor(() => {
        expect(screen.getByTestId('recent-items-screen')).toBeOnTheScreen();
      });

      await view.rerender(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      expect(routeUrl(getTabsState(navigationRef)?.routes[2])).toBe(
        'https://example.com/items?filter=recent',
      );
      expect(
        countFetches(mockFetch, 'https://example.com/items?filter=recent'),
      ).toBe(1);
      expect(countFetches(mockFetch, 'https://example.com/items')).toBe(1);
    });

    test('also updates href and selection when incoming root navigator has merge="true"', async () => {
      const navigationRef = createNavigationContainerRef();
      const mockFetch = createExactFetch({
        ...routeDocumentResponses,
        'https://example.com/app': initialAppRootXml,
        'https://example.com/deep-link/merge-active': buildTabsRootXml({
          itemsHref: '/items?view=active',
          rootMerge: true,
          selected: 'items-route',
        }),
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(screen.getByTestId('home-screen')).toBeOnTheScreen();
      });

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/merge-active',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('active-items-screen')).toBeOnTheScreen();
      });

      expect(
        NavigatorService.getRouteById(
          getLastSourceDoc(),
          'items-route',
        )?.getAttribute('href'),
      ).toBe('/items?view=active');
      const tabsState = getTabsState(navigationRef);
      expect(activeRouteName(tabsState)).toBe('items-route');
      expect(routeUrl(tabsState?.routes[2])).toBe('/items?view=active');
      expect(countFetches(mockFetch, 'https://example.com/items')).toBe(0);
      expect(
        countFetches(mockFetch, 'https://example.com/items?view=active'),
      ).toBe(1);
    });

    test('scopes tab href updates to direct child routes with hrefs and ignores nested parent navigators', async () => {
      const navigationRef = createNavigationContainerRef();
      const buildNestedTabsRoot = (
        itemsHref: string,
        nestedHref: string,
        parentHrefAttr = '',
      ) => `
        <doc xmlns="https://hyperview.org/hyperview">
          <navigator id="root-navigator" type="stack">
            <nav-route id="tabs-route">
              <navigator id="tabs-navigator" type="tab" merge="true">
                <nav-route id="nested-tab"${parentHrefAttr} selected="true">
                  <navigator id="nested-stack" type="stack">
                    <nav-route id="items-route" href="${nestedHref}" />
                  </navigator>
                </nav-route>
                <nav-route id="items-route" href="${itemsHref}" />
              </navigator>
            </nav-route>
          </navigator>
        </doc>
      `;

      const mockFetch = createExactFetch({
        ...routeDocumentResponses,
        'https://example.com/app': buildNestedTabsRoot(
          '/items',
          '/nested/initial',
        ),
        'https://example.com/deep-link/scoped': buildNestedTabsRoot(
          '/items?view=active',
          '/nested/updated',
          ' href="/should-be-ignored-parent"',
        ),
        'https://example.com/nested/initial': screenXml(
          '<view id="nested-initial-screen"><text>Nested Initial</text></view>',
        ),
        'https://example.com/nested/updated': screenXml(
          '<view id="nested-updated-screen"><text>Nested Updated</text></view>',
        ),
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(screen.getByTestId('nested-initial-screen')).toBeOnTheScreen();
      });

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/scoped',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(routeUrl(getTabsState(navigationRef)?.routes[1])).toBe(
          '/items?view=active',
        );
      });

      expect(routeUrl(getTabsState(navigationRef)?.routes[0])).toBeUndefined();
      expect(
        countFetches(mockFetch, 'https://example.com/should-be-ignored-parent'),
      ).toBe(0);
    });

    test('switches tab on async deep link without duplicate fetch from element-backed HvDoc', async () => {
      const navigationRef = createNavigationContainerRef();
      const inboxLoadSpy = jest.fn();
      const handleInboxLoaded = (eventName: string) => {
        if (eventName === 'inbox-root-loaded') {
          inboxLoadSpy();
        }
      };
      Events.subscribe(handleInboxLoaded);

      try {
        const pendingResolvers: Array<() => void> = [];
        const flushPending = async () => {
          while (pendingResolvers.length > 0) {
            const next = pendingResolvers.shift();
            // eslint-disable-next-line no-await-in-loop
            await act(async () => {
              next?.();
              await Promise.resolve();
            });
          }
        };
        const baseFetch = createExactFetch({
          ...routeDocumentResponses,
          'https://example.com/app': initialAppRootXml,
          'https://example.com/deep-link/inbox?ts=1': inboxReplayRootXml,
          'https://example.com/deep-link/inbox?ts=2': inboxReplayRootXml,
        });
        const asyncFetch = jest.fn((input: RequestInfo | URL) => {
          const url = String(input);
          if (url.startsWith('https://example.com/deep-link/inbox')) {
            return new Promise<Response>(resolve => {
              pendingResolvers.push(() => {
                baseFetch(input).then(resolve);
              });
            });
          }
          return baseFetch(input);
        });

        const view = await render(
          makeApp('https://example.com/app', asyncFetch, navigationRef),
        );

        await waitFor(() => {
          expect(screen.getByTestId('home-screen')).toBeOnTheScreen();
        });

        await view.rerender(
          makeApp(
            'https://example.com/deep-link/inbox?ts=1',
            asyncFetch,
            navigationRef,
          ),
        );
        await flushPending();

        await waitFor(() => {
          expect(inboxLoadSpy).toHaveBeenCalledTimes(1);
          expect(screen.getByTestId('inbox-screen')).toBeOnTheScreen();
        });
        expect(
          countFetches(asyncFetch, 'https://example.com/deep-link/inbox?ts=1'),
        ).toBe(1);
        expect(activeRouteName(getTabsState(navigationRef))).toBe(
          'inbox-route',
        );

        await act(() => {
          navigationRef.navigate('settings-route' as never);
        });

        await waitFor(() => {
          expect(screen.getByTestId('settings-screen')).toBeOnTheScreen();
        });

        await view.rerender(
          makeApp(
            'https://example.com/deep-link/inbox?ts=2',
            asyncFetch,
            navigationRef,
          ),
        );
        await flushPending();

        await waitFor(() => {
          expect(inboxLoadSpy).toHaveBeenCalledTimes(2);
          expect(activeRouteName(getTabsState(navigationRef))).toBe(
            'inbox-route',
          );
        });
        expect(
          countFetches(asyncFetch, 'https://example.com/deep-link/inbox?ts=2'),
        ).toBe(1);
      } finally {
        Events.unsubscribe(handleInboxLoaded);
      }
    });

    test('overrides an in-tab reload when a deep link provides the authoritative default href', async () => {
      const navigationRef = createNavigationContainerRef();
      const mockFetch = createExactFetch({
        ...routeDocumentResponses,
        'https://example.com/app': initialAppRootXml,
        'https://example.com/deep-link/default-items': buildTabsRootXml({
          selected: 'items-route',
        }),
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(screen.getByTestId('home-screen')).toBeOnTheScreen();
      });

      await act(() => {
        navigationRef.navigate('items-route' as never);
      });

      await waitFor(() => {
        expect(screen.getByTestId('items-screen')).toBeOnTheScreen();
      });

      await act(() => {
        Events.dispatch('reload-items-recent');
      });

      await waitFor(() => {
        expect(screen.getByTestId('recent-items-screen')).toBeOnTheScreen();
      });
      expect(
        countFetches(mockFetch, 'https://example.com/items?filter=recent'),
      ).toBe(1);

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/default-items',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('items-screen')).toBeOnTheScreen();
      });

      expect(routeUrl(getTabsState(navigationRef)?.routes[2])).toBe('/items');
      expect(countFetches(mockFetch, 'https://example.com/items')).toBe(2);
    });

    test('updates an already-mounted stack route with an href under the same route id', async () => {
      const navigationRef = createNavigationContainerRef();
      const buildStackRoot = (href: string) =>
        `<doc xmlns="https://hyperview.org/hyperview"><navigator id="root-navigator" type="stack"><nav-route id="step-route" href="${href}" /></navigator></doc>`;

      const mockFetch = createExactFetch({
        'https://example.com/app': buildStackRoot('/step?value=a'),
        'https://example.com/deep-link/step-b': buildStackRoot('/step?value=b'),
        'https://example.com/step?value=a': textScreenXml(
          'step-a-screen',
          'Step A',
        ),
        'https://example.com/step?value=b': textScreenXml(
          'step-b-screen',
          'Step B',
        ),
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(screen.getByTestId('step-a-screen')).toBeOnTheScreen();
      });

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/step-b',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('step-b-screen')).toBeOnTheScreen();
      });

      const afterRoot = getRootNavigationState(navigationRef);
      expect(afterRoot.routes).toHaveLength(1);
      expect(afterRoot.routes[0]?.name).toBe('step-route');
      expect(routeUrl(afterRoot.routes[0])).toBe('/step?value=b');
      expect(countFetches(mockFetch, 'https://example.com/step?value=a')).toBe(
        1,
      );
      expect(countFetches(mockFetch, 'https://example.com/step?value=b')).toBe(
        1,
      );
    });

    test('updates an open stack modal href under the same route id', async () => {
      const navigationRef = createNavigationContainerRef();
      const mockFetch = createExactFetch({
        ...routeDocumentResponses,
        'https://example.com/app': initialAppRootXml,
        'https://example.com/deep-link/modal-a': buildTabsRootXml({
          extraRoutes:
            '<nav-route id="modal-route" href="/modal/a" modal="true" />',
          itemsHref: '/items?view=archive',
          selected: 'items-route',
        }),
        'https://example.com/deep-link/modal-b': buildTabsRootXml({
          extraRoutes:
            '<nav-route id="modal-route" href="/modal/b" modal="true" />',
          itemsHref: '/items?view=active',
          selected: 'items-route',
        }),
        'https://example.com/modal/a': textScreenXml(
          'modal-a-screen',
          'Modal A',
        ),
        'https://example.com/modal/b': screenXml(
          '<text id="modal-b-screen">Modal B</text><view action="close" id="close-modal-b"><text>Close</text></view>',
        ),
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(screen.getByTestId('home-screen')).toBeOnTheScreen();
      });

      const beforeTabsKey = getTabsState(navigationRef)?.key;

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/modal-a',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('modal-a-screen')).toBeOnTheScreen();
      });

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/modal-b',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(
          countFetches(mockFetch, 'https://example.com/deep-link/modal-b'),
        ).toBe(1);
        expect(routeUrl(getRootNavigationState(navigationRef).routes[1])).toBe(
          '/modal/b',
        );
      });

      await waitFor(() => {
        expect(screen.getByTestId('modal-b-screen')).toBeOnTheScreen();
      });

      const openRoot = getRootNavigationState(navigationRef);
      expect(openRoot.routes.map(route => route.name)).toEqual([
        'tabs-route',
        'modal-route',
      ]);
      expect(openRoot.routes[0]?.state?.key).toBe(beforeTabsKey);
      expect(routeUrl(openRoot.routes[1])).toBe('/modal/b');

      await fireEvent.press(screen.getByTestId('close-modal-b'));

      await waitFor(() => {
        expect(screen.getByTestId('active-items-screen')).toBeOnTheScreen();
      });
    });

    test('overrides an in-stack reload when an incoming link provides the declarative href', async () => {
      const navigationRef = createNavigationContainerRef();
      const stackRootXml =
        '<doc xmlns="https://hyperview.org/hyperview"><navigator id="root-navigator" type="stack"><nav-route id="step-route" href="/step?value=a" /></navigator></doc>';

      const mockFetch = createExactFetch({
        'https://example.com/app': stackRootXml,
        'https://example.com/deep-link/step-a': stackRootXml,
        'https://example.com/step?value=a': screenXml(
          '<behavior trigger="on-event" event-name="reload-step-b" action="reload" href="/step?value=b" /><text id="step-a-screen">Step A</text>',
        ),
        'https://example.com/step?value=b': textScreenXml(
          'step-b-screen',
          'Step B',
        ),
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(screen.getByTestId('step-a-screen')).toBeOnTheScreen();
      });

      await act(() => {
        Events.dispatch('reload-step-b');
      });

      await waitFor(() => {
        expect(screen.getByTestId('step-b-screen')).toBeOnTheScreen();
      });
      expect(countFetches(mockFetch, 'https://example.com/step?value=b')).toBe(
        1,
      );

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/step-a',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('step-a-screen')).toBeOnTheScreen();
      });

      expect(routeUrl(getRootNavigationState(navigationRef).routes[0])).toBe(
        '/step?value=a',
      );
      expect(countFetches(mockFetch, 'https://example.com/step?value=a')).toBe(
        2,
      );
      expect(countFetches(mockFetch, 'https://example.com/step?value=b')).toBe(
        1,
      );
    });

    test('keeps a non-modal route and following modal stable over an unchanged tab href', async () => {
      const navigationRef = createNavigationContainerRef();
      const deepLinkRootXml = buildTabsRootXml({
        extraRoutes: `
          <nav-route id="details-route" href="/details" />
          <nav-route id="detail-modal-route" href="/detail" modal="true" />
        `,
        selected: 'settings-route',
      });
      const mockFetch = createExactFetch({
        ...routeDocumentResponses,
        'https://example.com/app': initialAppRootXml,
        'https://example.com/deep-link/detail?delivery=1': deepLinkRootXml,
        'https://example.com/deep-link/detail?delivery=2': deepLinkRootXml,
        'https://example.com/detail': screenXml(
          '<text id="detail-modal-screen">Detail</text><view id="close-detail-modal" action="close"><text>Close</text></view>',
        ),
        'https://example.com/details': textScreenXml(
          'details-screen',
          'Details',
        ),
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(screen.getByTestId('home-screen')).toBeOnTheScreen();
      });

      const beforeTabs = getTabsState(navigationRef);
      const beforeTabKeys = beforeTabs?.routes.map(route => route.key);

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/detail?delivery=1',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('detail-modal-screen')).toBeOnTheScreen();
      });

      const beforeReplayRoot = getRootNavigationState(navigationRef);
      const beforeRootRouteKeys = beforeReplayRoot.routes.map(
        route => route.key,
      );
      const beforeModalState = beforeReplayRoot.routes[2]?.state;

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/detail?delivery=2',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(
          countFetches(
            mockFetch,
            'https://example.com/deep-link/detail?delivery=2',
          ),
        ).toBeGreaterThan(0);
      });

      expect(countFetches(mockFetch, 'https://example.com/details')).toBe(1);
      expect(countFetches(mockFetch, 'https://example.com/detail')).toBe(1);
      expect(screen.getByTestId('detail-modal-screen')).toBeOnTheScreen();
      const afterReplayRoot = getRootNavigationState(navigationRef);
      expect(afterReplayRoot.routes.map(route => route.name)).toEqual([
        'tabs-route',
        'details-route',
        'detail-modal-route',
      ]);
      expect(afterReplayRoot.routes.map(route => route.key)).toEqual(
        beforeRootRouteKeys,
      );
      expect(afterReplayRoot.routes[2]?.state?.key).toBe(beforeModalState?.key);
      expect(
        afterReplayRoot.routes[2]?.state?.routes.map(route => route.key),
      ).toEqual(beforeModalState?.routes.map(route => route.key));
      expect(getTabsState(navigationRef)?.key).toBe(beforeTabs?.key);
      expect(
        getTabsState(navigationRef)?.routes.map(route => route.key),
      ).toEqual(beforeTabKeys);

      await fireEvent.press(screen.getByTestId('close-detail-modal'));

      await waitFor(() => {
        expect(screen.getByTestId('details-screen')).toBeOnTheScreen();
      });

      expect(countFetches(mockFetch, 'https://example.com/details')).toBe(1);
      expect(countFetches(mockFetch, 'https://example.com/settings')).toBe(1);
    });

    test('keeps a modal form mounted over a selected tab with an unchanged href', async () => {
      const navigationRef = createNavigationContainerRef();
      const deepLinkRootXml = buildTabsRootXml({
        extraRoutes:
          '<nav-route id="form-modal-route" href="/form" modal="true" />',
        selected: 'settings-route',
      });
      const mockFetch = createExactFetch({
        ...routeDocumentResponses,
        'https://example.com/app': initialAppRootXml,
        'https://example.com/deep-link/form?delivery=1': deepLinkRootXml,
        'https://example.com/deep-link/form?delivery=2': deepLinkRootXml,
        'https://example.com/form': screenXml(
          '<text id="form-screen">Form</text><view id="close-form" action="close"><text>Close</text></view>',
        ),
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(screen.getByTestId('home-screen')).toBeOnTheScreen();
      });

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/form?delivery=1',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(screen.getByTestId('form-screen')).toBeOnTheScreen();
      });

      const beforeReplayRoot = getRootNavigationState(navigationRef);
      const beforeRootRouteKeys = beforeReplayRoot.routes.map(
        route => route.key,
      );
      const beforeModalState = beforeReplayRoot.routes[1]?.state;
      const beforeTabs = getTabsState(navigationRef);

      await view.rerender(
        makeApp(
          'https://example.com/deep-link/form?delivery=2',
          mockFetch,
          navigationRef,
        ),
      );

      await waitFor(() => {
        expect(
          countFetches(
            mockFetch,
            'https://example.com/deep-link/form?delivery=2',
          ),
        ).toBeGreaterThan(0);
      });

      expect(screen.getByTestId('form-screen')).toBeOnTheScreen();
      expect(countFetches(mockFetch, 'https://example.com/form')).toBe(1);
      expect(countFetches(mockFetch, 'https://example.com/settings')).toBe(1);
      const afterReplayRoot = getRootNavigationState(navigationRef);
      expect(afterReplayRoot.routes.map(route => route.name)).toEqual([
        'tabs-route',
        'form-modal-route',
      ]);
      expect(afterReplayRoot.routes.map(route => route.key)).toEqual(
        beforeRootRouteKeys,
      );
      expect(afterReplayRoot.routes[1]?.state?.key).toBe(beforeModalState?.key);
      expect(
        afterReplayRoot.routes[1]?.state?.routes.map(route => route.key),
      ).toEqual(beforeModalState?.routes.map(route => route.key));
      expect(getTabsState(navigationRef)?.key).toBe(beforeTabs?.key);
      expect(
        getTabsState(navigationRef)?.routes.map(route => route.key),
      ).toEqual(beforeTabs?.routes.map(route => route.key));

      await fireEvent.press(screen.getByTestId('close-form'));

      await waitFor(() => {
        expect(screen.getByTestId('settings-screen')).toBeOnTheScreen();
      });
    });

    test('renders a nested modal stack and returns to its preceding route', async () => {
      const navigationRef = createNavigationContainerRef();
      const deepLinkRootXml = buildTabsRootXml({
        extraRoutes: `
          <nav-route id="flow-parent-route" href="/flow/parent" />
          <nav-route id="flow-modal-route" modal="true">
            <navigator id="flow-modal-navigator" type="stack">
              <nav-route id="flow-start-route" href="/flow/start" />
              <nav-route id="flow-next-route" href="/flow/next" />
            </navigator>
          </nav-route>
        `,
        selected: 'home-route',
      });
      const mockFetch = createExactFetch({
        ...routeDocumentResponses,
        'https://example.com/app': initialAppRootXml,
        'https://example.com/deep-link/flow': deepLinkRootXml,
        'https://example.com/flow/next': screenXml(
          '<text id="flow-next-screen">Next</text><view id="back-from-next" action="back"><text>Back</text></view>',
        ),
        'https://example.com/flow/parent': textScreenXml(
          'flow-parent-screen',
          'Parent',
        ),
        'https://example.com/flow/start': textScreenXml(
          'flow-start-screen',
          'Start',
        ),
      });

      const view = await render(
        makeApp('https://example.com/app', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(screen.getByTestId('home-screen')).toBeOnTheScreen();
      });

      await view.rerender(
        makeApp('https://example.com/deep-link/flow', mockFetch, navigationRef),
      );

      await waitFor(() => {
        expect(screen.getByTestId('flow-next-screen')).toBeOnTheScreen();
      });

      const openRoot = getRootNavigationState(navigationRef);
      const openModalState = openRoot.routes[2]?.state;
      expect(openRoot.routes.map(route => route.name)).toEqual([
        'tabs-route',
        'flow-parent-route',
        'flow-modal-route',
      ]);
      expect(activeRouteName(openRoot)).toBe('flow-modal-route');
      expect(openModalState?.routes.map(route => route.name)).toEqual([
        'flow-start-route',
        'flow-next-route',
      ]);
      expect(activeRouteName(openModalState)).toBe('flow-next-route');
      expect(
        countFetches(mockFetch, 'https://example.com/deep-link/flow'),
      ).toBe(1);
      expect(countFetches(mockFetch, 'https://example.com/flow/start')).toBe(1);
      expect(countFetches(mockFetch, 'https://example.com/flow/next')).toBe(1);

      await fireEvent.press(screen.getByTestId('back-from-next'));

      await waitFor(() => {
        expect(screen.getByTestId('flow-start-screen')).toBeOnTheScreen();
      });

      const returnedRoot = getRootNavigationState(navigationRef);
      expect(activeRouteName(returnedRoot)).toBe('flow-modal-route');
      expect(activeRouteName(returnedRoot.routes[2]?.state)).toBe(
        'flow-start-route',
      );
      expect(countFetches(mockFetch, 'https://example.com/flow/start')).toBe(1);
      expect(countFetches(mockFetch, 'https://example.com/flow/next')).toBe(1);
    });
  });
});
