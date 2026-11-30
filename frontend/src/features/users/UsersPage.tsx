import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { KeyRound, MoreHorizontal, Pencil, Plus, Search, UserCheck, UserRound, UserX } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge, Card, EmptyState, ErrorState, Field, LoadingState, PageHeading, Spinner } from '@/components/ui/common'
import { Dialog } from '@/components/ui/dialog'
import { Pagination } from '@/components/shared/Pagination'
import { api } from '@/services/api'
import type { Role, User } from '@/types/api'
import { formatDate, initials, titleCase } from '@/utils/format'

const userSchema = z.object({ username:z.string(), email:z.string().refine((v) => !v || z.string().email().safeParse(v).success, 'Enter a valid email.'), first_name:z.string(), last_name:z.string(), role:z.enum(['admin','technician','auditor']), password:z.string() })
type UserValues = z.infer<typeof userSchema>
function UserForm({ open, onClose, user }: { open:boolean; onClose:()=>void; user:User | null }) {
  const client = useQueryClient()
  const [pending,setPending] = useState(false)
  const [error,setError] = useState('')
  const [confirmation,setConfirmation] = useState<UserValues | null>(null)
  const {register,handleSubmit,reset,setError:setFieldError,formState:{errors}} = useForm<UserValues>({resolver:zodResolver(userSchema),defaultValues:{username:'',email:'',first_name:'',last_name:'',role:'technician',password:''}})
  useEffect(() => {
    setError(''); setConfirmation(null)
    reset({username:open ? user?.username || '' : '',email:open ? user?.email || '' : '',first_name:open ? user?.first_name || '' : '',last_name:open ? user?.last_name || '' : '',role:open ? user?.role || 'technician' : 'technician',password:''})
  },[open,user,reset])
  async function save(values:UserValues) {
    setPending(true);setError('')
    try {
      if (user) await api.updateUser(user.id,{email:values.email,first_name:values.first_name,last_name:values.last_name,role:values.role})
      else await api.createUser({...values,username:values.username.trim()})
      void client.invalidateQueries({queryKey:['users']});void client.invalidateQueries({queryKey:['me']});toast.success(user ? 'User updated.' : 'User created.');onClose()
    } catch(err) {setError(err instanceof Error ? err.message : 'Unable to save user.')} finally {setPending(false)}
  }
  function submit(values:UserValues) {
    if (!user && !values.username.trim()) {setFieldError('username',{message:'Enter a username.'});return}
    if (!user && values.password.length < 8) {setFieldError('password',{message:'Use at least 8 characters.'});return}
    // Role changes and creation of an administrator require a separate confirmation.
    if ((user && values.role !== user.role) || (!user && values.role === 'admin')) {setConfirmation(values);return}
    void save(values)
  }
  return <Dialog open={open} onOpenChange={(next) => {if(!next&&!pending)onClose()}} title={confirmation ? 'Confirm access change' : user ? 'Edit user' : 'Create user'} description={confirmation ? 'Review this security-sensitive change before saving.' : user ? 'Update profile and role information.' : 'Add an account with a role supported by the backend.'}>
    {confirmation ? <><div className="dialog-body"><div className="summary-box"><div className="detail-row"><span>Account</span><strong>{user?.username || confirmation.username}</strong></div><div className="detail-row"><span>{user ? 'New role' : 'Assigned role'}</span><strong>{titleCase(confirmation.role)}</strong></div></div><p className="dialog-footnote">This changes the permissions available to this account. Django remains the authority for access control.</p>{error && <div className="form-error" role="alert">{error}</div>}</div><div className="dialog-footer"><Button variant="outline" onClick={()=>{setConfirmation(null);setError('')}} disabled={pending}>Back</Button><Button variant="primary" onClick={()=>void save(confirmation)} disabled={pending}>{pending ? <><Spinner/> Saving…</> : 'Confirm access change'}</Button></div></> : <form onSubmit={handleSubmit(submit)}><div className="dialog-body">
      {!user && <Field label="Username" htmlFor="user-username" error={errors.username?.message}><input id="user-username" className="input" autoComplete="off" {...register('username')}/></Field>}
      <div className="form-grid"><Field label="First name" htmlFor="user-first"><input id="user-first" className="input" {...register('first_name')}/></Field><Field label="Last name" htmlFor="user-last"><input id="user-last" className="input" {...register('last_name')}/></Field></div>
      <Field label="Email" htmlFor="user-email" error={errors.email?.message}><input id="user-email" className="input" type="email" {...register('email')}/></Field><Field label="Role" htmlFor="user-role"><select id="user-role" className="select" style={{width:'100%'}} {...register('role')}><option value="technician">Technician</option><option value="auditor">Auditor</option><option value="admin">Admin</option></select></Field>
      {!user && <Field label="Temporary password" htmlFor="user-password" error={errors.password?.message} hint="Minimum 8 characters."><input id="user-password" className="input" type="password" autoComplete="new-password" {...register('password')}/></Field>}{error && <div className="form-error" role="alert">{error}</div>}
    </div><div className="dialog-footer"><Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button><Button variant="primary" type="submit" disabled={pending}>{pending ? <><Spinner/> Saving…</> : user ? 'Save changes' : 'Create user'}</Button></div></form>}
  </Dialog>
}
function SecurityDialog({ target, onClose }: { target:{user:User; action:'activate'|'deactivate'|'reset'} | null; onClose:()=>void }) {
  const client=useQueryClient(); const [password,setPassword]=useState(''); const [confirmation,setConfirmation]=useState(''); const [pending,setPending]=useState(false); const [error,setError]=useState('')
  useEffect(() => {setPassword('');setConfirmation('');setError('')},[target])
  if (!target) return null
  const isReset=target.action==='reset'; const activating=target.action==='activate'
  async function submit(event:React.FormEvent) {
    event.preventDefault(); if (isReset && password.length<8) {setError('Password must be at least 8 characters.');return} if(isReset && password!==confirmation){setError('Passwords do not match.');return}
    setPending(true);setError('')
    try { if(isReset) await api.resetPassword(target!.user.id,password); else await api.setUserActive(target!.user.id,activating); void client.invalidateQueries({queryKey:['users']});void client.invalidateQueries({queryKey:['me']});toast.success(isReset ? 'Password reset.' : `Account ${activating ? 'activated' : 'deactivated'}.`);onClose() }
    catch(err){setError(err instanceof Error ? err.message : 'Unable to update account.')}finally{setPending(false)}
  }
  return <Dialog open={!!target} onOpenChange={(next)=>{if(!next&&!pending)onClose()}} title={isReset?'Reset password':`${activating?'Activate':'Deactivate'} account`} description={isReset?`Set a new password for ${target.user.username}.`:`Confirm you want to ${target.action} ${target.user.username}.`}><form onSubmit={submit}><div className="dialog-body">{isReset?<><Field label="New password" htmlFor="new-password" hint="Minimum 8 characters."><input id="new-password" type="password" className="input" autoComplete="new-password" value={password} onChange={(e)=>setPassword(e.target.value)}/></Field><Field label="Confirm password" htmlFor="confirm-password"><input id="confirm-password" type="password" className="input" autoComplete="new-password" value={confirmation} onChange={(e)=>setConfirmation(e.target.value)}/></Field></>:<p className="dialog-footnote">{activating?'This account will be able to sign in again.':'This account will no longer be able to sign in. The last active administrator is protected by the backend.'}</p>}{error&&<div className="form-error" role="alert">{error}</div>}</div><div className="dialog-footer"><Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button><Button variant={target.action==='deactivate'?'danger':'primary'} type="submit" disabled={pending}>{pending?<><Spinner/> Saving…</>:isReset?'Confirm password reset':`Confirm ${target.action}`}</Button></div></form></Dialog>
}
export function UsersPage() {
  const query=useQuery({queryKey:['users'],queryFn:api.users,retry:1}); const [search,setSearch]=useState(''); const [role,setRole]=useState(''); const [status,setStatus]=useState(''); const [page,setPage]=useState(1); const [formOpen,setFormOpen]=useState(false); const [editing,setEditing]=useState<User|null>(null); const [security,setSecurity]=useState<{user:User;action:'activate'|'deactivate'|'reset'}|null>(null)
  const filtered=useMemo(()=> (query.data||[]).filter((user)=>{const term=search.toLowerCase();return (!term || [user.username,user.email,user.first_name,user.last_name].some((v)=>v?.toLowerCase().includes(term))) && (!role||user.role===role) && (!status||(status==='active')===user.is_active)}),[query.data,search,role,status])
  const pageSize=10; const records=filtered.slice((page-1)*pageSize,page*pageSize)
  const clear=()=>{setSearch('');setRole('');setStatus('');setPage(1)}
  return <><PageHeading eyebrow="ACCESS CONTROL" title="User management" description="Manage warehouse accounts and role-based access." action={<Button variant="primary" onClick={()=>{setEditing(null);setFormOpen(true)}}><Plus size={15}/> Add user</Button>}/><Card><div className="filter-bar"><div className="toolbar-left"><div className="search-box"><Search size={14}/><input className="input" placeholder="Search name, username or email" aria-label="Search users" value={search} onChange={(e)=>{setSearch(e.target.value);setPage(1)}}/></div><select className="select" aria-label="Filter by role" value={role} onChange={(e)=>{setRole(e.target.value);setPage(1)}}><option value="">All roles</option>{(['admin','technician','auditor'] as Role[]).map((r)=><option value={r} key={r}>{titleCase(r)}</option>)}</select><select className="select" aria-label="Filter by account status" value={status} onChange={(e)=>{setStatus(e.target.value);setPage(1)}}><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div>{(search||role||status)&&<Button variant="ghost" size="sm" onClick={clear}>Clear filters</Button>}</div><div className="filter-note">User filtering and pagination are local; the user-list endpoint is unpaginated.</div>
    {query.isLoading?<LoadingState label="Loading users…"/>:query.isError?<ErrorState error={query.error} onRetry={()=>query.refetch()}/>:!records.length?<EmptyState title="No users found" description="Try another search or clear your filters." icon={<UserRound size={21}/>} action={<Button variant="outline" size="sm" onClick={clear}>Clear filters</Button>}/>:<div className="table-wrap"><table className="data-table"><thead><tr><th>User</th><th>Username</th><th>Email</th><th>Role</th><th>Account status</th><th>Joined</th><th/></tr></thead><tbody>{records.map((user)=>{const name=[user.first_name,user.last_name].filter(Boolean).join(' ')||user.username;return <tr key={user.id}><td><div style={{display:'flex',alignItems:'center',gap:9}}><span className="avatar" style={{width:29,height:29,fontSize:10}}>{initials(name)}</span><span className="primary-cell">{name}</span></div></td><td>{user.username}</td><td>{user.email||'—'}</td><td><Badge tone={user.role==='admin'?'purple':user.role==='auditor'?'blue':'neutral'}>{titleCase(user.role)}</Badge></td><td><Badge tone={user.is_active?'green':'neutral'}><span className="badge-dot"/>{user.is_active?'Active':'Inactive'}</Badge></td><td>{formatDate(user.date_joined)}</td><td><DropdownMenu.Root><DropdownMenu.Trigger asChild><button className="icon-button" aria-label={`Actions for ${user.username}`}><MoreHorizontal size={16}/></button></DropdownMenu.Trigger><DropdownMenu.Portal><DropdownMenu.Content align="end" sideOffset={5} className="dropdown-content"><DropdownMenu.Item className="dropdown-item" onSelect={()=>{setEditing(user);setFormOpen(true)}}><Pencil size={14}/> Edit user</DropdownMenu.Item><DropdownMenu.Item className="dropdown-item" onSelect={()=>setSecurity({user,action:'reset'})}><KeyRound size={14}/> Reset password</DropdownMenu.Item><DropdownMenu.Item className={`dropdown-item ${user.is_active?'destructive':''}`} onSelect={()=>setSecurity({user,action:user.is_active?'deactivate':'activate'})}>{user.is_active?<UserX size={14}/>:<UserCheck size={14}/>} {user.is_active?'Deactivate':'Activate'}</DropdownMenu.Item></DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root></td></tr>})}</tbody></table></div>}
    {query.data&&<Pagination page={page} pageSize={pageSize} count={filtered.length} hasPrevious={page>1} hasNext={page*pageSize<filtered.length} onPage={setPage}/>}</Card><UserForm open={formOpen} user={editing} onClose={()=>setFormOpen(false)}/><SecurityDialog target={security} onClose={()=>setSecurity(null)}/></>
}
