import { useState } from 'react'
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useAuthStore } from '@/stores/authStore'
import api from '@/lib/api'
import { Users, Pencil, Trash2 } from 'lucide-react'
import type { PaginatedResponse } from '@/types'

const ROLE_MAP: Record<string, { label: string; color: string; bg: string }> = {
  super_admin: { label: 'Süper Admin', color: '#7c3aed', bg: '#f5f3ff' },
  admin: { label: 'Admin', color: '#0F5EA8', bg: '#eff6ff' },
  user: { label: 'Üye', color: '#64748b', bg: '#f1f5f9' },
}

const TH: React.CSSProperties = {
  textAlign: 'left', padding: '13px 16px',
  fontSize: 11, fontWeight: 700, color: '#94a3b8',
  textTransform: 'uppercase', letterSpacing: '0.08em',
  background: '#f8fafc', borderBottom: '1px solid #e8edf2',
}

const ACTION: React.CSSProperties = {
  width: 34, height: 34, border: 'none', borderRadius: 10, cursor: 'pointer',
  display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
}

export default function UsersPage() {
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<{ id: number; name: string; email: string; phone: string } | null>(null)
  const qc = useQueryClient()
  const me = useAuthStore(s => s.user)
  // Admins manage members only; super admins manage everyone (mirrors the API rule).
  const canManage = (u: { role: string }) => me?.role === 'super_admin' || u.role === 'user'

  const showError = (err: any) => {
    const errors = err.response?.data?.errors
    if (errors) Object.values(errors).flat().forEach((m: any) => toast.error(String(m)))
    else toast.error(err.response?.data?.message || 'İşlem başarısız.')
  }

  const save = useMutation({
    mutationFn: ({ id, ...body }: { id: number; name: string; email: string; phone: string }) =>
      api.patch(`/admin/users/${id}`, body),
    onSuccess: () => { toast.success('Kullanıcı güncellendi.'); setEditing(null); qc.invalidateQueries({ queryKey: ['admin-users'] }) },
    onError: showError,
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/admin/users/${id}`),
    onSuccess: () => { toast.success('Kullanıcı silindi.'); qc.invalidateQueries({ queryKey: ['admin-users'] }) },
    onError: showError,
  })

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users', page],
    queryFn: async () => {
      const { data } = await api.get('/admin/users', { params: { page } })
      return data.data as PaginatedResponse<any>
    },
    placeholderData: keepPreviousData,
  })

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: '#1a1a2e', letterSpacing: '-0.02em' }}>Kullanıcılar</h1>
          <p style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>
            {data?.total ?? 0} kullanıcı listeleniyor
          </p>
        </div>
        <div style={{
          width: 44, height: 44, borderRadius: 12, background: '#eff6ff',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <Users style={{ width: 20, height: 20, color: '#0F5EA8' }} />
        </div>
      </div>

      {/* Table card */}
      <div className="card" style={{ overflow: 'hidden' }}>
        {isLoading ? (
          <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[1, 2, 3, 4, 5].map(i => <div key={i} className="skeleton" style={{ height: 52, borderRadius: 10 }} />)}
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={TH}>Ad Soyad</th>
                  <th style={TH}>E-posta</th>
                  <th style={TH}>Rol</th>
                  <th style={TH}>Kayıt Tarihi</th>
                  <th style={TH}>İşlemler</th>
                </tr>
              </thead>
              <tbody>
                {data?.data?.map((user: any, idx: number) => (
                  <tr key={user.id} style={{
                    borderBottom: idx < data.data.length - 1 ? '1px solid #f1f5f9' : 'none',
                    transition: 'background 0.12s',
                  }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#f8fafc')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                    <td style={{ padding: '14px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{
                          width: 34, height: 34, borderRadius: '50%',
                          background: 'linear-gradient(135deg,#0F5EA8,#1A7FD4)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 12, fontWeight: 700, color: '#fff', flexShrink: 0,
                        }}>
                          {user.name?.slice(0, 2).toUpperCase()}
                        </div>
                        <span style={{ fontSize: 14, fontWeight: 600, color: '#1a1a2e' }}>{user.name}</span>
                      </div>
                    </td>
                    <td style={{ padding: '14px 16px', fontSize: 13, color: '#64748b' }}>{user.email}</td>
                    <td style={{ padding: '14px 16px' }}>
                      {(() => {
                        const r = ROLE_MAP[user.role] || ROLE_MAP.user
                        return (
                          <span style={{
                            fontSize: 11, fontWeight: 700, padding: '4px 10px',
                            borderRadius: 999, color: r.color, background: r.bg,
                          }}>
                            {r.label}
                          </span>
                        )
                      })()}
                    </td>
                    <td style={{ padding: '14px 16px', fontSize: 13, color: '#64748b' }}>
                      {new Date(user.created_at).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td style={{ padding: '14px 16px', whiteSpace: 'nowrap' }}>
                        {(canManage(user) || user.id === me?.id) && <button aria-label={`${user.name} kullanıcısını düzenle`}
                          onClick={() => setEditing({ id: user.id, name: user.name ?? '', email: user.email ?? '', phone: user.phone ?? '' })}
                          style={{ ...ACTION, color: '#0F5EA8', background: '#eff6ff' }}>
                          <Pencil style={{ width: 14, height: 14 }} />
                        </button>}
                        {user.role !== 'super_admin' && canManage(user) && (
                          <button aria-label={`${user.name} kullanıcısını sil`} disabled={remove.isPending}
                            onClick={() => { if (window.confirm(`${user.name} silinsin mi? Ürünleri de yayından kalkar.`)) remove.mutate(user.id) }}
                            style={{ ...ACTION, color: '#dc2626', background: '#fff5f5', marginLeft: 8 }}>
                            <Trash2 style={{ width: 14, height: 14 }} />
                          </button>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(!data?.data || data.data.length === 0) && (
              <div style={{ textAlign: 'center', padding: '48px 20px', color: '#94a3b8', fontSize: 14 }}>
                Kullanıcı bulunamadı.
              </div>
            )}
            {data && data.last_page > 1 && (
              <nav aria-label="Sayfalar" style={{ display: 'flex', justifyContent: 'center', gap: 6, padding: 16, borderTop: '1px solid #f1f5f9' }}>
                {Array.from({ length: data.last_page }, (_, i) => i + 1).map(n => (
                  <button key={n} onClick={() => setPage(n)} aria-label={`Sayfa ${n}`}
                    aria-current={n === data.current_page ? 'page' : undefined}
                    style={{
                      width: 38, height: 38, borderRadius: 10, border: 'none', cursor: 'pointer',
                      fontSize: 13, fontWeight: 700, transition: 'all 0.15s',
                      background: n === data.current_page ? '#0F5EA8' : '#f1f5f9',
                      color: n === data.current_page ? '#fff' : '#64748b',
                    }}>
                    {n}
                  </button>
                ))}
              </nav>
            )}
          </div>
        )}
      </div>

      {editing && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <form className="card" style={{ width: '100%', maxWidth: 420, padding: 28, display: 'flex', flexDirection: 'column', gap: 12 }}
            onSubmit={e => { e.preventDefault(); save.mutate(editing) }}>
            <h3 style={{ fontSize: 17, fontWeight: 800, color: '#1a1a2e' }}>Kullanıcıyı Düzenle</h3>
            {([['name', 'Ad Soyad', 'text'], ['email', 'E-posta', 'email'], ['phone', 'Telefon', 'tel']] as const).map(([key, label, type]) => (
              <label key={key} style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>
                {label}
                <input className="field" type={type} required={key !== 'phone'} value={editing[key]}
                  onChange={e => setEditing({ ...editing, [key]: e.target.value })} style={{ marginTop: 6 }} />
              </label>
            ))}
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
              <button type="button" onClick={() => setEditing(null)}
                style={{ padding: '10px 18px', background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: 10, fontSize: 13, fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
                İptal
              </button>
              <button type="submit" disabled={save.isPending}
                style={{ padding: '10px 18px', background: '#0F5EA8', color: '#fff', border: 'none', borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                {save.isPending ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
