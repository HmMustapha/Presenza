<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/presenza-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="docs/presenza-light.svg">
    <img src="docs/presenza-light.svg" width="720" alt="Presenza">
  </picture>
</h1>

A mobile app that replaces the paper roll call at university. The professor shows a QR code, students scan it from their seats, and their attendance is recorded.

| Professor | Student | Administrator |
|:---:|:---:|:---:|
| <img src="docs/professor-session.jpg" width="250" alt="Professor screen: a large QR code, the time left, and 3 of 4 students present"> | <img src="docs/student-home.jpg" width="250" alt="Student screen: two courses with one square per session, the attendance history, and a button to scan the QR code"> | <img src="docs/admin.jpg" width="250" alt="Administrator screen: one professor waiting for approval, and the searchable list of accounts"> |
| Shows the code and follows the list live | Scans, then checks their attendance | Approves professors and manages accounts |

The screenshots show demo data. The app's interface is in French.

> **Status: first version working.** It runs from this repository and has been tested in a browser, not yet on a real phone. It is not on an app store.

## Try it

You need Git and Node.js 24 or later.

**1. Get the code**

```bash
git clone https://github.com/HmMustapha/Presenza.git
cd Presenza
```

**2. Start the server**

```bash
cd server
npm install
npm run seed
npm start
```

**3. Start the app**, in a second terminal opened in the `Presenza` folder

```bash
cd mobile
npm install
npx expo start
```

Press `w` to open the app in a browser, then sign in with a demo account. The password is `presenza-demo` for all of them.

| Account | Matricule (ID number) |
|---|---|
| Administrator | `ADMIN` |
| Professor | `PROF-001` |
| Professor waiting for approval | `PROF-002` |
| Students | `ETU-001` to `ETU-004` |

<details>
<summary><b>On a phone</b></summary>

This has not been tested on a real phone yet.

1. Install [Expo Go](https://expo.dev/go) and connect the phone to the same Wi-Fi network as the computer.
2. Scan the code that `npx expo start` shows in the terminal.

The app looks for the server on the computer that runs Expo, on port 4000. If it cannot reach it:

- On Windows, allow Node.js through the firewall on private networks.
- If the server is on another machine, set `EXPO_PUBLIC_API_URL` (for example `http://192.168.1.20:4000`) before `npx expo start`.

</details>

## How it works

1. A professor signs up, and an administrator approves the account.
2. The professor creates a course and gives students its 6-character code to join.
3. The professor starts a session and projects the QR code. A session lasts 15 minutes unless they choose another duration.
4. Students scan the code from the app and see "Présence validée !".
5. The professor follows the list live, corrects it by hand if a phone is missing, and exports it as CSV.

Students can look back at their attendance in each course and share it.

### What stops cheating, and what does not

- The QR code is signed by the server and changes every 15 seconds. A photo of it stops working within 30 seconds.
- A scan counts only if the student has joined the course and the session is still open.
- **It does not check that the student is in the room.** Someone could still send the code live to an absent friend.

## Not done yet

- Test on real phones
- Attendance statistics for professors
- Reminders
- Password reset and change
- Location check, to confirm students are in the room

## Use it for real

Do not run `npm run seed`: the demo password is public. Create the first administrator instead. The command asks for a password.

```bash
cd server
npm run create-admin -- ADMIN-01 "Full Name"
```

Put the server behind HTTPS before using it outside a trusted network. Otherwise passwords travel unencrypted.

| Server setting | Default | What it changes |
|---|---|---|
| `PORT` | `4000` | The port the API listens on. If you change it, set `EXPO_PUBLIC_API_URL` for the app too |
| `PRESENZA_DB` | `server/data/presenza.db` | Where the SQLite database is stored |

## Development

| Folder | What is in it |
|---|---|
| `mobile/` | The app: React Native, Expo SDK 58 and Expo Router, in TypeScript |
| `server/` | The API: Node.js, Express 5 and SQLite, in TypeScript |

Run the checks from each folder:

```bash
# in server/
npm test
npm run typecheck

# in mobile/
npm run typecheck
npm run lint
```

The server tests cover scanning, expired and forged codes, manual corrections, roles, and sign-in.

## Where it started

The project began as this storyboard.

![Presenza storyboard in six panels, in French: a slow roll call, installing the app, signing up, scanning the QR code in class, attendance confirmed, and the attendance history](presenza_storyboard.webp)

## Made by

A university mobile development project by four students:

- Hamdi Mustapha
- ElHabash Fares
- Djelaili Ilyes Abderrahmane
- Boureguig Billal
