import { useState } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, LockKeyhole } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '@/services/api'
import { useAuthStore } from '@/store/auth-store'
import { Brand } from '@/components/shared/Brand'
import { Button } from '@/components/ui/button'
import { Field, Spinner } from '@/components/ui/common'

function LoginArtwork() {
  return <svg className="login-art" viewBox="0 0 620 440" fill="none" aria-hidden="true">
    <defs><linearGradient id="art-floor" x1="80" y1="100" x2="500" y2="390" gradientUnits="userSpaceOnUse"><stop stopColor="#1C5260"/><stop offset="1" stopColor="#0D2534"/></linearGradient><linearGradient id="art-box" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#3B93A1"/><stop offset="1" stopColor="#1F596B"/></linearGradient><pattern id="art-grid" width="35" height="35" patternUnits="userSpaceOnUse"><path d="M35 0H0V35" stroke="#4B9CA8" strokeOpacity=".12"/></pattern></defs>
    <circle cx="310" cy="210" r="200" fill="url(#art-grid)" opacity=".75"/><ellipse cx="310" cy="352" rx="230" ry="45" fill="#05131C" opacity=".55"/>
    <path d="M70 231 305 96 549 228 310 369 70 231Z" fill="url(#art-floor)" stroke="#3A7785" strokeWidth="1.5"/><path d="M70 231v17l240 139 239-142v-17L310 369 70 231Z" fill="#102B3A" stroke="#285664"/>
    <path d="m118 225 190-108 195 106-191 112-194-110Z" stroke="#4A91A0" strokeOpacity=".5" strokeDasharray="5 5"/>
    {[0,1,2,3].map((row) => [0,1,2,3].map((col) => { const x=170+col*65-row*45, y=209+col*35+row*25; const bright=(row===1&&col===1)||(row===2&&col===3)||(row===0&&col===2); return <g key={`${row}-${col}`}><path d={`M${x} ${y} l49 -28 l48 26 l-49 29 Z`} fill={bright?'#245E70':'#163C4B'} stroke={bright?'#52BCC8':'#356474'} strokeWidth="1"/><path d={`M${x+5} ${y} l44 -25 l38 21 l-44 25 Z`} stroke="#5795A1" strokeOpacity=".28"/>{bright&&<g transform={`translate(${x+34} ${y-6})`}><path d="M0 0 15-9 31 0 15 9Z" fill="#79D1D3"/><path d="M0 0v11l15 9V9M31 0v11l-16 9V9" fill="#367F8D" stroke="#89DCDD" strokeWidth=".7"/><path d="M15-9V9" stroke="#D0F3E9" strokeOpacity=".7"/></g>}</g> }) )}
    <path d="M118 225 166 252 214 224" stroke="#E9B65F" strokeWidth="2" strokeDasharray="4 4"/><circle cx="166" cy="252" r="5" fill="#F4BE6A"/><path d="M97 106h71M97 106v24M522 119h-54M522 119v24M92 319h44M92 319v-24M526 318h-44M526 318v-24" stroke="#65C6CD" strokeOpacity=".4"/>
    <g transform="translate(360 87)"><rect x="0" y="0" width="132" height="43" rx="5" fill="#0D2533" stroke="#376A77"/><circle cx="14" cy="16" r="3" fill="#48D8CF"/><text x="25" y="19" fill="#B8D8DB" fontSize="9" fontFamily="Inter, sans-serif" fontWeight="600">WAREHOUSE MAP</text><text x="14" y="32" fill="#749CA8" fontSize="8" fontFamily="Inter, sans-serif">5 × 5 LOCATION GRID</text></g>
  </svg>
}
export function LoginPage() {
  const session = useAuthStore((s) => s.session)
  const setSession = useAuthStore((s) => s.setSession)
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  if (session) return <Navigate to="/" replace />
  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!username.trim() || !password) { setError('Enter your username and password.'); return }
    setLoading(true); setError('')
    try { const result = await api.login(username.trim(), password); setSession(result); toast.success('Welcome to WarehouseOS.'); navigate('/', { replace: true }) }
    catch (err) { setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.') }
    finally { setLoading(false) }
  }
  return <div className="login-page"><div className="login-form-side"><Brand /><div className="login-center"><div className="eyebrow">YOUR OPERATIONS, IN FOCUS</div><h1>Welcome back.</h1><p>Sign in to your warehouse control system.</p><form className="login-form" onSubmit={submit}>
    <Field label="Username" htmlFor="username"><input id="username" className="input" autoComplete="username" placeholder="Enter your username" value={username} onChange={(e) => setUsername(e.target.value)} /></Field>
    <Field label="Password" htmlFor="password"><div className="password-wrap"><input id="password" type={showPassword ? 'text' : 'password'} className="input" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} /><button type="button" className="icon-button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></Field>
    {error && <div className="form-error" role="alert">{error}</div>}<Button variant="primary" className="login-submit" type="submit" disabled={loading}>{loading ? <><Spinner /> Signing in…</> : <>Sign in to workspace <ArrowRight size={16} /></>}</Button>
  </form><div className="login-footer"><LockKeyhole size={13} style={{ display:'inline', verticalAlign:'-2px', marginRight:5 }} /> Secure access for <strong>authorized personnel</strong> only.</div></div><div className="login-footer">© {new Date().getFullYear()} WarehouseOS <span style={{ margin:'0 7px', color:'#3e596a' }}>·</span> Warehouse control system</div></div>
  <div className="login-art-side"><div className="login-art-top"><span /> BUILT FOR OPERATIONAL CLARITY</div><LoginArtwork /><div className="login-art-copy"><div className="eyebrow">THE WAREHOUSE CONTROL TOWER</div><h2>Clarity at every<br />location.</h2><p>A precise view of your warehouse, inventory, and operations—all in one place.</p><div className="login-art-labels"><span><i /> Live warehouse data</span><span><i /> Role-based access</span></div></div></div></div>
}
