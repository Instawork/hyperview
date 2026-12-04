import {
  findTagEndIndex,
  findTargetByBehavior,
  isInDocument,
  preorder,
  trimAndCleanString,
} from './helpers';
import { NODE_TYPE } from 'hyperview/src/types';
import { parse } from 'hyperview/test/helpers';
import { shallowCloneToRoot } from 'hyperview/src/services';

describe('preorder', () => {
  test('1', () => {
    const node: Document = parse(
      `<text id="a">
          <text id="b">
            <text id="c">   </text>
            <text id="d">   </text>
            <text id="e">
              Hello
            </text>
            <text id="f">
              World
            </text>
          </text>
          <text id="g">
            of HyperView!
          </text>
          <text id="h"> </text>
        </text>`,
    );
    expect(preorder(node, NODE_TYPE.TEXT_NODE)).toEqual([
      node.getElementById('a')?.firstChild, // ⏎◦◦◦◦◦◦◦◦◦◦◦◦
      node.getElementById('b')?.firstChild, // ⏎◦◦◦◦◦◦◦◦◦◦◦◦◦◦
      node.getElementById('c')?.firstChild, // ◦◦◦
      node.getElementById('c')?.nextSibling, // ⏎◦◦◦◦◦◦◦◦◦◦◦◦◦◦
      node.getElementById('d')?.firstChild, // ◦◦◦
      node.getElementById('d')?.nextSibling, // ⏎◦◦◦◦◦◦◦◦◦◦◦◦◦◦
      node.getElementById('e')?.firstChild, // Hello
      node.getElementById('e')?.nextSibling, // ⏎◦◦◦◦◦◦◦◦◦◦◦◦◦◦
      node.getElementById('f')?.firstChild, // World
      node.getElementById('f')?.nextSibling, // ⏎◦◦◦◦◦◦◦◦◦◦◦◦
      node.getElementById('g')?.previousSibling, // ⏎◦◦◦◦◦◦◦◦◦◦◦◦
      node.getElementById('g')?.firstChild, // of Hyperview!
      node.getElementById('g')?.nextSibling, // ⏎◦◦◦◦◦◦◦◦◦◦◦◦
      node.getElementById('h')?.firstChild, // ◦
      node.getElementById('a')?.lastChild, // ⏎◦◦◦◦◦◦◦◦◦◦
    ]);
  });

  describe('findTagEndIndex', () => {
    const xml =
      '<doc>\n  <screen id="home">\n    <body>\n      <view/>\n    </body>\n  </screen>\n</doc>';

    it('finds end index of opening tag', () => {
      const docEnd = xml.indexOf('>');
      const screenStart = xml.indexOf('<screen');
      const screenEnd = xml.indexOf('>', screenStart);
      const bodyStart = xml.indexOf('<body');
      const bodyEnd = xml.indexOf('>', bodyStart);
      expect(findTagEndIndex(xml, 'doc')).toBe(docEnd);
      expect(findTagEndIndex(xml, 'screen')).toBe(screenEnd);
      expect(findTagEndIndex(xml, 'body')).toBe(bodyEnd);
    });

    it('is case-insensitive and handles self-closing', () => {
      const xml2 = '<DOC><SCREEN/><BoDy></BoDy></DOC>';
      const docEnd2 = xml2.indexOf('>');
      const screenStart2 = xml2.indexOf('<SCREEN');
      const screenEnd2 = xml2.indexOf('>', screenStart2);
      const bodyStart2 = xml2.indexOf('<BoDy');
      const bodyEnd2 = xml2.indexOf('>', bodyStart2);
      expect(findTagEndIndex(xml2, 'doc')).toBe(docEnd2);
      expect(findTagEndIndex(xml2, 'screen')).toBe(screenEnd2);
      expect(findTagEndIndex(xml2, 'body')).toBe(bodyEnd2);
    });

    it('can return end index of opening tag', () => {
      const screenStart = xml.indexOf('<screen');
      const screenEnd = xml.indexOf('>', screenStart);
      expect(findTagEndIndex(xml, 'screen', 0)).toBe(screenEnd);

      const xml2 = '<DOC><SCREEN/><BoDy></BoDy></DOC>';
      const screenStart2 = xml2.indexOf('<SCREEN');
      const screenEnd2 = xml2.indexOf('>', screenStart2);
      expect(findTagEndIndex(xml2, 'screen', 0)).toBe(screenEnd2);
    });

    it('returns fallback when not found', () => {
      expect(findTagEndIndex(xml, 'navigator', 10)).toBe(10);
    });
  });
});

describe('helpers', () => {
  describe('trimAndCleanString', () => {
    it('collapses whitespace and respects start/length bounds', () => {
      const text = 'AAA\n\n   BBB\t\tCCC    DDD';
      const start = 0;
      const length = 100;
      const result = trimAndCleanString(text, start, length);
      expect(result).toBe('AAA BBB CCC DDD');
    });

    it('clamps start below 0 and slices correctly before collapsing', () => {
      const text = 'XX  YY\nZZ';
      // Ask for a window that starts before 0 and extends beyond the end
      const result = trimAndCleanString(text, -10, 999);
      // Collapsed expected
      expect(result).toBe('XX YY ZZ');
    });
  });

  describe('isInDocument', () => {
    it('returns true for a node attached to the document', () => {
      const doc = parse(
        '<doc><screen><body><view id="parent"><text id="child">Hello</text></view></body></screen></doc>',
      );
      const child = doc.getElementById('child') as Element;
      expect(isInDocument(child, doc)).toBe(true);
    });

    it('returns false when doc is undefined', () => {
      const doc = parse(
        '<doc><screen><body><view id="a" /></body></screen></doc>',
      );
      const node = doc.getElementById('a') as Element;
      expect(isInDocument(node, undefined)).toBe(false);
    });

    it('returns false for a node removed from the document', () => {
      const doc = parse(
        '<doc><screen><body><view id="parent"><text id="child">Hello</text></view></body></screen></doc>',
      );
      const parent = doc.getElementById('parent') as Element;
      const child = doc.getElementById('child') as Element;
      parent.removeChild(child);
      expect(isInDocument(child, doc)).toBe(false);
    });

    it('returns false for a descendant of a removed ancestor', () => {
      const doc = parse(
        '<doc><screen><body><view id="parent"><text id="child">Hello</text></view></body></screen></doc>',
      );
      const [body] = Array.from(doc.getElementsByTagName('body'));
      const parent = doc.getElementById('parent') as Element;
      const child = doc.getElementById('child') as Element;
      body.removeChild(parent);
      expect(child.parentNode).toBe(parent);
      expect(isInDocument(child, doc)).toBe(false);
    });

    it('returns false for a node belonging to a different document', () => {
      const doc1 = parse(
        '<doc><screen><body><view id="a" /></body></screen></doc>',
      );
      const doc2 = parse(
        '<doc><screen><body><view id="b" /></body></screen></doc>',
      );
      const nodeFromDoc1 = doc1.getElementById('a') as Element;
      expect(isInDocument(nodeFromDoc1, doc2)).toBe(false);
    });

    it('returns true after shallowCloneToRoot updates the document', () => {
      const doc = parse(
        '<doc><screen><body><view id="a" /><view id="b" /></body></screen></doc>',
      );
      const nodeA = doc.getElementById('a') as Element;
      const nodeB = doc.getElementById('b') as Element;
      const newDoc = shallowCloneToRoot(nodeA);
      expect(isInDocument(nodeB, newDoc)).toBe(true);
      expect(isInDocument(nodeB, doc)).toBe(false);
    });
  });

  describe('findTargetByBehavior', () => {
    it('returns the behavior parent when found in the current document', () => {
      const doc = parse(
        '<doc><screen><body><view id="target"><behavior id="b1" action="replace" /></view></body></screen></doc>',
      );
      const target = doc.getElementById('target') as Element;
      const behavior = doc.getElementById('b1') as Element;
      expect(findTargetByBehavior(doc, behavior, target)).toBe(target);
    });

    it('falls back to element when behavior has no id and element is in the current document', () => {
      const doc = parse(
        '<doc><screen><body><view id="target"><behavior action="replace" href="/next" /></view></body></screen></doc>',
      );
      const target = doc.getElementById('target') as Element;
      const [behavior] = Array.from(doc.getElementsByTagName('behavior'));
      expect(findTargetByBehavior(doc, behavior, target)).toBe(target);
    });

    it('returns null when fallback element is from an old document', () => {
      const oldDoc = parse(
        '<doc><screen><body><view id="old-target"><behavior id="b1" action="replace" /></view></body></screen></doc>',
      );
      const newDoc = parse(
        '<doc><screen><body><view id="new-target" /></body></screen></doc>',
      );
      const oldTarget = oldDoc.getElementById('old-target') as Element;
      const oldBehavior = oldDoc.getElementById('b1') as Element;
      expect(findTargetByBehavior(newDoc, oldBehavior, oldTarget)).toBeNull();
    });

    it('returns null when fallback element is inside a detached subtree', () => {
      const doc = parse(
        '<doc><screen><body><view id="parent"><view id="target" action="replace" /></view></body></screen></doc>',
      );
      const [body] = Array.from(doc.getElementsByTagName('body'));
      const parent = doc.getElementById('parent') as Element;
      const target = doc.getElementById('target') as Element;
      body.removeChild(parent);
      expect(findTargetByBehavior(doc, target, target)).toBeNull();
    });
  });
});
