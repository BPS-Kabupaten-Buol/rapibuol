import { z } from 'zod'

const version = z.string().regex(/^\d{1,5}(?:\.\d{1,5}){2}$/)
const catalog = z.object({
  minimum: version,
  releases: z
    .array(z.object({ version, changes: z.string().min(1).max(500) }))
    .min(1),
})

export function compareVersions(left: string, right: string) {
  const parts = right.split('.')
  for (const [i, value] of left.split('.').entries()) {
    const difference = Number(value) - Number(parts[i])
    if (difference) return difference
  }
  return 0
}

export function readCatalog(input: unknown) {
  const result = catalog.safeParse(input)
  if (!result.success) return null
  const { minimum, releases } = result.data
  releases.sort((a, b) => compareVersions(b.version, a.version))
  const latest = releases[0].version
  if (compareVersions(minimum, latest) > 0) return null
  return {
    minimum,
    releases,
    latest,
    url: `/downloads/rapibuol-kipapp-${latest}.zip`,
  }
}

// Sejak v1.14, content script menjawab langsung di document_start tanpa akses SSO.
function installedVersion(): string | null {
  let installed: string | null = null
  const receive = (event: Event) => {
    if (event instanceof CustomEvent && version.safeParse(event.detail).success)
      installed = event.detail
  }
  window.addEventListener('rapibuol:extension-version-result', receive)
  window.dispatchEvent(new Event('rapibuol:extension-version'))
  window.removeEventListener('rapibuol:extension-version-result', receive)
  return installed
}

export async function checkExtension() {
  const installed = installedVersion()
  try {
    const response = await fetch('/downloads/kipapp.json', {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    if (response.ok)
      return { installed, catalog: readCatalog(await response.json()) }
  } catch {
    // Versi lokal tetap tersedia saat PWA luring.
  }
  return { installed, catalog: null }
}
