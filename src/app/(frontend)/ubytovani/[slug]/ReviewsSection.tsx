'use client'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useModalTransition, useScrollLock } from '../../modal'

type Review = { legacyId: number; title: string; html?: string; text: string; source: string; rating: number; image?: string }

// Old theme: full, half or empty nvicon star for each of the five. Pods gave
// the old theme ratings like "4,5", which PHP's floatval cut to 4, so the old
// site never showed half stars: round down the same way.
function Stars({ rating: rawRating }: { rating: number }) {
  const rating = Math.floor(rawRating)
  return <div className="review-stars" aria-label={`Hodnocení ${rating} z 5`}>{[1, 2, 3, 4, 5].map((star) => <i key={star} className={`nvicon nvicon-${star <= rating ? 'star' : star - rating <= .5 ? 'star-half' : 'star-empty'}`} />)}</div>
}

function ReviewText({ review }: { review: Review }) {
  return review.html ? <div className="review-text" dangerouslySetInnerHTML={{ __html: review.html }} /> : <div className="review-text"><p>{review.text}</p></div>
}

function Avatar({ review }: { review: Review }) {
  return review.image ? <img src={review.image} alt="" /> : <div className="review-avatar-placeholder"><span /></div>
}

export default function ReviewsSection({ reviews }: { reviews: Review[] }) {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  const { mounted, stateClass } = useModalTransition(open)
  useScrollLock(mounted)
  if (!reviews.length) return null
  const visible = reviews.slice(0, 3)
  return <section className="reviews-detail">
    <h2>Recenze</h2>
    <div className="review-cards">{visible.map((review) => <article className="review-card" key={review.legacyId}><div className="review-card-head"><Avatar review={review} /><div><strong>{review.title}</strong><em>{review.source}</em></div></div><Stars rating={review.rating} /><ReviewText review={review} /></article>)}</div>
    <button className="all-reviews-button" onClick={() => setOpen(true)}>Všechny recenze ({reviews.length})</button>
    {mounted && createPortal(
      <div className={`reviews-popup${stateClass}`} role="dialog" aria-modal="true" aria-label="Všechny recenze" onClick={(event) => { if (event.target === event.currentTarget) setOpen(false) }}>
        <div className="reviews-popup-dialog">
          <button className="reviews-popup-close" onClick={() => setOpen(false)} aria-label="Zavřít">×</button>
          <article>{reviews.map((review) => <div className="reviews-popup-review" key={review.legacyId}>
            <div className="reviews-popup-head"><div className="reviews-popup-avatar"><Avatar review={review} /></div><div><h3>{review.title}</h3><div className="reviews-popup-source">{review.source}</div></div></div>
            <Stars rating={review.rating} />
            <ReviewText review={review} />
          </div>)}</article>
        </div>
      </div>,
      document.getElementById('page') || document.body)}
  </section>
}
