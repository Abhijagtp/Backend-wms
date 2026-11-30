import { afterEach, describe, expect, it, vi } from 'vitest'
import { request, ApiError } from '@/services/api-client'
import { useAuthStore } from '@/store/auth-store'
import type { User } from '@/types/api'
const user:User={id:1,username:'admin',email:'',first_name:'',last_name:'',role:'admin',is_active:true,date_joined:'2026-01-01'}
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}})
afterEach(()=>{useAuthStore.getState().clearSession();vi.unstubAllGlobals()})
describe('central API client',()=>{
  it('refreshes one time for concurrent expired access requests and retries with the new bearer token',async()=>{
    useAuthStore.getState().setSession({access:'expired',refresh:'refresh-token',user})
    const fetchMock=vi.fn(async (url:string,init:RequestInit)=>{
      if(url.endsWith('/auth/token/refresh/')) {await new Promise((resolve)=>setTimeout(resolve,10));return json({success:true,data:{access:'fresh',refresh:'refresh-token'}})}
      return (init.headers as Record<string,string>).Authorization==='Bearer fresh' ? json({success:true,data:{value:1}}) : json({success:false,message:'Expired'},401)
    })
    vi.stubGlobal('fetch',fetchMock)
    const result=await Promise.all([request('/warehouse/map/'),request('/shuttle/status/')])
    expect(result).toHaveLength(2);expect(fetchMock.mock.calls.filter(([url])=>url.endsWith('/auth/token/refresh/'))).toHaveLength(1)
    expect(useAuthStore.getState().session?.access).toBe('fresh')
  })
  it('clears an expired session when refresh is rejected',async()=>{
    useAuthStore.getState().setSession({access:'expired',refresh:'bad',user})
    vi.stubGlobal('fetch',vi.fn(async (url:string)=>url.endsWith('/auth/token/refresh/')?json({success:false,message:'Invalid refresh'},401):json({success:false,message:'Expired'},401)))
    await expect(request('/warehouse/map/')).rejects.toMatchObject({status:401})
    expect(useAuthStore.getState().session).toBeNull()
  })
  it('presents a clear permission message for a 403',async()=>{
    useAuthStore.getState().setSession({access:'ok',refresh:'refresh',user})
    vi.stubGlobal('fetch',vi.fn(async()=>json({success:false,message:'Forbidden'},403)))
    await expect(request('/users/')).rejects.toEqual(expect.objectContaining({status:403,message:'You do not have permission to perform this action.'} as Partial<ApiError>))
  })
})
