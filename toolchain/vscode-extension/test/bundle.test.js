'use strict';

const assert = require('node:assert/strict');
const Module = require('node:module');
const { test } = require('node:test');

test('the bundle has no unresolved modules', (t) => {
  const load = Module._load;
  t.after(() => { Module._load = load; });
  Module._load = function (request, ...args) {
    return request === 'vscode' ? {} : load.call(this, request, ...args);
  };
  assert.equal(typeof require('../dist/extension.js').activate, 'function');
});
