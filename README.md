# Presenza

A mobile app that replaces the paper roll call at university. The professor shows a QR code, students scan it, and their attendance is recorded.

> **Status: first version working.** The app and its server run from this repository. It has been tested in a browser, not yet on a real phone, and it is not on an app store.

![Presenza storyboard in six panels, in French: a slow roll call, installing the app, signing up, scanning the QR code in class, attendance confirmed, and the attendance history](presenza_storyboard.webp)

## The idea, panel by panel

1. **The problem.** The professor is about to lose 20 minutes of class calling names.
2. **Install.** A student scans a poster and downloads the app.
3. **Sign up.** They register as a student or a teacher, with their ID number.
4. **Scan.** The professor shows a QR code on the classroom screen, and students scan it from their seats.
5. **Confirmed.** The app tells the student that their attendance is recorded.
6. **Look back.** Students can see their attendance history and share it.

## Who it is for

| Role | What they can do |
|---|---|
| Professor | Create courses, show a QR code for each session, follow and correct the list, export it as CSV |
| Student | Join a course, scan the code, check and share their own attendance |
| Administrator | Validate professors and manage users |

## Plan

**First version**

- [x] Storyboard
- [x] Sign-up for students and professors
- [x] A QR code for each class session
- [x] Scanning and confirmation
- [x] Attendance history
- [x] QR codes that expire, so a code cannot be reused after class

**Later**

- Test on real phones
- Attendance statistics for professors
- Reminders
- Password reset and change
- Location check, to confirm students are in the room

## Run it

You need:

- Git
- Node.js 24 or later
- A phone with [Expo Go](https://expo.dev/go), an emulator, or just a browser

### 1. Get the code and install

```bash
git clone https://github.com/HmMustapha/Presenza.git
cd Presenza/server
npm install
cd ../mobile
npm install
```

### 2. Start the server

```bash
cd ../server
npm run seed
npm start
```

`npm run seed` fills an empty database with demo accounts. Skip it for real use. The API listens on port 4000 and stores its data in `server/data/presenza.db`.

| Demo account           | Matricule                |
| ---------------------- | ------------------------ |
| Administrator          | `ADMIN`                  |
| Professor              | `PROF-001`               |
| Professor, to validate | `PROF-002`               |
| Students               | `ETU-001` to `ETU-004`   |

They all share the password `presenza-demo`.

### 3. Start the app

In a second terminal:

```bash
cd mobile
npx expo start
```

Scan the code shown in the terminal with your phone, or press `w` to open the app in a browser.

The phone and the computer must be on the same Wi-Fi network. The app finds the server on the computer that runs Expo. If it cannot reach it:

- Allow Node.js through the Windows firewall on private networks.
- To use a server elsewhere, set `EXPO_PUBLIC_API_URL` (for example `http://192.168.1.20:4000`) before `npx expo start`.

### Real use

Create the first administrator instead of running the seed:

```bash
cd server
npm run create-admin -- ADMIN-01 "Full Name"
```

Put the server behind HTTPS before using it outside a trusted network, because passwords would otherwise travel unencrypted.

### Tests and checks

```bash
cd server
npm test
npm run typecheck
cd ../mobile
npm run typecheck
npm run lint
```

## How attendance works

1. A professor registers, and an administrator validates the account.
2. The professor creates a course and gives students its 6-character code.
3. The professor starts a session and projects the QR code.
4. Students scan it from the app and see "Présence validée !".
5. The professor follows the list live, corrects it by hand if needed, and exports it as CSV.

The QR code is signed and changes every 15 seconds. The previous code still works for one more period, so a photo of it stops working within 30 seconds. This does not stop someone from sharing the code live with an absent student.

## Built with

- **App** (`mobile/`): React Native with Expo SDK 58 and Expo Router, in TypeScript
- **Server** (`server/`): Node.js, Express 5 and SQLite, in TypeScript
- **QR codes**: `react-native-qrcode-svg` to show them, `expo-camera` to scan them

## About

A university mobile development project, made by a student team.
