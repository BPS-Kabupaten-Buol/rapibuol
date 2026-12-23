import { useRef, useState } from 'react'
import { getRouteApi, Link } from '@tanstack/react-router'
import {
  ArrowUpRight,
  Download,
  Puzzle,
  Search as SearchIcon,
  ZoomIn,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTeamsLed } from '@/hooks/use-teams-led'
import { useUserRoles } from '@/hooks/use-user-roles'
import { buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ConfigDrawer } from '@/components/config-drawer'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { ThemeSwitch } from '@/components/theme-switch'
import { useExtension } from '@/features/kipapp/components/use-extension'
import { getGuideSections, matchesGuide } from './guides'

const route = getRouteApi('/_authenticated/help-center/')
const screenshots = import.meta.glob<string>('./screenshots/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
})

export function HelpCenter() {
  const { catalog, isFetching, refetch } = useExtension()
  const { data: roles = [] } = useUserRoles()
  const { data: teamsLed = [] } = useTeamsLed()
  const { topik } = route.useSearch()
  const navigate = route.useNavigate()
  const [query, setQuery] = useState('')
  const articleHeading = useRef<HTMLHeadingElement>(null)
  const sections = getGuideSections(roles, teamsLed.length > 0)
  const available = sections.flatMap(({ guides }) => guides)
  const guide = available.find(({ id }) => id === topik) ?? available[0]
  const isSearching = Boolean(query.trim())
  const results = isSearching
    ? sections
        .map(({ title, guides }) => ({
          title,
          guides: guides.filter((item) => matchesGuide(item, query)),
        }))
        .filter(({ guides }) => guides.length > 0)
    : sections

  function focusGuide() {
    setQuery('')
    requestAnimationFrame(() => articleHeading.current?.focus())
  }

  return (
    <>
      <Header>
        <Search />
        <div className='ms-auto flex items-center gap-4'>
          <ThemeSwitch />
          <ConfigDrawer />
          <ProfileDropdown />
        </div>
      </Header>
      <Main id='content' lang='id' className='min-w-0 overflow-x-clip pb-12'>
        <div className='mb-6 border-b pb-5 sm:mb-8 sm:pb-6'>
          <h1 className='text-2xl font-bold tracking-tight sm:text-3xl'>
            Help Center
          </h1>
          <p className='mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base'>
            Panduan penggunaan RapiBuol sesuai akses akun Anda.
          </p>
          <div className='mt-4 flex flex-wrap items-center gap-3 rounded-xl border bg-card p-4'>
            <div className='flex min-w-0 flex-1 basis-52 items-center gap-3'>
              <Puzzle className='size-5 shrink-0 text-primary' aria-hidden />
              <div>
                <p className='text-sm font-semibold'>RapiBuol untuk KiPApp</p>
                <p className='text-xs text-muted-foreground'>
                  {catalog && `v${catalog.latest} · `}Brave, Chrome, Edge di
                  laptop
                </p>
              </div>
            </div>
            {guide.id !== 'ekstensi-kipapp' && (
              <Link
                to='/help-center'
                search={{ topik: 'ekstensi-kipapp' }}
                onClick={focusGuide}
                className={cn(
                  buttonVariants({ variant: 'outline' }),
                  'min-h-11 max-sm:w-full'
                )}
              >
                Panduan pemasangan
              </Link>
            )}
            {catalog ? (
              <a
                href={catalog.url}
                download
                className={cn(buttonVariants(), 'min-h-11 max-sm:w-full')}
              >
                <Download aria-hidden /> Unduh ekstensi (.zip)
              </a>
            ) : (
              <button
                disabled={isFetching}
                className={buttonVariants({ variant: 'outline' })}
                onClick={() => void refetch()}
              >
                {isFetching ? 'Memeriksa versi…' : 'Coba muat ulang unduhan'}
              </button>
            )}
          </div>
        </div>

        <div className='grid min-w-0 gap-6 @3xl/content:grid-cols-[minmax(12rem,16rem)_minmax(0,1fr)] @3xl/content:gap-8 @5xl/content:gap-12'>
          <aside className='min-w-0'>
            <label htmlFor='help-search' className='text-sm font-medium'>
              Cari panduan
            </label>
            <div className='relative mt-2'>
              <SearchIcon
                aria-hidden='true'
                className='pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground'
              />
              <Input
                id='help-search'
                type='search'
                placeholder='Misalnya realisasi'
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className='h-11 ps-9'
              />
            </div>

            {!isSearching && (
              <div className='mt-4 @3xl/content:hidden'>
                <label htmlFor='help-topic' className='text-sm font-medium'>
                  Topik
                </label>
                <select
                  id='help-topic'
                  value={guide.id}
                  onChange={(event) => {
                    void navigate({ search: { topik: event.target.value } })
                  }}
                  className='mt-2 h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring'
                >
                  {sections.map(({ title, guides }) => (
                    <optgroup key={title} label={title}>
                      {guides.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.title}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
            )}

            <nav
              aria-label='Topik panduan'
              className={cn(
                'mt-4 space-y-4',
                !isSearching && 'hidden @3xl/content:block'
              )}
            >
              {results.length === 0 && (
                <p role='status' className='text-sm text-muted-foreground'>
                  Tidak ada panduan yang cocok.
                </p>
              )}
              {results.map(({ title, guides }) => (
                <div key={title}>
                  <p className='mb-1 text-xs font-semibold text-muted-foreground'>
                    {title}
                  </p>
                  <ul className='space-y-1'>
                    {guides.map((item) => (
                      <li key={item.id}>
                        <Link
                          to='/help-center'
                          search={{ topik: item.id }}
                          aria-current={
                            item.id === guide.id ? 'page' : undefined
                          }
                          activeOptions={{ exact: true, includeSearch: true }}
                          activeProps={{ 'aria-current': 'page' }}
                          onClick={focusGuide}
                          className={cn(
                            'flex min-h-11 items-center rounded-md px-3 py-2 text-sm leading-snug focus-visible:ring-2 focus-visible:ring-ring',
                            item.id === guide.id
                              ? 'bg-accent font-semibold text-accent-foreground'
                              : 'text-foreground hover:bg-muted'
                          )}
                        >
                          {item.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>

          <article
            aria-labelledby='guide-title'
            className='max-w-4xl min-w-0 border-t pt-5 @3xl/content:border-s @3xl/content:border-t-0 @3xl/content:ps-8 @3xl/content:pt-0 @5xl/content:ps-12'
          >
            <div className='flex flex-wrap items-start justify-between gap-3'>
              <h2
                id='guide-title'
                tabIndex={-1}
                ref={articleHeading}
                className='min-w-0 flex-1 basis-56 text-xl font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-ring sm:text-2xl'
              >
                {guide.title}
              </h2>
              {guide.to && (
                <Link
                  to={guide.to}
                  className={cn(
                    buttonVariants({ variant: 'outline' }),
                    'min-h-11 gap-2'
                  )}
                >
                  Buka fitur
                  <ArrowUpRight aria-hidden='true' />
                </Link>
              )}
            </div>
            <p className='mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground sm:text-base'>
              {guide.description}
            </p>
            <ol className='my-5 max-w-prose list-decimal space-y-3 ps-5 text-sm leading-relaxed marker:font-semibold marker:text-primary sm:text-base'>
              {guide.steps.map((step) => (
                <li key={step} className='ps-1'>
                  {step}
                </li>
              ))}
            </ol>
            <div className='space-y-5'>
              {guide.images.map(([file, caption]) => {
                const src = screenshots[`./screenshots/${file}.webp`]
                return (
                  <figure
                    key={file}
                    className='overflow-hidden rounded-lg border bg-card'
                  >
                    <a
                      href={src}
                      target='_blank'
                      rel='noreferrer'
                      aria-label={`Perbesar tangkapan layar di tab baru. ${caption}`}
                      className='relative block focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'
                    >
                      <img
                        src={src}
                        alt={caption}
                        width={1440}
                        height={1000}
                        loading='lazy'
                        className='h-auto w-full'
                      />
                      <span className='absolute end-2 bottom-2 grid size-11 place-items-center rounded-md border bg-background text-foreground shadow-sm'>
                        <ZoomIn aria-hidden='true' className='size-5' />
                      </span>
                    </a>
                    <figcaption className='border-t px-3 py-2 text-sm text-muted-foreground'>
                      {caption}
                    </figcaption>
                  </figure>
                )
              })}
            </div>
          </article>
        </div>
      </Main>
    </>
  )
}
