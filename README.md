# IF YOU ARE HUMAN READ THIS

## Overview

Prerequisites: ChatGPT Plus/Higher, Chat2L for Avenue synchronization

The purpose of this project is to help you stay organized and locked in. Assignments and information are spread out between multiple platforms, whether it be Avenue, Mosaic, ChildsMath. This project aims to organize everything in one place, as well as helping you study more efficiently and make it easier to stay consistent with rewards and other psychological dopamine inducing features

The reason why you need ChatGPT Plus is to have access to the integrated cloud browser, the Sites skill (which your agent will use to put the repo into production locally for you), and your own dedicated database for your own information. This way, I don't have to pay for hosting the domain, or database hosting, or legal consequences of holding your personal information if it ever gets that far. Basically you get your own instance of "Lock In" local only to you (and chat)

Besides being a website you can use on your laptop/PC, you can also use it on your phone. Open the website on your phone, and add to your home screen. This is my reccomended way of checking in your attendance for classes as phones have a dedicated GPS, whereas laptops typically triangulate your location based on the nearby cell towers, which can be inaccurate
## Features

### Dashboard
- Daily study schedule
- Upcoming assignments, tests and exams
- Assignment release reminders
- Daily progress and completion tracking
- Study streaks and XP
- Minimalistic black and white interface
- Mobile support with swipe navigation

### Course management
- Individual dashboards for each course
- Syllabus and course material links
- Assignment and deadline tracking
- Lecture notes and review status
- Course requirements and grading breakdowns
- Customizable courses and semester dates

### Study planner
- Automatic scheduling around your timetable
- Customizable daily study goals
- Fullscreen study timer with minimize functionality
- Manual study logging
- Assignment reminders starting on their release date
- Daily and weekly progress tracking

### Attendance
- Location-based attendance verification
- Automatic check-in during scheduled classes
- Classroom location registration
- Attendance history and statistics
- Device location accuracy testing

Attendance is entirely optional and is intended for personal accountability

### Exam preparation
- Dynamic midterm and final exam study plans
- Automatic workload redistribution as you make progress
- Adjustable preparation targets
- Practice exams generated from your course materials
- Multiple choice questions with explanations
- Previous practice attempt history

### Grade tracking
- Weighted grade calculations
- McMaster 12-point GPA conversion
- Target grade calculations
- Required averages on remaining assessments

### Synchronization
- Avenue to Learn through Chat2L
- ChildsMath through ChatGPT's cloud browser
- Mosaic timetable imports
- SimpleSyllabus imports
- Calendar subscriptions
- PDF, CSV, ICS and text imports
- Scheduled updates and optional push notifications

## Installation

### 1. Connect Chat2L

Connect Chat2L to your ChatGPT account and authorize access to Avenue to Learn

Make sure your courses are accessible before proceeding

### 2. Set up Lock In

Open a new ChatGPT conversation and paste the following prompt:

> Set up my own private instance of Lock In using this repository.
>
> https://github.com/calcishard/lock-in
>
> Read AGENTS.md and follow the installation instructions. Create a new private ChatGPT Site under my account, configure the database and connect the Lock In plugin.
>
> Ask me for my semester, timetable, courses and study preferences. Use Chat2L to synchronize my available courses, assignments, deadlines, tests and materials.
>
> Verify that everything is working before giving me the website link.

If ChatGPT cannot access the repository, download the source code as a ZIP and attach it to the conversation instead

### 3. Personalize your planner

Provide ChatGPT with your Mosaic timetable and confirm the following:

- Your current semester
- Your enrolled courses and sections
- Your daily study goal
- Any courses you want excluded
- Your preferred study hours

The default study goal is one hour per course per day. You can change this whenever you want

### 4. Set up automatic synchronization

Once your website is running, send ChatGPT the following prompt:

> Set up a recurring task to update my private Lock In planner every morning at 7 AM, every afternoon at 3 PM and every evening at 9 PM Toronto time.
>
> Follow the synchronization instructions in AGENTS.md. Check each of my configured courses independently for new assignments, deadlines, announcements, materials and changes. Verify all imports and avoid duplicates.
>
> Continue until the end of my semester. Only notify me about relevant changes or issues that require my attention.

If you use ChildsMath, ask ChatGPT to open it in the cloud browser and sign in through MacID. Then request ChildsMath synchronization as well

Recurring updates require scheduled task access and working connections

## How to use it

| Page | Purpose |
|---|---|
| Overview | See what you need to get done today |
| Daily planner | Manage study sessions, classes and assignments |
| Timetable | View your weekly class schedule |
| Exam plan | Manage your midterm and final preparation |
| Progress | Track study hours, attendance and consistency |
| Grades | Calculate your current and required grades |
| Practice | Generate and complete practice exams |
| Courses | Access individual course information and materials |
| Import & sync | Import coursework and check synchronization |
| Settings | Customize your planner and device preferences |

On mobile, swipe right to open the navigation menu.

## calcishard's recommended routine

**Morning**

- Open Lock In and check your schedule
- Look through upcoming deadlines
- Start any assignments released that day

**During class**

- Open the website to check in
- Take notes and save relevant materials

**After class**

- Start your study timer
- Review what you learned
- Work through outstanding assignments

**Before bed**

- Check your progress
- Finish any remaining study sessions
- Look at tomorrow's schedule

The whole point is to make small amounts of progress every day instead of trying to learn an entire course three days before the final

## Attendance setup

During your first class in a particular room, open Lock In and register your classroom location

The app saves a location pin for that class. Future check-ins require you to be within 40 metres of the registered location during the scheduled class time, with sufficient GPS accuracy

You can enable automatic check-in under Settings

I'd recommend using your phone for this. Laptop location accuracy can be pretty terrible

The website needs to be open and visible for automatic check-in to work

## Privacy

Every user sets up their own private copy of Lock In

Your planner data stays within your own deployment. This repository contains the application source code without anyone's personal academic information

- Your study logs and grades belong to your instance
- Your portal connections use your own account
- Location tracking is optional
- Live location readings are discarded after verification
- Classroom pins and attendance records are saved in your private planner

Never share your passwords, private calendar URLs or authentication tokens in GitHub issues

## Known limitations

- Synchronization depends on the availability and accuracy of external services
- Some instructors publish deadlines exclusively through announcements or course documents
- ChildsMath may occasionally require you to sign in again
- GPS accuracy varies between devices and buildings
- ChatGPT features and usage limits depend on your account
- Scheduled synchronization needs to be configured separately

Please double check important deadlines against the original course source. I'm not taking responsibility for anyone missing a midterm lol

## Contributing

If you find a bug or have a feature suggestion, feel free to open an issue or submit a pull request

If you're reporting a bug, include the steps to reproduce it and remove any personal information from screenshots

## License

Distributed under the [MIT License](LICENSE)

---

Lock In is an independent student project and is not affiliated with McMaster University, Avenue to Learn, Chat2L or ChildsMath.