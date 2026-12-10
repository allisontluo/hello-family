# Phone at Your Pace

[Open the website](https://allisontluo.github.io/hello-family/)

Phone at Your Pace helps older adults get comfortable with everyday iPhone tasks. The main tasks are to rehearse a FaceTime call, start a real call with someone you know, and find instructions for an everyday task such as sending a family photo or joining Wi-Fi.

## Run and test

Open `dist/index.html` in a browser, or serve the `dist` folder for consistent browser storage behavior.

```sh
python3 -m http.server 8080 --directory dist
node --test
```

Open `http://localhost:8080/`. Use Safari on a supported Apple device with FaceTime set up to try a real call. For testing, start in the practice flow with the built-in sample contact.

## Task flows

- **Practice a call** → open a practice call → choose Alex → start the practice video → end the call. Move back a step at any point, or repeat from the start after finishing.
- **Demo sign-in** → create a sample profile or choose an existing one in the browser → resume its checkpoint. Sign out to switch profiles. Create a profile during a guest session to carry the current checkpoint into it.
- **Start a FaceTime call** → enter a FaceTime phone number or email → correct invalid input if needed → open the Apple FaceTime handoff. Use the sticky top links to jump between sections. The current section is highlighted as you scroll. The homepage features six illustrated topic links. The pinned search works from any section. Hover on a navigation link or use the keyboard to find shortcuts to its content. The search accepts familiar terms such as `wifi`, `pictures`, `font size`, and `scams`.

## Technical decision

This classroom prototype uses static HTML, CSS and browser JavaScript so GitHub Pages can serve it without a backend or a build step. Its proposed scope uses simulated sign-in with three fixed sample profiles. Browser storage contains the selected sample profile and practice step. Profiles persist on reload and can be reopened on the same browser after signing out. They are shared by anyone using that browser, do not transfer between devices, and cannot be recovered after browser data is cleared. The site collects no credentials. The destination for a real call is sent to the device through a FaceTime link and is never saved by the site. `dist/practice.js` owns the lesson and demo state. `dist/site.js` validates the real call form. `dist/guide-search.js` filters the tutorials in the browser.

## Design and verification

The interface uses Atkinson Hyperlegible Next, large tap targets, visible focus, and a high-contrast slate palette with muted blue accents. The lesson shows one step at a time, with a written step count and a back button. The sign-in demo uses preset labels so people can try it without an email address. The real call and written guides are available as a guest. The Display menu offers light, dark, and device-matched colors, with text sizes from 90% to 200%. Display choices are saved in the current browser. The layout uses no required animation, and the static files weigh about 295 KB against a 1 MB project target. The English font subset is bundled locally with its SIL Open Font License in `dist/fonts/`. The hero and each guide use AI-generated cartoon illustrations. Guide art is decorative because the visible titles identify each task.

Automated tests cover guest completion and restart, profile persistence and sign-out, damaged or blocked storage, call-address validation, and guide search and reset. Browser checks exercised keyboard activation, focus on the next lesson heading, reload recovery, sign-out, return to the saved step, and layouts at 360, 768, and 1280 px. A local axe scan found zero automated violations across ten checked states, including the lesson, both dialogs, and expanded guides. A participant usability study, peer review, full screen reader walkthrough, and device-to-device call are outstanding.

Codex read the assignment reference and helped implement and test this revision. Project decisions and future participant findings should be reviewed and recorded by the student.

## Google sign-in and My progress

Supabase Auth signs users in through Google and keeps their session across reloads. My progress saves the current FaceTime practice step, guides the user marks finished, and guides they bookmark. Progress follows each account across devices. Google handles account recovery. Sign out when you finish on a shared device.

Before publishing the required sign-in screen:

1. Enable Google under the project's Supabase Auth sign-in providers. The OAuth Web client in Google Auth Platform uses the site origin `https://allisontluo.github.io` and the project's Supabase callback ending in `/auth/v1/callback`. Enter the OAuth client secret in Supabase.
2. Set the Supabase Site URL and allowed redirect to `https://allisontluo.github.io/hello-family/`. Apply `supabase/saved-guides.sql` and `supabase/learning-progress.sql` on new projects. Both tables restrict access to the signed-in owner.
3. Verify Google sign-in with a visitor account, saved progress across reloads and devices, and sign-out on a shared browser. Google redirect testing requires the deployed site or a local redirect URL explicitly allowed in Supabase.

The browser uses the Supabase publishable key. Keep the Google OAuth client secret, Supabase secret keys and database credentials out of Git.

Username accounts use Supabase Auth and the `username-account` Edge Function. For a new project, apply `supabase/username-accounts.sql` and deploy the function. It handles requests before sign-in, validates passwords and recovery codes, and limits request volume. Users need their saved recovery code to reset a username password.

Reminder times are saved in the current browser. Calendar downloads create separate recurring events when imported.
