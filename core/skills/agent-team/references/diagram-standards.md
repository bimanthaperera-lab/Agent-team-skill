# Diagram Standards (On-Demand Reference)

Load this reference whenever **Planner** (**Default / Strong model ONLY — never Fast/Light/`flash`**) or **Team Lead** generates Gate 2 Blueprint or brownfield architecture/planning diagrams.

---

## 1. Format Split (Zero Bloat — Skip N/A Diagrams)

Generate only diagrams applicable to the confirmed Gate 1 MVP scope:

| Diagram Type | Format | Output / Location | When Applicable |
| :--- | :--- | :--- | :--- |
| **Use Case Diagram** | Standalone **SVG** | `docs/diagrams/use-case.svg` | Role/capability-driven apps |
| **Site Map / Information Architecture** | Standalone **SVG** | `docs/diagrams/sitemap.svg` | Web or multi-page UI apps |
| **System Architecture** | **Mermaid** (`flowchart TD`/`LR`) | Inline in Markdown | New apps & multi-layer features |
| **User Flow / Journey** | **Mermaid** (`flowchart LR` / `stateDiagram-v2`) | Inline in Markdown | UI screens or multi-step flows |
| **ER Diagram** | **Mermaid** (`erDiagram`) | Inline in Markdown | ONLY when a DB/data model exists |
| **Sequence Diagram** | **Mermaid** (`sequenceDiagram`) | Inline in Markdown | ONLY for Auth, Payments, Webhooks, or multi-step async APIs |

---

## 2. Read-Only Planner -> Team Lead Save & Embed Protocol

1. **Planner (Strictly Read-Only, Default / Strong Model ONLY):** Never writes files directly. Outputs complete, valid, self-contained `<svg ...>...</svg>` fenced code blocks in its Gate 2 Blueprint (or brownfield plan) response alongside applicable Mermaid blocks.
2. **Team Lead Saves Planning Assets:** Writes the returned SVGs to `docs/diagrams/use-case.svg` and `docs/diagrams/sitemap.svg` (planning documentation only — **zero application code** is written before Gate 3 sign-off).
3. **Plan Document Embedding — `docs/BLUEPRINT.md` (new apps) or `docs/PLAN.md` (brownfield):** Embed saved SVGs using relative Markdown image syntax:
   - `![Use Case Diagram](diagrams/use-case.svg)`
   - `![Site Map](diagrams/sitemap.svg)`
4. **Antigravity Gate 2 Visual Review Artifact:** Copy the `.svg` files into the conversation's artifact directory before embedding them in the review artifact using absolute paths (e.g., `![Use Case Diagram](/abs/path/to/artifact-dir/use-case.svg)`).

---

## 3. Standard 1 — UML Use Case Diagram (`docs/diagrams/use-case.svg`)

Strictly follow classic 3-column UML Use Case notation:

- **Canvas:** Clean white background (`#FFFFFF`), explicit `viewBox="0 0 <W> <H>"`, `xmlns="http://www.w3.org/2000/svg"`, sans-serif font (`Inter, Arial, Helvetica, sans-serif`), black `#000000` strokes (`stroke-width="1.8"` to `"2"`), generous outer padding (`>= 40px`).
- **Left Column (Primary Actors):** Classic UML **stick figures** (reusable `<g id="actor-stick">` in `<defs>`: head circle `r="16"`, torso vertical line, horizontal arms line, two angled leg lines) placed outside the left edge of the system boundary with centered actor label underneath (e.g., `Customer`, `Admin`).
- **Center Column (System Boundary + Elliptical Use Cases):**
  - Single rounded rectangle (`rx="6"`, fill `#FFFFFF`, border `#000000`, `stroke-width="2"`) with the **System Name** centered near the top inside the box (`font-weight="600"`).
  - Use cases drawn as true **ellipses** (`<ellipse rx="78" ry="28" ... />`, widening `rx` or wrapping into 2 `<tspan>` lines for longer labels) stacked vertically with `>= 95px` center-to-center spacing.
  - **Internal Relationships:** Dashed arrows (`stroke-dasharray="8 6"`) using open-V `<marker id="uml-open-arrow">` from base to included/extended use case, labeled `&lt;&lt;include&gt;&gt;` or `&lt;&lt;extend&gt;&gt;` cleanly beside the shaft (never crossing text).
- **Right Column (Secondary Actors & External Services):** Classic UML **stick figures** outside the right edge of the system boundary. External services/systems include a stereotype line above the name (e.g., `&lt;&lt;service&gt;&gt;` above `Authentication`, `Identity Provider`, `Credit Payment Service`, `PayPal`).
- **Associations:** Solid undirected straight lines (`stroke="#000000"`, `stroke-width="1.8"`, **NO arrowheads**) connecting primary actors to left edges of target ellipses, and right edges of target ellipses to secondary actors/services. Order actors vertically to minimize line crossings.

### SVG Skeleton — UML Use Case Diagram

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 470" font-family="Inter, Arial, Helvetica, sans-serif">
  <defs>
    <g id="actor-stick" stroke="#000000" stroke-width="2" fill="none" stroke-linecap="round">
      <circle cx="0" cy="0" r="16" fill="#FFFFFF"/>
      <line x1="0" y1="16" x2="0" y2="58"/>
      <line x1="-22" y1="30" x2="22" y2="30"/>
      <line x1="0" y1="58" x2="-18" y2="88"/>
      <line x1="0" y1="58" x2="18" y2="88"/>
    </g>
    <marker id="uml-open-arrow" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="10" markerHeight="10" orient="auto-start-reverse">
      <path d="M 1 1 L 10 6 L 1 11" fill="none" stroke="#000000" stroke-width="1.8"/>
    </marker>
  </defs>
  <rect width="920" height="470" fill="#FFFFFF"/>

  <!-- Center: System Boundary -->
  <rect x="240" y="40" width="440" height="390" rx="6" fill="#FFFFFF" stroke="#000000" stroke-width="2"/>
  <text x="460" y="72" text-anchor="middle" font-size="16" font-weight="600" fill="#000000">System Name</text>

  <!-- Elliptical Use Cases (>= 95px vertical center spacing) -->
  <ellipse cx="460" cy="145" rx="78" ry="28" fill="#FFFFFF" stroke="#000000" stroke-width="1.8"/>
  <text x="460" y="150" text-anchor="middle" font-size="14" fill="#000000">Browse Catalog</text>

  <ellipse cx="460" cy="245" rx="78" ry="28" fill="#FFFFFF" stroke="#000000" stroke-width="1.8"/>
  <text x="460" y="250" text-anchor="middle" font-size="14" fill="#000000">Checkout Order</text>

  <ellipse cx="460" cy="355" rx="86" ry="28" fill="#FFFFFF" stroke="#000000" stroke-width="1.8"/>
  <text x="460" y="360" text-anchor="middle" font-size="14" fill="#000000">Verify Session</text>

  <!-- Internal Relationship: <<include>> -->
  <line x1="460" y1="273" x2="460" y2="325" stroke="#000000" stroke-width="1.8" stroke-dasharray="8 6" marker-end="url(#uml-open-arrow)"/>
  <text x="472" y="304" font-size="12" fill="#000000">&lt;&lt;include&gt;&gt;</text>

  <!-- Left Column: Primary Actor -->
  <use href="#actor-stick" x="100" y="160"/>
  <text x="100" y="272" text-anchor="middle" font-size="14" fill="#000000">Customer</text>

  <!-- Right Column: Secondary Actor / External Service -->
  <use href="#actor-stick" x="820" y="295"/>
  <text x="820" y="406" text-anchor="middle" font-size="12" fill="#000000">&lt;&lt;service&gt;&gt;</text>
  <text x="820" y="424" text-anchor="middle" font-size="14" fill="#000000">Identity Provider</text>

  <!-- Undirected Associations (No Arrowheads) -->
  <line x1="126" y1="190" x2="382" y2="145" stroke="#000000" stroke-width="1.8"/>
  <line x1="126" y1="190" x2="382" y2="245" stroke="#000000" stroke-width="1.8"/>
  <line x1="546" y1="355" x2="794" y2="325" stroke="#000000" stroke-width="1.8"/>
</svg>
```

---

## 4. Standard 2 — Hierarchical Website Sitemap (`docs/diagrams/sitemap.svg`)

Strictly follow top-down, color-coded org-chart sitemap notation:

- **Canvas:** Clean white background (`#FFFFFF`), explicit `viewBox="0 0 <W> <H>"`, `xmlns="http://www.w3.org/2000/svg"`, sans-serif font (`Inter, Arial, Helvetica, sans-serif`), `#333333` orthogonal connectors (`stroke-width="1.4"`), solid small arrowhead `<marker id="sitemap-arrow">`.
- **Root Node (Top Center — Homepage):** Minimalist house icon (roof polygon + base rect, `#CBD5E1`) with centered `Homepage` label above it (`#1E293B`, `font-weight="600"`). A vertical trunk drops from the house icon to a horizontal crossbar spanning all Level 1 sections.
- **Level 1 Row (Primary Navigation Sections):** Horizontally aligned boxes in a unified primary header color (e.g., bright cyan `#4CC3E8`, bold white text `#FFFFFF`), dropping cleanly via 90-degree vertical ticks from the root crossbar.
- **Level 2 Columns (Child Pages — Color-Coded Per Section):**
  - Assign each Level 1 section a **distinct high-contrast section color** with centered white text `#FFFFFF`.
  - **Palette Guidance:** Navy `#2E3A7C`, Olive `#92B449`, Purple `#7E22CE`, Crimson `#D81B60`, Teal `#0F766E`, Amber `#D9932B`, Slate `#7C8288`, Coral `#E0634F`, Plum `#4A1D5E`.
  - **Branching Child Pages:** Drop a vertical spine from the Level 1 parent with right-angle horizontal arrow ticks (`->`) into each vertically stacked child box.
  - **Sequential Multi-Step Flows** *(e.g., Booking, Checkout, Onboarding)*: Connect steps top-to-bottom with downward arrows (`↓`) directly between consecutive boxes.
- **Level 3 Sub-Columns (Dynamic / Filtered / Category Sub-Pages — Dashed Borders):**
  - Use **dashed rectangular borders** (`stroke="#1E293B"`, `stroke-width="1.5"`, `stroke-dasharray="5 4"`) filled with their **exact Level 2 parent color** and white text.
  - Route 90-degree orthogonal stepped `<path d="M ... H ... V ... H ..." fill="none"/>` connectors through dedicated vertical gutter lanes between columns so connectors NEVER cross boxes or labels.

### SVG Skeleton — Hierarchical Website Sitemap

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 430" font-family="Inter, Arial, Helvetica, sans-serif">
  <defs>
    <marker id="sitemap-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 8 5 L 0 9 z" fill="#333333"/>
    </marker>
  </defs>
  <rect width="920" height="430" fill="#FFFFFF"/>

  <!-- Root: Homepage + House Icon -->
  <text x="460" y="52" text-anchor="middle" font-size="14" font-weight="600" fill="#1E293B">Homepage</text>
  <polygon points="460,60 436,78 484,78" fill="#CBD5E1"/>
  <rect x="444" y="78" width="32" height="22" fill="#CBD5E1"/>

  <!-- Root Trunk + Crossbar -> Level 1 Ticks -->
  <path d="M 460 100 V 126 M 130 126 H 780 M 130 126 V 148 M 530 126 V 148 M 780 126 V 148" fill="none" stroke="#333333" stroke-width="1.4"/>

  <!-- Level 1 Primary Navigation Row -->
  <rect x="55" y="148" width="150" height="38" rx="4" fill="#4CC3E8"/>
  <text x="130" y="172" text-anchor="middle" font-size="13" font-weight="600" fill="#FFFFFF">Products</text>

  <rect x="455" y="148" width="150" height="38" rx="4" fill="#4CC3E8"/>
  <text x="530" y="172" text-anchor="middle" font-size="13" font-weight="600" fill="#FFFFFF">Booking</text>

  <rect x="705" y="148" width="150" height="38" rx="4" fill="#4CC3E8"/>
  <text x="780" y="172" text-anchor="middle" font-size="13" font-weight="600" fill="#FFFFFF">Account</text>

  <!-- Level 2 (Branching Column: Navy #2E3A7C) -->
  <line x1="72" y1="186" x2="72" y2="295" stroke="#333333" stroke-width="1.4"/>
  <line x1="72" y1="225" x2="88" y2="225" stroke="#333333" stroke-width="1.4" marker-end="url(#sitemap-arrow)"/>
  <line x1="72" y1="295" x2="88" y2="295" stroke="#333333" stroke-width="1.4" marker-end="url(#sitemap-arrow)"/>
  <rect x="92" y="206" width="120" height="38" rx="3" fill="#2E3A7C"/>
  <text x="152" y="230" text-anchor="middle" font-size="12" fill="#FFFFFF">Catalog</text>
  <rect x="92" y="276" width="120" height="38" rx="3" fill="#2E3A7C"/>
  <text x="152" y="300" text-anchor="middle" font-size="12" fill="#FFFFFF">Pricing</text>

  <!-- Level 3 (Dashed Sub-Column via Dedicated Gutter Lane x=234) -->
  <path d="M 212 225 H 252" fill="none" stroke="#333333" stroke-width="1.4" marker-end="url(#sitemap-arrow)"/>
  <path d="M 234 225 V 295 H 252" fill="none" stroke="#333333" stroke-width="1.4" marker-end="url(#sitemap-arrow)"/>
  <rect x="256" y="206" width="130" height="38" rx="3" fill="#2E3A7C" stroke="#1E293B" stroke-width="1.5" stroke-dasharray="5 4"/>
  <text x="321" y="230" text-anchor="middle" font-size="12" fill="#FFFFFF">Category Filter</text>
  <rect x="256" y="276" width="130" height="38" rx="3" fill="#2E3A7C" stroke="#1E293B" stroke-width="1.5" stroke-dasharray="5 4"/>
  <text x="321" y="300" text-anchor="middle" font-size="12" fill="#FFFFFF">Product Detail</text>

  <!-- Level 2 (Sequential Multi-Step Flow: Olive #92B449) -->
  <line x1="530" y1="186" x2="530" y2="202" stroke="#333333" stroke-width="1.4" marker-end="url(#sitemap-arrow)"/>
  <rect x="465" y="206" width="130" height="38" rx="3" fill="#92B449"/>
  <text x="530" y="230" text-anchor="middle" font-size="12" fill="#FFFFFF">Select Plan</text>
  <line x1="530" y1="244" x2="530" y2="272" stroke="#333333" stroke-width="1.4" marker-end="url(#sitemap-arrow)"/>
  <rect x="465" y="276" width="130" height="38" rx="3" fill="#92B449"/>
  <text x="530" y="300" text-anchor="middle" font-size="12" fill="#FFFFFF">Checkout</text>
  <line x1="530" y1="314" x2="530" y2="342" stroke="#333333" stroke-width="1.4" marker-end="url(#sitemap-arrow)"/>
  <rect x="465" y="346" width="130" height="38" rx="3" fill="#92B449"/>
  <text x="530" y="370" text-anchor="middle" font-size="12" fill="#FFFFFF">Confirmation</text>

  <!-- Level 2 (Branching Column: Purple #7E22CE) -->
  <line x1="722" y1="186" x2="722" y2="295" stroke="#333333" stroke-width="1.4"/>
  <line x1="722" y1="225" x2="738" y2="225" stroke="#333333" stroke-width="1.4" marker-end="url(#sitemap-arrow)"/>
  <line x1="722" y1="295" x2="738" y2="295" stroke="#333333" stroke-width="1.4" marker-end="url(#sitemap-arrow)"/>
  <rect x="742" y="206" width="120" height="38" rx="3" fill="#7E22CE"/>
  <text x="802" y="230" text-anchor="middle" font-size="12" fill="#FFFFFF">Profile</text>
  <rect x="742" y="276" width="120" height="38" rx="3" fill="#7E22CE"/>
  <text x="802" y="300" text-anchor="middle" font-size="12" fill="#FFFFFF">Billing</text>
</svg>
```

---

## 5. Mandatory SVG Quality & Anti-Overlap Checklist

Before returning or saving any `.svg` diagram, verify every item:

- **Valid XML Escaping:** Always escape `&amp;`, `&lt;`, `&gt;` — especially stereotypes (`&lt;&lt;include&gt;&gt;`, `&lt;&lt;extend&gt;&gt;`, `&lt;&lt;service&gt;&gt;`). Never leave raw `<`, `>`, or `&` inside `<text>`.
- **Full-Bleed `viewBox` + Padding:** Explicit `viewBox="0 0 <W> <H>"` covering all elements plus `>= 36px` outer margin on all sides (`>= 40px` for UML Use Case) so zero nodes, labels, or arrowheads are clipped.
- **No Text Overflow:** Wrap multi-word labels into 2 `<tspan x="..." dy="...">` lines (or widen box/`rx`) so text stays comfortably inside its ellipse or rectangle.
- **Zero Overlap or Line-Through-Text:** Connectors must route around shapes/labels via gutter lanes or ordered actor positions; never draw lines over text or stack boxes on top of each other.
- **MVP Scope Discipline:** Include only actors, use cases, and pages confirmed in Gate 1 (zero speculative v2 bloat).
