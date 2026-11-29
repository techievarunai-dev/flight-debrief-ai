import '@testing-library/jest-dom/vitest';

// Provide scrollTo mock for jsdom
if (typeof window !== 'undefined') {
  window.scrollTo = () => {};
}
if (typeof Element !== 'undefined') {
  Element.prototype.scrollIntoView = () => {};
}
