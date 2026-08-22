# Hosting — two Origin environments

**Updated:** 2026-08-22

| Environment | Product | Origin repo | Vercel |
|-------------|---------|-------------|--------|
| **A** | Stellar Maritime | `stellar-1/stellar-maritime` | Existing `stellar` |
| **B** | Bastion — Pandemic Preparedness (civilian) | `stellar-1/stellar-strategic-forces` | **New** project only |

```bash
# A
cd ~/Projects/stellar-maritime && git push origin-maritime HEAD:main

# B
cd ~/Projects/sovereign-oracle && git push origin-icbm HEAD:main
```

Browse:  
- https://cursor.com/codebase/stellar-1/stellar-maritime  
- https://cursor.com/codebase/stellar-1/stellar-strategic-forces  

**Forbidden:** mixing deploys or pushing B into maritime Origin.
