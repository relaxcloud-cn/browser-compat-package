import assert from "node:assert/strict";
import vm from "node:vm";
import test from "node:test";
import { createCompatBootScript } from "../dist/index.js";

test("creates ES5-style boot script without modern syntax markers", () => {
  const script = createCompatBootScript();

  assert.equal(script.includes("=>"), false);
  assert.equal(script.includes("const "), false);
  assert.equal(script.includes("let "), false);
  assert.equal(script.includes("async "), false);
  assert.equal(script.includes("?.") , false);
});

test("boot script marks unsupported browsers and inserts banner", () => {
  const classes = new Set();
  const appended = [];
  const context = {
    window: {},
    document: {
      documentElement: {
        classList: {
          add(value) {
            classes.add(value);
          },
        },
        appendChild(value) {
          appended.push(value);
        },
      },
      body: {
        appendChild(value) {
          appended.push(value);
        },
      },
      getElementById() {
        return null;
      },
      createElement(tag) {
        return {
          tag,
          style: {},
          set id(value) {
            this._id = value;
          },
          get id() {
            return this._id;
          },
          setAttribute(name, value) {
            this[name] = value;
          },
          appendChild(value) {
            this.child = value;
          },
        };
      },
      createTextNode(value) {
        return { text: value };
      },
    },
  };

  vm.runInNewContext(createCompatBootScript(), context);

  assert.equal(context.window.__BROWSER_COMPAT_BOOT__.supported, false);
  assert.equal(classes.has("compat-boot-unsupported"), true);
  assert.equal(appended.length, 1);
});
