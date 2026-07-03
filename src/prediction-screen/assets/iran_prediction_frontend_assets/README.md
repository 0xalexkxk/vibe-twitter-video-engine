# Iran prediction market — frontend asset pack

This pack was recreated from the supplied screenshot.

## Best files to use

- `svg/market-iran.svg` — scalable market icon
- `svg/chart-all-series.svg` — transparent three-series chart
- `svg/icon-*.svg` — icon-only assets using `currentColor`
- `svg/button-*.svg` — ready-made circular button variants
- `components/` — reusable visual primitives
- `design-tokens.css` — colors and radii
- `png/*-extracted*.png` — exact raster crops from the screenshot

## Important limitation

A screenshot does not contain the original Figma layers, paths, constraints, or hidden high-resolution assets.
Therefore the archive includes:

1. exact raster crops where possible;
2. clean SVG recreations for production use;
3. a traced vector version of the visible chart.

The iOS status bar and UI text were intentionally excluded because they should not be shipped as frontend image assets.
