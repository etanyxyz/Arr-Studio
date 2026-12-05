/**
 * Runtime tests for the safe DOM builder (node --test tests/frontend/).
 * Regression coverage for issue #5: array children must be flattened,
 * not silently dropped (the disk-meter fill span depended on this).
 */
import test from "node:test";
import assert from "node:assert/strict";

global.Node = class Node {};

class FakeTextNode extends Node {
  constructor(text) {
    super();
    this.text = String(text);
  }
}

class FakeElement extends Node {
  constructor(tag) {
    super();
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.attrs = {};
    this.dataset = {};
    this.className = "";
    this.style = { setProperty(k, v) { this[k] = v; } };
  }
  appendChild(child) {
    this.children.push(child);
    return child;
  }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
  }
  addEventListener() {}
}

global.document = {
  createElement: (tag) => new FakeElement(tag),
  createTextNode: (text) => new FakeTextNode(text),
};

const { el, clear } = await import(
  "../../custom_components/arr_studio/frontend/dom.js"
);

test("el flattens array children (issue #5)", () => {
  const fill = el("span", { style: { width: "75%" } });
  const bar = el("span", { className: "bar" }, [fill]);
  assert.equal(bar.children.length, 1);
  assert.equal(bar.children[0], fill);
  assert.equal(bar.children[0].style.width, "75%");
});

test("el handles nested arrays and mixed children", () => {
  const node = el("div", {}, "text", [el("span", {}), ["deep", el("b", {})]]);
  assert.equal(node.children.length, 4);
  assert.equal(node.children[0].text, "text");
  assert.equal(node.children[2].text, "deep");
});

test("el skips null/undefined/false children values", () => {
  const node = el("div", { hidden: false, title: null }, null, undefined);
  assert.equal(node.attrs.title, undefined);
  assert.equal(node.children.length, 0);
});

test("clear removes all children", () => {
  const node = el("div", {}, "a", "b");
  // clear() uses firstChild/removeChild; emulate them on the stub.
  Object.defineProperty(node, "firstChild", { get: () => node.children[0] });
  node.removeChild = (c) => {
    node.children.splice(node.children.indexOf(c), 1);
    return c;
  };
  clear(node);
  assert.equal(node.children.length, 0);
});
