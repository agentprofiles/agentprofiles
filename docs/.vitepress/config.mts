import { defineConfig } from 'vitepress'

export default defineConfig({
  title: 'Agent Profiles',
  description: 'Portable profiles for running AI agents with specific models.',
  appearance: true,
  cleanUrls: true,
  head: [
    ['link', { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' }],
    ['link', { rel: 'shortcut icon', href: '/favicon.ico' }]
  ],
  themeConfig: {
    search: {
      provider: 'local'
    },
    nav: [
      {
        text: 'v2 specification',
        link: '/specification-v2'
      },
      {
        text: 'agentprofiles/agentprofiles',
        link: 'https://github.com/agentprofiles/agentprofiles'
      }
    ],
    sidebar: [
      {
        text: 'Overview',
        link: '/'
      },
      {
        text: 'v1 specification',
        link: '/specification'
      },
      { text: 'v2 specification', link: '/specification-v2' },
      { text: 'v2 resolution', link: '/resolution-v2' },
      { text: 'Complete examples', link: '/examples' }
    ],
    outline: {
      label: 'On this page',
      level: [2, 3]
    },
    footer: {
      message: 'Portable profiles for AI agent harnesses.'
    }
  }
})
