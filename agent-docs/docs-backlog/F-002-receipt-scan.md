# F-002 — Scan Receipt to Auto-fill Prices
**Priority:** 🟡 P2 · **Status:** New

## Goal
Let the user photograph (or upload) the store receipt inside the "סיום קנייה" dialog.
The app runs OCR on the image in the browser using Tesseract.js (free, no API key), parses the receipt text to extract prices, and matches them against the cart items.
Matched prices are pre-filled automatically; items that could not be matched stay blank so the user can fill them in manually.

## User flow
```
"סיום קנייה" dialog opens
  → "סרוק קבלה" button appears above the price list
  → user taps it → native camera / file picker opens
  → OCR runs in the browser → spinner replaces the button while parsing
  → matched prices fill in; unmatched rows show a yellow highlight
  → user edits any missing/wrong prices → "סיים קנייה" as normal
```

## Architecture

### No API route needed
OCR runs entirely in the browser with Tesseract.js. No image is sent to any server.

### Dependency
```
npm install tesseract.js
```
Tesseract.js downloads the Hebrew + English language pack (~10 MB) on first use and caches it in IndexedDB. Subsequent scans are fast.

### Client — `CompletePurchaseDialog`
1. Add a hidden `<input type="file" accept="image/*" capture="environment" ref={fileInputRef}>`.
2. Add a `"סרוק קבלה"` button (camera icon) above the price list. On click: trigger `fileInputRef.current.click()`.
3. On file selected: call `scanReceipt(file, cartItems)` — a pure utility function (see below).
4. While scanning: show a spinner on the button, disable other controls.
5. On success: merge returned prices into `prices` state. Mark rows whose id appears in `unmatched` with a yellow ring (`ring-2 ring-yellow-400`).
6. On error: show a toast "הסריקה נכשלה, מלא ידנית"; leave all prices as-is.

### Utility — `src/lib/scan-receipt.ts`
```
scanReceipt(file: File, cartItems: { id: number; name: string }[])
  → Promise<{ matches: { id: number; unitPrice: number }[]; unmatched: number[] }>
```

**Step 1 — OCR**
```ts
import Tesseract from 'tesseract.js'
const { data: { text } } = await Tesseract.recognize(file, 'heb+eng', { logger: () => {} })
```

**Step 2 — Parse receipt lines into (name, price) entries**

Israeli receipts have two layouts:
- Same line: `חלב תנובה 3%    6.90`
- Price on next line (product name too long):
  ```
  מיץ תפוזים טרופיקנה 1 ליטר
  12.90
  ```

Use a **sliding-window parser**:
1. Split text into lines, trim each.
2. Walk lines with an index `i`. For each line:
   - If the line matches `PRICE_ONLY` (`^\d+[.,]\d{2}$` or `^\d+[.,]\d{1,2}\s*₪?$`):
     → treat line `i-1` (and optionally `i-2`) as the product name, price = this line.
   - Else if the line matches `NAME_AND_PRICE` (`.+\s+\d+[.,]\d{2}$`):
     → split on the last whitespace run before the number; name = left part, price = right part.
   - Otherwise: skip.
3. Result: array of `{ rawName: string; price: number }`.

**Step 3 — Fuzzy match against cart items**

For each cart item, find the best-matching receipt entry:
1. Normalize both strings: strip punctuation, collapse whitespace, lowercase.
2. Try `receiptName.includes(cartName)` or `cartName.includes(receiptName)`.
3. If no direct include match, compute Levenshtein distance (small inline implementation, no library).
   - Accept match if `distance / max(len1, len2) ≤ 0.4` (at most 40% edit distance).
4. Take the receipt entry with the lowest distance. If no entry passes the threshold → unmatched.

**Step 4 — Return**
```ts
return { matches: [...], unmatched: [...] }
```

### Levenshtein (inline, no library)
~15-line standard DP implementation. Only called on strings that failed `includes`, so it runs on a small set.

## File validation (client-side, before OCR)
| Situation | Behaviour |
|-----------|-----------|
| File > 10 MB | Show toast "הקובץ גדול מדי (מקסימום 10MB)"; abort |
| Non-image MIME type | Show toast "יש לבחור קובץ תמונה"; abort |
| Tesseract error | Show toast "הסריקה נכשלה, מלא ידנית"; leave prices unchanged |
| No prices found in text | Show toast "לא נמצאו מחירים בקבלה"; all items unmatched |

## Done when
- Tapping "סרוק קבלה" opens the camera/file picker on mobile.
- After a valid receipt photo, matched item prices are pre-filled with the correct ₪ values.
- Items whose name wraps to the next line on the receipt are matched correctly.
- Items the parser could not match remain blank and show a yellow highlight.
- Submitting the dialog after scanning works exactly as before.
- No image data leaves the device.

## Open questions
- Should the parser also try to extract the store name and receipt total and pre-fill those fields? (Nice to have, can be added later.)
- File size limit: 10 MB is conservative for a phone photo. Can tighten to 5 MB if needed.
