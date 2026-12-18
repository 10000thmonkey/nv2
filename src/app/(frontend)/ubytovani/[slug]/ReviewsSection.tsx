'use client'
import { useEffect, useState } from 'react'

type Review = { legacyId: number; title: string; text: string; source: string; rating: number; image?: string }

function Stars({ rating }: { rating: number }) {
  return <div className="review-stars" aria-label={`Hodnocení ${rating} z 5`}>{[1, 2, 3, 4, 5].map((star) => <span key={star} className={star <= rating ? 'filled' : ''}>★</span>)}</div>
}

export default function ReviewsSection({ reviews }: { reviews: Review[] }) {
  const [open, setOpen] = useState(false)
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : ''; return () => { document.body.style.overflow = '' } }, [open])
  if (!reviews.length) return null
  const visible = reviews.slice(0, 3)
  return <section className="reviews-detail"><h2>Recenze</h2><div className="review-cards">{visible.map((review) => <article className="review-card" key={review.legacyId}><div className="review-card-head">{review.image ? <img src={review.image} alt="" /> : <div className="review-avatar-placeholder"><span /></div>}<div><strong>{review.title}</strong><em>{review.source || 'Airbnb'}</em></div></div><Stars rating={review.rating} /><p>{review.text}</p></article>)}</div><button className="all-reviews-button" onClick={() => setOpen(true)}>Všechny recenze ({reviews.length})</button>{open && <div className="reviews-modal" role="dialog" aria-modal="true" aria-label="Všechny recenze" onClick={() => setOpen(false)}><div className="reviews-modal-card" onClick={(event) => event.stopPropagation()}><button className="reviews-modal-close" onClick={() => setOpen(false)} aria-label="Zavřít">×</button><h2>Recenze</h2><div className="review-modal-list">{reviews.map((review) => <article className="review-card" key={review.legacyId}><div className="review-card-head">{review.image ? <img src={review.image} alt="" /> : <div className="review-avatar-placeholder"><span /></div>}<div><strong>{review.title}</strong><em>{review.source || 'Airbnb'}</em></div></div><Stars rating={review.rating} /><p>{review.text}</p></article>)}</div></div></div>}</section>
}
