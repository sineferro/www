// In a page that the editor shows and types into. What is saved stands there already, and a reload would lose the place.
if (window.frameElement?.hasAttribute('data-typed')) import.meta.hot?.on('vite:beforeFullReload', () => new Promise(() => {}));
