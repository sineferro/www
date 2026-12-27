import { home, site } from '../lib/site.mjs';
import { posts } from './posts';

// The pages about the site itself, for the top bar and the footer. News has a link once there is some.
const own = async () => [
  ...((await posts()).length > 0 ? [{ text: 'News', href: '/news/' }] : []),
  { text: 'About', href: '/about/' },
];
export const links = site.alone ? [{ text: 'Sine Ferro', href: home }] : await own();
