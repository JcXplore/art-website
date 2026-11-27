import { siteConfig } from '@/lib/config'

export default function Home() {
  return (
    <main>
      <h1 className="display">{siteConfig.name}</h1>
    </main>
  )
}
