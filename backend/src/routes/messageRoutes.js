const express = require("express");

const {
  createMessage,
  getChatHistory,
} = require("../services/messageService");

const router = express.Router();

// Get chat history
router.get("/:user1/:user2", async (req, res) => {
  try {
    const { user1, user2 } = req.params;

    if (!user1 || !user2) {
      return res.status(400).json({
        success: false,
        message: "Both usernames are required",
      });
    }

    const messages = await getChatHistory(user1, user2);

    res.status(200).json({
      success: true,
      messages,
    });
  } catch (error) {
    console.error("Failed to fetch chat history:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch chat history",
    });
  }
});

// Send message
router.post("/", async (req, res) => {
  try {
    const { sender, receiver, content } = req.body;

    if (!sender || !receiver || !content) {
      return res.status(400).json({
        success: false,
        message: "Sender, receiver, and content are required",
      });
    }

    const message = await createMessage({
      sender,
      receiver,
      content,
    });

    res.status(201).json({
      success: true,
      message,
    });
  } catch (error) {
    console.error("Failed to send message:", error);

    res.status(500).json({
      success: false,
      message: "Failed to send message",
    });
  }
});

module.exports = router;