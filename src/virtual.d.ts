/// <reference path="../node_modules/astro-expressive-code/virtual.d.ts" />
// What Starlight's own components import and it has no types for. tsc checks them with ours, as they come as source.
declare module 'virtual:starlight/user-config' {
  const config: import('@astrojs/starlight/types').StarlightConfig;
  export default config;
}
declare module 'virtual:starlight/user-css';
declare module 'virtual:starlight/optional-css';
declare module 'virtual:starlight/components/*' {
  const component: (props: Record<string, unknown>) => unknown;
  export default component;
}
