import { getContent } from '@/lib/content'
import TipsClient from './TipsClient'

export const dynamic = 'force-dynamic'

export default async function Tips() {
  return <TipsClient items={await getContent('tips')} />
}
