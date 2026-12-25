# SpecReplay review — Cricket net bookings

## Review summary

1 requirement change · 1 affected pair · 1 reviewed · 1 unresolved

| Pending | Still valid | Update needed | Needs clarification |
| ---: | ---: | ---: | ---: |
| 0 | 0 | 0 | 1 |

Each affected requirement–artifact pair counts once. Clarification is reviewed but unresolved. Updates are separate follow-up work.

## Requirement changes

### `R2` · changed

**Original**

> Allow cancellation at least 24 hours before practice.

**Revised**

> Allow cancellation at least 24 hours before practice. Tournament bookings are exempt.

#### Test case `T2`

> Cancel exactly 24 hours before practice. Expect success and a full refund.

**Reason for review** — The requirement changed outside the quoted evidence. Check whether the expected behavior still applies.

**Machine evidence**

Citation 1 · Quote still matches

> Allow cancellation at least 24 hours before practice.

**Reviewer decision** — Needs clarification

**Reviewer note**

> Does the refund apply to tournament bookings?

## Existing citation issues

`T3` → `R3` · Citation 1 · Quote mismatch

> Send an SMS to the captain.

`T4` → `R9` · Citation 1 · Unknown requirement

> Collect a deposit.

## Unresolved items

- `R2` / `T2` — Needs clarification. Resolve the open question with the requirement owner.

## Required follow-up

No artifact updates requested.
