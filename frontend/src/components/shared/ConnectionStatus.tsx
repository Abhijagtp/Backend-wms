import { useWarehouse } from '@/services/queries'
import { formatTime } from '@/utils/format'

export function ConnectionStatus({ showTime = true }: { showTime?: boolean }) {
  const query = useWarehouse()
  const state = query.isError ? 'issue' : query.isSuccess ? 'connected' : 'checking'
  return <div className={`connection connection-${state}`} title={query.dataUpdatedAt ? `Last successful warehouse refresh ${formatTime(query.dataUpdatedAt)}` : 'Waiting for warehouse response'}>
    <span className="connection-dot" /><span>{state === 'connected' ? 'API connected' : state === 'issue' ? 'Connection issue' : 'Connecting'}</span>{showTime && query.dataUpdatedAt > 0 && <><i /> <small>Updated {formatTime(query.dataUpdatedAt)}</small></>}
  </div>
}
