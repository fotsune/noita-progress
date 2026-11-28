// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import "@testing-library/jest-dom";

// jsdom ships neither WebCrypto nor the text codecs, and the save import needs
// them; a real browser has all three. require goes through eval, because
// webpack would otherwise try to bundle these Node builtins.
// eslint-disable-next-line no-eval
const nodeRequire = eval("require");

try {
  const { webcrypto } = nodeRequire("node:crypto");
  const { TextDecoder, TextEncoder } = nodeRequire("node:util");

  if (!window.crypto || !window.crypto.subtle) {
    Object.defineProperty(window, "crypto", {
      value: webcrypto,
      configurable: true,
    });
  }
  if (!window.TextEncoder) {
    window.TextEncoder = TextEncoder;
  }
  if (!window.TextDecoder) {
    window.TextDecoder = TextDecoder;
  }
} catch (error) {
  // A plain browser build, where everything is already there.
}
