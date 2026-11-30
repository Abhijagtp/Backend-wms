import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function Pagination({ page, pageSize, count, hasPrevious, hasNext, onPage }: { page: number; pageSize: number; count: number; hasPrevious: boolean; hasNext: boolean; onPage: (page: number) => void }) {
  const from = count ? (page - 1) * pageSize + 1 : 0
  const to = Math.min(page * pageSize, count)
  return <div className="pagination"><span>Showing <strong>{from}–{to}</strong> of <strong>{count}</strong> records</span><div><Button variant="outline" size="icon" disabled={!hasPrevious} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></Button><span className="page-number">{page}</span><Button variant="outline" size="icon" disabled={!hasNext} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight size={16} /></Button></div></div>
}
