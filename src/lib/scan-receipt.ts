import Tesseract from 'tesseract.js'

export interface ScanResult {
  matches: { id: number; unitPrice: number }[]
  unmatched: number[]
}

// ─── Receipt line parser ───────────────────────────────────────────────────

export interface ReceiptEntry {
  rawName: string
  unitPrice: number
}

// Israeli receipt price line: contains "x <number>" where number is the unit price.
// e.g. "4.41  ק"פ 0.496 x  8.90  104" or "17.80  יחידה 2 x  8.90"
const PRICE_LINE = /\bx\s+(\d+[.,]\d{1,2})/

function isPriceLine(line: string): boolean {
  return PRICE_LINE.test(line)
}

function isDiscountLine(line: string): boolean {
  return line.startsWith('-')
}

function isBarcodeOnlyLine(line: string): boolean {
  return /^\d{6,}$/.test(line)
}

function parseUnitPrice(line: string): number {
  const m = PRICE_LINE.exec(line)
  if (!m) return NaN
  return parseFloat(m[1].replace(',', '.'))
}

export function parseReceiptText(text: string): ReceiptEntry[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  const entries: ReceiptEntry[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    if (!isPriceLine(line)) continue
    if (isDiscountLine(line)) continue

    // Find the previous non-empty line as the product name
    const prev = lines[i - 1] ?? ''

    // Skip if no previous line, or previous line is itself a price/discount/barcode line
    if (!prev) continue
    if (isPriceLine(prev)) continue
    if (isDiscountLine(prev)) continue
    if (isBarcodeOnlyLine(prev)) continue

    const unitPrice = parseUnitPrice(line)
    if (isNaN(unitPrice) || unitPrice <= 0) continue

    entries.push({ rawName: prev, unitPrice })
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

export function bestMatch(
  cartName: string,
  entries: ReceiptEntry[]
): ReceiptEntry | null {
  const normCart = normalize(cartName)
  let best: ReceiptEntry | null = null
  let bestScore = Infinity

  for (const entry of entries) {
    const normReceipt = normalize(entry.rawName)

    // Direct substring match — high confidence
    if (normReceipt.includes(normCart) || normCart.includes(normReceipt)) {
      return entry
    }

    // Levenshtein fallback
    const dist = levenshtein(normCart, normReceipt)
    const ratio = dist / Math.max(normCart.length, normReceipt.length)
    if (ratio < bestScore) {
      bestScore = ratio
      best = entry
    }
  }

  // Accept if edit distance is at most 40% of the longer string
  return bestScore <= 0.4 ? best : null
}

// ─── Public API ────────────────────────────────────────────────────────────

export async function scanReceipt(
  file: File,
  cartItems: { id: number; name: string }[]
): Promise<ScanResult> {
  const { data: { text } } = await Tesseract.recognize(file, 'heb+eng', {
    logger: () => {},
  })

  const entries = parseReceiptText(text)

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
