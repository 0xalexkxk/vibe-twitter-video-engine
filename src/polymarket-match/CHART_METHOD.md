# Polymarket Chart Method

Captured from `https://polymarket.com/sports/world-cup/fifwc-eng-cdr-2026-07-01` on 2026-07-01.

Raw inspection files:

- `C:/Users/alexk/OneDrive/Рабочий стол/polymarket-remotion-match/raw-capture/chart-method/live-chart-full.svg`
- `C:/Users/alexk/OneDrive/Рабочий стол/polymarket-remotion-match/raw-capture/chart-method/chart-method-inspection.json`
- `C:/Users/alexk/OneDrive/Рабочий стол/polymarket-remotion-match/raw-capture/chart-method/js/`

Observed implementation:

- Chart is rendered as SVG with VisX/d3.
- Each market line is generated with d3 `line(...)` using `curveMonotoneX`.
- The visible SVG has 9 paths: 3 white underlay paths, 3 colored base paths, and 3 hidden shimmer paths.
- Plot path domain is `684 x 124`; grid extends wider to the right-axis area.
- Y mapping is `probability -> (1 - probability) * 124`.
- Grid rows are `0, 25, 50, 75, 100` with stroke dash `1,3`.
- Underlay stroke is `rgb(244, 245, 246)`, width `2`.
- Colored line stroke width is `1.75`, `pathLength=1`, `stroke-dasharray="1 1"`.
- Shimmer paths use stroke width `2.75`, `stroke-dasharray="0 1"`, and opacity `0` in the captured resting state.
- Endpoint markers are rendered after the paths as a `<g class="pointer-events-none">` per series.
- Each endpoint has a solid circle with `r=4`, plus a second pulse circle with the same `r=4` and fill color.
- Captured pulse frame showed opacity about `0.391` and scale about `2.046`.
- JS pulse method: wait `850ms`; main dot scales `0 -> 1` over `0.1s`; pulse starts at opacity `.6`, scale `1`, then animates to opacity `0`, scale `4` over `2.25s`, with `.7s` delay and `1s` repeat delay.
- Polymarket can use a path-length load reveal, but this Remotion version keeps the chart visible from frame 0.
- Live updates/backfilled segments use clip-path/dash behavior on Polymarket. This Remotion version trims the exact captured cubic paths to the current live x-position instead of using a hard rectangular clip. It starts with most of the historical chart visible, slowly advances through a flatter pre-pump section, then reveals the pump while odds labels move.

Editable knobs live in `matchConfig.ts`.
