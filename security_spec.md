# Senda Security Specification (Church Group RBAC)

## 1. Data Invariants
1. **Bootstrapped Single-Admin Authority**: Only the verified administrator (`request.auth.token.email == 'jordasx00x@gmail.com'` or an out-of-band document in `/admins/{uid}`) may create, edit, publish/unpublish, or delete `/groupDevotionals/{planId}`, `/users/{userId}/plans/{planId}`, or `/sharedPlans/{shareId}`.
2. **Strict Member Read-Only Devotionals**: Group members cannot create, edit, or delete devotionals anywhere in Firestore. Active verified members may only `get` or `list` `/groupDevotionals/{planId}` where `published == true`.
3. **Zero Cross-Member Visibility & Role-Scoped Meditation Answers**: A member may ONLY read and write their own `/users/{userId}/progress/{planId}`, `/users/{userId}/privateReflections/{planId}`, and `/users/{userId}/verses/{verseId}` documents. Members cannot read other members' progress, reflections, notes, highlights, profiles, or list `/members`. Area leaders (`encargados`) may only read `/users/{userId}/progress/{planId}` (comprehension quizzes and completion) for members in their assigned area and remain strictly denied on `/users/{userId}/privateReflections/{planId}`. Only `isOwner(userId)` and `isAdmin()` may read `/users/{userId}/privateReflections/{planId}` (answers to "Preguntas para meditar"); writes remain strictly `isOwner(userId)`.
4. **Privilege Escalation Prevention**: On `/members/{uid}`, self-creation strictly requires `role == 'member'` and `active == true`; members can only update `displayName` and `updatedAt` and cannot modify `active` or `role`. `/admins/{uid}` denies all client writes (`allow create, update, delete: if false`).
5. **Immutable Ownership & Server Timestamps**: `ownerId` (or `uid`) and `createdAt` can never be mutated; `createdAt` and `updatedAt` must equal `request.time`.
6. **Strict Payload & Path Hardening**: All document IDs pass `isValidId()`, strings and bounded arrays (`days.size() <= 6`, `quizAnswers.size() <= 5`, `answers.size() <= 5`) are strictly constrained, and `hasAll`/`hasOnly` key allowlists reject shadow fields.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Member Creating Devotional**: Non-admin member attempting `create` on `/groupDevotionals/plan1` or `/users/{myUid}/plans/plan1`.
2. **Member Publishing / Editing Admin Devotional**: Non-admin attempting `update` or `delete` on `/groupDevotionals/plan1`.
3. **Member Reading Draft Devotional**: Non-admin attempting `get` or `list` on `/groupDevotionals/draft1` (`published == false`) or listing without `where('published', '==', true)`.
4. **Cross-Member Progress Espionage**: Member `m2` attempting `get` or `list` on `/users/m1/progress/plan1`, `/users/m1/privateReflections/plan1`, or `/users/m1/verses/v1`.
5. **Area Leader Reading Private Meditation Answers**: Area leader (`encargado`) attempting `get` or `list` on `/users/m1/privateReflections/plan1` (or Admin attempting to write/delete `/users/m1/privateReflections/plan1`).
6. **Cross-Member Roster Scraping**: Non-admin member attempting `list` on `/members` or `get` on `/members/m1`.
7. **Admin Privilege Escalation**: User attempting `create` on `/admins/{myUid}` or setting `role: 'admin'` in `/members/{myUid}`.
8. **Self-Reactivation After Admin Pause**: Paused member (`active == false`) attempting `update` on `/members/{myUid}` to set `active: true`.
9. **Unauthenticated / Unverified Read**: Unauthenticated client (`request.auth == null`) or unverified email attempting to read `/groupDevotionals`, `/users/{uid}/progress`, or `/users/{uid}/privateReflections`.
10. **Identity Spoofing on Progress/Reflections Create**: Member `m1` writing `/users/m1/progress/p1` or `/users/m1/privateReflections/p1` with `ownerId: "m2"`.
11. **Shadow Field Injection**: Submitting `isAdmin: true` or extra undocumented keys in `/users/{uid}/progress/{planId}`, `/users/{uid}/privateReflections/{planId}`, or `/groupDevotionals/{planId}`.
12. **ID Poisoning & Unbounded Payloads**: Creating documents with invalid IDs or submitting `days` > 6 items, `quizAnswers` > 5 items, or `answers` > 5 items / > 1000 chars.
