# Anticipatory Duty Blueprint

A shortcut guide with source references. Fill it in once, so an AI assistant
such as Iris knows, before any contact, what has to be said to an institution
on your behalf.

Read it as a trail of breadcrumbs: each rule leaves a marker back to the code
or document in the repository that backs it.

**Status of references.** Code and document links point to commit
[`2aaa152`](https://github.com/ljbudgie/burgess-principle/commit/2aaa15213c7c2c7a08dda5e2f42e9c576f0631a1)
on the pull request branch.
Each rule is marked **In code**, **Documented** (written in the repository but
not enforced by code), or **Policy, not yet in code**.

---

## Quick reference

| Rule | What the assistant does | Backed by | Status |
| --- | --- | --- | --- |
| Read the blueprint first | Reads the person's filled blueprint before drafting any contact with an institution | [`iris/core/context-layers.md`, Layer 2, L56](../iris/core/context-layers.md#L56) | Documented |
| State the adjustment up front | Puts the adjustment statement in every first contact | [`LEGAL_FOUNDATIONS.md`, ss.20 and 21, L162](../LEGAL_FOUNDATIONS.md#L162) | Documented |
| Keep to the chosen channel | Uses only the channels the person allows; flags any reply that redirects to phone or visits | [`iris/loop_classifier.py`, `_EMAIL_ONLY` L35](../iris/loop_classifier.py#L35), [`_count_channel_redirect` L181](../iris/loop_classifier.py#L181), [`classify_thread` L192](../iris/loop_classifier.py#L192) | In code |
| Ask for a named human decision-maker | Asks for the name and role of the person who decides, and whether they are a human and not an AI | [`iris_mcp.py`, `assess_decision` L82](../iris_mcp.py#L82), [`human_checkpoint` L213](../iris_mcp.py#L213) | In code |
| Ask for written reasons | Checks a written refusal for a named owner, engagement with the request, reasons, and a route onward | [`iris/decline_compliance.py`, `check_decline` L174](../iris/decline_compliance.py#L174) | In code |
| Ask for the adjustment to be recorded | Asks the institution to confirm in writing that the adjustment is on file | [`verifiable_oversight/core/registry.py`, `Institution.ra_on_record` L70](../verifiable_oversight/core/registry.py#L70) | In code (record field only; no automatic request) |
| Protect private details | Leaves out location, phone number, date of birth and ID numbers unless genuinely needed | [iris-gate-person vault](https://github.com/ljbudgie/iris-gate-person/blob/9254be6623875c89c88a4c71a77c02cd9749f508/src/person.ts#L39), [`templates/COMMITMENT_ONLY_PLACEHOLDER.md`](./COMMITMENT_ONLY_PLACEHOLDER.md) | Documented |
| Match the person's voice | Uses the register and sign-off the person sets | [`iris/sovereign_profile.py`, `profile_signature_block` L85](../iris/sovereign_profile.py#L85), [`iris/core/conversation-principles.md`](../iris/core/conversation-principles.md) | In code (signature block only); register rules: policy, not yet in code |
| The person presses Send | Drafts only; never sends | [`iris/core/sovereignty.md` L14, L18, L67](../iris/core/sovereignty.md#L14), [`prompts/MASTER_PROMPT.md` §10](../prompts/MASTER_PROMPT.md#L302) | Documented |
| Classify replies as binary | Records each reply as SOVEREIGN or NULL | [`README.md` L13](../README.md#L13), [`verifiable_oversight/core/binary_test.py`, `Verdict` L25](../verifiable_oversight/core/binary_test.py#L25), [`iris/claim_builder.py` L125](../iris/claim_builder.py#L125) | In code |
| Escalation if refused | Sets out the complaint, regulator, ombudsman and court options | [`iris/core/binary-test-engine.md` L76](../iris/core/binary-test-engine.md#L76), [`toolkit/TEMPLATE_OMBUDSMAN_REFERRAL.md`](../toolkit/TEMPLATE_OMBUDSMAN_REFERRAL.md) | Documented |

---

## 1. Who this is for and how to use it

**For:** a disabled person, or a supporter helping them, who deals with
institutions by letter or email and wants their access needs stated before
any problem arises.

**How to use it:**

1. Fill in the blank template in section 10. Share only what you are happy
   for an institution to read.
2. Give the filled blueprint to your assistant (for example, paste it into
   the chat or keep it in your own private notes).
3. The assistant reads it before drafting any contact.
4. You read every draft, change anything you wish, and press Send yourself.

Step 4 is the mark's named-human test in practice: a named person, you,
reviews and decides before anything goes out. **Backed by:**
[`iris/core/sovereignty.md` L14 to L18](../iris/core/sovereignty.md#L14)
("Iris drafts. The user sends or does not send"). **Documented.**

---

## 2. Legal basis in plain words

- **Equality Act 2010, section 20.** A duty to make reasonable adjustments
  where a disabled person is put at a substantial disadvantage.
- **Section 21.** A failure to comply with that duty is discrimination.
- **Section 29.** The duty applies to people providing services and to people
  exercising public functions.
- **Section 20(6).** Where the adjustment concerns information, the reasonable
  steps include providing that information in an accessible format.
- **Anticipatory.** For services and public functions, the duty is owed to
  disabled people in general, in advance. An institution should already have
  thought about how it will communicate with disabled people before any one
  person asks.

The blueprint turns your needs into a clear statement that can be made at the
first contact, so you do not have to raise them again each time.

**Backed by:** [`LEGAL_FOUNDATIONS.md`, ss.20 and 21, L162](../LEGAL_FOUNDATIONS.md#L162);
[`iris/core/binary-test-engine.md` L76](../iris/core/binary-test-engine.md#L76)
(lists s.20, s.21 and s.29 for a failure to adjust a complaints process).
**Documented.** No case law is relied on here.

---

## 3. Communication channel and adjustments

Fill in:

- **Channels allowed:** [for example, email only]
- **Channels not allowed:** [for example, phone, video calls, WhatsApp, Teams, in-person visits, post]
- **Format:** [for example, plain text, short paragraphs, Easy Read, BSL video]
- **Time to respond:** [for example, allow 14 days, or say if you need longer yourself]
- **Supporter copied in:** [name, or none]

Assistant rule: if an institution replies by, or asks for, a channel the
person has ruled out, point this out calmly and repeat the adjustment.

**Backed by:** [`iris/loop_classifier.py` L35](../iris/loop_classifier.py#L35)
detects "email only", "written only" and "do not call"; [L181](../iris/loop_classifier.py#L181)
counts later institution messages that redirect to a call, phone or visit
("channel_redirect", [L209](../iris/loop_classifier.py#L209)). **In code.**

---

## 4. The adjustment statement for every first contact

Template line (fill in and keep it as it is once set):

> I am [disability, in your own words] and I [communicate by / need]
> [channel or format]. This is a reasonable adjustment.

Place it either as one line near the start of the message or as the last line
of the sign-off, as the person prefers.

**Backed by:** [`templates/EQUALITY_ACT_WITH_BURGESS_PRINCIPLE.md`](./EQUALITY_ACT_WITH_BURGESS_PRINCIPLE.md)
(a ready-to-send adjustment letter). Placing it in every first contact:
**policy, not yet in code.**

---

## 5. What to ask for proactively

Ask for these in the first contact, not after a problem:

1. **A named human decision-maker.** The name and role of the person who will
   decide, and confirmation that this person is a human and not an AI.
2. **A named owner for accessible contact.** One person responsible for making
   sure your adjustment is followed.
3. **Confirmation the adjustment is recorded on file**, in writing, so it
   carries across to other teams.
4. **Written reasons** for any decision or refusal.

**Backed by:**

- Named reviewer: [`iris_mcp.py`, `assess_decision` L82](../iris_mcp.py#L82)
  takes `reviewer_name`, `reviewer_role` and `specific_facts_reviewed` to
  classify a decision SOVEREIGN or NULL. **In code.**
- Human before action: [`iris_mcp.py`, `human_checkpoint` L213](../iris_mcp.py#L213)
  says whether a named human must decide before an action. **In code.**
- Written reasons: [`iris/decline_compliance.py` L8 to L16](../iris/decline_compliance.py#L8)
  sets out four pillars of a sound refusal (attributable identity, record of
  the specific request, reasoned exclusion, signposting), checked by
  [`check_decline` L174](../iris/decline_compliance.py#L174). **In code.**
- Adjustment on record: [`verifiable_oversight/core/registry.py` L70](../verifiable_oversight/core/registry.py#L70)
  stores `ra_on_record` and `ra_description` for an institution. **In code**
  as a record field; asking for it in a letter is **policy, not yet in code.**

---

## 6. Boundaries and privacy

Never include, unless it is genuinely needed to verify identity for a request
that removes a barrier:

- location, address or town
- phone number
- date of birth
- National Insurance number or other ID numbers
- financial details, case numbers, or names of other people

When identity must be verified, offer the least that will do, and ask for a
written route that does not need a phone call.

**Backed by:** [iris-gate-person](https://github.com/ljbudgie/iris-gate-person/blob/9254be6623875c89c88a4c71a77c02cd9749f508/README.md)
keeps sensitive facts in a local vault and sends only a one-way commitment
([`src/person.ts` L39](https://github.com/ljbudgie/iris-gate-person/blob/9254be6623875c89c88a4c71a77c02cd9749f508/src/person.ts#L39));
[`templates/COMMITMENT_ONLY_PLACEHOLDER.md`](./COMMITMENT_ONLY_PLACEHOLDER.md)
shows a request that proves the facts exist without revealing them.
**Documented.** The specific list of details above is **policy, not yet in
code.**

---

## 7. Voice and sign-off preferences

Fill in:

- **Register:** [for example, formal, plain, direct, measured]
- **Things to avoid:** [for example, em dashes, disclaimers, flattery, threats]
- **Sign-off block:**

```
[Closing, for example Yours sincerely]

[Your name]
[Your email address]
[Organisation or role, if any]
[Certification mark line, if any]
[Your adjustment statement, if you place it here]
```

**Backed by:** [`iris/sovereign_profile.py`, `profile_signature_block` L85](../iris/sovereign_profile.py#L85)
returns the person's preferred signature block. **In code** for the signature
block. Register and "things to avoid" are **policy, not yet in code.**

---

## 8. Escalation if an adjustment is refused

Set out the options calmly, and let the person choose. Keep to what fits the
sector.

1. **Formal complaint** to the institution, asking for a named reviewer.
2. **Regulator or advice body**, such as the Equality Advisory and Support
   Service for equality questions.
3. **Ombudsman** for the sector (see the sector list in the template below).
4. **County Court** claim for disability discrimination in services, which has
   its own time limit. Take advice on timing before relying on it.

**Backed by:** [`iris/core/binary-test-engine.md` L76](../iris/core/binary-test-engine.md#L76)
(Equality Advisory Support Service; county court);
[`toolkit/TEMPLATE_OMBUDSMAN_REFERRAL.md`](../toolkit/TEMPLATE_OMBUDSMAN_REFERRAL.md);
[`toolkit/TEMPLATE_EQUALITY_ACT.md` L139](../toolkit/TEMPLATE_EQUALITY_ACT.md#L139).
**Documented.**

---

## 9. The binary test

Record each institution's reply as **SOVEREIGN** (a named human reviewed the
specific facts) or **NULL** (no such review is shown). If a reply is vague,
you may note it as AMBIGUOUS while you ask again; that is a working note, not
a third outcome, and it is classed as NULL until determined otherwise.

**Backed by:** [`README.md` L13 and L15](../README.md#L13);
[`verifiable_oversight/core/binary_test.py`, `Verdict` L25](../verifiable_oversight/core/binary_test.py#L25),
which has only SOVEREIGN and NULL and reads an older AMBIGUOUS input as NULL;
[`iris/claim_builder.py`, `classify_institutional_reply` L125](../iris/claim_builder.py#L125),
which returns NULL for vague process language, with
[`reply_is_unresolved` L137](../iris/claim_builder.py#L137) as the separate
working-note flag. **Documented and in code.**

---

## 10. Fillable template

Copy this block and fill in the square brackets.

```
ANTICIPATORY DUTY BLUEPRINT

Person: [name or initials]
Supporter (if any): [name, or none]
Date completed: [date]
Review date: [date]

1. Adjustment statement (use in every first contact):
   I am [disability] and I [communicate by / need] [channel or format].
   This is a reasonable adjustment.

2. Channels
   Allowed: [ ]
   Not allowed: [ ]
   Format: [ ]
   Time to respond: [ ]

3. Ask for, in every first contact
   [ ] Name and role of the human decision-maker, and confirmation they are not an AI
   [ ] Named owner for accessible contact
   [ ] Written confirmation that the adjustment is recorded on file
   [ ] Written reasons for any decision

4. Never disclose unless genuinely needed for identity verification
   [ ] Location or address   [ ] Phone number   [ ] Date of birth
   [ ] ID numbers            [ ] Other: [ ]

5. Voice
   Register: [ ]
   Avoid: [ ]
   Sign-off:
   [ ]

6. Escalation route, in order of preference
   [ ] Formal complaint   [ ] Regulator or advice body
   [ ] Ombudsman          [ ] County Court

Changes log
   [date] [what changed]
```

---

## 11. Worked example (public-safe)

Filled for Lewis James Burgess, director of The Burgess Principle Ltd.

```
ANTICIPATORY DUTY BLUEPRINT

Person: Lewis James Burgess
Supporter: none
Date completed: 7 December 2026
Review date: 7 March 2027

1. Adjustment statement (use in every first contact):
   I have bilateral sensorineural hearing loss and communicate by email only. This is a reasonable adjustment.

2. Channels
   Allowed: email
   Not allowed: phone, video calls, WhatsApp, Teams, in-person
   Format: written, plain English
   Time to respond: state a clear date for reply in each message

3. Ask for, in every first contact
   [x] Name and role of the human decision-maker, and confirmation they are not an AI
   [x] Named owner for accessible contact
   [x] Written confirmation that the adjustment is recorded on file
   [x] Written reasons for any decision

4. Never disclose
   [x] Location, address or town (never state or hint at it)
   [x] Phone number (never give one)
   [x] Date of birth
   [x] ID numbers

5. Voice
   Register: older formal register; plain, direct, measured, specific;
             signed by a real person
   Avoid: em dashes; disclaimers
   Sign-off:
   Yours sincerely

   Lewis James Burgess
   lewisjames@theburgessprinciple.com
   The Burgess Principle | UK Certification Mark UK00004343685
   I have bilateral sensorineural hearing loss and communicate by email only. This is a reasonable adjustment.

6. Escalation route, in order of preference
   [x] Formal complaint   [x] Regulator or advice body
   [x] Ombudsman          [x] County Court

Changes log
   7 December 2026  First version
```

Certification information: [certify.theburgessprinciple.com](https://certify.theburgessprinciple.com/).

---

## Related

- [Accessibility and reasonable adjustments letters](./ACCESSIBILITY_REASONABLE_ADJUSTMENTS_WITH_BURGESS.md)
- [Equality Act request for reasonable adjustments](./EQUALITY_ACT_WITH_BURGESS_PRINCIPLE.md)
- [Templates index](./README.md)
