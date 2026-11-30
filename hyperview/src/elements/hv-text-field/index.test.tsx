import * as Namespaces from 'hyperview/src/services/namespaces';
import * as Services from 'hyperview/src/services';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { getDummyHvProps, getElements, parse } from 'hyperview/test/helpers';
import type { HvComponentOnUpdate } from 'hyperview/src/types';
import HvTextField from 'hyperview/src/elements/hv-text-field';
import { LOCAL_NAME } from 'hyperview/src/types';
import React from 'react';

describe('HvTextField', () => {
  describe('getFormInputValues', () => {
    let elements: Element[];
    beforeEach(() => {
      elements = getElements(
        `
          <doc xmlns="https://hyperview.org/hyperview">
            <screen>
              <body>
                <text-field name="input1" value="hello world" />
                <text-field name="input2" />
                <text-field value="hello world" />
              </body>
            </screen>
          </doc>
        `,
        LOCAL_NAME.TEXT_FIELD,
      );
    });
    it('returns value attr', async () => {
      expect(HvTextField.getFormInputValues(elements[0])).toEqual([
        ['input1', 'hello world'],
      ]);
    });
    it('returns empty string if no value attr', async () => {
      expect(HvTextField.getFormInputValues(elements[1])).toEqual([
        ['input2', ''],
      ]);
    });
    it('returns empty array', async () => {
      expect(HvTextField.getFormInputValues(elements[2])).toEqual([]);
    });
  });

  describe('focus, change, and blur', () => {
    const xml = `
      <doc xmlns="https://hyperview.org/hyperview">
        <screen>
          <body>
            <form>
              <text-field id="code-input" name="code" mask="9999">
                <behavior trigger="submit" action="replace" href="/submit" />
              </text-field>
            </form>
          </body>
        </screen>
      </doc>
    `;
    const input = () => screen.getByTestId('code-input');
    let doc: ReturnType<typeof parse>;
    let lastUpdatedAction: string | null;
    let lastUpdatedElement: Element | null;

    const swapOnUpdate: HvComponentOnUpdate = (
      _href,
      action,
      element,
      options,
    ) => {
      lastUpdatedAction = action || null;
      lastUpdatedElement = element;
      const parentElement = element.parentNode as Element | null;
      if (action !== 'swap' || !parentElement || !options?.newElement) {
        return;
      }
      parentElement.replaceChild(options.newElement, element);
      doc = Services.shallowCloneToRoot(parentElement);
    };

    const currentForm = () =>
      doc.getElementsByTagNameNS(Namespaces.HYPERVIEW, LOCAL_NAME.FORM)[0];

    const currentField = () =>
      currentForm().getElementsByTagNameNS(
        Namespaces.HYPERVIEW,
        LOCAL_NAME.TEXT_FIELD,
      )[0];

    const renderField = (element: Element) => {
      const dummyProps = getDummyHvProps();
      return render(
        <HvTextField
          element={element}
          onUpdate={swapOnUpdate}
          options={dummyProps.options}
          stylesheets={dummyProps.stylesheets}
        />,
      );
    };

    const rerenderField = (
      rerender: Awaited<ReturnType<typeof renderField>>['rerender'],
      element: Element,
    ) => {
      const dummyProps = getDummyHvProps();
      return rerender(
        <HvTextField
          element={element}
          onUpdate={swapOnUpdate}
          options={dummyProps.options}
          stylesheets={dummyProps.stylesheets}
        />,
      );
    };

    beforeEach(() => {
      doc = parse(xml);
      lastUpdatedAction = null;
      lastUpdatedElement = null;
    });

    it('preserves form value across focus, re-render, change, and blur', async () => {
      const { rerender } = await renderField(currentField());
      await fireEvent(input(), 'focus');
      await rerenderField(rerender, currentField());
      await fireEvent.changeText(input(), '0000');
      await rerenderField(rerender, currentField());
      await fireEvent(input(), 'blur');
      expect(HvTextField.getFormInputValues(currentField())).toEqual([
        ['code', '0000'],
      ]);
    });

    it('preserves form value when typing and blurring before re-render', async () => {
      await renderField(currentField());
      await fireEvent(input(), 'focus');
      await fireEvent.changeText(input(), '0000');
      await fireEvent(input(), 'blur');
      expect(HvTextField.getFormInputValues(currentField())).toEqual([
        ['code', '0000'],
      ]);
    });

    it('keeps typing on the attached element after a stale render commits late', async () => {
      const { rerender } = await renderField(currentField());
      await fireEvent(input(), 'focus');
      const staleFocusElement = currentField();
      await fireEvent.changeText(input(), '0000');
      await rerenderField(rerender, staleFocusElement);
      await fireEvent.changeText(input(), '1111');
      expect(HvTextField.getFormInputValues(currentField())).toEqual([
        ['code', '1111'],
      ]);
    });

    it('submits using the latest attached element before re-render', async () => {
      await renderField(currentField());
      await fireEvent(input(), 'focus');
      await fireEvent.changeText(input(), '0000');
      await fireEvent(input(), 'submitEditing');
      expect(lastUpdatedAction).toBe('replace');
      expect(lastUpdatedElement).not.toBeNull();
      expect(
        Services.getAncestorByTagName(lastUpdatedElement as Element, 'form'),
      ).toBe(currentForm());
      expect(
        HvTextField.getFormInputValues(lastUpdatedElement as Element),
      ).toEqual([['code', '0000']]);
    });
  });
});
