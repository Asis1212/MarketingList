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
  it('parses name and price on the same line (separated by multiple spaces)', () => {
    const text = 'חלב תנובה 3%    6.90'
    const entries = parseReceiptText(text)
    expect(entries).toHaveLength(1)
    expect(entries[0].rawName).toBe('חלב תנובה 3%')
    expect(entries[0].price).toBe(6.9)
  })

  it('parses price-only line using the previous line as the name', () => {
    const text = 'מיץ תפוזים טרופיקנה 1 ליטר\n12.90'
    const entries = parseReceiptText(text)
    expect(entries).toHaveLength(1)
    expect(entries[0].rawName).toBe('מיץ תפוזים טרופיקנה 1 ליטר')
    expect(entries[0].price).toBe(12.9)
  })

  it('handles comma as decimal separator', () => {
    const text = 'לחם אחיד    7,90'
    const entries = parseReceiptText(text)
    expect(entries).toHaveLength(1)
    expect(entries[0].price).toBe(7.9)
  })

  it('handles ₪ symbol on price-only line', () => {
    const text = 'ביצים L\n15.90 ₪'
    const entries = parseReceiptText(text)
    expect(entries).toHaveLength(1)
    expect(entries[0].price).toBe(15.9)
  })

  it('parses multiple entries from a realistic receipt', () => {
    const text = [
      'חלב תנובה 3%    6.90',
      'לחם אחיד        7.90',
      'עגבניות שרי',
      '12.50',
      'שמן זית         29.90',
    ].join('\n')
    const entries = parseReceiptText(text)
    expect(entries).toHaveLength(4)
    expect(entries.map((e) => e.price)).toEqual([6.9, 7.9, 12.5, 29.9])
  })

  it('skips lines that have no recognisable price pattern', () => {
    const text = [
      'רשימת פריטים',
      'תאריך: 30/12/2026',
      'חלב    6.90',
    ].join('\n')
    const entries = parseReceiptText(text)
    expect(entries).toHaveLength(1)
    expect(entries[0].rawName).toBe('חלב')
  })

  it('returns empty array for text with no prices', () => {
    expect(parseReceiptText('כותרת קבלה\nתאריך\nסניף')).toEqual([])
  })

  it('does not use a price-only line as the name for the next price-only line', () => {
    // Two consecutive price-only lines — second should not get first as its name
    const text = '12.00\n15.00'
    const entries = parseReceiptText(text)
    // Neither has a valid name so neither should produce an entry
    expect(entries).toHaveLength(0)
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
    { rawName: 'חלב תנובה 3%', price: 6.9 },
    { rawName: 'לחם אחיד', price: 7.9 },
    { rawName: 'ביצים L גדולות', price: 15.9 },
    { rawName: 'שמן זית', price: 29.9 },
  ]

  it('matches when cart name is a substring of receipt name', () => {
    const result = bestMatch('חלב', entries)
    expect(result?.price).toBe(6.9)
  })

  it('matches when receipt name is a substring of cart name', () => {
    const result = bestMatch('לחם אחיד טחון', entries)
    expect(result?.price).toBe(7.9)
  })

  it('matches via Levenshtein for a minor typo', () => {
    // 'ביצים' vs 'ביצים L גדולות' — includes match
    const result = bestMatch('ביצים', entries)
    expect(result?.price).toBe(15.9)
  })

  it('returns null when no entry is close enough', () => {
    const result = bestMatch('אבקת כביסה', entries)
    expect(result).toBeNull()
  })

  it('returns null for empty entries list', () => {
    expect(bestMatch('חלב', [])).toBeNull()
  })

  it('is case-insensitive via normalize', () => {
    const latin: ReceiptEntry[] = [{ rawName: 'Milk Full Fat', price: 5.0 }]
    const result = bestMatch('milk full fat', latin)
    expect(result?.price).toBe(5.0)
  })
})
