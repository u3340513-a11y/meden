import { useState, useRef, useEffect } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import api from '@/lib/api'
import { parsePrice, pricePreview } from '@/lib/price'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { Package, Upload, X, ImageIcon, ChevronRight, Info } from 'lucide-react'

const CONDITIONS = [
  { value: 'new', label: '🆕 Sıfır', desc: 'Hiç kullanılmamış, orijinal ambalajında' },
  { value: 'lightly_used', label: '✨ Az Kullanılmış', desc: 'Birkaç kez kullanılmış, kusursuz durumda' },
  { value: 'used', label: '♻️ İkinci El', desc: 'Kullanım izleri olabilir' },
]

const LABEL: React.CSSProperties = {
  fontSize: 12, fontWeight: 700, color: '#64748b',
  display: 'block', marginBottom: 7, textTransform: 'uppercase', letterSpacing: '0.06em',
}

const MAX_IMAGES = 10
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const HTTP_PAYLOAD_TOO_LARGE = 413

export default function SellerAddProductPage() {
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)

  const [form, setForm] = useState({
    name: '', description: '', category_id: '',
    price: '', discounted_price: '', stock: '1',
    condition: 'new',
  })
  const [images, setImages] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  // Sayfa herhangi bir yerine dosya bırakılırsa tarayıcının görseli açmasını engelle
  useEffect(() => {
    const prevent = (e: DragEvent) => { e.preventDefault() }
    window.addEventListener('dragover', prevent)
    window.addEventListener('drop', prevent)
    return () => {
      window.removeEventListener('dragover', prevent)
      window.removeEventListener('drop', prevent)
    }
  }, [])

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => { const { data } = await api.get('/categories'); return data.data ?? data },
  })

  const handleImages = (files: FileList | File[] | null) => {
    if (!files) return
    const incoming = Array.from(files)
    const validType = incoming.filter(f => ALLOWED_IMAGE_TYPES.includes(f.type))
    if (validType.length < incoming.length) toast.error('Sadece JPG, PNG veya WEBP görseller yüklenebilir.')
    const validSize = validType.filter(f => f.size <= MAX_IMAGE_BYTES)
    if (validSize.length < validType.length) toast.error('Görsel boyutu en fazla 5MB olabilir.')
    const arr = validSize.slice(0, MAX_IMAGES - images.length)
    if (arr.length === 0) return
    setImages(prev => [...prev, ...arr])
    setPreviews(prev => [...prev, ...arr.map(f => URL.createObjectURL(f))])
  }

  const removeImage = (idx: number) => {
    setImages(prev => prev.filter((_, i) => i !== idx))
    setPreviews(prev => prev.filter((_, i) => i !== idx))
  }

  const submit = useMutation({
    mutationFn: () => {
      const fd = new FormData()
      Object.entries(form).forEach(([k, v]) => {
        if (!v) return
        const isPrice = k === 'price' || k === 'discounted_price'
        fd.append(k, isPrice ? String(parsePrice(v)) : v)
      })
      images.forEach(img => fd.append('images[]', img))
      return api.post('/seller/products', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    },
    onSuccess: () => {
      toast.success('Ürün oluşturuldu! Onay bekleniyor.')
      navigate('/satis/urunlerim')
    },
    onError: (err: any) => {
      const errors = err.response?.data?.errors
      if (err.response?.status === HTTP_PAYLOAD_TOO_LARGE) toast.error('Görseller çok büyük. Daha küçük görseller seçin.')
      else if (errors) Object.values(errors).flat().forEach((m: any) => toast.error(String(m)))
      else toast.error(err.response?.data?.message || 'Ürün eklenemedi.')
    },
  })

  const isValid = form.name && form.description && form.category_id && parsePrice(form.price) >= 1 &&
    (!form.discounted_price || !Number.isNaN(parsePrice(form.discounted_price))) && form.stock && form.condition && images.length > 0

  return (
    <div className="animate-fade-in" style={{ maxWidth: 720 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <button onClick={() => navigate('/satis/urunlerim')}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', fontSize: 13, fontWeight: 600, padding: 0 }}>
          Ürünlerim
        </button>
        <ChevronRight style={{ width: 14, height: 14, color: '#cbd5e1' }} />
        <span style={{ fontSize: 13, color: '#1a1a2e', fontWeight: 700 }}>Yeni Ürün Ekle</span>
      </div>
      <h1 style={{ fontSize: 22, fontWeight: 800, color: '#1a1a2e', marginBottom: 24 }}>Yeni Ürün Ekle</h1>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

        {/* Condition */}
        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 15, fontWeight: 800, color: '#1a1a2e', marginBottom: 16 }}>Ürün Kondisyonu *</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))', gap: 10 }}>
            {CONDITIONS.map(c => (
              <button key={c.value} onClick={() => set('condition', c.value)} style={{
                padding: '14px 16px', borderRadius: 12, cursor: 'pointer', textAlign: 'left',
                border: form.condition === c.value ? '2px solid #0F5EA8' : '1.5px solid #e2e8f0',
                background: form.condition === c.value ? '#eff6ff' : '#fff',
                transition: 'all 0.15s',
              }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: form.condition === c.value ? '#0F5EA8' : '#1a1a2e', marginBottom: 4 }}>
                  {c.label}
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8', lineHeight: 1.4 }}>{c.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Basic Info */}
        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 15, fontWeight: 800, color: '#1a1a2e', marginBottom: 16 }}>Temel Bilgiler</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={LABEL}>Ürün Adı *</label>
              <input className="field" value={form.name} onChange={e => set('name', e.target.value)}
                placeholder="Ürününüzün tam adını girin" />
            </div>
            <div>
              <label style={LABEL}>Kategori *</label>
              <select className="field" value={form.category_id} onChange={e => set('category_id', e.target.value)}>
                <option value="">— Kategori Seçin —</option>
                {(categories as any[]).map((cat: any) => (
                  <optgroup key={cat.id} label={cat.name}>
                    <option value={cat.id}>{cat.name} (Genel)</option>
                    {cat.children?.map((sub: any) => (
                      <option key={sub.id} value={sub.id}>↳ {sub.name}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <div>
              <label style={LABEL}>Açıklama *</label>
              <textarea className="field" value={form.description} onChange={e => set('description', e.target.value)}
                rows={5} placeholder="Ürününüzü detaylı açıklayın (boyut, renk, malzeme, kullanım durumu...)"
                style={{ resize: 'vertical' }} />
            </div>
          </div>
        </div>

        {/* Pricing & Stock */}
        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 15, fontWeight: 800, color: '#1a1a2e', marginBottom: 16 }}>Fiyat & Stok</h2>
          <div className="stack-mobile" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
            <div>
              <label style={LABEL}>Satış Fiyatı (₺) *</label>
              <input className="field" type="text" inputMode="decimal"
                value={form.price} onChange={e => set('price', e.target.value)}
                placeholder="Örn: 1500" />
              <p style={{ fontSize: 11, color: '#64748b', marginTop: 5 }}>{pricePreview(form.price)}</p>
            </div>
            <div>
              <label style={LABEL}>İndirimli Fiyat (₺)</label>
              <input className="field" type="text" inputMode="decimal"
                value={form.discounted_price} onChange={e => set('discounted_price', e.target.value)}
                placeholder="İsteğe bağlı" />
              <p style={{ fontSize: 11, color: '#64748b', marginTop: 5 }}>{pricePreview(form.discounted_price)}</p>
            </div>
            <div>
              <label style={LABEL}>Stok Adedi *</label>
              <input className="field" type="number" min="1"
                value={form.stock} onChange={e => set('stock', e.target.value)}
                placeholder="1" />
            </div>
          </div>
          {form.discounted_price && parsePrice(form.discounted_price) >= parsePrice(form.price) && (
            <div style={{ display: 'flex', gap: 8, marginTop: 12, padding: '10px 14px', background: '#fff5f5', borderRadius: 10 }}>
              <Info style={{ width: 14, height: 14, color: '#ef4444', flexShrink: 0, marginTop: 1 }} />
              <p style={{ fontSize: 12, color: '#ef4444' }}>İndirimli fiyat, normal fiyattan düşük olmalıdır.</p>
            </div>
          )}
        </div>

        {/* Images */}
        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 15, fontWeight: 800, color: '#1a1a2e', marginBottom: 6 }}>Ürün Görselleri *</h2>
          <p style={{ fontSize: 12, color: '#94a3b8', marginBottom: 16 }}>
            En fazla 10 görsel ekleyebilirsiniz. İlk görsel kapak fotoğrafı olur. (JPG/PNG/WEBP, maks. 5MB)
          </p>

          {/* Preview grid */}
          {previews.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              {previews.map((src, idx) => (
                <div key={idx} style={{ position: 'relative', width: 90, height: 90 }}>
                  <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 10, border: '1.5px solid #e2e8f0' }} />
                  {idx === 0 && (
                    <span style={{ position: 'absolute', bottom: 4, left: 4, fontSize: 9, fontWeight: 700, background: '#0F5EA8', color: '#fff', padding: '2px 5px', borderRadius: 4 }}>
                      KAPAK
                    </span>
                  )}
                  <button onClick={() => removeImage(idx)} style={{
                    position: 'absolute', top: -6, right: -6, width: 20, height: 20,
                    borderRadius: '50%', background: '#ef4444', border: 'none', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <X style={{ width: 11, height: 11, color: '#fff' }} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {images.length < 10 && (
            <div onClick={() => fileRef.current?.click()}
              onDragOver={e => { e.preventDefault(); e.stopPropagation(); setDragOver(true) }}
              onDragEnter={e => { e.preventDefault(); e.stopPropagation(); setDragOver(true) }}
              onDragLeave={e => { e.preventDefault(); e.stopPropagation(); setDragOver(false) }}
              onDrop={e => {
                e.preventDefault(); e.stopPropagation(); setDragOver(false)
                handleImages(e.dataTransfer.files)
              }}
              style={{
                border: dragOver ? '2px dashed #0F5EA8' : '2px dashed #e2e8f0', borderRadius: 14, padding: '28px 20px',
                textAlign: 'center', cursor: 'pointer', transition: 'all 0.15s',
                background: dragOver ? '#eff6ff' : '#fafafa',
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = '#0F5EA8'; e.currentTarget.style.background = '#eff6ff' }}
              onMouseLeave={e => { if (!dragOver) { e.currentTarget.style.borderColor = '#e2e8f0'; e.currentTarget.style.background = '#fafafa' } }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px' }}>
                {previews.length > 0 ? <ImageIcon style={{ width: 20, height: 20, color: '#0F5EA8' }} /> : <Upload style={{ width: 20, height: 20, color: '#0F5EA8' }} />}
              </div>
              <p style={{ fontSize: 13, fontWeight: 600, color: '#1a1a2e', marginBottom: 4 }}>
                {previews.length > 0 ? 'Daha Fazla Görsel Ekle' : 'Görsel Yüklemek İçin Tıkla'}
              </p>
              <p style={{ fontSize: 11, color: '#94a3b8' }}>veya dosyaları sürükleyip bırakın</p>
            </div>
          )}
          <input ref={fileRef} type="file" accept="image/*" multiple style={{ display: 'none' }}
            onChange={e => handleImages(e.target.files)} />
        </div>

        {/* Submit */}
        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', paddingBottom: 40 }}>
          <button onClick={() => navigate('/satis/urunlerim')}
            style={{ padding: '12px 24px', background: '#f8fafc', border: '1.5px solid #e2e8f0', borderRadius: 12, fontSize: 14, fontWeight: 600, color: '#64748b', cursor: 'pointer' }}>
            İptal
          </button>
          <button onClick={() => submit.mutate()}
            disabled={!isValid || submit.isPending}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '12px 28px', background: '#059669', color: '#fff',
              border: 'none', borderRadius: 12, fontSize: 14, fontWeight: 700, cursor: 'pointer',
              opacity: (!isValid || submit.isPending) ? 0.6 : 1,
              boxShadow: '0 2px 8px rgba(5,150,105,0.3)',
            }}>
            <Package style={{ width: 16, height: 16 }} />
            {submit.isPending ? 'Gönderiliyor...' : 'Ürünü Yayınla'}
          </button>
        </div>
      </div>
    </div>
  )
}
