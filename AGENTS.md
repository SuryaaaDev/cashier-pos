# AGENTS.md — Cashier POS React App

## Project Overview

This project is a cashier / POS web application built with React.js.

The backend is temporary and uses `sessionStorage` for local data persistence during development.

Main goals:

* Build a cashier system for product management and sales transactions.
* Allow users to add products to cart, calculate total payment, and save transaction history.
* Prepare the codebase so it can later be connected to a real backend API.

Main users:

* Admin
* Cashier

## Tech Stack

* Language: TypeScript
* Framework: React.js
* Build Tool: Vite
* Styling: Tailwind CSS
* Routing: React Router
* State Management: React state and custom hooks
* Temporary Storage: sessionStorage
* Form Handling: React Hook Form
* Validation: Zod
* Package Manager: npm

## Commands

```bash
npm install
npm run dev
npm run build
npm run lint
```

## Project Structure

Use this structure:

```text
src/
  assets/
  components/
    ui/
    layout/
  modules/
    auth/
    products/
    pos/
    transactions/
    reports/
    users/
  routes/
  lib/
  hooks/
  types/
```

Folder rules:

* Reusable UI components go to `src/components/ui`.
* Layout components go to `src/components/layout`.
* Feature-specific code goes to `src/modules/[feature]`.
* Helper functions go to `src/lib`.
* Global/shared types go to `src/types`.
* Do not create new folders unless needed.
* Do not move existing files without clear reason.

## Main Features

### Authentication

Temporary auth uses `sessionStorage`.

Required features:

* Login
* Logout
* Save current user to sessionStorage
* Role support: `admin` and `cashier`
* Protected routes

### Products

Required features:

* Product list
* Add product
* Edit product
* Delete product
* Search product
* Product category
* Product stock
* Product price

Product data should be stored temporarily in `sessionStorage`.

### POS / Cashier

Required features:

* Search product by name or barcode
* Add product to cart
* Increase item quantity
* Decrease item quantity
* Remove item from cart
* Calculate subtotal
* Calculate discount
* Calculate tax if needed
* Calculate grand total
* Input paid amount
* Calculate change
* Checkout transaction
* Save transaction to sessionStorage
* Show receipt preview

### Transactions

Required features:

* Transaction history
* Transaction detail
* Filter by date
* Show total sales
* Show payment amount and change

Transaction data should be stored temporarily in `sessionStorage`.

### Reports

Required features:

* Daily sales summary
* Monthly sales summary
* Best-selling products
* Total revenue
* Total transactions

## sessionStorage Rules

Use sessionStorage only as temporary backend replacement.

Create helper functions in `src/lib/storage.ts`.

Do not call `sessionStorage` directly in many components.

Example storage keys:

```ts
const STORAGE_KEYS = {
  AUTH_USER: "cashier_auth_user",
  PRODUCTS: "cashier_products",
  TRANSACTIONS: "cashier_transactions",
};
```

All sessionStorage access must:

* Check if data exists
* Parse JSON safely
* Handle invalid JSON
* Return default value when data is empty
* Use try-catch

## Coding Rules

* Use TypeScript.
* Do not use `any` unless absolutely necessary.
* Use explicit types for props, functions, and data models.
* Keep code clean and readable.
* Do not change unrelated files.
* Do not remove existing features unless requested.
* Prefer small reusable components.
* Keep business logic outside JSX when possible.

## Naming Conventions

Files and folders:

* Components: PascalCase
  Example: `ProductCard.tsx`
* Hooks: camelCase with `use` prefix
  Example: `useProducts.ts`
* Utilities: camelCase
  Example: `formatCurrency.ts`
* Folders: kebab-case or lowercase
  Example: `products/`, `transactions/`

Code:

* Variables: camelCase
* Functions: camelCase
* Types and interfaces: PascalCase
* Constants: UPPER_SNAKE_CASE

## Component Rules

Component order:

1. Imports
2. Types or interfaces
3. Component function
4. State and hooks
5. Handler functions
6. JSX return
7. Export

Rules:

* Always type component props.
* Avoid very large components.
* Split component if it becomes hard to read.
* Keep page files focused on layout and composition.
* Put reusable logic into hooks.

## Tailwind CSS Rules

* Use Tailwind CSS utility classes.
* Use responsive mobile-first design.
* Do not use inline style unless the value is dynamic.
* Do not use `!important`.
* Keep class names readable.
* Extract repeated UI into reusable components.

Class order preference:

1. Layout
2. Spacing
3. Sizing
4. Border
5. Background
6. Text
7. State

Example:

```tsx
<button className="flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
  Save
</button>
```

## UI Rules

The UI should be:

* Clean
* Modern
* Responsive
* Easy to use for cashier workflow

Required UI states:

* Loading state
* Empty state
* Error state
* Success notification
* Confirmation modal for delete
* Disabled state for unavailable actions

## Data Model

Use these base types.

```ts
export type UserRole = "admin" | "cashier";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface Product {
  id: string;
  name: string;
  barcode?: string;
  category: string;
  price: number;
  stock: number;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  subtotal: number;
}

export interface Transaction {
  id: string;
  items: CartItem[];
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  paidAmount: number;
  changeAmount: number;
  cashierId: string;
  cashierName: string;
  createdAt: string;
}
```

## Form Rules

* Use React Hook Form for forms.
* Use Zod for validation.
* Show clear validation messages.
* Disable submit button while processing.
* Reset form after successful submit.

Forms needed:

* Login form
* Product form
* Checkout/payment form

## Routing Rules

Use React Router.

Suggested routes:

```text
/login
/dashboard
/products
/pos
/transactions
/transactions/:id
/reports
/users
```

Route rules:

* `/login` is public.
* Dashboard routes are protected.
* Admin-only pages must check role.
* Cashier cannot access user management.

## Business Rules

POS rules:

* Cannot checkout with empty cart.
* Cannot add product if stock is 0.
* Cannot checkout if paid amount is less than grand total.
* Stock must decrease after successful checkout.
* Transaction must be saved after checkout.
* Cart must be cleared after successful checkout.

Product rules:

* Product name is required.
* Price must be greater than 0.
* Stock cannot be negative.
* Barcode should be unique if provided.

## Error Handling

* Use try-catch for storage operations.
* Show user-friendly error messages.
* Do not crash the UI when sessionStorage is empty or invalid.
* Validate input before saving data.
* Do not expose technical error messages to users.

## Git Rules

Branch naming:

```text
feature/pos-ui
feature/product-management
feature/transaction-history
feature/sales-report
feature/auth-session-storage
fix/[bug-name]
refactor/[scope]
```

Commit message format:

```text
feat: add POS cart page
fix: resolve product stock calculation
refactor: extract storage helper
style: improve dashboard layout
```

## Do Not

* Do not install new packages without confirmation.
* Do not use backend API yet.
* Do not use localStorage; use sessionStorage for temporary data.
* Do not use `any`.
* Do not hardcode duplicated dummy data in many files.
* Do not write sessionStorage logic directly inside every component.
* Do not change unrelated files.
* Do not delete files without confirmation.
* Do not create database or API integration unless requested.

## Before Finishing a Task

Always check:

* TypeScript errors
* Lint errors
* Responsive layout
* Empty state
* Error state
* sessionStorage data flow
* Cart calculation correctness

Then summarize:

* Files changed
* Features added
* How to test manually

```
```
