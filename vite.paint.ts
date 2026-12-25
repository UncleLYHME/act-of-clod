import type { Plugin } from 'vite'

/** Lets the loading screen, which has its styles in the page, paint before the game's stylesheet has arrived. Builds put that in the head, where nothing paints until it has. */
export const paintFirst = (): Plugin => ({
  name: 'paint-first',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle = {} }) {
      const links = html.match(/<link\b[^>]*\brel="stylesheet"[^>]*>/g) ?? [], [link = ''] = links
      if (links.length !== 1 || !Object.keys(bundle).some((name) => name.endsWith('.css') && link.includes(name))) throw new Error(`paint-first: expected the game's stylesheet once in the page, found ${links.join(' ') || 'none'}`)
      if (html.split('</body>').length !== 2) throw new Error('paint-first: expected </body> once in the page')
      // The script is only there to hold the page up: Safari would otherwise start the game before a stylesheet down here has arrived. An empty one is skipped, hence the 0.
      return html.replace(link, '').replace('</body>', () => `${link}<script>0</script></body>`)
    },
  },
})
