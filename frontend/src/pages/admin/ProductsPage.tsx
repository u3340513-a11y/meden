import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/lib/api'
import { parsePrice, pricePreview } from '@/lib/price'
import toast from 'react-hot-toast'
import { ShieldCheck, CheckCircle, XCircle, Package, Filter, Trash2, Pencil, RotateCcw } from 'lucide-react'

const DELETE_CONFIRM_MESSAGE = 'Bu ürünü silmek istediğinize emin misiniz?'

const STATUS_OPTS = [
  { value: 'pending', label: 'Onay Bekleyen' },
  { value: 'approved', label: 'Onaylı' },
  { value: 'rejected', label: 'Reddedilen' },
  { value: 'deleted', label: 'Silinen' },
]

const CONDITION_MAP: Record<string, string> = {
  new: '🆕 Sıfır',
  lightly_used: '✨ Az Kullanılmış',
  used: '♻️ İkinci El',
}

export default function AdminProductsPage() {
  const qc = useQueryClient()
  const [status, setStatus] = useState('pending')
  const [rejectId, setRejectId] = useState<number | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['admin-products', status],
    queryFn: async () => { const { data } = await api.get(`/admin/products?status=${status}`); return data.data },
  })

  const approve = useMutation({
    mutationFn: (id: number) => api.patch(`/admin/products/${id}/approve`),
    onSuccess: () => { toast.success('Ürün onaylandı ✓'); qc.invalidateQueries({ queryKey: ['admin-products'] }) },
    onError: () => toast.error('İşlem başarısız.'),
  })

  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      api.patch(`/admin/products/${id}/reject`, { reason }),
    onSuccess: () => {
      toast.success('Ürün reddedildi.')
      setRejectId(null); setRejectReason('')
      qc.invalidateQueries({ queryKey: ['admin-products'] })
    },
    onError: () => toast.error('İşlem başarısız.'),
  })

  const remove = useMutation({
    mutationFn: (id: number) => api.delete(`/admin/products/${id}`),
    onSuccess: () => { toast.success('Ürün silindi.'); qc.invalidateQueries({ queryKey: ['admin-products'] }) },
    onError: (err: any) => toast.error(err.response?.data?.message || 'İşlem başarısız.'),
  })

  const [editing, setEditing] = useState<{ id: number; name: string; description: string; price: string; discounted_price: string; stock: string } | null>(null)

  const showError = (err: any) => {
    const errors = err.response?.data?.errors
    if (errors) Object.values(errors).flat().forEach((m: any) => toast.error(String(m)))
    else toast.error(err.response?.data?.message || 'İşlem başarısız.')
  }

  const save = useMutation({
    mutationFn: ({ id, ...form }: NonNullable<typeof editing>) => api.patch(`/admin/products/${id}`, {
      ...form,
      price: parsePrice(form.price),
      discounted_price: form.discounted_price ? parsePrice(form.discounted_price) : null,
    }),
    onSuccess: () => { toast.success('Ürün güncellendi.'); setEditing(null); qc.invalidateQueries({ queryKey: ['admin-products'] }) },
    onError: showError,
  })

  const restore = useMutation({
    mutationFn: (id: number) => api.patch(`/admin/products/${id}/restore`),
    onSuccess: () => { toast.success('Ürün yeniden yayında ✓'); qc.invalidateQueries({ queryKey: ['admin-products'] }) },
    onError: showError,
  })

  const confirmDelete = (id: number) => {
    if (window.confirm(DELETE_CONFIRM_MESSAGE)) remove.mutate(id)
  }

  const list: any[] = data?.data ?? []

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, color: '#1a1a2e' }}>Ürün Moderasyon</h1>
          <p style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>{list.length} ürün listeleniyor</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Filter style={{ width: 15, height: 15, color: '#94a3b8' }} />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {STATUS_OPTS.map(o => (
              <button key={o.value} onClick={() => setStatus(o.value)}
                style={{
                  padding: '8px 14px', borderRadius: 10, border: 'none', cursor: 'pointer',
                  fontSize: 12, fontWeight: 700, transition: 'all 0.15s',
                  background: status === o.value ? '#0F5EA8' : '#f1f5f9',
                  color: status === o.value ? '#fff' : '#64748b',
                }}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Products */}
      {isLoading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[1, 2, 3].map(i => <div key={i} className="skeleton" style={{ height: 90, borderRadius: 16 }} />)}
        </div>
      ) : list.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '56px 20px' }}>
          <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <ShieldCheck style={{ width: 28, height: 28, color: '#059669' }} />
          </div>
          <h3 style={{ fontSize: 15, fontWeight: 700, color: '#1a1a2e', marginBottom: 6 }}>Tüm temiz!</h3>
          <p style={{ fontSize: 13, color: '#94a3b8' }}>
            {status === 'pending' ? 'Onay bekleyen ürün bulunmuyor.' : 'Bu durumda ürün yok.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {list.map((p: any) => (
            <div key={p.id} className="card" style={{ padding: 16 }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                {/* Thumbnail */}
                <div style={{
                  width: 60, height: 60, borderRadius: 12, overflow: 'hidden', flexShrink: 0,
                  background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {p.cover_image ? (
                    <img src={p.cover_image} alt={p.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; (e.currentTarget.nextElementSibling as HTMLElement)?.style.removeProperty('display') }}
                    />
                  ) : null}
                  <Package style={{ width: 24, height: 24, color: '#cbd5e1', display: p.cover_image ? 'none' : 'block' }} />
                </div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 style={{
                    fontSize: 14, fontWeight: 700, color: '#1a1a2e', marginBottom: 6, lineHeight: 1.35,
                    display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden',
                    overflowWrap: 'anywhere',
                  }}>
                    {p.name}
                  </h3>
                  <div style={{ fontSize: 12, color: '#64748b', marginBottom: 8, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    👤 <strong>{p.seller?.name}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 16, fontWeight: 800, color: '#0F5EA8', whiteSpace: 'nowrap' }}>
                      {Number(p.current_price).toLocaleString('tr-TR')} ₺
                    </span>
                    {p.condition && (
                      <span style={{ fontSize: 11, fontWeight: 600, color: '#475569', background: '#f1f5f9', padding: '3px 8px', borderRadius: 999, whiteSpace: 'nowrap' }}>
                        {CONDITION_MAP[p.condition] || p.condition}
                      </span>
                    )}
                    {p.category && (
                      <span style={{ fontSize: 11, color: '#94a3b8', whiteSpace: 'nowrap' }}>🗂 {p.category?.name}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Status + actions */}
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', gap: 8,
                marginTop: 14, paddingTop: 12, borderTop: '1px solid #f1f5f9',
              }}>
                {/* Actions */}
                {status === 'pending' && (
                  <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                    <button onClick={() => approve.mutate(p.id)}
                      disabled={approve.isPending}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        padding: '9px 16px', background: '#ecfdf5', border: '1.5px solid #a7f3d0',
                        borderRadius: 10, cursor: 'pointer', color: '#059669', fontSize: 12, fontWeight: 700,
                      }}>
                      <CheckCircle style={{ width: 14, height: 14 }} /> Onayla
                    </button>
                    <button onClick={() => setRejectId(p.id)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        padding: '9px 16px', background: '#fff5f5', border: '1.5px solid #fecaca',
                        borderRadius: 10, cursor: 'pointer', color: '#dc2626', fontSize: 12, fontWeight: 700,
                      }}>
                      <XCircle style={{ width: 14, height: 14 }} /> Reddet
                    </button>
                  </div>
                )}
                {status === 'approved' && (
                  <span style={{ marginRight: 'auto', fontSize: 11, fontWeight: 700, color: '#059669', background: '#ecfdf5', padding: '5px 12px', borderRadius: 999 }}>✓ Onaylı</span>
                )}
                {status === 'rejected' && (
                  <span style={{ marginRight: 'auto', fontSize: 11, fontWeight: 700, color: '#dc2626', background: '#fff5f5', padding: '5px 12px', borderRadius: 999 }}>✗ Reddedildi</span>
                )}
                {status === 'deleted' && (
                  <span style={{ marginRight: 'auto', fontSize: 11, fontWeight: 700, color: '#64748b', background: '#f1f5f9', padding: '5px 12px', borderRadius: 999 }}>🗑 Silinmiş</span>
                )}
                {status === 'deleted' && (
                  <>
                    <button onClick={() => setEditing({
                      id: p.id, name: p.name ?? '', description: p.description ?? '',
                      price: String(p.price ?? ''), discounted_price: String(p.discounted_price ?? ''), stock: String(p.stock ?? 0),
                    })}
                      style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 16px', background: '#eff6ff', border: '1.5px solid #bfdbfe', borderRadius: 10, cursor: 'pointer', color: '#0F5EA8', fontSize: 12, fontWeight: 700 }}>
                      <Pencil style={{ width: 14, height: 14 }} /> Düzenle
                    </button>
                    <button onClick={() => { if (window.confirm(`${p.name} yeniden yayına alınsın mı?`)) restore.mutate(p.id) }}
                      disabled={restore.isPending}
                      style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 16px', background: '#ecfdf5', border: '1.5px solid #a7f3d0', borderRadius: 10, cursor: 'pointer', color: '#059669', fontSize: 12, fontWeight: 700 }}>
                      <RotateCcw style={{ width: 14, height: 14 }} /> Yayına Al
                    </button>
                  </>
                )}
                {status !== 'deleted' && <button onClick={() => confirmDelete(p.id)}
                  disabled={remove.isPending}
                  aria-label={`${p.name} ürününü sil`}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0,
                    padding: '9px 16px', background: '#fff5f5', border: '1.5px solid #fecaca',
                    borderRadius: 10, cursor: 'pointer', color: '#dc2626', fontSize: 12, fontWeight: 700,
                    opacity: remove.isPending ? 0.7 : 1,
                  }}>
                  <Trash2 style={{ width: 14, height: 14 }} /> Sil
                </button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <form className="card" style={{ width: '100%', maxWidth: 480, maxHeight: '90vh', overflowY: 'auto', padding: 28, display: 'flex', flexDirection: 'column', gap: 12 }}
            onSubmit={e => { e.preventDefault(); save.mutate(editing) }}>
            <h3 style={{ fontSize: 17, fontWeight: 800, color: '#1a1a2e' }}>Ürünü Düzenle</h3>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>Ürün Adı
              <input className="field" required value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })} />
            </label>
            <label style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>Açıklama
              <textarea className="field" required rows={4} value={editing.description} onChange={e => setEditing({ ...editing, description: e.target.value })} />
            </label>
            {([['price', 'Satış Fiyatı (₺)'], ['discounted_price', 'İndirimli Fiyat (₺)']] as const).map(([key, label]) => (
              <label key={key} style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>{label}
                <input className="field" inputMode="decimal" required={key === 'price'} value={editing[key]}
                  onChange={e => setEditing({ ...editing, [key]: e.target.value })} />
                <span style={{ fontSize: 11, fontWeight: 400 }}>{pricePreview(editing[key])}</span>
              </label>
            ))}
            <label style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>Stok
              <input className="field" type="number" min="0" required value={editing.stock} onChange={e => setEditing({ ...editing, stock: e.target.value })} />
            </label>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
              <button type="button" onClick={() => setEditing(null)}
                style={{ padding: '10px 18px', background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: 10, fontSize: 13, fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
                İptal
              </button>
              <button type="submit"
                disabled={save.isPending || Number.isNaN(parsePrice(editing.price)) || (!!editing.discounted_price && Number.isNaN(parsePrice(editing.discounted_price)))}
                style={{ padding: '10px 18px', background: '#0F5EA8', color: '#fff', border: 'none', borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                {save.isPending ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject reason modal */}
      {rejectId !== null && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 100,
          background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20,
        }}>
          <div className="card" style={{ width: '100%', maxWidth: 420, padding: 28 }}>
            <h3 style={{ fontSize: 17, fontWeight: 800, color: '#1a1a2e', marginBottom: 6 }}>Reddetme Nedeni</h3>
            <p style={{ fontSize: 13, color: '#64748b', marginBottom: 16 }}>Satıcıya iletilecek reddetme gerekçesini girin.</p>
            <textarea className="field" value={rejectReason} onChange={e => setRejectReason(e.target.value)}
              placeholder="Örn: Ürün görseli eksik, açıklama yetersiz..." rows={3}
              style={{ marginBottom: 16, resize: 'vertical' }} />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => { setRejectId(null); setRejectReason('') }}
                style={{ padding: '10px 18px', background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: 10, fontSize: 13, fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
                İptal
              </button>
              <button onClick={() => reject.mutate({ id: rejectId!, reason: rejectReason || 'Uygun değil.' })}
                disabled={reject.isPending}
                style={{
                  padding: '10px 18px', background: '#dc2626', color: '#fff',
                  border: 'none', borderRadius: 10, fontSize: 13, fontWeight: 700, cursor: 'pointer',
                  opacity: reject.isPending ? 0.7 : 1,
                }}>
                {reject.isPending ? 'Reddediliyor...' : 'Reddet'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
