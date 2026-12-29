# ReLoop — One-Page Impact Assessment (Per 1,000 Users)

**SDG Alignment**: SDG 13 (Climate Action) — Waste Methane Mitigation & Urban Flood-Risk Early Action.  
**Baseline**: Uncontrolled or standard **landfill** disposal. **All CO₂e numbers below are estimates**, not measured inventories.

---

## 1. Verified Emission Factors Used
Taken from [backend/emission_factors.json](file:///c:/Users/lokeshsai/OneDrive/Documents/reloop/backend/emission_factors.json) (US EPA GHG Emission Factors Hub, Table 9: Scope 3 Category 5/12; `1 short ton = 907.185 kg`):

| Waste Category | Pathway vs. Landfill | Factor (`kg CO₂e avoided / kg`) | Source & Status |
| :--- | :--- | :---: | :--- |
| **Organic** (Food Waste) | Composted vs. Landfilled (`0.68 - 0.11 MTCO2e/ton`) | **0.63** | Verified (EPA Table 9) |
| **Paper** (Corrugated) | Recycled vs. Landfilled (`1.00 - 0.11 MTCO2e/ton`) | **0.98** | Verified (EPA Table 9) |
| **Plastic, E-Waste, Hazardous, Reusable** | Recycled / Safe Disposal | **Excluded (`unverified`)** | Not invented; counted in **Verified kg** only |

---

## 2. Stated Modeling Assumptions (Per 1,000 Active Citizens / Month)
To avoid overclaiming, we model conservative monthly participation:
- **Active participation**: `1,000` citizens complete an average of `2` verified handovers/month = **`2,000` verified pickups/month**.
- **Average verified weight**: `2.0 kg` per pickup (`Bag` preset) = **`4,000 kg` (4.0 metric tons) verified waste diverted/month**.
- **Category mix (conservative)**:
  - `50%` Organic (`2,000 kg`)
  - `20%` Paper (`800 kg`)
  - `30%` Plastic / E-Waste / Hazardous / Reusable (`1,200 kg` — excluded from CO₂e estimate until WARM life-cycle factors are verified)

---

## 3. Estimated Monthly & Annual Impact (Per 1,000 Users)
- **Verified Waste Diverted**: `4,000 kg/month` (**`48,000 kg/year`**)
- **Estimated CO₂e Avoided (Organic + Paper only)**:
  - Organic: `2,000 kg × 0.63 = 1,260 kg CO₂e`
  - Paper: `800 kg × 0.98 = 784 kg CO₂e`
  - **Total Estimated CO₂e Avoided**: **`2,044 kg CO₂e/month`** (**`24.5 metric tons CO₂e/year`**)
- **Flood-Risk Mitigation (Drain Guard)**: Assuming `10%` of snaps (`200/month`) flag drain-adjacent waste, collectors clear `200` potential storm-drain blockages/month before heavy rainfall.
- **Data Integrity**: Because impact updates **only** on Two-Key Handover verification (4-digit code/QR + handover photo), unverified claims cannot inflate these metrics.
