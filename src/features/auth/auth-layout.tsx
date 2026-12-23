import { Logo } from '@/assets/logo'

type AuthLayoutProps = {
  children: React.ReactNode
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className='container grid min-h-svh max-w-none items-center'>
      <div className='mx-auto flex w-full max-w-[480px] min-w-0 flex-col justify-center space-y-2 py-8 sm:p-8'>
        <div className='mb-4 flex items-center justify-center gap-2'>
          <Logo />
          <h1 className='text-xl font-medium'>RapiBuol</h1>
        </div>
        {children}
      </div>
    </div>
  )
}
