# Derived-Data Fidelity

**A module of The Burgess Principle** · UK Certification Mark UK00004343685, registered with the UK Intellectual Property Office

**Status:** Published 22 December 2026.
**Date:** 22 December 2026
**Audience:** Organisations, and the AI and automation teams that build or run their intake systems.

---

## The core question

> Where a system turns a person's unstructured message into a structured record, summary, tag, route or score before a decision, did the derived record keep every access need, right and material point the person stated, and did a named human check it against the original before anyone relied on it?

If yes, and every requirement below is evidenced: **SOVEREIGN**.
If no, or if it cannot be shown: **NULL**.

---

## 1. Purpose

The Burgess Principle asks whether a named human applied their mind to the specific facts of a specific person's case before a decision about them was made. Much of the automation now used by organisations does not make the final decision. It works earlier, when a person's email, letter or message is turned into the record that a caseworker, reviewer or model later relies on.

If that step drops something the person said, such as a reasonable adjustment, the harm they described, a deadline or the substance of their complaint, the person who decides may never see it. The decision can still look human on paper while resting on an incomplete record. People who use email, letters or advocacy because of a disability can be affected most, because their channel may capture less than a webform would.

Derived-Data Fidelity sets the standard for that earlier step. It protects everyone whose words are turned into a record, not only those who ask for an adjustment.

## 2. Scope

This module applies to any system that turns a person's unstructured message into a structured record before a decision. That includes:

- automated or AI intake that extracts fields from emails, letters, chat messages, transcripts or attachments;
- AI summaries or briefs prepared for a caseworker or reviewer;
- automated tagging, classification, routing or scoring (for example harm, urgency or priority) derived from a person's words;
- automated acknowledgements and replies sent in response to a person's message.

It applies across sectors, including regulators, public bodies, councils, health services, banks, insurers, utilities, telecoms and the software suppliers that provide these systems. It covers rule-based extraction and AI models alike.

It applies before, and alongside, the Burgess test of the final decision. A final decision signed by a named human can still be NULL at the derived-data layer if the record it relied on was incomplete and unchecked.

## 3. Terms

| Term | Meaning |
| --- | --- |
| Source message | The person's original email, letter, message or transcript. |
| Derived record | Any structured record, summary, tag, route or score produced from the source message by automation or AI. |
| Channel parity | Every intake channel (email, webform, letter, portal, phone transcript) keeps the same information about the person. |
| Named human verification | A check, by an identifiable person with a role, of the derived record against the source message, recorded in the audit trail. |

## 4. The five requirements

### 4.1 Channel parity, with no loss of adjustments

Email, webform, letter and portal intake keep the same information. A reasonable adjustment, safeguarding flag, statutory deadline or communication rule stated by the person is never dropped because of the channel they used. If the system cannot reliably capture these from an unstructured message, it passes the full, unaltered source message to a named human instead of producing a reduced record.

### 4.2 Provenance

Every field, summary, tag, route or score that a system fills in links back to the source message it came from, the system or model (and version) that produced it, and the time it was produced.

### 4.3 Named human verification, recorded

A named person checks the derived record against the source message before it is used for triage, prioritisation, routing or a decision, and that check is logged with the person's name, role and the time of the check. A warning on the record, such as "Please review and ensure it is correct", does not count as verification. Verification is shown by a recorded check, not by an instruction to check.

### 4.4 Adjustment-aware automated communications

Automated acknowledgements, status updates and routing notices read the person's recorded adjustment before they are sent. A person recorded as email only is not offered a helpline, a phone call or live chat.

### 4.5 Transparency on request

When a person makes a subject access request, or an equivalent access request, the response says which system created any derived record about them, what it left out or changed, and whether the derived record was used in triage, scoring, routing or a decision.

## 5. The test

An organisation can run this checklist on its own intake, using a sample of real or test messages sent through each channel it accepts. Include messages that state a reasonable adjustment, describe harm, or mention a deadline.

| # | Requirement | Question | Evidence that meets it |
| --- | --- | --- | --- |
| 1 | Channel parity | Do records from email, letter, portal and webform keep the same information, including any reasonable adjustment, safeguarding flag, deadline and the substance of the message? | Side-by-side comparison of records created from the same content through each channel |
| 2 | Provenance | Does every derived field, summary, tag, route or score link to its source message, the system or model and version, and the time it was produced? | The derived record or its log showing those links |
| 3 | Named human verification | Did a named person check the derived record against the source before it was used, and is that check logged? | A verification log with name, role and time, dated before the record was relied on |
| 4 | Adjustment-aware automated communications | Do automated replies read the recorded adjustment and avoid offering channels the person cannot use? | Copies of automated messages sent to people with a recorded adjustment |
| 5 | Transparency on request | Does an access response explain the system that created derived records, what was left out or changed, and whether they were used? | A sample access response covering derived records |

**Scoring**

- **SOVEREIGN:** all five requirements are met and evidenced.
- **NULL:** any requirement is not met, or cannot be evidenced.
- **AMBIGUOUS** is a working note only, used while a question is still open, for example while it is not yet known whether a named person verified a record. It is not a classification and counts as **NULL** until determined otherwise.

A NULL finding is a finding about governance, accessibility and record quality. It is not, by itself, a finding that any law has been breached.

Record the result for each requirement, the evidence relied on, and the date of the test. A result applies to the system and version tested.

## 6. Worked example: the ICO disclosure of 22 December 2026

The Information Commissioner's Office (ICO) answered a subject access request, case IC-573835-N6R6, on 22 December 2026. The disclosure includes six records whose subject line ends "Automation Derived". They were created between 1 June and 24 August 2026, when complaints the requester sent by email were turned into structured case records. Each of the six carries the same note:

> "This structured data was derived from an unstructured email. Please review and ensure it is correct."

| Case | Received | Organisation named on the record | Fields kept on the derived record |
| --- | --- | --- | --- |
| IC-521371-M3C2 | 1 June 2026 | Volkswagen Financial Services UK Limited | Name, email, "Me", organisation name and address; "Their full name" blank |
| IC-523025-M5B2 | 4 June 2026 | Care Quality Commission | Name, email, public body name |
| IC-526912-Q0X2 | 13 June 2026 | British Gas | Name, email, "Me", organisation name; "Their full name" and organisation address blank |
| IC-541675-M2F2 | 21 July 2026 | Darlington Borough Council | Name, email, public body name |
| IC-546636-Y0F6 | 30 July 2026 | College of Policing | Name, email, public body name |
| IC-558301-R0N0 | 24 August 2026 | Department for Business, Innovation, Science and Trade | Name, email, public body name |

What the records show:

- **The original emails stated an adjustment.** Each source email is paired with its derived record by a matching identifier (the "Message GUID" on the email and the "Form GUID" on the derived record). Each source email states that correspondence must be by email only as a reasonable adjustment. None of the six derived records has a field for a reasonable adjustment, for harm, or for a summary of the complaint.
- **The webform keeps more.** The two disclosed webform submissions, of 3 April 2026 and 5 June 2026, record "Reasonable adjustment: Yes" and "Email contact only". The 3 April 2026 webform also has fields for the complaint details, a short summary and the harm caused. The email route, in these records, did not keep the same information.
- **No recorded check.** On all six derived records, the "Created" and "Updated" times are identical to the second, and "Record ID" is blank. Nothing in the disclosed records shows that anyone reviewed them, as the note asks.
- **Automated replies.** On 28 July 2026 Amy Rowe, Lead Case Officer, wrote: "we are unable to tailor these automated responses to individual circumstances."

How this maps to the requirements, on the evidence disclosed:

| Requirement | What the disclosed records show |
| --- | --- |
| 1. Channel parity | Not evidenced. The derived email records have no adjustment, harm or summary field, while the webform records the adjustment. |
| 2. Provenance | Partly evidenced. Each derived record carries an identifier matching its source email, but does not name the system or model that produced it. |
| 3. Named human verification | Not evidenced. The note asks for a review, and no recorded check is disclosed. |
| 4. Adjustment-aware automated communications | Not evidenced. The 28 July 2026 letter says automated responses cannot be tailored to individual circumstances. |
| 5. Transparency on request | Not evidenced. The response letter of 22 December 2026 does not explain which system created the derived records, what they left out, or whether they were used in triage. |

On the records disclosed, the result is **NULL**.

**What this example does not show.** The disclosure shows that the derived records did not keep the adjustment and that no check is recorded. It does not show whether an officer also read the original email, which software created the derived records, or whether the derived records were used in triage. It is a gap in what the records can show, not proof that nobody read the original email. All six examples come from one requester's cases, although the same pattern appears on both data protection and freedom of information complaints.

The value of the example is general. Any organisation that turns emails into case records can compare its own intake with these requirements, and can show, with records, that nothing a person said was lost before a decision.

## 7. Limits

- A NULL finding under this module is about governance, accessibility and record quality. It is not a legal ruling.
- Missing evidence in a disclosure is not the same as missing evidence in the organisation's own systems. An organisation can move from NULL to SOVEREIGN by producing the evidence.
- The module does not require any particular software. It requires that the result can be shown.

## 8. Certification and licence

Derived-Data Fidelity is a free module published by The Burgess Principle. It is separate from certification under UK Certification Mark UK00004343685, registered with the UK Intellectual Property Office. Publishing this module does not certify any organisation or system. Use of the certification mark is governed by the regulations filed for the mark.

In line with the rest of The Burgess Principle, the module is open for organisations, AI teams and individuals to read, test against and reuse.

The self-test that goes with this module is free. The Burgess Principle does not sell preparation, scoping or assessment services for this module. Certification is decided on evidence under the registered regulations, never on payment.
