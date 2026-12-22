# FairShare
FairShare is a mobile-responsive, full-stack expense management platform designed for bachelors and roommates to eliminate confusion around shared bills and daily spending.

## Key Features

### Authentication & Multi-User Accounts: 
- Secure registration, login, and logout with session tokens, PBKDF2 password hashing, and automatic account linking when manually added friends register later.

### Transparent Shared & Personal Expenses: 
- Record itemized products (name, quantity, unit price, subtotal) with per-item roommate splits, server-side access control, and strict privacy for personal bank accounts and private notes.
  
### Interactive Expense Calendar & History:
- Browse daily spending on the home page calendar, jump to any date to view/edit/delete or add prefilled expenses, and filter paginated expense history (10 records/page) by month and year.

### Smart Bank Account Management: 
- Set a default account, automatically deduct/refund balances on expense and settlement changes, block overdrafts, and highlight low balances below 500₹.

### Net Settlements: 
- Per-friend netted balances offsetting mutual expenses and partial/full settlements, pairwise expense breakdowns, bank-balance syncing, and full undo support while preserving expense history.

### Friends, Categories & Things to Buy: 
- Connect with registered users or add manual friends (isAuthorizedUser), explore category-wise spending, and maintain a prioritized personal shopping list (High / Medium / Low) with added and bought dates.
