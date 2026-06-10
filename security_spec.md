# security_spec.md - Firebase Security Specification for Financial Behavior Analyzer

## 1. Data Invariants
- **User Profile (`users/{userId}`)**: 
  - Must have `uid` matching `request.auth.uid`. No user can read or write another user's profile.
  - `createdAt` is immutable.
- **Transactions (`transactions/{transactionId}`)**:
  - `userId` field must match `request.auth.uid` on write and query.
  - `createdAt` must match `request.time` on creation and be immutable.
  - `updatedAt` must match `request.time` on update.
  - `amount` must be a positive number (float/double) and represent transactional value.
  - `type` must be either 'income' or 'expense'.
  - `category` must be a valid category string with size between 1 and 50 characters.
  - `title` must be a string up to 100 characters.
- **Budgets (`budgets/{budgetId}`)**:
  - `userId` must match `request.auth.uid`.
  - `limit` must be a positive number.
  - `category` must be a valid category string.
- **Savings Goals (`savingsGoals/{goalId}`)**:
  - `userId` must match `request.auth.uid`.
  - `target` must be a positive number.
  - `current` must be a non-negative number.

---

## 2. The "Dirty Dozen" Malicious Payloads (Designed to Fail)

### User Profiling Attacks
1. **User Spoofing Write**: Creating/updating `users/user_B` by authenticated `user_A`.
2. **Anonymous Rogue Creation**: Creating `users/user_A` without being authenticated.
3. **Privilege Escalation**: Adding an unrequested field like `isAdmin: true` or `role: "admin"` to a user's record on creation.

### Financial Records Ownership Attacks
4. **Transaction Theft Create**: Creating a transaction with document body `userId: "victim_user"` while authenticated as `attacker_user`.
5. **Transaction Theft Spend Read**: Reading or listing transactions belonging to `victim_user` while authenticated as `attacker_user`.
6. **Transaction Theft Update**: Appending or updating fields of a transaction belonging to `victim_user` when signed in as `attacker_user`.
7. **Transaction Theft Delete**: Deleting a transaction owned by `victim_user` while signed in as `attacker_user`.

### Value Poisoning & Denial-of-Wallet Attacks
8. **Junk Input Payload**: Attempting to create a transaction with a title or merchant containing a 50KB string.
9. **Negative Amount Value Injection**: Attempting to set `amount: -500` or a non-numeric value.
10. **Immutable Timestamp Hijack**: Modifying `createdAt` to a backdated timestamp (e.g. `2000-01-01`).
11. **Budgets/Goals Abuse**: Attempting to edit budgets of another user or setting budget limits to negative values.
12. **Blanket Query Scraping**: Attempting an unrestricted list of transactions without filtering by the current user's UID (prevented by checking `resource.data.userId == request.auth.uid`).

---

## 3. Test Cases Configuration Plan
The firestore rules will be built inside `/firestore.rules` and verified continuously under full defensive ABAC rules.
- Authenticated requests are verified against their matching document scopes.
- All non-conforming edits are dropped at the Gate.
