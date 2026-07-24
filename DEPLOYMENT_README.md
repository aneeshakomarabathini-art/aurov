# Aurov Reality — Deployment Guide

Stack: React Native (Expo) frontend + Spring Boot backend + MySQL. No Docker.

---

## 1. Prerequisites

| Tool | Version |
|---|---|
| JDK | 17 or newer |
| Maven | 3.8+ |
| MySQL | 8.x running |
| Node.js | 18+ |

---

## 2. Backend setup

```bash
cd backend
```

Edit **`backend/.env`** and set at minimum:

```properties
DB_PASSWORD=your_real_mysql_password
JWT_SECRET=<long random string, 32+ chars>
```

The database `aurov_reality_db` is created automatically
(`createDatabaseIfNotExist=true`). Tables are created by Hibernate
(`ddl-auto=update`). There is no `data.sql` — nothing is pre-seeded except the
demo login accounts below.

### First run — wipes all data

`backend/.env` ships with **both reset flags set to `true`**:

```properties
RESET_ALL_BUSINESS_DATA_ON_START=true
CLEAR_DYNAMIC_LOGIN_DATA_ON_START=true
```

Start the backend once:

```bash
mvn spring-boot:run
```

This deletes **all** business data (bookings, site visits, payments,
attendance, leaves, issues, ventures, units, notifications, documents) and every
user account **except the 10 fixed demo logins**, which are then re-created.

### ⚠️ Immediately after that first run

Set **both flags back to `false`** in `backend/.env`:

```properties
RESET_ALL_BUSINESS_DATA_ON_START=false
CLEAR_DYNAMIC_LOGIN_DATA_ON_START=false
```

**If you leave them `true`, the database is wiped on every restart.**

Then restart normally. Backend runs on port **8083**.

---

## 3. Demo login credentials

These are the only accounts that survive the wipe.

| Role | Email | Password |
|---|---|---|
| Operation Head | `oh@ar.com` | `Admin123` |
| Managing Director | `md@ar.com` | `123456` |
| Sales Manager | `sm@ar.com` | `123456` |
| Marketing Manager | `mm@ar.com` | `123456` |
| CRM / Telecaller Manager | `crm@ar.com` | `123456` |
| Sales Executive | `se@ar.com` | `123456` |
| Marketing Executive | `me@ar.com` | `123456` |
| CRM / Telecaller Executive | `cre@ar.com` | `123456` |
| HR & Administration | `hr@ar.com` | `123456` |
| Accounts & Finance | `af@ar.com` | `123456` |

Change these before any public deployment (`OPERATION_HEAD_*` in `.env`, and the
rest in `config/DataSeeder.java`).

Existing accounts are never overwritten on restart — if a user changes their
password, the seeder preserves it.

---

## 4. Frontend setup

```bash
npm install
npx expo start
```

**Set the backend address** in the root `.env`:

```properties
# Real phone on WiFi — use your PC's LAN IP:
EXPO_PUBLIC_API_BASE_URL=http://192.168.1.5:8083

# Production:
# EXPO_PUBLIC_API_BASE_URL=https://api.yourdomain.com
```

Leave it **blank** for emulator/simulator/web — it auto-selects:
- Android emulator → `http://10.0.2.2:8083`
- iOS simulator → `http://localhost:8083`
- Web → `http://<current-host>:8083`

Find your PC IP: `ipconfig` (Windows) / `ifconfig` (macOS/Linux).

---

## 5. Before going live — required

1. **Rotate the credentials that were in the old `.env`.** The previous file
   contained a real MySQL password, a live Gmail app password, and Razorpay test
   keys. They have been removed from this package, but **treat them as
   compromised and rotate them** — they were shared in a zip.
2. Set a strong random `JWT_SECRET`.
3. Fill `MAIL_USERNAME` / `MAIL_PASSWORD` (Gmail App Password) — OTP/email
   features are inactive without them.
4. Fill `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` — payments are inactive
   without them.
5. Change every demo password.
6. Set `CORS_ALLOWED_ORIGINS` to your real domain.
7. Use absolute upload paths and `SPRING_PROFILES_ACTIVE=prod`:
   ```properties
   BOOKING_DOCUMENTS_DIR=/var/lib/aurov/booking-documents
   MANAGER_REPORTS_DIR=/var/lib/aurov/manager-reports
   ```
8. Never commit `.env` to Git.

---

## 6. Build for release

```bash
cd backend && mvn clean package -DskipTests   # -> target/*.jar
java -jar target/aurov-backend-1.0.0.jar

npx expo prebuild                              # native projects
eas build -p android                           # or -p ios
```

---

## 7. How storage works (no action needed)

Business data is stored in **MySQL**, not on the device. This is worth
understanding before you change any screen.

### The mechanism

`utils/appStorage.js` is a drop-in replacement for AsyncStorage. It exposes the
same methods (`getItem`, `setItem`, `removeItem`, `multiGet`, `multiSet`,
`multiRemove`, `getAllKeys`, `clear`) but routes data by key:

- **Session keys stay on the device** — `AUTH_TOKEN`, `AUTH_USER`,
  `CURRENT_ROLE`, and similar. These are on a `LOCAL_SESSION_KEYS` allowlist.
  They must be local: the app cannot fetch an auth token from an API that
  requires that same token.
- **Everything else goes to MySQL** via `/api/workspace-data`, stored in the
  `user_workspace_data` table (keyed by `user_id` + `storage_key`, unique
  constrained, `@Version` optimistic locking).

It also strips sensitive fields (passwords, tokens, OTPs, PINs) before saving,
and batches reads/writes in chunks of 40 keys.

### Current state

- **61 of 77** storage-using files already go through `AppStorage` → MySQL.
- The remaining **16** import raw AsyncStorage but only touch `AUTH_TOKEN` /
  session keys. **These are correct as written** — do not "fix" them.

Manager work approvals, leave decisions, issue reviews, and task status all
persist to MySQL and are visible across devices:

| Key | Storage |
|---|---|
| `SM_SUBMITTED_WORK_REVIEWS` | MySQL |
| `SM_EXECUTIVE_ISSUE_REVIEWS` | MySQL |
| `SE_ASSIGNED_TASK_LOCAL_STATUS` | MySQL |
| `MM_EXECUTIVE_LEAVE_REVIEWS` | MySQL |
| `ADMIN_EXECUTIVE_LEAVE_REVIEWS` | MySQL |
| `SM_DAILY_EMPLOYEE_PDF_UPLOADS` | MySQL |

### If you add a new screen

Import from `utils/appStorage`, **not** `@react-native-async-storage/async-storage`:

```js
// Existing screens import it under the name AsyncStorage, so the call sites
// read identically to before. The path is what matters, not the variable name.
import AsyncStorage from '../../utils/appStorage';   // adjust ../ depth as needed

await AsyncStorage.setItem('SM_MY_NEW_KEY', JSON.stringify(data));
const raw = await AsyncStorage.getItem('SM_MY_NEW_KEY');
```

Because the method names are identical, the only thing distinguishing
DB-backed storage from device-only storage is **the import path**. Check it
before copying a storage call between files.

Using AsyncStorage directly for business data would strand that data on one
device. The only reason to touch AsyncStorage directly is a session/auth key.

Note: `RESET_ALL_BUSINESS_DATA_ON_START` (Section 2) clears
`user_workspace_data` along with the other business tables, so a reset also
clears this storage — as intended.

---

## 8. Quick verification after first run

1. Log in as `oh@ar.com` / `Admin123`.
2. Open **Site Visits** — cards should show full customer names, venture, unit,
   and location, with a horizontal "Requested" badge (not one letter per line).
3. Log in as `se@ar.com` / `123456`, open **Profile**, edit name/phone, save.
   Log out, log back in — the change should persist (it is in MySQL).
4. Confirm the two reset flags in `backend/.env` are now `false`.
