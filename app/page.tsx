import { About } from '@/components/home/About'
import { Faq } from '@/components/home/Faq'
import { FeaturedMarquee } from '@/components/home/FeaturedMarquee'
import { ForArtists } from '@/components/home/ForArtists'
import { Hero } from '@/components/home/Hero'
import { MeetArtists } from '@/components/home/MeetArtists'
import { MotionProvider } from '@/components/motion/MotionProvider'
import { Reveal } from '@/components/motion/Reveal'
import { getFeaturedArtists } from '@/lib/data/artists'
import { getFeaturedArtworks } from '@/lib/data/artworks'

export default async function Home() {
  const [artworks, artists] = await Promise.all([getFeaturedArtworks(), getFeaturedArtists()])

  return (
    <MotionProvider>
      <main>
        <Hero />
        {artworks.length > 0 && (
          <FeaturedMarquee
            items={artworks.map(({ id, title, artistName, previewUrl, width, height }) => ({
              id,
              title,
              artistName,
              previewUrl,
              width,
              height,
            }))}
          />
        )}
        <About />
        <MeetArtists artists={artists} />
        <ForArtists />
        <Reveal>
          <Faq />
        </Reveal>
      </main>
    </MotionProvider>
  )
}
