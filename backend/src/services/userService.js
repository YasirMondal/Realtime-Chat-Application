const User = require("../models/User");

const createOrGetUser = async (username) => {
  let user = await User.findOne({ username });

  if (!user) {
    user = await User.create({
      username,
    });
  }

  return user;
};

const getUserByUsername = async (username) => {
  return User.findOne({ username });
};

const setUserOnline = async (username, socketId) => {
  return User.findOneAndUpdate(
    { username },
    {
      online: true,
      socketId,
    },
    {
      new: true,
    }
  );
};

const setUserOffline = async (username) => {
  return User.findOneAndUpdate(
    { username },
    {
      online: false,
      socketId: null,
      lastSeen: new Date(),
    },
    {
      new: true,
    }
  );
};

const getOnlineUsers = async () => {
  return User.find(
    { online: true },
    {
      username: 1,
      online: 1,
      lastSeen: 1,
    }
  ).sort({ username: 1 });
};

module.exports = {
  createOrGetUser,
  getUserByUsername,
  setUserOnline,
  setUserOffline,
  getOnlineUsers,
};