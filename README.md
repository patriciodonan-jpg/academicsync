# AcademicSync

School management and e-learning for private schools in Ghana.

**Live:** https://academicsync.vercel.app/ · **Contact:** schoolsync08@gmail.com

## Who can do what

| Portal | Main tasks |
|---|---|
| Principal | Classes, subjects, people, students, teacher assignment, attendance, announcements, releasing results, files for teachers, fees |
| Teacher | Class lists, register, lesson materials, online quizzes, paper exams, marks, parent contacts |
| Student | Lessons, timed quizzes, results, attendance |
| Parent | Wards, released results, attendance, fees and receipts, online payment (test mode) |
| Accountant / Secretary | Fees, payments, receipts, parent contacts |

## Features

- Sign in with an email or a phone number
- Add students and parents from an Excel or CSV list
- Record fee payments by uploading a filled payment sheet
- Quizzes marked automatically; the principal reviews scores before release
- Private lesson files that only the right class can download
- Remove access for leavers; mark students as left while keeping their records
- Installable on phones, and an Android app
- Five colour themes

## How it is built

- Plain HTML, CSS and JavaScript with no build step, hosted on Vercel
- Supabase: Postgres with row level security, Auth, private Storage and Edge Functions
- Paystack for online payments

## Files

| File | Purpose |
|---|---|
| `index.html` | Public home page |
| `app.html` | The signed-in app |
| `themes.css`, `theme.js` | Colour themes |
| `manifest.webmanifest`, `sw.js`, `pwa.js`, icons | Installable app |
| `android/` | Android wrapper for the website |
| `.well-known/assetlinks.json` | Proves the Android app belongs to this site |

The database schema and server functions are kept outside this repository.

## Run it locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. It uses the live Supabase project, so changes you make there are real.

## Security

- Who can see what is enforced by the database, not by the page.
- The key in `app.html` is Supabase's publishable key, which is meant to be public.
- Secret keys, the service role key and the Android signing key must never be committed.
- Please report security problems to schoolsync08@gmail.com.

## Status

In testing. Before real pupil data: live payments, Data Protection Commission registration and a signed agreement with the school.
