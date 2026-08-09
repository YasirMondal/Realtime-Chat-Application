const express = require("express");

const { createOrGetUser } = require("../services/userService");

const router = express.Router();

router.post("/login", async (req, res) => {
  try {
    const { username } = req.body;

    if (!username || !username.trim()) {
      return res.status(400).json({
        success: false,
        message: "Username is required",
      });
    }

    const cleanUsername = username.trim();

    if (cleanUsername.length < 2 || cleanUsername.length > 30) {
      return res.status(400).json({
        success: false,
        message: "Username must be between 2 and 30 characters",
      });
    }

    const user = await createOrGetUser(cleanUsername);

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Login error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to login",
    });
  }
});

module.exports = router;