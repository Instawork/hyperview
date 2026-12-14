import { act, render, screen, waitFor } from '@testing-library/react-native';
import type { HvBehavior } from 'hyperview/src/types';
import Hyperview from 'hyperview/src/hyperview';
import { NavigationContainer } from '@react-navigation/native';
import React from 'react';

const FIRST_URL = 'http://example.test/first';
const SECOND_URL = 'http://example.test/second';

const screenDoc = (id: string) => `
  <doc xmlns="https://hyperview.org/hyperview">
    <screen>
      <body>
        <behavior trigger="load" action="record-load" source="${id}" />
        <text id="${id}">${id}</text>
      </body>
    </screen>
  </doc>
`;

type Settle = {
  reject: (error: Error) => void;
  resolve: (body: string) => void;
};

/**
 * Fetch mock whose responses are released manually, in any order.
 */
const createDeferredFetch = () => {
  const pending = new Map<string, Settle[]>();
  const fetch = jest.fn(
    (input: RequestInfo | URL) =>
      new Promise<Response>((resolve, reject) => {
        const url = input.toString();
        const queue = pending.get(url) ?? [];
        queue.push({
          reject,
          resolve: body => resolve(new Response(body, { status: 200 })),
        });
        pending.set(url, queue);
      }),
  );
  const next = (url: string): Settle => {
    const settle = pending.get(url)?.shift();
    if (!settle) {
      throw new Error(`No pending request for ${url}`);
    }
    return settle;
  };
  const flush = () =>
    act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0));
    });
  return {
    callsTo: (url: string) =>
      fetch.mock.calls.filter(([input]) => input.toString() === url).length,
    fetch,
    reject: async (url: string, error: Error) => {
      const settle = next(url);
      await act(async () => settle.reject(error));
      await flush();
    },
    resolve: async (url: string, body: string) => {
      const settle = next(url);
      await act(async () => settle.resolve(body));
      await flush();
    },
  };
};

describe('HvDoc', () => {
  const formatDate = jest.fn();
  let deferred: ReturnType<typeof createDeferredFetch>;
  let loadedDocs: Array<string | null>;
  let behaviors: HvBehavior[];
  let onError: jest.Mock;

  const renderDoc = (entrypointUrl: string) => (
    <NavigationContainer>
      <Hyperview
        behaviors={behaviors}
        entrypointUrl={entrypointUrl}
        fetch={deferred.fetch}
        formatDate={formatDate}
        onError={onError}
      />
    </NavigationContainer>
  );

  beforeEach(() => {
    deferred = createDeferredFetch();
    loadedDocs = [];
    onError = jest.fn();
    behaviors = [
      {
        action: 'record-load',
        callback: element => {
          loadedDocs.push(element.getAttribute('source'));
        },
      },
    ];
  });

  describe('when the url changes while a load is in flight', () => {
    it('drops the stale response when it resolves first', async () => {
      const view = await render(renderDoc(FIRST_URL));
      expect(deferred.callsTo(FIRST_URL)).toBe(1);

      await view.rerender(renderDoc(SECOND_URL));
      expect(deferred.callsTo(SECOND_URL)).toBe(1);

      await deferred.resolve(FIRST_URL, screenDoc('first'));
      expect(screen.queryByTestId('first')).not.toBeOnTheScreen();
      expect(deferred.callsTo(SECOND_URL)).toBe(1);

      await deferred.resolve(SECOND_URL, screenDoc('second'));
      await waitFor(() => {
        expect(screen.getByTestId('second')).toBeOnTheScreen();
      });

      expect(deferred.callsTo(FIRST_URL)).toBe(1);
      expect(deferred.callsTo(SECOND_URL)).toBe(1);
      expect(screen.queryByTestId('first')).not.toBeOnTheScreen();
      expect(loadedDocs).toEqual(['second']);
    });

    it('drops the stale response when it resolves last', async () => {
      const view = await render(renderDoc(FIRST_URL));
      await view.rerender(renderDoc(SECOND_URL));

      await deferred.resolve(SECOND_URL, screenDoc('second'));
      await waitFor(() => {
        expect(screen.getByTestId('second')).toBeOnTheScreen();
      });

      await deferred.resolve(FIRST_URL, screenDoc('first'));

      expect(screen.getByTestId('second')).toBeOnTheScreen();
      expect(screen.queryByTestId('first')).not.toBeOnTheScreen();
      expect(deferred.callsTo(FIRST_URL)).toBe(1);
      expect(deferred.callsTo(SECOND_URL)).toBe(1);
      expect(loadedDocs).toEqual(['second']);
    });

    it('ignores a failure from the stale request', async () => {
      const view = await render(renderDoc(FIRST_URL));
      await view.rerender(renderDoc(SECOND_URL));

      await deferred.reject(FIRST_URL, new Error('Network failure'));
      expect(onError).not.toHaveBeenCalled();
      expect(deferred.callsTo(SECOND_URL)).toBe(1);

      await deferred.resolve(SECOND_URL, screenDoc('second'));
      await waitFor(() => {
        expect(screen.getByTestId('second')).toBeOnTheScreen();
      });
      expect(deferred.callsTo(SECOND_URL)).toBe(1);
      expect(loadedDocs).toEqual(['second']);
    });

    it('applies the returning url once and never the abandoned one', async () => {
      const view = await render(renderDoc(FIRST_URL));
      await view.rerender(renderDoc(SECOND_URL));
      await view.rerender(renderDoc(FIRST_URL));
      expect(deferred.callsTo(FIRST_URL)).toBe(2);
      expect(deferred.callsTo(SECOND_URL)).toBe(1);

      await deferred.resolve(FIRST_URL, screenDoc('first'));
      await waitFor(() => {
        expect(screen.getByTestId('first')).toBeOnTheScreen();
      });

      await deferred.resolve(SECOND_URL, screenDoc('second'));
      expect(screen.queryByTestId('second')).not.toBeOnTheScreen();

      await deferred.resolve(FIRST_URL, screenDoc('first'));
      expect(screen.getByTestId('first')).toBeOnTheScreen();

      expect(deferred.callsTo(FIRST_URL)).toBe(2);
      expect(deferred.callsTo(SECOND_URL)).toBe(1);
      expect(screen.queryByTestId('second')).not.toBeOnTheScreen();
      expect(loadedDocs).toEqual(['first']);
    });
  });
});
