# Presenza

An Android app that replaces the paper roll call at university. The professor shows a QR code, students scan it, and their attendance is recorded.

> **Status: design stage.** This repository holds the storyboard and the plan. There is no app to install yet.

![Presenza storyboard in six panels, in French: a slow roll call, installing the app, signing up, scanning the QR code in class, attendance confirmed, and the attendance history](presenza_storyboard.webp)

## The idea, panel by panel

1. **The problem.** The professor is about to lose 20 minutes of class calling names.
2. **Install.** A student scans a poster and downloads the app.
3. **Sign up.** They register as a student or a teacher, with their ID number.
4. **Scan.** The professor shows a QR code on the classroom screen, and students scan it from their seats.
5. **Confirmed.** The app tells the student that their attendance is recorded.
6. **Look back.** Students can see their attendance history and share it.

## Who it is for

| Role | What they will do |
|---|---|
| Professor | Create a QR code for each session and see who is present |
| Student | Scan the code and check their own attendance |
| Administrator | Manage users |

## Plan

**First version**

- [x] Storyboard
- [ ] Sign-up for students and professors
- [ ] A QR code for each class session
- [ ] Scanning and confirmation
- [ ] Attendance history

**Later**

- QR codes that expire, so a code cannot be reused after class
- Attendance statistics for professors
- Reminders

It will be a native Android app.

## About

A university mobile development project, made by a student team.
