import { posts } from './posts';

// The pages about the site itself, for the top bar and the footer. News has a link once there is some.
export const links = [
  ...((await posts()).length > 0 ? [{ text: 'News', href: '/news/' }] : []),
  { text: 'About', href: '/about/' },
];
