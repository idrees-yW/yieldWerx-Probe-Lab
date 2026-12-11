# GDBN_Explained.pdf: example wafer, transcribed

Transcribed 2026-11-17 from GDBN_Explained.pdf pages 4, 8 and 12, which the QA owner supplied.

**Layout.** The grid is 16 rows by 15 columns. Each row is **centred** in the 15 columns.
- Row lengths, top to bottom: 5, 9, 11, 13, 13, 15, 15, 15, 15, 15, 15, 13, 13, 11, 9, 5.
- So a row of n dies starts at 0-based column (15 − n) / 2.
- I checked this against the slide images for rows 1, 2 and 6.
- Row 1 is the top of the wafer, as drawn.

**Self-check before using it.** The transcription must reproduce the PDF's 3×3 gross SFM value map below, cell for cell to 4 decimals. If it does not, the layout assumption is wrong. Report that and do not adjust the oracle to fit.

## Original bins (Yield bin 1, fail bins 4, 5, 6, 8)
```
5 1 6 5 5
5 5 1 5 5 5 8 5 5
5 6 5 5 5 1 1 1 5 5 5
5 1 5 6 1 5 1 1 5 4 5 1 5
1 5 6 1 1 6 1 1 1 5 1 1 6
5 5 1 5 5 1 5 6 5 1 1 1 1 1 5
5 5 1 1 1 5 1 6 1 1 1 1 1 1 5
1 1 1 6 1 1 5 1 1 8 1 5 1 1 1
1 1 6 5 1 5 5 5 1 1 5 1 1 8 1
1 6 1 1 5 1 1 5 1 8 1 5 1 1 1
5 5 1 1 5 1 1 5 1 5 1 1 1 1 1
5 1 1 1 5 1 1 1 1 1 1 1 1
5 5 1 1 5 1 8 5 5 5 1 1 1
5 5 5 5 1 1 5 1 5 1 5
4 6 5 1 5 1 5 1 5
1 1 8 1 5
```
The binary map for Yield Bin = 1 is bin 1 → 1 and everything else → 0. For Specific Fail Bin = 5 (page 5), it is bin 5 → 0 and everything else → 1.

## Expected gross SFM values (3×3 default filter, Yield Bin 1), PDF page 8
```
0.4 0.4167 0.1667 0 0
0 0.1538 0.3333 0.3125 0.25 0.25 0.2 0.0769 0
0.1818 0.0667 0.125 0.25 0.3125 0.5625 0.6875 0.4375 0.125 0.0667 0.1818
0.4 0.3333 0.1875 0.3125 0.4375 0.4375 0.75 0.875 0.5 0.1875 0.3125 0.4667 0.3
0.4615 0.375 0.25 0.5 0.625 0.4375 0.5625 0.75 0.625 0.5 0.6875 0.75 0.4615
0.1 0.3333 0.5 0.4375 0.5 0.5625 0.375 0.3125 0.5625 0.8125 0.875 0.9375 0.9375 0.6667 0.3
0.25 0.4375 0.6875 0.6875 0.625 0.5625 0.4375 0.4375 0.625 0.8125 0.875 0.875 0.9375 0.8125 0.5
0.75 0.75 0.625 0.5625 0.6875 0.5625 0.375 0.5625 0.75 0.6875 0.625 0.6875 0.8125 0.8125 0.75
0.9167 0.75 0.5 0.4375 0.5625 0.5 0.3125 0.4375 0.6875 0.625 0.5 0.625 0.75 0.75 0.8333
0.5833 0.5 0.625 0.625 0.5 0.625 0.5625 0.4375 0.5625 0.5625 0.5625 0.6875 0.8125 0.875 0.9167
0.2 0.3333 0.75 0.8125 0.5625 0.6875 0.75 0.625 0.625 0.625 0.75 0.875 0.9375 1 1
0.2308 0.625 0.875 0.6875 0.5625 0.6875 0.6875 0.625 0.625 0.75 0.9375 1 1
0.1 0.3333 0.625 0.5625 0.4375 0.625 0.5625 0.375 0.375 0.5 0.75 0.8667 0.9
0.0909 0.2 0.1875 0.3125 0.625 0.5625 0.375 0.375 0.4375 0.5333 0.5455
0 0.0769 0.4 0.625 0.5625 0.5 0.4667 0.4615 0.4
0.7 0.6667 0.5 0.5 0.4
```

## Expected repeater SFM values (3×3 filter, 2×2 field), PDF page 12
Use this map to find the field origin, meaning where the 2×2 reticle grid starts. Try each origin and keep only one that reproduces this map. Report which origin it is.
```
0.1 0.5 0.25 0.4 0.3
0.3 0.1 0.5833 0.0833 0.4167 0.1667 0.0833 0.2 0
0.1111 0.1818 0.2308 0.3333 0.4 0.625 0.4667 0.6667 0.3077 0.4545 0.222
0 0.5455 0.2667 0.2 0.625 0.125 0.5625 0.3125 0.3125 0.4667 0.2667 0.636 0.3
0.5 0.3846 0.4 0.5 0.5 0.5625 0.75 0.625 0.875 0.5625 0.7333 0.538 0.5
0.6 0.1667 0.6667 0.3125 0.375 0.625 0.1875 0.625 0.4375 0.5 0.75 0.5625 0.8 0.6667 0.6
0.4 0.5 0.6 0.4375 0.75 0.3125 0.75 0.4375 0.75 0.8125 0.75 0.875 0.733 0.6667 0.6
0.8333 0.4167 0.8125 0.5 0.5625 0.6875 0.4375 0.5625 0.6875 0.3125 0.9375 0.4375 0.938 0.75 0.8333
0.5 0.5 0.5625 0.4375 0.625 0.25 0.6875 0.25 0.75 0.625 0.75 0.8125 0.813 0.6667 0.8333
1 0.4167 0.8667 0.625 0.6875 0.6875 0.75 0.5 0.9375 0.3125 1 0.4375 1 0.75 1
0.4 0.4167 0.4667 0.5625 0.5625 0.4375 0.6875 0.1875 0.6875 0.375 0.6875 0.75 0.867 0.8333 1
0.3 0.6923 0.4667 0.6875 0.5 0.8125 0.625 0.8125 0.75 0.75 0.8 0.769 0.9
0.3 0.3636 0.4667 0.6 0.3125 0.75 0.0625 0.625 0.1875 0.6 0.6 0.818 0.9
0.3333 0.2727 0.5385 0.4 0.7333 0.625 0.6 0.8 0.3846 0.9091 0.333
0.2 0.5 0.0833 0.75 0 0.75 0.0833 0.7 0.3
0.5 0.8 0.4167 0.7 0.4
```

## Expected selections (PDF pages 18 to 21)
Yield 0.526 on all four. Initial thresholds: gross 0.2, repeater 0.0625.

| Method | Gross threshold | Repeat threshold | MR | GDBN yield | GDBN loss |
| --- | --- | --- | --- | --- | --- |
| Max MR | 0.325 | 0.125 | 1 | 0.526 | 0 |
| MR target 0.98 | 0.35625 | 0.140625 | 0.967 | 0.516 | 0.010 |
| GDBN % target 0.1 (pct 0.0897) | 0.45 | 0.1875 | 0.928 | 0.490 | 0.036 |
| Loss target 0.025 | 0.41875 | 0.171875 | 0.951 | 0.505 | 0.021 |

The PDF example's steps are gross 1/32 and repeater 1/64. The app showed 1/Σweights on wafer 1074; 1/32 is not 1/16 for the 3×3 filter. Treat this as a difference between the PDF and the build. Do not force one onto the other: record which one each source shows.
