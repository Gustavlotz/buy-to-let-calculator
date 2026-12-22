export default defineNuxtConfig({
  modules: ['@nuxt/eslint'],
  compatibilityDate: '2026-12-22',
  // All data is in the browser's localStorage, so there is nothing to render on a server.
  ssr: false,
  // localStorage belongs to one address: another port would hide the data already saved.
  devServer: { port: 5173 },
  css: ['@fontsource-variable/eb-garamond', '@fontsource-variable/geist', '~/style.css'],
  app: {
    head: {
      htmlAttrs: { lang: 'en-ZA' },
      title: 'Buy-to-let calculator',
      link: [{ rel: 'icon', href: 'data:,' }],
    },
  },
  runtimeConfig: {
    // Set with NUXT_PUBLIC_GOOGLE_PLACES_KEY. The browser can see it.
    public: { googlePlacesKey: '' },
  },
  typescript: {
    tsConfig: { compilerOptions: { noUnusedLocals: true, noUnusedParameters: true } },
    nodeTsConfig: { include: ['../scripts/**/*'] },
  },
  telemetry: false,
})
