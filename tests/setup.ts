import '@testing-library/jest-dom/vitest';

// Provide scrollTo mock for jsdom
window.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};
