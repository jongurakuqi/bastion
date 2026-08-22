# Dual Environment Architecture

**Rule:** Two **Cursor Origin environments**. Never merge deploys. UI/pattern inheritance only.

```
┌─────────────────────────────────────┐
│  ENVIRONMENT A — Stellar Maritime   │
│  Origin: stellar-1/stellar-maritime │
│  Vercel: existing `stellar` project │
│  = Foundation UI / C2 patterns      │
└─────────────────┬───────────────────┘
                  │ inherit patterns only
                  ▼
┌─────────────────────────────────────┐
│  ENVIRONMENT B — Bastion            │
│  Pandemic Preparedness (civilian)   │
│  Origin: stellar-1/                 │
│          stellar-strategic-forces   │
│  Vercel: NEW separate project       │
│  = Epidemic modeling product        │
└─────────────────────────────────────┘
```

## Environment B scope (civilian only)

- SEIR-lite regional spread (educational)
- Hospital / ICU stress
- MCM logistics stock burn
- Policy levers (distancing, schools, travel, campaign)
- **Not** bioweapon, warfare, agents, weaponization, or attack planning

## Access

| Env | Origin |
|-----|--------|
| A Maritime | https://cursor.com/codebase/stellar-1/stellar-maritime |
| B Preparedness | https://cursor.com/codebase/stellar-1/stellar-strategic-forces |

**Product (B):** Bastion — Pandemic Preparedness Console

See [PATTERN_INHERITANCE.md](./PATTERN_INHERITANCE.md) and [ORIGIN_HOSTING.md](./ORIGIN_HOSTING.md).
