require("dotenv").config();

const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const connectDatabase = require("./config/database");
const messageRoutes = require("./routes/messageRoutes");
const registerChatSocket = require("./sockets/chatSocket");

const app = express();

const PORT = process.env.PORT || 5000;

/*
 * ==========================================
 * CORS
 * ==========================================
 *
 * This is required for React/Vite running
 * on http://localhost:5173 to call the
 * Express REST API on http://localhost:5000.
 */
app.use(
  cors({
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
  })
);

/*
 * Parse JSON request bodies
 */
app.use(express.json());

/*
 * ==========================================
 * REST API ROUTES
 * ==========================================
 */

app.use(
  "/api/messages",
  messageRoutes
);

/*
 * ==========================================
 * HEALTH CHECK
 * ==========================================
 */

app.get("/", (req, res) => {
  res.json({
    message:
      "Real-Time Chat API is running",
  });
});

/*
 * ==========================================
 * HTTP SERVER
 * ==========================================
 */

const server =
  http.createServer(app);

/*
 * ==========================================
 * SOCKET.IO
 * ==========================================
 */

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: [
      "GET",
      "POST",
    ],
    credentials: true,
  },
});

/*
 * Register chat socket events
 */
registerChatSocket(io);

/*
 * ==========================================
 * START SERVER
 * ==========================================
 */

const startServer = async () => {
  try {
    await connectDatabase();

    server.listen(
      PORT,
      () => {
        console.log(
          `Server running on http://localhost:${PORT}`
        );

        console.log(
          `Frontend allowed: http://localhost:5173`
        );
      }
    );
  } catch (error) {
    console.error(
      "Failed to start server:",
      error
    );

    process.exit(1);
  }
};

startServer();