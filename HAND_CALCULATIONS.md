# Hand calculations (10 circuits)

All values worked out on paper first. `node test_circuits.js` compares the simulator with these numbers.
Currents are written in mA. "k" means kΩ.

## 1. Series, 12 V, 1k + 1k
R_total = 1k + 1k = 2k. I = 12 / 2k = **6 mA**. Middle node = 12 - 6 mA x 1k = **6 V**.

## 2. Series, 9 V, 1k + 2k + 3k
R_total = 6k. I = 9 / 6k = **1.5 mA**. After R1: 9 - 1.5 = **7.5 V**. After R2: 7.5 - 3 = **4.5 V**. R3 drops 4.5 V (1.5 mA x 3k), which ends at 0 V. ✓

## 3. Parallel, 12 V across 2k and 4k
Each resistor sees 12 V. I(2k) = 12 / 2k = **6 mA**. I(4k) = 12 / 4k = **3 mA**. Source supplies 6 + 3 = **9 mA**.

## 4. Divider, 10 V, 3k over 7k
I = 10 / 10k = **1 mA**. Middle node = 10 x 7k / 10k = **7 V**.

## 5. Series-parallel, 12 V, 1k then (2k || 2k)
2k || 2k = 1k. R_total = 2k. I = 12 / 2k = **6 mA**. Middle node = 12 - 6 = **6 V**. Each 2k gets 6 V / 2k = **3 mA**.

## 6. Mixed, 20 V, 2k then (3k || 6k)
3k || 6k = (3 x 6) / (3 + 6) = 2k. R_total = 4k. I = 20 / 4k = **5 mA**. Middle node = 20 - 5 mA x 2k = **10 V**. I(3k) = 10 / 3k = **3.333 mA**. I(6k) = 10 / 6k = **1.667 mA**. (3.333 + 1.667 = 5 ✓)

## 7. Balanced bridge, 10 V
R1 = 1k, R2 = 2k (left), R3 = 2k, R4 = 4k (right), R5 = 1k across the middle.
Check balance: R1/R2 = 1/2 and R3/R4 = 2/4 = 1/2, so it is balanced.
Left mid A = 10 x 2/3 = **6.667 V**. Right mid B = 10 x 4/6 = **6.667 V**. A = B, so **I(R5) = 0**.
I(R1) = 10 / 3k = **3.333 mA**. I(R3) = 10 / 6k = **1.667 mA**.

## 8. Unbalanced bridge, 12 V
R1 = 1k (top-left), R2 = 1k (bottom-left), R3 = 1k (top-right), R4 = 3k (bottom-right), R5 = 1k between A and B. Ground is the bottom.
KCL at A (in = out), in units of mA with k: (12 - A)/1 = A/1 + (A - B)/1, so **12 = 3A - B**.
KCL at B: (12 - B)/1 + (A - B)/1 = B/3. Multiply by 3: 36 - 3B + 3A - 3B = B, so **36 + 3A = 7B**.
From the second, B = (36 + 3A)/7. Put in the first: 84 = 21A - 36 - 3A, so 18A = 120 and **A = 6.667 V**, **B = 8 V**.
I(R1) = (12 - 6.667)/1k = **5.333 mA**. I(R2) = 6.667 / 1k = **6.667 mA**. I(R3) = (12 - 8)/1k = **4 mA**. I(R4) = 8 / 3k = **2.667 mA**.
I(R5) = (A - B)/1k = **-1.333 mA** (negative means it flows from B to A).
Check at A: in 5.333 + 1.333 = 6.667 out ✓. Source supplies 5.333 + 4 = **9.333 mA**.

## 9. Two sources, 10 V and 4 V
10 V -- 2k -- middle -- 3k -- 4 V source, both sources' other ends at ground.
I = (10 - 4) / (2k + 3k) = **1.2 mA**. Middle node = 10 - 1.2 mA x 2k = **7.6 V**. (Check from the other side: 4 + 1.2 x 3 = 7.6 ✓)
The 10 V source supplies **1.2 mA**. The 4 V source has current going into it, so it supplies **-1.2 mA** (it is absorbing power).

## 10. Split supply, +12 V and -12 V around ground
Top rail = +12 V, bottom rail = -12 V, ground between them. 1k and 3k in series from top to bottom.
Total voltage = 12 - (-12) = 24 V. R_total = 4k. I = 24 / 4k = **6 mA**.
Middle node = 12 - 6 mA x 1k = **6 V**. Bottom rail = **-12 V**. Both sources supply **6 mA**.
