import { describe, it, expect } from 'vitest'
import {
  parseReceiptTokens,
  normalize,
  levenshtein,
  bestMatch,
  type ReceiptEntry,
} from '@/lib/scan-receipt'

// ─── parseReceiptTokens ───────────────────────────────────────────────────

// Token helper: creates a token at a given x,y with the given string
const t = (str: string, x: number, y: number) => ({ str, x, y })

describe('parseReceiptTokens', () => {
  it('parses a unit item (יח) with name and price on the same row', () => {
    // Simulates: קרוטונים אפויים לסלט | יח 1 | ₪ 13 .90 | ₪ 13 .90
    const tokens = [
      t('קרוטונים', 491, 118), t('אפויים', 461, 118), t('לסלט', 436, 118),
      t("'", 275, 118), t('יח', 276, 118), t('1', 286, 118),
      t('₪', 187, 118), t('13', 192, 118), t('.90', 203, 118),
      t('₪', 40, 118), t('13', 45, 118), t('.90', 56, 118),
    ]
    const entries = parseReceiptTokens(tokens)
    expect(entries).toHaveLength(1)
    expect(entries[0].rawName).toBe('קרוטונים אפויים לסלט')
    expect(entries[0].unitPrice).toBe(13.9)
  })

  it('parses a weight item (ק"ג) with name and price on the same row', () => {
    // Simulates: עגבניה | ק"ג 0.974 | ₪ 7 .90 | ₪ 7 .69
    const tokens = [
      t('עגבניה', 500, 466),
      t('ג', 254, 466), t('"', 257, 466), t('ק', 260, 466), t('0.974', 268, 466),
      t('₪', 193, 466), t('7', 198, 466), t('.90', 203, 466),
      t('₪', 40, 466), t('7', 45, 466), t('.69', 51, 466),
    ]
    const entries = parseReceiptTokens(tokens)
    expect(entries).toHaveLength(1)
    expect(entries[0].rawName).toBe('עגבניה')
    expect(entries[0].unitPrice).toBe(7.9)
  })

  it('parses multiple items', () => {
    const tokens = [
      // Row y=200: עגבניה 7.90
      t('עגבניה', 500, 200),
      t('₪', 193, 200), t('7', 198, 200), t('.90', 203, 200),
      t('₪', 40, 200), t('7', 45, 200), t('.69', 51, 200),
      // Row y=160: מלפפון 6.90
      t('מלפפון', 498, 160),
      t('₪', 193, 160), t('6', 198, 160), t('.90', 203, 160),
      t('₪', 40, 160), t('3', 45, 160), t('.56', 51, 160),
    ]
    const entries = parseReceiptTokens(tokens)
    expect(entries).toHaveLength(2)
    expect(entries[0].rawName).toBe('עגבניה')
    expect(entries[0].unitPrice).toBe(7.9)
    expect(entries[1].rawName).toBe('מלפפון')
    expect(entries[1].unitPrice).toBe(6.9)
  })

  it('skips discount rows (row with "-" at x<60)', () => {
    const tokens = [
      // Discount row
      t('-', 46, 290), t('₪', 48, 290), t('0', 53, 290), t('.83', 58, 290),
      t('מבצע', 525, 290),
    ]
    expect(parseReceiptTokens(tokens)).toHaveLength(0)
  })

  it('skips barcode-only rows', () => {
    const tokens = [
      t('7290016273397', 472, 106),
    ]
    expect(parseReceiptTokens(tokens)).toHaveLength(0)
  })

  it('returns empty for tokens with no price column', () => {
    const tokens = [
      t('סניף', 437, 694), t('פתח', 413, 694), t('תקווה', 385, 694),
    ]
    expect(parseReceiptTokens(tokens)).toHaveLength(0)
  })
})

// ─── normalize ────────────────────────────────────────────────────────────

describe('normalize', () => {
  it('lowercases and strips punctuation', () => {
    expect(normalize("גבינה 'עמק'")).toBe('גבינה עמק')
    expect(normalize('פסטה, אורז')).toBe('פסטה אורז')
  })

  it('collapses multiple spaces', () => {
    expect(normalize('חלב   תנובה')).toBe('חלב תנובה')
  })

  it('strips Hebrew quotation marks', () => {
    expect(normalize('מוצר״ א׳')).toBe('מוצר א')
  })
})

// ─── levenshtein ───────────────────────────────────────────────────────────

describe('levenshtein', () => {
  it('returns 0 for identical strings', () => {
    expect(levenshtein('חלב', 'חלב')).toBe(0)
  })

  it('returns length of string when other is empty', () => {
    expect(levenshtein('abc', '')).toBe(3)
    expect(levenshtein('', 'abc')).toBe(3)
  })

  it('counts single substitution', () => {
    expect(levenshtein('kitten', 'sitten')).toBe(1)
  })

  it('counts insertions and deletions', () => {
    expect(levenshtein('חלב', 'חלבה')).toBe(1)
    expect(levenshtein('חלבה', 'חלב')).toBe(1)
  })
})

// ─── bestMatch ────────────────────────────────────────────────────────────

describe('bestMatch', () => {
  const entries: ReceiptEntry[] = [
    { rawName: 'עגבניה', unitPrice: 7.9 },
    { rawName: 'פסטה צינורות אסם 500', unitPrice: 4.9 },
    { rawName: 'שמן חמניות מילומור 1', unitPrice: 9.9 },
    { rawName: 'אבוקדו', unitPrice: 7.8 },
  ]

  it('matches exact substring (cart name inside receipt name)', () => {
    expect(bestMatch('פסטה', entries)?.unitPrice).toBe(4.9)
  })

  it('matches exact substring (receipt name inside cart name)', () => {
    expect(bestMatch('עגבניה שרי', entries)?.unitPrice).toBe(7.9)
  })

  it('returns null when no entry is close enough', () => {
    expect(bestMatch('קוקה קולה', entries)).toBeNull()
  })

  it('returns null for empty entries', () => {
    expect(bestMatch('חלב', [])).toBeNull()
  })

  it('is case-insensitive', () => {
    const latin: ReceiptEntry[] = [{ rawName: 'Olive Oil', unitPrice: 29.9 }]
    expect(bestMatch('olive oil', latin)?.unitPrice).toBe(29.9)
  })
})
