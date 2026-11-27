# Aurelia Learn — staging test checklist

Run this on a **separate staging Supabase project and Vercel preview**, never on real data.
Use two normal browser profiles (or one normal + one private window): **Teacher A** and **Teacher B**.
Tick each line; any failure is a blocker.

## 0. Setup
- [ ] All migrations ran in order, including `20261115090000_enforce_student_ownership.sql` and `20261116090000_exercise_results.sql`
- [ ] Vercel env vars set: Supabase URL / anon key / service-role key, Gemini key, Groq key
- [ ] Spending caps set on the Gemini and Groq keys
- [ ] One account promoted to administrator in Supabase (`profiles.role = 'administrator'`)

## 1. Accounts
- [ ] Register Teacher A and Teacher B (username + password)
- [ ] Wrong password is rejected; right password signs in
- [ ] Admin: Teachers page lists both; **Reset password** for Teacher B works and the new password signs in
- [ ] Forgot-password page tells the user to ask the administrator (no fake "request recorded")

## 2. Teacher A core flow
- [ ] Add a student; it appears on Students and the dashboard
- [ ] Open the student: Edit name/emoji, change level (reload — it stuck), mark inactive and active again
- [ ] Add a note; reload; note is still there
- [ ] Generate an AI plan (needs a note); reload; plan is still there; edit and save the plan
- [ ] **Start practice** on the student page: finish at least one Letters and one Sentences activity
- [ ] Press **End & exit**: you land on the student page; the session shows **completed** with a **Rate** link; rate it
- [ ] Student page → **Practice** tab lists the activities with stars; Progress page shows the counts
- [ ] Dashboard counts (students, sessions this week, completed sessions) match what you did
- [ ] Launch Session (top bar) → AI assistant → **End session** with a rating → session saved
- [ ] Delete a test student: it disappears everywhere (sessions, notes and practice results go with it)

## 3. Isolation (Teacher B must NOT see Teacher A's data)
Copy these from Teacher A's browser, then open each in **Teacher B's** browser:
- [ ] `/teacher/students/<A's student id>` → "Student not found"
- [ ] `/api/students` → B's own students only
- [ ] `/api/sessions?studentId=<A's student id>` → empty list
- [ ] `/api/notes?studentId=<A's student id>` → empty list
- [ ] `/api/exercise-results?studentId=<A's student id>` → empty list
- [ ] `/student/learn?studentId=<A's id>&sessionId=<A's session id>`, finish an activity → "could not be saved" message, and nothing appears for A
- [ ] `/admin/dashboard` and `/admin/teachers` as Teacher B → redirected away
- [ ] `/api/admin/teachers` as Teacher B → 403

## 4. Signed out
- [ ] In a private window: `/teacher/dashboard`, `/admin/dashboard`, `/student/learn` all go to the sign-in page
- [ ] An unknown URL such as `/nope` shows the 404 page
- [ ] The home page `/` shows the landing page with working Sign in / Create account links

## 5. One window
- [ ] While signed in in window 1, paste a `/teacher/...` URL into a second window of the same browser → "Already open in another window"
- [ ] Reloading window 1 still works; closing window 1 then opening a new one works

## 6. Browser and device
- [ ] Open the browser console on every page: no "Refused to load / blocked by Content-Security-Policy" errors
- [ ] Microphone in the AI assistant works on a phone over HTTPS
- [ ] Pinch-zoom works on a phone
- [ ] Learning page is usable on a tablet and a phone (touch targets, text size)
- [ ] Chrome, Safari and Firefox

## 7. Operations
- [ ] Supabase automatic backups are on and you know how to restore one
- [ ] You can see Vercel runtime errors (and ideally get an alert)
- [ ] The administrator knows how to reset a password and how to remove a teacher who has left
