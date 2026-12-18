import { getContent } from '@/lib/content'
import { pageMetadata } from '@/lib/site'
import TipsClient from './TipsClient'

export const dynamic = 'force-dynamic'
export const metadata = pageMetadata({
  title: 'Tipy na výlet v Bílých Karpatech a na Valašsku',
  description: 'Rozhledny, skály, přírodní rezervace, muzea, lázně i dobré jídlo v okolí Valašských Klobouk. Naše tipy na výlety s dětmi, na kolo i pěšky.',
  path: '/tipy',
  image: '/media/rozhledna.webp',
})

export default async function Tips() {
  return <TipsClient items={await getContent('tips')} />
}
