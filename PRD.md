# Product Requirements Document (PRD)
## Personal Budget Tracker

**Author:** Cher Zhen  
**Version:** 2.0 (Phase 1 & 2 Complete)  
**Last Updated:** August 2026

---

## 1. Executive Summary

The Personal Budget Tracker is a full-stack web application that allows users to track their income and expenses, visualize spending patterns, and manage their personal finances. It features secure JWT authentication, a modern React frontend with interactive charts, and a RESTful Spring Boot API backed by PostgreSQL.

### Key Capabilities
- User registration and login with JWT-based authentication
- Add, view, and delete income/expense transactions
- Categorize transactions (Food, Rent, Transport, etc.)
- Interactive spending breakdown via pie charts and bar charts
- Monthly financial summaries
- Responsive Tailwind CSS design

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend                             │
│  React + Vite + Tailwind CSS + Recharts                    │
│  Port: 5173                                                │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────────┐ │
│  │  Login   │ │ Register │ │Dashboard │ │AddTransaction│ │
│  └──────────┘ └──────────┘ └──────────┘ └──────────────┘ │
│       │              │            │              │         │
│       └──────────────┴────────────┴──────────────┘         │
│                          │                                  │
│                   Axios + JWT Token                         │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP REST API
┌──────────────────────────▼──────────────────────────────────┐
│                        Backend                              │
│  Spring Boot 4.1.0 + Spring Security + JPA/Hibernate       │
│  Port: 8080                                                │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐ │
│  │AuthController│  │TransactionCtrl│  │CategoryController│ │
│  └──────┬───────┘  └──────┬───────┘  └────────┬─────────┘ │
│         │                 │                    │           │
│  ┌──────▼───────┐  ┌──────▼───────┐  ┌────────▼─────────┐ │
│  │ UserService  │  │TransService  │  │ CategoryRepo     │ │
│  └──────┬───────┘  └──────┬───────┘  └────────┬─────────┘ │
│         │                 │                    │           │
│  ┌──────▼─────────────────▼────────────────────▼─────────┐ │
│  │              PostgreSQL Database                      │ │
│  │  Tables: users, transactions, categories              │ │
│  └───────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. Technology Stack

### Backend
| Component | Technology | Purpose |
|-----------|-----------|---------|
| Framework | Spring Boot 4.1.0 | Web framework and dependency management |
| Security | Spring Security + JWT | Authentication and authorization |
| JWT Library | jjwt-api/impl/jackson 0.12.6 | Token generation and validation |
| Database | PostgreSQL 16.x | Persistent data storage |
| ORM | Hibernate 7.4.1 via Spring Data JPA | Object-relational mapping |
| Build Tool | Maven (via `./mvnw`) | Dependency management and builds |
| Password | BCrypt | Secure password hashing |

### Frontend
| Component | Technology | Purpose |
|-----------|-----------|---------|
| Framework | React 19 | UI component library |
| Build Tool | Vite 8.x | Fast dev server and bundler |
| Styling | Tailwind CSS 4.x | Utility-first CSS framework |
| Charts | Recharts | Data visualization (pie/bar charts) |
| HTTP Client | Axios | API calls with interceptors |
| Routing | React Router DOM 7.x | Client-side navigation |

---

## 4. Data Model

### Entity Relationship Diagram

```
┌──────────────┐       ┌──────────────────┐       ┌──────────────┐
│    User      │       │   Transaction    │       │   Category   │
├──────────────┤       ├──────────────────┤       ├──────────────┤
│ id (PK)      │──┐    │ id (PK)          │    ┌──│ id (PK)      │
│ name         │  │    │ description      │    │  │ name         │
│ email        │  └────│ user_id (FK)     │    │  └──────────────┘
│ password     │       │ category_id (FK) │────┘
└──────────────┘       │ amount           │
                       │ date             │
                       │ type (INCOME/    │
                       │      EXPENSE)    │
                       └──────────────────┘
```

### Table Schema

**users**
- `id` BIGINT PRIMARY KEY (auto-generated)
- `name` VARCHAR
- `email` VARCHAR (UNIQUE, NOT NULL)
- `password` VARCHAR (NOT NULL, BCrypt hashed)

**transactions**
- `id` BIGINT PRIMARY KEY (auto-generated)
- `description` VARCHAR
- `amount` DECIMAL
- `date` DATE
- `type` VARCHAR ('INCOME' or 'EXPENSE')
- `user_id` BIGINT FOREIGN KEY → users.id
- `category_id` BIGINT FOREIGN KEY → categories.id

**categories**
- `id` BIGINT PRIMARY KEY (auto-generated)
- `name` VARCHAR (e.g., "Food", "Rent", "Salary")

---

## 5. API Endpoints

### Authentication (Public)

| Method | Endpoint | Description | Request Body | Response |
|--------|----------|-------------|--------------|----------|
| POST | `/api/auth/register` | Create new account | `{ name, email, password }` | `{ token, userId, name, email }` |
| POST | `/api/auth/login` | Sign in | `{ email, password }` | `{ token, userId, name, email }` |

### Transactions (Protected - requires JWT)

| Method | Endpoint | Description | Response |
|--------|----------|-------------|----------|
| GET | `/api/transactions` | Get current user's transactions | Array of Transaction objects |
| POST | `/api/transactions` | Add new transaction | Created Transaction object |
| DELETE | `/api/transactions/{id}` | Delete a transaction | 200 OK |

### Categories (Protected - requires JWT)

| Method | Endpoint | Description | Response |
|--------|----------|-------------|----------|
| GET | `/api/categories` | Get all categories | Array of Category objects |
| POST | `/api/categories` | Add new category | Created Category object |

### Authentication Flow

```
1. Client → POST /api/auth/register or /api/auth/login
2. Server → Validates credentials, returns JWT token
3. Client → Stores token in localStorage
4. Client → Includes "Authorization: Bearer <token>" in subsequent requests
5. Server → JwtAuthenticationFilter validates token, extracts user, sets SecurityContext
6. Server → Returns data scoped to authenticated user
```

---

## 6. Backend Architecture

### Package Structure

```
com.cherzhen.personalbudgettracker
├── PersonalBudgetTrackerApplication.java    # Main entry point
├── config/
│   ├── SecurityConfig.java                  # Spring Security + CORS + BCrypt
│   └── DataSeeder.java                      # Seeds default categories
├── controller/
│   ├── AuthController.java                  # Login/register endpoints
│   ├── TransactionController.java           # Transaction CRUD
│   └── CategoryController.java              # Category management
├── dto/
│   ├── AuthRequest.java                     # Login request DTO
│   ├── RegisterRequest.java                 # Registration request DTO
│   └── AuthResponse.java                    # Auth response with token
├── filter/
│   └── JwtAuthenticationFilter.java         # JWT token validation filter
├── model/
│   ├── User.java                            # User entity
│   ├── Transaction.java                     # Transaction entity
│   └── Category.java                        # Category entity
├── repository/
│   ├── UserRepository.java                  # User data access
│   ├── TransactionRepository.java           # Transaction data access
│   └── CategoryRepository.java              # Category data access
├── service/
│   ├── UserService.java                     # Auth business logic
│   └── TransactionService.java              # Transaction business logic
└── util/
    └── JwtUtil.java                         # JWT token operations
```

### Key Components Explained

#### SecurityConfig.java
Configures Spring Security for the application:
- **CORS**: Allows requests from `http://localhost:5173` (Vite dev server)
- **CSRF**: Disabled (stateless API using JWT)
- **Session Management**: STATELESS (no server-side sessions)
- **Authorization Rules**: `/api/auth/**` is public; all other endpoints require authentication
- **PasswordEncoder**: BCrypt for hashing passwords
- **JwtAuthenticationFilter**: Added before `UsernamePasswordAuthenticationFilter`

#### JwtUtil.java
Handles all JWT operations:
- `generateToken(email)`: Creates a JWT with email as subject, 24h expiration
- `extractEmail(token)`: Parses token to retrieve the user's email
- `validateToken(token)`: Verifies signature and checks expiration
- Uses HS384 algorithm with a 256-bit secret key from `application.properties`

#### JwtAuthenticationFilter.java
Runs on every HTTP request:
1. Extracts `Authorization: Bearer <token>` header
2. Validates the token using JwtUtil
3. Loads the user from the database
4. Sets the `SecurityContext` so the controller knows who's authenticated
5. Skips processing for `/api/auth/**` paths

#### UserService.java
Business logic for authentication:
- `register()`: Checks email uniqueness, BCrypt-encodes password, saves user, generates JWT
- `authenticate()`: Verifies email/password match, generates JWT
- `findByEmail()`: Used by the filter to load users

---

## 7. Frontend Architecture

### File Structure

```
frontend/src/
├── main.jsx                    # React entry point
├── App.jsx                     # Router setup + protected/public routes
├── api.js                      # Axios instance with JWT interceptor
├── index.css                   # Tailwind CSS import
├── context/
│   └── AuthContext.jsx         # Global auth state (user, login, logout)
└── pages/
    ├── Login.jsx               # Login form
    ├── Register.jsx            # Registration form
    ├── Dashboard.jsx           # Main view with charts + transaction list
    └── AddTransaction.jsx      # Form to add income/expense
```

### Key Concepts

#### AuthContext (State Management)
- Wraps the entire app in a context provider
- Stores `user` object in React state and `localStorage`
- Provides `login()`, `register()`, and `logout()` functions
- On app load, checks `localStorage` for existing session

#### ProtectedRoute / PublicRoute
- **ProtectedRoute**: Redirects to `/login` if no user is authenticated
- **PublicRoute**: Redirects to `/dashboard` if user is already logged in

#### api.js (Axios Interceptor)
```javascript
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
```
This automatically attaches the JWT token to every API request.

#### Dashboard Charts (Recharts)
- **Pie Chart**: Shows expense breakdown by category
- **Bar Chart**: Shows monthly income vs. expense comparison
- **Summary Cards**: Display total balance, income, and expenses

---

## 8. Configuration

### application.properties (Backend)

```properties
# Application
spring.application.name=personal-budget-tracker

# Database
spring.datasource.url=jdbc:postgresql://localhost:5432/budget_tracker
spring.datasource.username=budgetuser1
spring.datasource.password=123456
spring.jpa.hibernate.ddl-auto=update
spring.jpa.show-sql=true

# JWT
jwt.secret=YourSuperSecretKeyForJWTTokenGenerationMustBe256BitsLong!!
jwt.expiration=86400000
```

### vite.config.js (Frontend)

```javascript
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173 },
})
```

---

## 9. Running the Application

### Prerequisites
- Java 17+ installed
- PostgreSQL running locally with `budget_tracker` database created
- Node.js 18+ installed

### Start Backend
```bash
cd personal-budget-tracker
./mvnw spring-boot:run
```
Backend runs on `http://localhost:8080`

### Start Frontend
```bash
cd personal-budget-tracker/frontend
npm run dev
```
Frontend runs on `http://localhost:5173`

### Test the API (curl examples)

```bash
# Register
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","email":"test@test.com","password":"password123"}'

# Login (save the token)
TOKEN=$(curl -s -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"password123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

# Get transactions (requires token)
curl http://localhost:8080/api/transactions -H "Authorization: Bearer $TOKEN"

# Get categories
curl http://localhost:8080/api/categories -H "Authorization: Bearer $TOKEN"
```

---

## 10. Security Considerations

| Concern | Implementation |
|---------|---------------|
| Password storage | BCrypt hashing (never stored in plaintext) |
| Authentication | Stateless JWT tokens (no server-side sessions) |
| Token expiration | 24 hours (configurable via `jwt.expiration`) |
| CORS | Restricted to `localhost:5173` in development |
| Password in API responses | Hidden via `@JsonIgnore` on User.password |
| CSRF | Disabled (appropriate for stateless JWT APIs) |

---

## 11. Future Enhancements (Phases 3 & 4)

### Phase 3 — Features and Polish
- Budget goals with progress bars per category
- Monthly spending summaries and alerts
- CSV export of transactions
- Recurring transactions (rent, subscriptions)
- Dark mode toggle
- Mobile responsive design improvements

### Phase 4 — Deployment
- Deploy Spring Boot backend to Railway or Render (free tier)
- Provision PostgreSQL database on Railway
- Deploy React frontend to Vercel (auto-deploys on git push)
- Configure environment variables for production
- Optional: Custom domain setup

---

## 12. Glossary

| Term | Definition |
|------|-----------|
| **JWT** | JSON Web Token — a compact, self-contained token for securely transmitting information between parties |
| **BCrypt** | A password hashing function designed to be slow and computationally expensive, making brute-force attacks impractical |
| **CORS** | Cross-Origin Resource Sharing — a mechanism that allows restricted resources on a web page to be requested from a different domain |
| **JPA** | Java Persistence API — a specification for object-relational mapping in Java |
| **Hibernate** | An ORM framework that implements JPA for mapping Java objects to database tables |
| **REST** | Representational State Transfer — an architectural style for designing networked applications |
| **DTO** | Data Transfer Object — an object used to pass data between layers (e.g., request/response bodies) |
| **Filter** | A component that intercepts HTTP requests before they reach the controller (e.g., JwtAuthenticationFilter) |
| **Interceptor** | Axios interceptors allow you to run code before a request is sent or after a response is received |

---

## 13. Learning Resources

### Spring Boot
- [Spring Boot Official Guide](https://spring.io/guides)
- [Spring Security with JWT](https://spring.io/guides/tutorials/spring-security-and-angular-js/)

### React
- [React Official Documentation](https://react.dev/learn)
- [Vite Getting Started](https://vitejs.dev/guide/)

### Related Concepts
- [JWT.io — Introduction to JSON Web Tokens](https://jwt.io/introduction)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [Recharts Examples](https://recharts.org/en-US/examples)

---

*This PRD is a living document. Update it as new features are added in Phases 3 and 4.*
