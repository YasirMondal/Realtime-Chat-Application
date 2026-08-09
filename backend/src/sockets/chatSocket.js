const {
  createMessage,
  updateMessageStatus,
  markMessagesAsRead,
} = require("../services/messageService");

const {
  createOrGetUser,
  getUserByUsername,
  setUserOnline,
  setUserOffline,
  getOnlineUsers,
} = require("../services/userService");

const getChatRoom = (user1, user2) => {
  return [user1, user2].sort().join("_");
};

const registerChatSocket = (io) => {
  io.on("connection", (socket) => {
    console.log(
      `Socket connected: ${socket.id}`
    );

    // =====================================================
    // USER COMES ONLINE
    // =====================================================

    socket.on(
      "user_online",
      async (username) => {
        try {
          if (
            !username ||
            !username.trim()
          ) {
            socket.emit(
              "user_error",
              {
                message:
                  "Username is required",
              }
            );

            return;
          }

          const cleanUsername =
            username.trim();

          await createOrGetUser(
            cleanUsername
          );

          await setUserOnline(
            cleanUsername,
            socket.id
          );

          socket.username =
            cleanUsername;

          console.log(
            `User ${cleanUsername} is online with socket ${socket.id}`
          );

          const onlineUsers =
            await getOnlineUsers();

          socket.emit(
            "online_users",
            onlineUsers
          );

          io.emit(
            "user_status",
            {
              username:
                cleanUsername,
              online: true,
            }
          );
        } catch (error) {
          console.error(
            "Online status error:",
            error
          );

          socket.emit(
            "user_error",
            {
              message:
                "Failed to update online status",
            }
          );
        }
      }
    );

    // =====================================================
    // JOIN PRIVATE CHAT ROOM
    // =====================================================

    socket.on(
      "join_chat",
      ({ otherUsername }) => {
        try {
          if (
            !socket.username ||
            !otherUsername
          ) {
            socket.emit(
              "chat_error",
              {
                message:
                  "Both users are required to join a chat",
              }
            );

            return;
          }

          const cleanOtherUsername =
            otherUsername.trim();

          const room =
            getChatRoom(
              socket.username,
              cleanOtherUsername
            );

          socket.join(room);

          socket.currentChatRoom =
            room;

          socket.currentChatUser =
            cleanOtherUsername;

          console.log(
            `${socket.username} joined chat room: ${room}`
          );

          socket.emit(
            "chat_joined",
            {
              room,
              otherUsername:
                cleanOtherUsername,
            }
          );
        } catch (error) {
          console.error(
            "Join chat error:",
            error
          );

          socket.emit(
            "chat_error",
            {
              message:
                "Failed to join chat",
            }
          );
        }
      }
    );

    // =====================================================
    // MARK MESSAGES AS READ
    // =====================================================

    socket.on(
      "mark_messages_read",
      async ({ otherUsername }) => {
        try {
          if (
            !socket.username ||
            !otherUsername
          ) {
            socket.emit(
              "chat_error",
              {
                message:
                  "Both users are required to mark messages as read",
              }
            );

            return;
          }

          const cleanOtherUsername =
            otherUsername.trim();

          console.log(
            "========== MARK MESSAGES READ =========="
          );

          console.log(
            "Reader:",
            socket.username
          );

          console.log(
            "Message sender:",
            cleanOtherUsername
          );

          /*
           * Mark messages sent by the other user
           * to the current user as read.
           */
          const result =
            await markMessagesAsRead(
              cleanOtherUsername,
              socket.username
            );

          console.log(
            "Messages modified:",
            result.modifiedCount
          );

          /*
           * Find the sender so we can
           * notify their socket.
           */
          const senderUser =
            await getUserByUsername(
              cleanOtherUsername
            );

          if (
            senderUser &&
            senderUser.online &&
            senderUser.socketId
          ) {
            io.to(
              senderUser.socketId
            ).emit(
              "messages_read",
              {
                reader:
                  socket.username,

                sender:
                  cleanOtherUsername,

                modifiedCount:
                  result.modifiedCount,
              }
            );

            console.log(
              `Read status sent to ${cleanOtherUsername}`
            );
          }

          console.log(
            "========== READ STATUS COMPLETE =========="
          );
        } catch (error) {
          console.error(
            "Mark messages as read error:",
            error
          );

          socket.emit(
            "chat_error",
            {
              message:
                "Failed to mark messages as read",
            }
          );
        }
      }
    );

    // =====================================================
    // TYPING INDICATOR
    // =====================================================

    socket.on(
      "typing",
      ({ receiver }) => {
        try {
          if (
            !socket.username ||
            !receiver
          ) {
            return;
          }

          const cleanReceiver =
            receiver.trim();

          const room =
            getChatRoom(
              socket.username,
              cleanReceiver
            );

          socket
            .to(room)
            .emit(
              "user_typing",
              {
                username:
                  socket.username,
              }
            );
        } catch (error) {
          console.error(
            "Typing event error:",
            error
          );
        }
      }
    );

    // =====================================================
    // STOP TYPING
    // =====================================================

    socket.on(
      "stop_typing",
      ({ receiver }) => {
        try {
          if (
            !socket.username ||
            !receiver
          ) {
            return;
          }

          const cleanReceiver =
            receiver.trim();

          const room =
            getChatRoom(
              socket.username,
              cleanReceiver
            );

          socket
            .to(room)
            .emit(
              "user_stop_typing",
              {
                username:
                  socket.username,
              }
            );
        } catch (error) {
          console.error(
            "Stop typing event error:",
            error
          );
        }
      }
    );

    // =====================================================
    // LEAVE PRIVATE CHAT ROOM
    // =====================================================

    socket.on(
      "leave_chat",
      ({ otherUsername }) => {
        try {
          if (
            !socket.username ||
            !otherUsername
          ) {
            return;
          }

          const cleanOtherUsername =
            otherUsername.trim();

          const room =
            getChatRoom(
              socket.username,
              cleanOtherUsername
            );

          socket.leave(room);

          if (
            socket.currentChatRoom ===
            room
          ) {
            socket.currentChatRoom =
              null;

            socket.currentChatUser =
              null;
          }

          console.log(
            `${socket.username} left chat room: ${room}`
          );
        } catch (error) {
          console.error(
            "Leave chat error:",
            error
          );
        }
      }
    );

    // =====================================================
    // SEND MESSAGE
    // =====================================================

    socket.on(
      "send_message",
      async (data) => {
        try {
          console.log(
            "========== SEND MESSAGE =========="
          );

          console.log(
            "Socket username:",
            socket.username
          );

          console.log(
            "Received data:",
            data
          );

          const {
            sender,
            receiver,
            content,
          } = data;

          if (
            !sender ||
            !receiver ||
            !content
          ) {
            socket.emit(
              "message_error",
              {
                message:
                  "Sender, receiver, and content are required",
              }
            );

            return;
          }

          if (
            !socket.username ||
            socket.username !==
              sender
          ) {
            socket.emit(
              "message_error",
              {
                message:
                  "Sender does not match connected user",
              }
            );

            return;
          }

          /*
           * Create message.
           *
           * Initial status:
           * sent
           */
          console.log(
            "Creating message..."
          );

          let message =
            await createMessage({
              sender,
              receiver,
              content,
            });

          console.log(
            "Message saved:",
            message
          );

          /*
           * Find receiver.
           */
          const receiverUser =
            await getUserByUsername(
              receiver
            );

          /*
           * =================================================
           * RECEIVER ONLINE
           * =================================================
           */

          if (
            receiverUser &&
            receiverUser.online &&
            receiverUser.socketId
          ) {
            console.log(
              `Receiver ${receiver} is online`
            );

            /*
             * Change:
             *
             * sent → delivered
             */
            message =
              await updateMessageStatus(
                message._id,
                "delivered"
              );

            console.log(
              "Message status:",
              message.status
            );

            /*
             * Send delivered message
             * to receiver.
             */
            io.to(
              receiverUser.socketId
            ).emit(
              "receive_message",
              message
            );

            /*
             * Send delivered message
             * back to sender.
             */
            socket.emit(
              "receive_message",
              message
            );
          }

          /*
           * =================================================
           * RECEIVER OFFLINE
           * =================================================
           */

          else {
            console.log(
              `Receiver ${receiver} is offline`
            );

            /*
             * Keep status:
             *
             * sent
             */
            socket.emit(
              "receive_message",
              message
            );
          }

          console.log(
            "========== MESSAGE COMPLETE =========="
          );
        } catch (error) {
          console.error(
            "========== SOCKET MESSAGE ERROR =========="
          );

          console.error(error);

          socket.emit(
            "message_error",
            {
              message:
                "Failed to send message",
            }
          );
        }
      }
    );

    // =====================================================
    // USER DISCONNECTS
    // =====================================================

    socket.on(
      "disconnect",
      async () => {
        console.log(
          `Socket disconnected: ${socket.id}`
        );

        if (socket.username) {
          try {
            await setUserOffline(
              socket.username
            );

            io.emit(
              "user_status",
              {
                username:
                  socket.username,
                online: false,
              }
            );

            console.log(
              `User ${socket.username} is offline`
            );
          } catch (error) {
            console.error(
              "Offline status error:",
              error
            );
          }
        }
      }
    );
  });
};

module.exports =
  registerChatSocket;