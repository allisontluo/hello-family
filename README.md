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

## Hosted accounts and saved guides

The real account feature uses Supabase Auth for email verification, password hashing, persistent sessions and password reset. Signing in unlocks saving and removing guides from an account-specific list. Written guides, FaceTime, and the browser-only practice demo are available without an email address. A shared device user should sign out when finished.

Before enabling accounts on GitHub Pages:

1. Create or select a Supabase project for Phone at Your Pace. Run `supabase/saved-guides.sql` once. This table uses row-level policies for the signed-in account.
2. Enable email/password sign-in and email confirmation, and set the minimum password length to 12. Set the Site URL to `https://allisontluo.github.io/hello-family/`, and allow that URL plus `https://allisontluo.github.io/hello-family/?account=recover` as redirects.
3. Set up and test an email sender for verification and recovery. Supabase's default testing sender only sends to authorized team addresses.
4. Fill in the project URL and publishable key in `dist/account-config.js`. The browser needs only the publishable key. Keep database passwords, service-role keys and email credentials out of the repository.
5. Use test accounts to verify confirmation, sign-in after reload, adding and removing saved guides, isolation between two accounts, sign-out on a shared device, and password recovery. Open confirmation and reset links in the same browser that started the request because this site uses PKCE.

The account UI stays hidden while the project configuration is empty. The browser does not store raw passwords. Supabase sessions and saved guides are separate from the explicitly labeled local practice demo.
