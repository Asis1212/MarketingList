# F-002 — Scan Receipt to Auto-fill Prices
**Priority:** 🟡 P2 · **Status:** Done

## Goal
Let the user upload a digital receipt PDF inside the "סיום קנייה" dialog.
The app extracts the text layer from the PDF in the browser using PDF.js (no server, no OCR), parses the receipt to extract unit prices, and matches them against the cart items.
Matched prices are pre-filled automatically; unmatched items stay blank.

## User flow
```
"סיום קנייה" dialog opens
  → "העלה קבלה PDF" button appears above the price list
  → user taps it → native file picker opens (PDF only)
  → PDF.js extracts text in the browser → matched prices fill in
  → unmatched rows show a yellow highlight
  → user edits any missing/wrong prices → "סיים קנייה" as normal
```

## Architecture

### No API route needed
PDF text extraction runs entirely in the browser with PDF.js. No file is sent to any server.

### Dependency
```
pdfjs-dist  (already installed)
```
PDF.js reads the text layer of a digital receipt (from an email or store app). No language pack download needed — it reads existing text, not images.

### Why PDF and not photo
Digital receipts from Israeli supermarket apps (Rami Levi, etc.) are PDFs with a proper text layer.
Photos produce noisy OCR output with Hebrew bidi control characters mixed with Latin garbage, making parsing unreliable.

### Client — `CompletePurchaseDialog`
1. Add a hidden `<input type="file" accept="application/pdf" ref={fileInputRef}>`.
2. Add a "העלה קבלה PDF" button (file icon) above the price list. On click: trigger `fileInputRef.current.click()`.
3. On file selected: call `scanReceiptPdf(file, cartItems)`.
4. While scanning: show a spinner on the button, disable other controls.
5. On success: merge returned prices into `prices` state. Mark rows whose id appears in `unmatched` with a yellow ring (`ring-2 ring-yellow-400`).
6. On error: show a toast "העלאה נכשלה, מלא ידנית".

### Utility — `src/lib/scan-receipt.ts`
```
scanReceiptPdf(file: File, cartItems: { id: number; name: string }[])
  → Promise<{ matches: { id: number; unitPrice: number }[]; unmatched: number[] }>
```

**Step 1 — Extract text items with positions**
Use PDF.js `getTextContent()` — returns an array of `{ str, transform }` items where `transform[4]` = x and `transform[5]` = y.

**Step 2 — Group tokens by row (y position)**
Tokens within 4px of each other in y belong to the same row.

**Step 3 — Parse each row into (name, unitPrice)**

The Rami Levi PDF layout (tokens grouped by x column, RTL):
| x range | content |
|---------|---------|
| ~400–550 | Product name (Hebrew, may span 2 y rows for the name + barcode below) |
| ~270–290 | Quantity unit (`יח` / `ק"ג`) + quantity value |
| ~185–210 | Unit price — `₪` then digits then `.XX` |
| ~40–60   | Line total — `₪` then digits then `.XX` |

For each row:
- Collect name tokens (x > 350, excluding barcode rows which are only digits).
- Collect unit price tokens (185 ≤ x ≤ 215): join `₪` + integer + `.XX` → parse as number.
- If name and unit price are present → emit `{ rawName, unitPrice }`.

Skip discount rows (line starting with `-` at x≈46).

**Step 4 — Fuzzy match against cart items**
Same as before: normalize → substring check → Levenshtein with ≤40% ratio threshold.

## File validation
| Situation | Behaviour |
|-----------|-----------|
| File > 10 MB | Toast "הקובץ גדול מדי"; abort |
| Non-PDF MIME | Toast "יש לבחור קובץ PDF"; abort |
| PDF.js error | Toast "העלאה נכשלה, מלא ידנית" |
| No prices found | Toast "לא נמצאו מחירים בקבלה"; all items unmatched |

## Done when
- Tapping "העלה קבלה PDF" opens the file picker filtered to PDFs.
- After uploading a valid Rami Levi receipt PDF, matched item prices are pre-filled.
- Items the parser could not match remain blank and show a yellow highlight.
- Submitting the dialog after scanning works exactly as before.
- No file data leaves the device.
