# PredictionScreen — remaining polish items

## Completed
- [x] Chart takes ~46% of screen with 3 colored series lines
- [x] End-of-line labels (0,5% / 0,5% / 0,4%) render correctly via absolute-positioned divs
- [x] Green dot (r=8) at end of lowest series (orange line)
- [x] All 7 outcome rows + Predict button fit in 1920px
- [x] Colored dashes under first 3 outcomes (green, blue, orange), faint for rest
- [x] Pill borders with subtle gray (#48484A)
- [x] Toolbar with volume, timeframes, MAX highlighted, filter icon
- [x] Header with nav buttons, flag icon, title, calendar icon + meta
- [x] Line stroke thinned to 2px (matching reference)
- [x] Outcome rows tightened to 18px padding, no border on last row
- [x] Predict button bottom padding increased to 48px
- [x] Calendar icon opacity raised to 0.7 for visibility
- [x] Row separators subtled to #18181a

## Non-fixable platform differences vs reference
- Chart line shapes differ (synthetic random data vs real market data)
- Reference has iOS status bar (intentionally omitted per user request)
- Font rendering differs slightly between Remotion headless Chrome and iOS native
- Chart is intentionally larger than reference per user request (60%+ of screen)
