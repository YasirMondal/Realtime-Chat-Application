const Message = require("../models/Message");

const createMessage = async ({
  sender,
  receiver,
  content,
}) => {
  const message = await Message.create({
    sender,
    receiver,
    content,
  });

  return message;
};

const getChatHistory = async (
  user1,
  user2
) => {
  const messages = await Message.find({
    $or: [
      {
        sender: user1,
        receiver: user2,
      },
      {
        sender: user2,
        receiver: user1,
      },
    ],
  }).sort({ createdAt: 1 });

  return messages;
};

const updateMessageStatus = async (
  messageId,
  status
) => {
  return Message.findByIdAndUpdate(
    messageId,
    { status },
    { new: true }
  );
};

/*
 * Mark all messages sent by the other user
 * to the current user as read.
 */
const markMessagesAsRead = async (
  sender,
  receiver
) => {
  return Message.updateMany(
    {
      sender,
      receiver,
      status: {
        $in: ["sent", "delivered"],
      },
    },
    {
      $set: {
        status: "read",
      },
    }
  );
};

module.exports = {
  createMessage,
  getChatHistory,
  updateMessageStatus,
  markMessagesAsRead,
};