import Tesseract from 'tesseract.js'

export interface ScanResult {
  matches: { id: number; unitPrice: number }[]
  unmatched: number[]
}

// ─── Receipt line parser ───────────────────────────────────────────────────

// Matches a standalone price line: "12.90", "12,90", "12.9 ₪" etc.
const PRICE_ONLY = /^\s*(\d+[.,]\d{1,2})\s*₪?\s*$/

// Matches a line that ends with a price: "חלב תנובה 3%    6.90"
const NAME_AND_PRICE = /^(.+?)\s{2,}(\d+[.,]\d{1,2})\s*₪?\s*$/

function parsePrice(raw: string): number {
  return parseFloat(raw.replace(',', '.'))
}

export interface ReceiptEntry {
  rawName: string
  price: number
}

export function parseReceiptText(text: string): ReceiptEntry[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  const entries: ReceiptEntry[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // Price-only line — combine with previous line(s) as the product name
    const priceOnly = PRICE_ONLY.exec(line)
    if (priceOnly) {
      // Look back up to 2 lines for the name, skip any lines that are also price-only
      let name = ''
      for (let back = 1; back <= 2; back++) {
        const prev = lines[i - back]
        if (!prev) break
        if (PRICE_ONLY.exec(prev)) break
        name = prev + (name ? ' ' + name : '')
        // Stop as soon as we have a non-empty, non-price line
        break
      }
      if (name) {
        entries.push({ rawName: name, price: parsePrice(priceOnly[1]) })
      }
      continue
    }

    // Name + price on the same line
    const nameAndPrice = NAME_AND_PRICE.exec(line)
    if (nameAndPrice) {
      entries.push({ rawName: nameAndPrice[1].trim(), price: parsePrice(nameAndPrice[2]) })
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
    // suppress verbose Tesseract progress logs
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
      matches.push({ id: item.id, unitPrice: match.price })
    } else {
      unmatched.push(item.id)
    }
  }

  return { matches, unmatched }
}
