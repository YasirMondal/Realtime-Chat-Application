# Real-Time Chat Application

## Overview

A real-time one-to-one chat application built using React, Node.js, Express, Socket.io, and MongoDB.

The application allows users to log in using a username, view online users, start private conversations, send and receive messages instantly using Socket.io, view previous messages after refreshing the application, and see message timestamps.

Additional features include typing indicators, online/offline status, and message read status.

---

## Project Setup Instructions

### Prerequisites

Make sure the following are installed:

- Node.js
- npm
- MongoDB or MongoDB Atlas
- Git

Check Node.js:

```bash
node --version

Check npm:

npm --version
Clone the Repository
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd <PROJECT_FOLDER>

The project contains separate frontend and backend applications.

project/
├── frontend/
└── backend/
Install Backend Dependencies
cd backend
npm install
Install Frontend Dependencies

Open another terminal:

cd frontend
npm install
Environment Variables

Create a .env file inside the backend directory.

PORT=5000
MONGO_URI=your_mongodb_connection_string

Example:

PORT=5000
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/chatapp
Environment Variables
Variable	Description
PORT	Port on which the Node.js server runs
MONGO_URI	MongoDB connection string

Do not commit the .env file to GitHub.

Add the following to .gitignore:

.env
node_modules/
Steps to Run the Backend

Open a terminal and navigate to the backend:

cd backend

Install dependencies if not already installed:

npm install

Start the backend:

node server.js

The backend will run on:

http://localhost:5000

The backend provides:

Express REST APIs
Socket.io real-time communication
MongoDB database connection
User online/offline management
Message storage and retrieval

The health-check endpoint is:

http://localhost:5000/
Steps to Run the Frontend

Open another terminal and navigate to the frontend:

cd frontend

Install dependencies:

npm install

Start the React development server:

npm run dev

The frontend will normally run on:

http://localhost:5173

Open the URL in a browser.

To test real-time communication, open the application in two separate browser windows or profiles.

For example:

Browser 1:
Username: Rahul

Browser 2:
Username: Aman

Both users can then select each other and exchange messages in real time.

Design Decisions
React for Frontend

React was used for the frontend because the assignment allows React as an alternative to the preferred React Native implementation.

It provides a simple way to build the chat interface and integrate Socket.io Client.

Node.js and Express

Node.js with Express was selected for the backend because it provides a lightweight server architecture and integrates directly with Socket.io.

Express is responsible for the REST APIs while Socket.io handles real-time communication.

Socket.io

Socket.io is used for real-time messaging because real-time communication is a mandatory requirement of the assignment.

Messages are sent through Socket.io and delivered to the appropriate private chat room without requiring a page refresh.

MongoDB

MongoDB is used to persist users and messages.

This allows previous conversations to be retrieved after refreshing the application.

Mongoose is used to define MongoDB schemas and perform database operations.

Private Socket.io Rooms

Each one-to-one conversation uses a private Socket.io room based on the two usernames.

For example:

Rahul + Aman
        ↓
Aman_Rahul

The usernames are sorted before generating the room name so both participants always join the same room.

Service-Based Backend Structure

Database operations are separated into service files such as:

services/messageService.js
services/userService.js

Socket.io logic is separated into:

sockets/chatSocket.js

This keeps the server, routes, database operations, and real-time communication logic separated and easier to maintain.

Assumptions Made
The application uses username-based dummy authentication because full authentication was not required for the core assignment.
Usernames are assumed to be unique.
The application supports one-to-one conversations rather than group chats.
MongoDB is assumed to be available locally or through MongoDB Atlas.
Socket.io is used for mandatory real-time communication.
REST APIs are used for sending messages and retrieving persistent chat history.
Browser session storage is used to preserve the logged-in username and selected conversation after refreshing the application.
The application is considered an MVP/demo implementation rather than a production-ready messaging system.
The frontend is currently implemented using React web, so an APK is not applicable.