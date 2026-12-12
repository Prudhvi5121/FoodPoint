# FoodPoint

**A modern canteen ordering platform for students and staff.**

## 📖 Overview

FoodPoint is a full-stack Angular application that enables food ordering from campus canteens. Students can browse menus, add items to cart, place orders, and track order status. Staff/owners can manage menus, view orders, and update order statuses.

Built with **Angular 20**, **Firebase Authentication**, and **Firestore** for real-time data.

---

## 🚀 Live Demo

**URL:** https://food-point-green.vercel.app/

*Note: This deployment may use limited backend features. Full functionality requires running the app locally with Firebase configured.*

---

## ✨ Features

### For Students
- 🔐 **Authentication** - Email/password, Google, phone OTP, email link sign-in
- 📱 **Menu browsing** - Filter by category, search items, view ratings
- 🛒 **Shopping cart** - Add/remove items, adjust quantities
- 📋 **Order placement** - Select payment method, view order history
- 📊 **Order tracking** - Check order status (Pending → Accepted → Preparing → Ready)
- ⭐ **Favorites** - Save favorite items

### For Owners/Staff
- 🛠️ **Menu management** - Add/edit/remove food items
- 📦 **Order management** - View and update order statuses
- 💰 **Order tracking** - Monitor incoming orders
- 📈 **Order analytics** - View orders by student, status, etc.

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Angular 20.3.0 (standalone components) |
| **Backend & Auth** | Firebase (Auth + Firestore) |
| **Language** | TypeScript |
| **Styling** | SCSS with Angular CLI defaults |
| **Animations** | Angular triggers |
| **Icons** | Lucide Angular |
| **Currency** | INR formatting pipe |
| **QR Codes** | `qrcode` npm package |

---

## 🤔 Why I Built This

This application was created to solve the problem of **digital canteen ordering** in educational institutions. The goal was to:

- Modernize the food ordering process on campus
- Reduce physical contact and queues at canteens
- Provide students with a convenient way to order food
- Give canteen staff a simple system to manage orders
- Enable real-time order tracking and status updates

The application focuses on a **student-centric experience** with role-based access so owners have separate dashboards.

---

## 👤 Who Can Use It

| Role | Access | Features |
|------|--------|----------|
| **Student** | Log in with email/password or Google | Browse menu, order food, view order history, manage cart |
| **Owner/Staff** | Log in with email/password | Manage menus, view all orders, update order statuses, monitor sales |

**Default role:** Students are assigned `'student'` role upon signup. Owners would need to be created with `'owner'` role in Firebase Firestore.

---

## 📦 How to Use

### For Students

1. **Visit** `https://food-point-green.vercel.app/`
2. **Sign up** with email & password, or continue with Google
3. **Browse the menu** - use category filters or search
4. **Add items to cart** - click "Add to Cart" on any item
5. **Go to cart** - review items and adjust quantities
6. **Place order** - select payment method and confirm
7. **Track order** - view status updates as food is prepared

### For Owners

1. **Visit** the app and **log in** with owner credentials
2. **Navigate to dashboard** - view overview of all orders
3. **Manage menu** - add, edit, or remove food items
4. **Update order statuses** - mark orders as Preparing, Ready, etc.
5. **View order details** - see items, student info, timestamps

---

## 🧩 Models Used

The application uses the following data models:

### `User` Model (Firebase Auth + Firestore)
```typescript
interface User {
  id: string;           // Firebase UID
  name: string;         // User's name
  email: string;        // Email address
  phoneNumber?: string; // Phone number (optional)
  photoURL?: string;    // Profile photo (optional)
  emailVerified?: boolean; // Email verification status
  password?: string;    // Hashed password (Firebase Auth)
  role: 'student' | 'owner'; // User role
}
```

### `FoodItem` Model
```typescript
interface FoodItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: 'Breakfast' | 'Lunch' | 'Snacks' | 'Drinks';
  rating: number;
  image: string;
  availability: boolean;
  isSpecial?: boolean;
  isVeg?: boolean;
}
```

### `CartItem` Model
```typescript
interface CartItem extends FoodItem {
  itemId?: string;     // Menu item primary key
  quantity: number;    // Number of items
}
```

### `Order` Model
```typescript
interface Order {
  id: string;
  items: CartItem[];
  paymentMethod: string;
  studentEmail: string;
  status: OrderStatus; // 'Pending' | 'Accepted' | 'Preparing' | 'Ready'
  createdAt: Date;
  updatedAt: Date;
}
```

**Usage example:**
```typescript
// Add item to cart
this.cart.addItem(itemId, quantity);

// Place an order
this.order.placeOrder(cartItems, paymentMethod);

// Update order status
this.order.updateStatus(orderId, 'Ready');
```

---

## 📦 Deployment

### Current Deployment
**Vercel:** https://food-point-green.vercel.app/

*Note: The Vercel deployment demonstrates the frontend UI. Full backend functionality (auth, database) requires Firebase configuration.*

### Local Development

1. **Clone/extract** the project
2. **Get Firebase config** from Firebase Console
3. **Update environment files:**
   - `src/environments/environment.ts` - production config
   - `src/environments/environment.development.ts` - development config
4. **Enable auth methods** in Firebase Console
5. **Deploy Firestore rules**:
   ```powershell
   npm install -g firebase-tools
   firebase login
   firebase init firestore
   firebase deploy --only firestore:rules
   ```
6. **Start the app**:
   ```powershell
   ng serve
   ```
   Or: `npm start`

### Build for Production
```powershell
ng build --configuration=production
```
Output goes to `dist/foodpoint/`

---

## 🛠️ Development Commands

| Command | Purpose |
|---------|---------|
| `ng serve` | Start development server (http://localhost:4200) |
| `ng build` | Build for production |
| `ng build --configuration=development` | Build with development config |
| `ng test` | Run unit tests (Karma) |
| `ng generate component name` | Create new component |
| `ng generate directive name` | Create new directive |

---

## 📁 Project Structure (Key Files)

```
src/
├── app/
│   ├── app.component.ts          # Root component
│   ├── app.config.ts             # Application configuration
│   ├── app.routes.ts             # Routing with guards
│   ├── auth/                     # Authentication pages
│   │   ├── login/                # Login with multiple methods
│   │   ├── register/             # User registration
│   │   └── forgot-password/      # Password reset
│   ├── owner/                    # Owner dashboard
│   │   ├── dashboard/            # Owner overview
│   │   ├── menu/                 # Menu management
│   │   └── orders/               # Order management
│   ├── student/                  # Student portal
│   │   ├── home/                 # Home with menu
│   │   ├── menu/                 # Student menu browsing
│   │   ├── cart/                 # Shopping cart
│   │   ├── checkout/             # Order placement
│   │   └── orders/               # Order history
│   ├── shared/                   # Shared services & components
│   │   ├── services/
│   │   │   ├── auth.service.ts   # Firebase auth
│   │   │   ├── cart.service.ts   # Cart management
│   │   │   ├── menu.service.ts   # Menu data
│   │   │   └── order.service.ts  # Order management
│   │   ├── components/
│   │   │   ├── food-image.component.ts  # Food item images
│   │   │   └── ...               # Other UI components
│   │   ├── models/               # Type interfaces
│   │   └── pipes/                # Custom pipes (inrCurrency)
│   └── core/                     # Guards (auth, student, owner, guest)
├── environments/                 # Firebase config
│   ├── environment.ts            # Production
│   └── environment.development.ts # Development
└── .angular/                     # Angular cache
```

---

## 🙏 Acknowledgments

- **Angular Team** for the excellent framework
- **Firebase** for authentication and real-time database
- **Lucide** for beautiful icons
- **Angular CLI** for tooling

---

*Last updated: December 2026*