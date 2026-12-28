## ADDED Requirements

### Requirement: Consistent snapshot valuation
The dashboard SHALL use all assets on the latest snapshot date, convert each row to the display currency before summing, and use the same unrounded total as the allocation denominator.

#### Scenario: Mixed currencies
- **WHEN** the snapshot contains JPY 2000, CNY 60 and CNY 40 in distinct types at 20 JPY per CNY
- **THEN** the total is JPY 4000 or CNY 200 and both views show shares of 50%, 30% and 20%.

#### Scenario: Missing conversion
- **WHEN** a row cannot be converted
- **THEN** exclude it from both calculations and identify partial coverage.

### Requirement: Data-driven allocation
The ring and legend SHALL share ordered segments and colors, showing every convertible type separately in descending converted value, with no automatic Others category.

#### Scenario: Large snapshot
- **WHEN** a snapshot exceeds ten rows or six types
- **THEN** all convertible rows contribute to the total and every distinct convertible type has its own legend entry and corresponding ring segment.

#### Scenario: Empty or zero total
- **WHEN** there is no positive converted total
- **THEN** do not display a full ring or 100% label.

#### Scenario: Small holdings
- **WHEN** the legend displays a positive share below 0.01%
- **THEN** show <0.01% rather than 0%; otherwise display at most two decimals without trailing zeros. Ring geometry uses unrounded shares.
