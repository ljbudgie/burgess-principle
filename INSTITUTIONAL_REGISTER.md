# Institutional Register

**Updated:** 21 November 2026 (Europe/London). Annotated 14 December 2026 so that the four AMBIGUOUS entries read as NULL, unresolved. No finding was changed.  
**UK Certification Mark:** UK00004343685

This is the public, organisation-level record of institutions assessed against the Burgess Test:

*Was a named human being's mind applied to the specific facts of a specific person's case before institutional power was exercised?*

The authoritative machine-readable file is [`institutional_register.csv`](./institutional_register.csv). This page is a readable copy of that file. It names organisations only. It does not name individuals, and it does not include email addresses, telephone numbers, amounts, or case or reference numbers.

Person-level findings are kept privately. See [`NAMED_MIND.md`](./NAMED_MIND.md).

The scoring method is defined in [`INSTITUTION_AUDIT_TAXONOMY.md`](./INSTITUTION_AUDIT_TAXONOMY.md). The public register publishes the overall finding and score, not the per-dimension breakdown.

## Summary (21 November 2026)

| Finding | Organisations |
| --- | ---: |
| NULL | 41 |
| NULL (partial) | 2 |
| SOVEREIGN | 3 |
| NULL, unresolved (recorded as AMBIGUOUS) | 4 |
| PENDING | 7 |
| REMOVED | 1 |
| **Total** | **58** |

Counts move as cases progress. The live findings ledger is at [`live_findings_ledger.csv`](./live_findings_ledger.csv) and [`LIVE_AUDIT_LOG.md`](./LIVE_AUDIT_LOG.md).

## Register

| Institution | Sector | Finding | Score |
| --- | --- | --- | --- |
| E.ON Next | Energy | **NULL** | 1/20 |
| HMCTS / Birmingham Magistrates Court | Courts | **NULL** | 1/20 |
| British Gas / Centrica | Energy | **NULL** | 2/20 |
| Darlington Borough Council | Local Government | **NULL** | 2/20 |
| Equita Ltd | Enforcement Agent | **NULL** | 1/20 |
| Equifax | Credit Reference | **NULL** | 1/20 |
| Northumbrian Water | Utilities | **NULL** | 2/20 |
| Wave Utilities | Utilities | **SOVEREIGN** | 16/20 |
| iC&R | Debt Collection | **NULL** | 3/20 |
| Trading 212 UK Ltd | Financial Services | **NULL** | 2/20 |
| Apple Inc. | Technology | **NULL** | 1/20 |
| Phonak / Sonova UK Ltd | Medical Device | **NULL** | 1/20 |
| TV Licensing / BBC | Public Broadcaster | **NULL** (unresolved; recorded as AMBIGUOUS) | 12/20 |
| X / Twitter | Technology | **NULL** | 0/20 |
| Vanquis Bank | Financial Services | **NULL** | 2/20 |
| Palantir | Technology | **PENDING** | — |
| HMPO | Government | **NULL** | 1/20 |
| Reddit Inc. | Technology | **NULL** | 1/20 |
| UK Home Office | Government | **NULL** | 2/20 |
| Information Commissioner's Office | Regulator | **NULL** | 1/20 |
| HM Treasury | Government | **PENDING** | 1/20 |
| Cabinet Office | Government | **PENDING** | 1/20 |
| Food Standards Agency | Government | **PENDING** | 4/20 |
| OpenAI Ireland Limited | Technology | **NULL** | 1/20 |
| Energy Ombudsman | Ombudsman | **NULL** | 1/20 |
| Ofgem | Regulator | **NULL** | 1/20 |
| MHRA | Healthcare Regulator | **NULL** | 1/20 |
| CDDFT ENT Audiology | NHS | **NULL** | 0/20 |
| NHS England AI Directorate | NHS | **NULL** | 0/20 |
| DHSC | Government | **NULL** | 0/20 |
| AI and Digital Regulations Service | Government | **NULL** | 0/20 |
| Companies House | Government | **PENDING** | — |
| Law Commission | Legal Reform | **PENDING** | — |
| Volkswagen Financial Services | Financial Services | **NULL** | — |
| Durham Constabulary | Police / Policing Bodies | **NULL** | — |
| Department for Business and Trade | Government | **NULL** | — |
| NPCC | Police / Policing Bodies | **NULL** | — |
| College of Policing | Police / Policing Bodies | **NULL** | — |
| IOPC | Police / Policing Bodies | **NULL** | — |
| Home Affairs Committee | Parliament | **NULL** | — |
| Hodge Jones & Allen LLP | Legal Services | **NULL** | — |
| Fujitsu | Technology | **PENDING** | — |
| RMOK Legal | Legal Services | **REMOVED** | 5/20 |
| viagogo GmbH | Ticketing Marketplace | **NULL** | 0/20 |
| Hampshire Constabulary / OPCC | Police / Policing Bodies | **NULL** (unresolved; recorded as AMBIGUOUS) | — |
| TransUnion International UK Ltd | Credit Reference | **NULL (partial)** | — |
| Starling Bank | Financial Services | **NULL (partial)** | — |
| Framer B.V. | Technology | **NULL** (unresolved; recorded as AMBIGUOUS) | — |
| SSRN / Elsevier | Academic Publishing | **NULL** | — |
| Parliamentary Commissioner for Standards | Parliament | **NULL** | 0/20 |
| Connected by Data | Civil Society / Data Rights | **SOVEREIGN** | 16/20 |
| TM Legal | Debt Collection | **NULL** | — |
| Northern Echo / Newsquest | Media | **NULL** | 0/20 |
| EASS (Equality Advisory Support Service) | Equality / Advisory | **NULL** | 0/20 |
| GB News | Media / Broadcasting | **NULL** | 0/20 |
| Trulioo International Ltd | Identity Verification | **NULL** (unresolved; recorded as AMBIGUOUS) | — |
| Local Government and Social Care Ombudsman | Ombudsman | **NULL** | 0/20 |
| Traffic Penalty Tribunal | Tribunal | **SOVEREIGN** | — |

## How to read a finding

- **SOVEREIGN** — a named human with authority reviewed the specific facts before the decision was made.
- **NULL** — that review is not evidenced.
- **NULL (unresolved)**: human involvement is claimed but not evidenced for the specific case. Four early entries recorded this as AMBIGUOUS, a working note used before the test was made strictly binary. AMBIGUOUS is not a third result and is read as NULL. The machine-readable files keep the original label on those entries, because the register and ledger are append-only and corrections are added, not silently rewritten. [`institutional_register.csv`](./institutional_register.csv) and [`live_findings_ledger.csv`](./live_findings_ledger.csv) are unchanged.
- **PENDING** — assessment is not complete.
- **REMOVED** — a previous certification or listing has been removed.
- Completeness notes such as **NULL (partial)** record that the assessment is incomplete, not a different test.

A finding is a record of whether named human review was evidenced in the correspondence logged. It is not a finding of wrongdoing.
