import { describe, it, expect } from 'vitest'
import {
  parseReceiptText,
  normalize,
  levenshtein,
  bestMatch,
  type ReceiptEntry,
} from '@/lib/scan-receipt'

// ─── parseReceiptText ──────────────────────────────────────────────────────

describe('parseReceiptText', () => {
  it('parses a basic two-line entry (weight item)', () => {
    const text = 'פלפל אדום\n4.41  ק"פ 0.496 x  8.90  104'
    const entries = parseReceiptText(text)
    expect(entries).toHaveLength(1)
    expect(entries[0].rawName).toBe('פלפל אדום')
    expect(entries[0].unitPrice).toBe(8.9)
  })

  it('parses a fixed-quantity entry', () => {
    const text = 'מרבה סלים דליס\n17.80  יחידה 2 x  8.90'
    const entries = parseReceiptText(text)
    expect(entries).toHaveLength(1)
    expect(entries[0].rawName).toBe('מרבה סלים דליס')
    expect(entries[0].unitPrice).toBe(8.9)
  })

  it('ignores a standalone discount line', () => {
    const text = '-0.82  פלפל אדום ב5.9 מנגבל 3ל'
    expect(parseReceiptText(text)).toHaveLength(0)
  })

  it('parses multiple items correctly', () => {
    const text = [
      'פלפל אדום',
      '4.41  ק"פ 0.496 x  8.90  104',
      'חציל',
      '4.74  ק"פ 0.616 x  7.70  106',
    ].join('\n')
    const entries = parseReceiptText(text)
    expect(entries).toHaveLength(2)
    expect(entries[0]).toEqual({ rawName: 'פלפל אדום', unitPrice: 8.9 })
    expect(entries[1]).toEqual({ rawName: 'חציל', unitPrice: 7.7 })
  })

  it('skips price line with no preceding name line (first line)', () => {
    const text = '17.80  יחידה 2 x  8.90'
    expect(parseReceiptText(text)).toHaveLength(0)
  })

  it('skips price line whose preceding line is also a price line', () => {
    const text = [
      'שם פריט',
      '4.41  ק"פ 0.496 x  8.90  104',
      '17.80  יחידה 2 x  8.90',
    ].join('\n')
    // First entry valid; second has a price line as its preceding line → skip
    const entries = parseReceiptText(text)
    expect(entries).toHaveLength(1)
    expect(entries[0].rawName).toBe('שם פריט')
  })

  it('ignores discount line attached to an item', () => {
    const text = [
      'פלפל אדום',
      '4.41  ק"פ 0.496 x  8.90  104',
      '-0.82  פלפל אדום ב5.9 מנגבל 3ל',
    ].join('\n')
    // Discount line starts with '-', not a price line pattern, so only 1 entry
    const entries = parseReceiptText(text)
    expect(entries).toHaveLength(1)
    expect(entries[0].unitPrice).toBe(8.9)
  })

  it('handles comma as decimal separator in unit price', () => {
    const text = 'לחם אחיד\n7.90  יחידה 1 x  7,90'
    const entries = parseReceiptText(text)
    expect(entries).toHaveLength(1)
    expect(entries[0].unitPrice).toBe(7.9)
  })

  it('returns empty array for text with no price lines', () => {
    expect(parseReceiptText('כותרת קבלה\nתאריך\nסניף')).toEqual([])
  })
})

// ─── normalize ────────────────────────────────────────────────────────────

describe('normalize', () => {
  it('lowercases and strips punctuation', () => {
    expect(normalize('חלב 3%')).toBe('חלב 3%')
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
    { rawName: 'פלפל אדום', unitPrice: 8.9 },
    { rawName: 'לחם אחיד', unitPrice: 7.9 },
    { rawName: 'ביצים L גדולות', unitPrice: 15.9 },
    { rawName: 'שמן זית', unitPrice: 29.9 },
  ]

  it('matches when cart name is a substring of receipt name', () => {
    const result = bestMatch('פלפל', entries)
    expect(result?.unitPrice).toBe(8.9)
  })

  it('matches when receipt name is a substring of cart name', () => {
    const result = bestMatch('לחם אחיד טחון', entries)
    expect(result?.unitPrice).toBe(7.9)
  })

  it('matches via substring for partial name', () => {
    const result = bestMatch('ביצים', entries)
    expect(result?.unitPrice).toBe(15.9)
  })

  it('returns null when no entry is close enough', () => {
    const result = bestMatch('אבקת כביסה', entries)
    expect(result).toBeNull()
  })

  it('returns null for empty entries list', () => {
    expect(bestMatch('חלב', [])).toBeNull()
  })

  it('is case-insensitive via normalize', () => {
    const latin: ReceiptEntry[] = [{ rawName: 'Milk Full Fat', unitPrice: 5.0 }]
    const result = bestMatch('milk full fat', latin)
    expect(result?.unitPrice).toBe(5.0)
  })
})
