const rows: any[] = [];
let user: any;
const updates: any[] = [];
const db = { from: jest.fn(() => {
  const filters: any[] = []; let patch: any;
  const result = () => { const data = rows.filter(r => filters.every(([k,v]) => r[k] === v)); if(patch) data.forEach(r => { Object.assign(r,patch); updates.push(r); }); return data; };
  const q: any = { select: () => q, eq: (k:string,v:any) => { filters.push([k,v]); return q; }, update: (p:any) => { patch=p; return q; }, maybeSingle: async () => ({data:result()[0] || null,error:null}), then: (resolve:any) => Promise.resolve({data:result(),error:null}).then(resolve) }; return q;
}) };
jest.mock('@/lib/supabase',()=>({supabaseAdmin:db}));
jest.mock('@/lib/supabase-server',()=>({createClient:()=>({auth:{getUser:async()=>({data:{user}})}})}));
import { POST } from '@/app/api/accounts/[id]/mirror-config/route';
const request = (modes: any) => ({json:async()=>({syncRules:{excluded_title_terms:['Busy'],destination_modes:modes}})}) as any;
beforeEach(()=>{ user={id:'owner'}; updates.length=0; rows.splice(0,rows.length,{account_id:'source',user_id:'owner',is_active:true},{account_id:'personal',user_id:'owner',is_active:true},{account_id:'foreign',user_id:'other',is_active:true}); });
test('requires authentication',async()=>{user=null;expect((await POST(request({}),{params:{id:'source'}})).status).toBe(401);expect(updates).toHaveLength(0);});
test('rejects a foreign destination without changing source rules',async()=>{expect((await POST(request({foreign:'details'}),{params:{id:'source'}})).status).toBe(400);expect(updates).toHaveLength(0);});
test('cannot update another customer source',async()=>{expect((await POST(request({personal:'details'}),{params:{id:'foreign'}})).status).toBe(404);expect(updates).toHaveLength(0);});
test('saves rules only for owned source and destination',async()=>{const res=await POST(request({personal:'details'}),{params:{id:'source'}});expect(res.status).toBe(200);expect((await res.json()).syncRules).toEqual({excluded_title_terms:['busy'],destination_modes:{personal:'details'}});expect(updates).toHaveLength(1);});
