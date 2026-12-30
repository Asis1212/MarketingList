import type { TextItem } from 'pdfjs-dist/types/src/display/api'

export interface ScanResult {
  matches: { id: number; unitPrice: number }[]
  unmatched: number[]
}

export interface ReceiptEntry {
  rawName: string
  unitPrice: number
}

// ─── PDF text extraction ───────────────────────────────────────────────────

interface PdfToken {
  str: string
  x: number
  y: number
}

async function extractTokens(file: File): Promise<PdfToken[]> {
  const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist')
  GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url
  ).toString()

  const buffer = await file.arrayBuffer()
  const doc = await getDocument({
    data: new Uint8Array(buffer),
    useWorkerFetch: false,
    useSystemFonts: true,
  }).promise

  const tokens: PdfToken[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    for (const item of content.items as TextItem[]) {
      if (item.str.trim()) {
        tokens.push({ str: item.str, x: Math.round(item.transform[4]), y: Math.round(item.transform[5]) })
      }
    }
  }
  return tokens
}

// ─── Receipt parser ────────────────────────────────────────────────────────

// Rami Levi PDF column layout (approximate x ranges):
//   Name tokens:       x > 350  (Hebrew product name, RTL)
//   Unit price tokens: 180 ≤ x ≤ 220  (₪, integer part, ".XX")
//   Discount marker:   x ≈ 46, str = "-"

function groupByRow(tokens: PdfToken[]): Map<number, PdfToken[]> {
  const rows = new Map<number, PdfToken[]>()
  for (const t of tokens) {
    // Snap y to nearest 4px bucket so tokens on the same visual row merge
    const bucket = Math.round(t.y / 4) * 4
    if (!rows.has(bucket)) rows.set(bucket, [])
    rows.get(bucket)!.push(t)
  }
  return rows
}

function joinPrice(tokens: PdfToken[]): number {
  // Price tokens look like: ["₪", "16", ".90"] or ["₪", "9", ".90"]
  const parts = tokens
    .filter((t) => t.str !== '₪' && /^[\d.,]+$/.test(t.str))
    .map((t) => t.str)
  if (parts.length === 0) return NaN
  return parseFloat(parts.join('').replace(',', '.'))
}

function isBarcodeLine(tokens: PdfToken[]): boolean {
  return tokens.every((t) => /^[\d]+$/.test(t.str))
}

export function parseReceiptTokens(tokens: PdfToken[]): ReceiptEntry[] {
  const rows = groupByRow(tokens)
  const sortedYs = [...rows.keys()].sort((a, b) => b - a) // top→bottom (PDF y is bottom-up)

  const entries: ReceiptEntry[] = []
  let pendingName = ''

  for (const y of sortedYs) {
    const row = rows.get(y)!

    // Name tokens: x > 350, not barcode-only
    const nameTokens = row.filter((t) => t.x > 350 && !/^\d{6,}$/.test(t.str))
    // Unit price tokens: 180 ≤ x ≤ 220
    const priceTokens = row.filter((t) => t.x >= 180 && t.x <= 220)
    // Discount marker
    const isDiscount = row.some((t) => t.x < 60 && t.str === '-')

    if (isDiscount) {
      pendingName = ''
      continue
    }

    const hasName = nameTokens.length > 0 && !isBarcodeLine(nameTokens)
    const hasPrice = priceTokens.length > 0

    if (hasName && hasPrice) {
      // Full item row: name + unit price on the same row
      const rawName = nameTokens
        .sort((a, b) => b.x - a.x) // RTL: highest x first
        .map((t) => t.str)
        .join(' ')
        .trim()
      const unitPrice = joinPrice(priceTokens)
      if (!isNaN(unitPrice) && unitPrice > 0) {
        entries.push({ rawName, unitPrice })
      }
      pendingName = ''
    } else if (hasName && !hasPrice) {
      // Name-only row (product name without price — price is on the next row)
      pendingName = nameTokens
        .sort((a, b) => b.x - a.x)
        .map((t) => t.str)
        .join(' ')
        .trim()
    } else if (!hasName && hasPrice && pendingName) {
      // Price row for a pending name
      const unitPrice = joinPrice(priceTokens)
      if (!isNaN(unitPrice) && unitPrice > 0) {
        entries.push({ rawName: pendingName, unitPrice })
      }
      pendingName = ''
    } else {
      pendingName = ''
    }
  }

  return entries
}

// ─── Fuzzy matching ────────────────────────────────────────────────────────

export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/['"״׳,.\-()[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  )
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] =
        a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1]
          : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    }
  }
  return dp[m][n]
}

// Strip common Hebrew plural/possessive suffixes to get a rough stem.
function stem(word: string): string {
  return word
    .replace(/ים$/, '')   // masculine plural: מלפפונים→מלפפונ
    .replace(/ות$/, '')   // feminine plural: בננות→בננ
    .replace(/יות$/, '')  // feminine plural variant
    .replace(/ון$/, '')   // diminutive/singular: מלפפון→מלפפ
    .replace(/ה$/, '')    // feminine singular
    .replace(/ן$/, '')    // final nun variant
    .replace(/ו$/, '')    // possessive/suffix variant
}

// Extract individual words from a normalized string and stem each one.
function stemWords(s: string): string[] {
  return s.split(' ').filter(Boolean).map(stem).filter((w) => w.length >= 3)
}

function stemsOverlap(aStems: string[], bStems: string[]): boolean {
  if (aStems.length === 0 || bStems.length === 0) return false
  // For multi-word cart names, require ALL cart stems to find a match in the receipt.
  // For single-word cart names, one match is enough.
  if (aStems.length === 1) {
    return bStems.some((b) => aStems[0].startsWith(b) || b.startsWith(aStems[0]))
  }
  return aStems.every((a) => bStems.some((b) => a.startsWith(b) || b.startsWith(a)))
}

export function bestMatch(
  cartName: string,
  entries: ReceiptEntry[]
): ReceiptEntry | null {
  const normCart = normalize(cartName)
  const cartStems = stemWords(normCart)

  let best: ReceiptEntry | null = null
  let bestScore = Infinity

  for (const entry of entries) {
    const normReceipt = normalize(entry.rawName)

    // 1. Direct substring match on normalized strings
    if (normReceipt.includes(normCart) || normCart.includes(normReceipt)) {
      return entry
    }

    // 2. Stem-word match: any cart word stem overlaps any receipt word stem
    const receiptStems = stemWords(normReceipt)
    if (stemsOverlap(cartStems, receiptStems)) {
      return entry
    }

    // 3. Levenshtein fallback on full normalized strings
    const dist = levenshtein(normCart, normReceipt)
    const ratio = dist / Math.max(normCart.length, normReceipt.length)
    if (ratio < bestScore) {
      bestScore = ratio
      best = entry
    }
  }

  return bestScore <= 0.4 ? best : null
}

// ─── Public API ────────────────────────────────────────────────────────────

export async function scanReceiptPdf(
  file: File,
  cartItems: { id: number; name: string }[]
): Promise<ScanResult> {
  const tokens = await extractTokens(file)
  const entries = parseReceiptTokens(tokens)

  if (entries.length === 0) {
    return { matches: [], unmatched: cartItems.map((i) => i.id) }
  }

  const matches: { id: number; unitPrice: number }[] = []
  const unmatched: number[] = []

  for (const item of cartItems) {
    const match = bestMatch(item.name, entries)
    if (match) {
      matches.push({ id: item.id, unitPrice: match.unitPrice })
    } else {
      unmatched.push(item.id)
    }
  }

  return { matches, unmatched }
}
