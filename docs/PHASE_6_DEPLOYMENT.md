# Appointment Management System

**Phase 6: Deployment**

**Application URL:** https://salon-chaba.onrender.com

The site was live on 31 December 2026.

| Task | Section |
|---|---|
| Configure production environment variables | 2 |
| Configure the production database | 1, step 1 and section 3 |
| Verify application connectivity | 4 |
| Test deployed functionality | 4 |
| Provide an application URL | 1, step 3 |

| Part | Service | Why |
|---|---|---|
| Application (pages and API) | Render, free web service in Singapore | Runs Node.js, gives a public https address, and reads `render.yaml` |
| Database | Neon, free PostgreSQL in Singapore | Has no time limit. The free database of Render expires after 30 days |
| Code | GitHub repository | Render builds the application from it |

## 1. Deploy step by step

You need free accounts for GitHub, Neon and Render. Create them yourself, and never send a password to anybody, also not to an AI assistant.

### Step 1: The production database

1. Log in at https://neon.com and create a project. Name: `salon`. Region: **AWS Asia Pacific (Singapore)**.
2. Open **Connect** and copy the connection string. It starts with `postgresql://` and contains the database password.
3. Keep it secret. You need it once, in step 3. Do not save it in the project folder.

### Step 2: The code on GitHub

1. Double-click `prepare_github.command`. It stops when a password is in the code, and otherwise saves a version.
2. Visual Studio Code opens. Choose **Source Control** (the branch symbol on the left), then **Publish Branch**.
3. Log in to GitHub when it asks, and choose **private repository**.

### Step 3: The application

1. Log in at https://render.com with your GitHub account.
2. Choose **New**, then **Blueprint**, and select your repository. Render reads `render.yaml`.
3. Fill in three values:

| Name | Value |
|---|---|
| `DATABASE_URL` | The connection string from Neon |
| `ADMIN_EMAIL` | Your email, for the first administrator |
| `ADMIN_PASSWORD` | A new password of at least 10 characters that you use nowhere else |

4. Choose **Deploy Blueprint** and wait until the service is **Live**. The first time takes a few minutes.
5. Copy the address at the top of the service page, such as `https://salon-chaba.onrender.com`. This is the application URL.

### Step 4: After the first login

1. Open the address, log in as the administrator, and change the password under **Profile**.
2. In Render, delete `ADMIN_EMAIL` and `ADMIN_PASSWORD` under **Environment**. They are not needed any more.
3. To show the staff pages, open **Staff**, choose **Ploy**, and set a new password for her.

### Update the application later

Run `prepare_github.command` again, then choose **Sync Changes** in Visual Studio Code. Render builds the new version by itself.

## 2. Production environment variables

The values are only in the dashboard of Render. The file `render.yaml` in the repository has their names, but no secrets.

| Name | Value | Secret | Meaning |
|---|---|---|---|
| `NODE_ENV` | `production` | No | Turns on the production rules |
| `NODE_VERSION` | `22.22.0` | No | Version of Node.js |
| `COOKIE_SECURE` | `true` | No | The login cookie is sent only over https. The application does not start without it |
| `CLIENT_ADDRESS_HEADER` | `cf-connecting-ip` | No | Address of the visitor, for the login limit |
| `SAMPLE_DATA` | `true` | No | Made-up services and appointments at the first start |
| `DATABASE_URL` | You fill it in | **Yes** | Address and password of the database owner |
| `DB_APP_PASSWORD` | Render creates it | **Yes** | Password of `salon_web`, the limited database account |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | You fill them in | **Yes** | First administrator, used once |

`PORT` is set by Render.

## 3. Production database

At the start, the application prepares the database by itself:

1. It connects with encryption, and checks the certificate of the database.
2. It creates the 11 tables, if they do not exist yet.
3. It creates the account `salon_web`, which can read and change records, but not tables. Every request uses this account.
4. It creates the first administrator, if there is none.

Later starts change none of your data.

## 4. Verify and test

Double-click `test_deployment.command`, and enter the address, email and password of the administrator. The password is not shown or saved.

| Part | Checks |
|---|---|
| Connectivity | Page with a valid certificate, http leads to https, backend reaches the database, services are visible |
| Security | Security headers, private addresses need a login, no files with settings, no secrets in the pages, other websites are refused |
| Login and database | Secure cookie, a record is created, read, changed and deleted, reports work, logging out works |
| User workflows | The 9 workflows of Phases 4 and 5, on the public site in Google Chrome |

The results are in `deployment_results.txt`. The test deletes its own data.

**By hand:** open the address on your phone without Wi-Fi. This proves that the site is public.

### Rehearsal

Before the real deployment, Claude rehearsed it: a fresh copy from Git, the build commands of `render.yaml`, an encrypted database whose owner is not a superuser, and https in front. All 14 checks and 9 workflows passed. The rehearsal found one problem that would have stopped the first start: only a superuser may use one of the old database commands. It was fixed in `backend/src/config/migrate.js`.

The rehearsal is not the real site. Only your own `deployment_results.txt` proves the deployment.

## 5. Keep secrets out of the repository

- `.gitignore` leaves out `backend/.env`, `demo_accounts.txt` and all result files.
- `prepare_github.command` searches every file for your real passwords, database addresses and keys before each version.
- Do not show the Render page **Environment** or the Neon connection string in your video.

If a password was published by mistake, deleting the file is not enough, because Git keeps old versions. Change the password: in Neon under **Roles**, then update `DATABASE_URL` in Render.

## 6. If something does not work

| Problem | Solution |
|---|---|
| The first visit takes about a minute | Normal. The free service sleeps after 15 minutes without visitors |
| Render log: "DATABASE_URL is not a valid address" | Copy the whole string from Neon, starting with `postgresql://`, without quotation marks |
| Render log: "ADMIN_EMAIL or ADMIN_PASSWORD cannot be used" | Choose a longer password without your name or email |
| Render log: "password authentication failed" | Copy the connection string from Neon again |
| "Too many wrong passwords" | Wait 15 minutes, or restart the service in Render |

## 7. Limits of the free services

- The service sleeps after 15 minutes without visitors. Open the site a minute before a presentation.
- Render allows 750 hours in a month. Neon allows 100 compute hours and 1 GB of data in a month.
- Neon keeps only 6 hours of history to restore. A real salon needs backups and paid plans.
- Everybody can register as a customer. Use made-up data only.

Sources, read on 31 December 2026: https://render.com/docs/free, https://render.com/docs/blueprint-spec, https://neon.com/docs/introduction/plans, https://neon.com/faqs/free-plan-limits-and-quotas
