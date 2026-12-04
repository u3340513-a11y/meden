/**
 * Why: users type Turkish-formatted amounts; in a number input "1.500" was saved as 1.5 TL.
 * What: dots group thousands, comma (or a dot followed by 1-2 digits) marks decimals.
 * Input: raw text. Output: number, or NaN when the text is not an unambiguous amount.
 */
export function parsePrice(input: string): number {
  const text = input.replace(/[\s₺]|TL/gi, '')
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(text)) return Number(text.replace(/\./g, '').replace(',', '.'))
  if (/^\d+([.,]\d{1,2})?$/.test(text)) return Number(text.replace(',', '.'))
  return NaN
}

/** Live preview under a price input so the seller sees the amount that will be saved. */
export function pricePreview(input: string): string {
  if (!input) return ''
  const value = parsePrice(input)
  if (Number.isNaN(value)) return 'Geçersiz tutar. Örnek: 1500 veya 1.500,50'
  return `Kaydedilecek: ${value.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ₺`
}
