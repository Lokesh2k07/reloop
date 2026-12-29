# ReLoop — 3-Minute Hackathon Demo Script

**Target**: Complete the full Core Loop in under 90 seconds, then showcase Signature Features & Honesty Layer.

---

### 0:00 – 0:25 | Hook & Location Setup
- *"Every city has recyclers and composters, yet household waste still ends up in landfills and storm drains because there is no zero-hardware trust loop."*
- Open `http://127.0.0.1:5173/` at mobile width (`390×844`).
- Tap **Tap a Point on the Map Instead** -> drop a pin -> **Confirm Pin**. Point out that ReLoop works anywhere with zero hardcoded city/campus and clearly labels seeded items as **Sample Data**.

### 0:25 – 1:15 | Citizen Snap-to-Action (< 50s)
- Tap **Kitchen Scraps** in Demo Mode (or snap a real photo; mention `1024 px` resize + backend-only Gemini key).
- Show AI category (`Organic`), prep tip, and confidence (`92%`). *(Mention: if confidence is low or AI fails, ReLoop never guesses silently—it asks the user.)*
- Select **Bag (~2 kg)** and toggle **Drain Guard · Near a drain / flood risk** **ON**.
- Tap **Post Pickup to Loop**.
- Point out: **Private Handover Code + QR**, **Drain Guard Hotspot** badge, and **Rot Clock** (*"labelled honestly as a pickup-priority timer, not a methane measurement"*).

### 1:15 – 2:00 | Collector Two-Key Handover (< 45s)
- Switch top toggle to **Collector / Admin**.
- Show the Drain Guard pickup jumped to the **very top** of the queue, and note that the citizen's 4-digit code is **never** exposed in the collector API.
- Tap **Claim Pickup** -> show **Scan QR** button + 4-digit backup -> enter code + **Demo Photo** -> tap **Verify Handover & Update Impact**.
- **Handover Verified!** celebration animation plays.

### 2:00 – 2:35 | Circular Map & Accessibility
- Open **Map** tab: show the red **Drain Hotspot** ring and filter by **Organic** to match `Sample Data: Community Compost Pit` by material and distance.
- Tap **हिंदी** or **తెలుగు** + **Read Aloud** in the top bar to demonstrate multi-language accessibility with automatic text fallback.

### 2:35 – 3:00 | Impact Dashboard & Honesty Close
- Open **Impact** tab: show **Verified Weight**, **Est. CO₂e Avoided**, **Green Credits**, **Category Chart**, and **Open Hotspots**.
- Tap **Est. CO₂e Avoided** to show the **Formula, Factor & Source** sheet (`Baseline: landfill`, EPA Table 9 factors, and unverified categories explicitly excluded).
- *"Zero hardware, under 90 seconds, and every gram on the dashboard is verified by two-key handover."*
