# 🎓 Presenza

Smart University Attendance Management System

<p align="center">   <strong>Scan. Attend. Simplify.</strong> </p>

<p align="center">   A modern mobile application that digitalizes university attendance management using QR Code technology. </p>

<p align="center">   <img src="https://img.shields.io/badge/Project-Mobile%20Application-blue?style=for-the-badge" alt="Mobile Application" />   <img src="https://img.shields.io/badge/Technology-QR%20Code-0f766e?style=for-the-badge" alt="QR Code" />   <img src="https://img.shields.io/badge/Status-In%20Development-orange?style=for-the-badge" alt="In Development" /> </p>

---

## 📌 About The Project

**Presenza** is a mobile application designed to simplify and digitalize university attendance management.

The application uses QR Code technology to provide a fast, efficient, and reliable way to record student attendance. Professors can generate QR codes for their courses, while students can scan them to register their presence.

Presenza aims to replace traditional paper-based attendance methods with a modern digital solution.

## ✨ Key Features

- 📱 **Mobile Application:** Easy-to-use and intuitive interface.
- 🔳 **QR Code Generation:** Professors can generate QR codes for their sessions.
- 📷 **QR Code Scanning:** Students can scan codes to register attendance.
- 👨‍🏫 **Professor Management:** Manage courses and attendance sessions.
- 🎓 **Student Management:** Simplify student attendance tracking.
- 📊 **Attendance Records:** Keep attendance data organized.
- 🔒 **Secure Registration:** Improve attendance tracking reliability.

## 🎯 Project Objectives

- Eliminate manual attendance registration.
- Reduce errors and save classroom time.
- Simplify attendance management for professors.
- Provide students with a convenient check-in experience.
- Digitalize university administrative processes.

## 👥 User Roles

| Role              | Responsibilities                                  |
| ----------------- | ------------------------------------------------- |
| 👨‍🏫 Professor   | Generate QR codes and manage attendance sessions. |
| 🎓 Student        | Scan QR codes and check attendance status.        |
| 🛡️ Administrator | Manage users and oversee the system.              |

## 🛠️ Technologies Used

- **Mobile Development:** React Native with Expo SDK 58 and Expo Router
- **Programming Language:** TypeScript, for both the app and the server
- **Server:** Node.js and Express 5
- **Database:** SQLite, through Node's built-in `node:sqlite`
- **QR Code:** `react-native-qrcode-svg` to generate, `expo-camera` to scan
- **Version Control:** Git & GitHub

## 📂 Project Structure

```text
Presenza/
├── mobile/                    # The app (student, professor and admin)
│   ├── src/app/               # Screens, one file per route
│   ├── src/components/        # Logo and shared UI components
│   ├── src/lib/               # API client, sign-in, theme, formatting
│   └── assets/                # Icons
├── server/                    # The API
│   ├── src/                   # Routes, database, security, seed scripts
│   └── test/                  # API tests
├── presenza_storyboard.webp   # Original storyboard
└── README.md
```

## 🚀 Getting Started

### Prerequisites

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
cd server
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

## 🔐 How Attendance Works

1. A professor registers, and an administrator validates the account.
2. The professor creates a course and gives students its 6-character code.
3. The professor starts a session and projects the QR code.
4. Students scan it from the app and see "Présence validée !".
5. The professor follows the list live, corrects it by hand if needed, and exports it as CSV.

The QR code is signed and changes every 15 seconds. The previous code still works for one more period, so a photo of it stops working within 30 seconds. This does not stop someone from sharing the code live with an absent student.

## 📸 Screenshots

Screenshots of the application will be added here as development progresses.

\<!-- Add screenshots here using: ![Home Screen]\(screenshots/home.png) -->

## 🔮 Future Improvements

- Notifications and reminders.
- Password reset and change.
- Location check, to confirm students are in the room.

## 🎓 Academic Project

Presenza is developed as part of a university mobile application development project, with the objective of applying mobile development concepts to solve a real-world problem in university environments.

## 🤝 Contributing

Contributions, suggestions, and feedback are welcome!

1. Fork the repository.
2. Create a new branch.
3. Commit your changes.
4. Push your branch.
5. Open a Pull Request.

## 📄 License

This project is currently developed for academic purposes. Licensing details may be added later.

---

---

<p align="center">
  <strong>Presenza — Scan. Attend. Simplify.</strong>
  <br />
  Made with ❤️ for smarter university attendance.
</p>
