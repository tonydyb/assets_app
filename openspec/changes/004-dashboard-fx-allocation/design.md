Aggregate every row returned by getLatestAssets using its currency and the existing direct/inverse FX lookup. Keep unrounded amounts through aggregation, rank groups by converted value and render the ring and legend from the same segments. Keep the breakdown table preview independent of the calculation.

Render all ranked groups with matching segment and marker colors beyond the initial six-color palette. Wrap the legend responsively. Format shares only for display, to at most two decimals, using <0.01% for tiny positive values.
