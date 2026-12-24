# GymVerse

A full-stack gym website built with the MEAN stack: MongoDB, Express, Angular and Node.js.

Members join, pick a membership, follow trainer-written programs session by session, save workout and diet plans, and message their coach. Trainers apply, get approved by an admin, and publish programs, plans, articles and photos. Admins run the gym from one dashboard, including who has paid.

Every page reads and writes real data through the API. There is no hard-coded content in the website.

## Screenshots

| Home page | A program, as an enrolled member |
|---|---|
| ![Home page](docs/screenshots/home.png) | ![Program page](docs/screenshots/program.png) |
| **Trainer studio** | **Admin overview** |
| ![Trainer studio](docs/screenshots/studio.png) | ![Admin overview](docs/screenshots/admin.png) |

| Plate calculator | A workout, with the rest timer |
|---|---|
| ![Plate calculator](docs/screenshots/plate-calculator.png) | ![Workout board](docs/screenshots/workout.png) |

| Programs list | Phone: home | Phone: member dashboard |
|---|---|---|
| ![Programs list](docs/screenshots/programs.png) | ![Home page on a phone](docs/screenshots/phone-home.png) | ![Member dashboard on a phone](docs/screenshots/phone-dashboard.png) |

The numbers, programs and names come from the seed data in `server/scripts/seed-data.js`.

## What it does

**Visitors**
- Browse programs, trainers, workout plans, diet plans, the blog and the photo gallery, with search, filters and pages.
- Work out which plates go on the bar, and the warm-up sets, with the plate calculator.
- Tick off sets on a workout plan with a rest timer that starts by itself, or print the plan. The ticks stay on the device and clear the next day.
- See whether the gym is open right now.
- See membership plans, send a message to the gym, and subscribe to the newsletter.

**Members**
- Sign up, confirm their email, and reset a forgotten password by email.
- Choose a membership plan online and pay at the front desk (no card details are taken on the site). See payments, the end date and a reminder before it, and cancel.
- Enroll in programs, tick off each session, and see progress and the next session on their dashboard. A program with a price stays locked until the member pays at the front desk (they pay once; its session notes stay hidden until then).
- Save workout and diet plans, favourite programs and trainers, and review programs they followed.
- Message trainers and read their replies; get in-app notifications.
- Invite friends with a referral code: the friend gets 14 free membership days on confirming their email, and the inviter gets 14 when the friend first pays.
- Like and comment on blog posts.

**Trainers**
- Apply from their account; an admin approves or rejects with a reason.
- Publish programs with a week-by-week session plan, exercise plans and diet plans (with daily calorie and macro totals).
- Add YouTube videos to their profile, answer member messages, write blog posts (reviewed by an admin) and upload gallery photos (approved by an admin).
- See their own numbers: members enrolled, ratings and unread messages.

**Admins**
- Overview with real counts, expected monthly income and sign-ups per month.
- Manage users, trainer applications, programs, blog review, gallery review and membership plans.
- Delete any review.
- Run the front desk: see who is waiting to pay, ending soon or ended, add walk-in members, record payments for memberships and paid programs (a mistake can be voided) and see what came in this month.
- Read and answer the gym inbox, send the newsletter, and see every email the site sent.
- Edit the gym's own details from Site settings: tagline, address, city, opening hours, time zone and the map pin. The footer, About and Contact pages update straight away.

## Design

Charcoal black with one volt-lime accent, very tall condensed headlines and large photographs. Red is kept for errors. Plate colours still mean something, each one stands for a kind of training: red for strength, blue for endurance, yellow for weight loss, green for mobility.

The home page opens on a lifter with a 3D dumbbell that follows the mouse (Three.js, wider screens only), a barbell whose plates spin as you scroll, and a strip of program posters that moves sideways. Everything holds still for people who ask their device for less motion, and each 3D piece has a fallback for devices without hardware graphics.

Press Ctrl+K (⌘K on a Mac), or the magnifying glass, to search programs, trainers, articles and pages from anywhere. On phones the list filters slide up from the bottom. Colours, type, motion timings and the shared pieces are written down in [`docs/design-system.md`](docs/design-system.md).

The gym hall, dumbbell rack, barbell and kettlebell pictures are this project's own, modelled as 3D scenes in `docs/art` and rendered for the site. The logo is this project's own too. The photographs of people, food and chalk are free photos: two bodybuilder pictures from [Pexels](https://www.pexels.com/license/) (1547248 and 2092479), and these from [Unsplash](https://unsplash.com/license): [9dzWZQWZMdE](https://unsplash.com/photos/9dzWZQWZMdE), [IBlWVIGnXag](https://unsplash.com/photos/IBlWVIGnXag), [_XixBSI85gE](https://unsplash.com/photos/_XixBSI85gE), [rAh9rA53UWk](https://unsplash.com/photos/rAh9rA53UWk), [47sz49fA4n8](https://unsplash.com/photos/47sz49fA4n8), [vs-PjCh5goo](https://unsplash.com/photos/vs-PjCh5goo), [7Dqwq45QfYo](https://unsplash.com/photos/7Dqwq45QfYo), [nWTVGAHxHek](https://unsplash.com/photos/nWTVGAHxHek), [O-2UtP9HD_A](https://unsplash.com/photos/O-2UtP9HD_A), [3AdUo5OtXxA](https://unsplash.com/photos/3AdUo5OtXxA), [jybQOCm2jXo](https://unsplash.com/photos/jybQOCm2jXo), [wSUlQl8HPYc](https://unsplash.com/photos/wSUlQl8HPYc). A trainer who has not uploaded a photo is shown with equipment or a picture with no face in it, so nobody is mistaken for them.

## Tech

| Part | Built with |
|---|---|
| Website | Angular 20 (standalone components, signals), Tailwind CSS, Angular CDK (menu, focus), ngx-sonner (notices), NumberFlow (rolling numbers), Three.js, Chart.js |
| API | Node.js (24 on the live site), Express 4, Mongoose 9, express-validator, JWT, bcrypt, multer, Nodemailer |
| Database | MongoDB (images are stored in MongoDB too, so no file storage service is needed) |
| Tests | Jest + Supertest on an in-memory MongoDB for the API, Playwright for the website in a real browser; GitHub Actions runs both on every push |

Security work in the API: hashed passwords, a 15-minute pause message after 5 wrong passwords (the right password still works, so a stranger cannot lock anyone out), rate limits, Helmet headers, a CORS allow-list, validation on every input, escaped search, uploads checked by their real file type, reset links kept out of the logs, and demo accounts that cannot be taken over or used to change what visitors see.

## Run it on your computer

You need Node.js 20.19 or newer (the live site uses 24). You do not need MongoDB or any account: the API can run with a temporary in-memory database filled with starting content.

```bash
cd server
npm install
npm run dev:memory
```

In a second terminal:

```bash
cd client
npm install
npm start
```

Open http://localhost:4200. The login page has one-click demo accounts for a member, a trainer and an admin (password `GymVerse123`).

To keep your data between runs, install MongoDB (or create a free MongoDB Atlas cluster), copy `server/.env.example` to `server/.env`, set `MONGODB_URI`, then run `npm run seed` once and `npm run dev`. (For a database that is not on your computer, `seed` asks for `--yes`; never use it on the live one.)

## Going live (free)

One [Render](https://render.com) web service serves the website and the API from the same address; `render.yaml` describes it. The database is a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster and email goes through [Brevo](https://www.brevo.com) (300 a day free).

1. **Atlas:** create a free cluster, a database user with a long password, and allow access from anywhere (`0.0.0.0/0`, Render's addresses change). Copy the `mongodb+srv://` address and put `/gymverse` after the host name.
2. **Brevo:** create an account, verify the sender address and make an SMTP key.
3. **Render:** New, Blueprint, pick this repository. Type the database address, the Brevo login, the SMTP key and the sender (`GymVerse <you@yourgym.com>`) when asked. `JWT_SECRET` is made for you.
4. **Your admin account:** register on the live site, then on your computer run `MONGODB_URI="<live address>" npm run make-admin -- you@example.com` in `server`. Sign out and in.
5. **Fill in the gym:** Site settings (address, hours, map), then Membership plans. Visitors see no address or hours until Site settings is saved once.

Do **not** run `npm run seed` on the live database: it adds sample people and demo logins.

Free plans have limits worth knowing:
- The server sleeps after 15 minutes without visitors, and the next visitor waits about a minute.
- The database holds 0.5 GB and keeps **no backups**. Run `npm run backup` (below) every week.
- If `CLIENT_URL` is not set, email links use the Render address. Set it when you add your own domain.

On the first day, check the two things that cannot be tried before the site is online: register with a real address and see that the email arrives (check spam too), and open the site on an iPhone and an Android phone.

### Backups

```bash
cd server
MONGODB_URI="<live address>" npm run backup
```

Copies everything to `~/gymverse-backups` on your computer (members' details and payments, so keep it private). `MONGODB_URI="<empty database>" npm run restore -- <folder>` puts a copy back.

## Tests

API tests (Jest, in-memory MongoDB):

```bash
cd server
npm test
```

Browser tests (Playwright). They start their own API on port 3100 and website on port 4310 with fresh demo data, so nothing else needs to be running:

```bash
cd client
npx playwright install chromium
npm run e2e
```

They cover sign-up and sign-in, a member enrolling and ticking off sessions, a trainer publishing a program, an admin approving a trainer and reading the email in the outbox, the contact form, the newsletter, and phone layouts.

## Email

Without SMTP settings, every email (welcome, confirm email, password reset, replies, newsletter) is kept in the admin's email outbox instead of being sent. On your own machine you can open the links there; on a live site the outbox hides reset and confirm links, so set up email before going live. To send real email, add the SMTP settings in `server/.env`; free options are Brevo (300 emails a day) or a Gmail app password.

## Project layout

```
server/
  src/config       environment settings
  src/models       Mongoose models
  src/routes       one file per area: auth, programs, trainers, plans, blog, admin, ...
  src/services     email, notifications, reviews
  src/middlewares  auth, validation, uploads, errors
  scripts/         seed data and the in-memory dev server
  tests/           API tests
client/
  src/app/core     API client, sign-in state, guards, types
  src/app/shared   UI building blocks and cards
  src/app/pages    one folder per area: public pages, dashboard, studio, admin
```

## Status

Not online yet. It will be hosted on free plans only.

The background photo `hero.webp` (and its smaller copy `hero-1000.webp`) in `client/src/assets/images` came with the first version of the project; replace it with one of the gym's own photos before going live.

The photo gallery starts empty on purpose: it holds no stock photos. Trainers and admins upload the gym's own photos from the trainer studio (`/studio/gallery`), and an admin approves them before they appear.
