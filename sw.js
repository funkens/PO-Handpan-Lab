// 儲存整份版本。新版本等舊頁面都關閉後才接手，避免一場練習混用兩版。
const base = self.registration.scope
const prefix = 'handpan:' + base + ':'
const cacheName = prefix + '546881b40a6e'
const files = ['index.html', 'style.css', 'app.js', 'lake.js', 'audio.js', 'pan.svg', 'manifest.webmanifest', 'icon.png']
const urls = files.map(file => new URL(file, base).href)

self.addEventListener('install', event => {
  event.waitUntil(preload())
})

async function preload() {
  const cache = await caches.open(cacheName)
  await cache.addAll(urls.map(url => new Request(url, { cache: 'reload' })))
}

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  const target = new URL(event.request.url)
  target.search = ''
  const url = target.href === base ? urls[0] : target.href
  if (!urls.includes(url)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return await cache.match(url) || fetch(event.request)
  })())
})

self.addEventListener('message', event => {
  if (event.data !== 'check-offline') return
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    const complete = async () => (await Promise.all(urls.map(url => cache.match(url)))).every(r => r?.ok)
    try {
      if (!await complete()) await preload()
      event.ports[0].postMessage(await complete())
    } catch {
      event.ports[0].postMessage(false)
    }
  })())
})
