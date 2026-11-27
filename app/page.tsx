import { ArtworkCard } from '@/components/artwork/ArtworkCard'
import { About } from '@/components/home/About'
import { Faq } from '@/components/home/Faq'
import { FeaturedCarousel } from '@/components/home/FeaturedCarousel'
import { ForArtists } from '@/components/home/ForArtists'
import { Hero } from '@/components/home/Hero'
import { MeetArtists } from '@/components/home/MeetArtists'
import { MotionProvider } from '@/components/motion/MotionProvider'
import { Reveal } from '@/components/motion/Reveal'
import { getFeaturedArtists } from '@/lib/data/artists'
import { getFeaturedArtworks, getLikedIds } from '@/lib/data/artworks'
import { getCurrentUser } from '@/lib/supabase/server'

export default async function Home() {
  const [artworks, artists, user] = await Promise.all([getFeaturedArtworks(), getFeaturedArtists(), getCurrentUser()])
  const liked = user ? await getLikedIds(user.id, artworks.map((a) => a.id)) : new Set<string>()

  return (
    <MotionProvider>
      <main>
        <Hero />
        <About />
        {artworks.length > 0 && (
          <FeaturedCarousel>
            {artworks.map((card) => (
              <ArtworkCard key={card.id} card={card} liked={liked.has(card.id)} />
            ))}
          </FeaturedCarousel>
        )}
        <MeetArtists artists={artists} />
        <ForArtists />
        <Reveal>
          <Faq />
        </Reveal>
      </main>
    </MotionProvider>
  )
}
