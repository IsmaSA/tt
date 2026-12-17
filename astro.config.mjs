import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Served at https://ismasa.github.io/tt/. If the site ever moves to its own
// domain, change `site` and set `base` to '/'.
export default defineConfig({
  site: 'https://ismasa.github.io',
  base: '/tt',
  trailingSlash: 'ignore',
  integrations: [sitemap()],
  // Addresses used by the previous version of the site
  redirects: {
    '/sources': '/tt/publications/',
    '/titles': '/tt/cv/',
    '/conferences': '/tt/cv/#talks',
    '/contact': '/tt/#contact',
  },
});
