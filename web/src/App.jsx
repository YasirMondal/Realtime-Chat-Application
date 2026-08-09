import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";

const socket = io("http://localhost:5000", {
  autoConnect: false,
});

function App() {
  const [username, setUsername] = useState(
    sessionStorage.getItem("chat_username") || ""
  );

  const [loggedIn, setLoggedIn] = useState(
    Boolean(sessionStorage.getItem("chat_username"))
  );

  const [connected, setConnected] = useState(false);

  const [messages, setMessages] = useState([]);

  const [userStatuses, setUserStatuses] = useState({});

  const [activeChatUser, setActiveChatUser] = useState(
    sessionStorage.getItem("active_chat_user") || null
  );

  const [chatRoom, setChatRoom] = useState("");

  const [loadingMessages, setLoadingMessages] = useState(false);

  const [messageInput, setMessageInput] = useState("");

  const [typingUser, setTypingUser] = useState(null);

  const [searchUser, setSearchUser] = useState("");

  const usernameRef = useRef(username);
  const activeChatUserRef = useRef(activeChatUser);
  const typingTimeoutRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    usernameRef.current = username;
  }, [username]);

  useEffect(() => {
    activeChatUserRef.current = activeChatUser;
  }, [activeChatUser]);

  /*
   * =====================================================
   * AUTO SCROLL TO LATEST MESSAGE
   * =====================================================
   */

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, typingUser]);

  /*
   * =====================================================
   * LOAD CHAT HISTORY
   * =====================================================
   */

  const loadChatHistory = async (
    otherUsername,
    usernameOverride = null
  ) => {
    const currentUsername =
      usernameOverride || usernameRef.current;

    if (!currentUsername || !otherUsername) {
      return;
    }

    try {
      setLoadingMessages(true);

      const url =
        `http://localhost:5000/api/messages/` +
        `${encodeURIComponent(currentUsername)}/` +
        `${encodeURIComponent(otherUsername)}`;

      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(
          `History request failed: ${response.status}`
        );
      }

      const data = await response.json();

      if (
        data.success &&
        Array.isArray(data.messages)
      ) {
        setMessages(data.messages);
      } else {
        setMessages([]);
      }
    } catch (error) {
      console.error(
        "CHAT HISTORY FETCH ERROR:",
        error
      );

      setMessages([]);
    } finally {
      setLoadingMessages(false);
    }
  };

  /*
   * =====================================================
   * MARK CURRENT CHAT AS READ
   * =====================================================
   */

  const markCurrentChatAsRead = (otherUsername) => {
    if (
      !otherUsername ||
      !usernameRef.current ||
      !socket.connected
    ) {
      return;
    }

    socket.emit("mark_messages_read", {
      otherUsername,
    });

    setMessages((previousMessages) =>
      previousMessages.map((message) => {
        if (
          message.sender === otherUsername &&
          message.receiver === usernameRef.current &&
          (
            message.status === "sent" ||
            message.status === "delivered"
          )
        ) {
          return {
            ...message,
            status: "read",
          };
        }

        return message;
      })
    );
  };

  /*
   * =====================================================
   * RESTORE SESSION
   * =====================================================
   */

  useEffect(() => {
    const savedUsername =
      sessionStorage.getItem("chat_username");

    const savedChatUser =
      sessionStorage.getItem("active_chat_user");

    if (!savedUsername) {
      return;
    }

    setUsername(savedUsername);
    setLoggedIn(true);

    usernameRef.current = savedUsername;

    if (savedChatUser) {
      setActiveChatUser(savedChatUser);

      activeChatUserRef.current =
        savedChatUser;

      loadChatHistory(
        savedChatUser,
        savedUsername
      );
    }
  }, []);

  /*
   * =====================================================
   * SOCKET.IO
   * =====================================================
   */

  useEffect(() => {
    const handleConnect = () => {
      setConnected(true);

      const savedUsername =
        sessionStorage.getItem("chat_username");

      const savedChatUser =
        sessionStorage.getItem(
          "active_chat_user"
        );

      if (savedUsername) {
        usernameRef.current =
          savedUsername;

        socket.emit(
          "user_online",
          savedUsername
        );
      }

      if (savedChatUser) {
        socket.emit("join_chat", {
          otherUsername: savedChatUser,
        });

        socket.emit(
          "mark_messages_read",
          {
            otherUsername: savedChatUser,
          }
        );
      }
    };

    const handleDisconnect = () => {
      setConnected(false);
      setChatRoom("");
      setTypingUser(null);
    };

    const handleReceiveMessage = (message) => {
      const currentUsername =
        usernameRef.current;

      const currentChatUser =
        activeChatUserRef.current;

      const belongsToCurrentChat =
        (
          message.sender === currentUsername &&
          message.receiver === currentChatUser
        ) ||
        (
          message.sender === currentChatUser &&
          message.receiver === currentUsername
        );

      if (!belongsToCurrentChat) {
        return;
      }

      setMessages((previousMessages) => {
        const existingIndex =
          previousMessages.findIndex(
            (existingMessage) =>
              existingMessage._id ===
              message._id
          );

        if (existingIndex !== -1) {
          return previousMessages.map(
            (existingMessage, index) => {
              if (index === existingIndex) {
                return message;
              }

              return existingMessage;
            }
          );
        }

        return [
          ...previousMessages,
          message,
        ];
      });

      setTypingUser(null);

      if (
        message.sender === currentChatUser &&
        message.receiver === currentUsername
      ) {
        socket.emit(
          "mark_messages_read",
          {
            otherUsername:
              message.sender,
          }
        );
      }
    };

    const handleMessageError = (error) => {
      console.error(
        "Message error:",
        error
      );
    };

    const handleUserStatus = (status) => {
      setUserStatuses(
        (previousStatuses) => ({
          ...previousStatuses,
          [status.username]:
            status.online,
        })
      );
    };

    const handleOnlineUsers = (users) => {
      const statuses = {};

      users.forEach((user) => {
        statuses[user.username] =
          user.online;
      });

      setUserStatuses(statuses);
    };

    const handleChatJoined = (data) => {
      setChatRoom(data.room);
    };

    const handleMessagesRead = (data) => {
      const reader = data.reader;

      if (
        reader !==
        activeChatUserRef.current
      ) {
        return;
      }

      setMessages((previousMessages) =>
        previousMessages.map(
          (message) => {
            if (
              message.sender ===
                usernameRef.current &&
              message.receiver === reader
            ) {
              return {
                ...message,
                status: "read",
              };
            }

            return message;
          }
        )
      );
    };

    const handleUserTyping = (data) => {
      if (
        data.username ===
        activeChatUserRef.current
      ) {
        setTypingUser(data.username);
      }
    };

    const handleUserStopTyping = (data) => {
      if (
        data.username ===
        activeChatUserRef.current
      ) {
        setTypingUser(null);
      }
    };

    const handleChatError = (error) => {
      console.error(
        "Chat error:",
        error
      );
    };

    const handleUserError = (error) => {
      console.error(
        "User error:",
        error
      );
    };

    socket.on(
      "connect",
      handleConnect
    );

    socket.on(
      "disconnect",
      handleDisconnect
    );

    socket.on(
      "receive_message",
      handleReceiveMessage
    );

    socket.on(
      "message_error",
      handleMessageError
    );

    socket.on(
      "user_status",
      handleUserStatus
    );

    socket.on(
      "online_users",
      handleOnlineUsers
    );

    socket.on(
      "chat_joined",
      handleChatJoined
    );

    socket.on(
      "messages_read",
      handleMessagesRead
    );

    socket.on(
      "user_typing",
      handleUserTyping
    );

    socket.on(
      "user_stop_typing",
      handleUserStopTyping
    );

    socket.on(
      "chat_error",
      handleChatError
    );

    socket.on(
      "user_error",
      handleUserError
    );

    if (!socket.connected) {
      socket.connect();
    }

    return () => {
      socket.off(
        "connect",
        handleConnect
      );

      socket.off(
        "disconnect",
        handleDisconnect
      );

      socket.off(
        "receive_message",
        handleReceiveMessage
      );

      socket.off(
        "message_error",
        handleMessageError
      );

      socket.off(
        "user_status",
        handleUserStatus
      );

      socket.off(
        "online_users",
        handleOnlineUsers
      );

      socket.off(
        "chat_joined",
        handleChatJoined
      );

      socket.off(
        "messages_read",
        handleMessagesRead
      );

      socket.off(
        "user_typing",
        handleUserTyping
      );

      socket.off(
        "user_stop_typing",
        handleUserStopTyping
      );

      socket.off(
        "chat_error",
        handleChatError
      );

      socket.off(
        "user_error",
        handleUserError
      );
    };
  }, []);

  /*
   * =====================================================
   * LOGIN
   * =====================================================
   */

  const handleLogin = () => {
    const cleanUsername =
      username.trim();

    if (
      !cleanUsername ||
      !connected
    ) {
      return;
    }

    sessionStorage.setItem(
      "chat_username",
      cleanUsername
    );

    setUsername(cleanUsername);
    setLoggedIn(true);

    usernameRef.current =
      cleanUsername;

    socket.emit(
      "user_online",
      cleanUsername
    );
  };

  /*
   * =====================================================
   * SELECT USER
   * =====================================================
   */

  const selectUser = async (
    otherUsername
  ) => {
    if (
      !usernameRef.current ||
      !connected
    ) {
      return;
    }

    if (
      activeChatUserRef.current
    ) {
      socket.emit(
        "leave_chat",
        {
          otherUsername:
            activeChatUserRef.current,
        }
      );
    }

    setActiveChatUser(
      otherUsername
    );

    activeChatUserRef.current =
      otherUsername;

    sessionStorage.setItem(
      "active_chat_user",
      otherUsername
    );

    setMessages([]);
    setChatRoom("");
    setTypingUser(null);
    setMessageInput("");

    await loadChatHistory(
      otherUsername
    );

    socket.emit("join_chat", {
      otherUsername,
    });

    markCurrentChatAsRead(
      otherUsername
    );
  };

  /*
   * =====================================================
   * SEND MESSAGE
   * =====================================================
   */

  const sendMessage = () => {
    const content =
      messageInput.trim();

    const receiver =
      activeChatUserRef.current;

    if (
      !content ||
      !receiver ||
      !chatRoom
    ) {
      return;
    }

    socket.emit(
      "stop_typing",
      {
        receiver,
      }
    );

    socket.emit(
      "send_message",
      {
        sender:
          usernameRef.current,
        receiver,
        content,
      }
    );

    setMessageInput("");
    setTypingUser(null);
  };

  /*
   * =====================================================
   * TYPING
   * =====================================================
   */

  const handleMessageInputChange =
    (event) => {
      const value =
        event.target.value;

      setMessageInput(value);

      const receiver =
        activeChatUserRef.current;

      if (
        !receiver ||
        !chatRoom
      ) {
        return;
      }

      if (!value.trim()) {
        socket.emit(
          "stop_typing",
          {
            receiver,
          }
        );

        if (
          typingTimeoutRef.current
        ) {
          clearTimeout(
            typingTimeoutRef.current
          );
        }

        return;
      }

      socket.emit(
        "typing",
        {
          receiver,
        }
      );

      if (
        typingTimeoutRef.current
      ) {
        clearTimeout(
          typingTimeoutRef.current
        );
      }

      typingTimeoutRef.current =
        setTimeout(() => {
          socket.emit(
            "stop_typing",
            {
              receiver,
            }
          );
        }, 1000);
    };

  const handleMessageKeyDown =
    (event) => {
      if (
        event.key === "Enter" &&
        !event.shiftKey
      ) {
        event.preventDefault();

        sendMessage();
      }
    };

  /*
   * =====================================================
   * LOGOUT
   * =====================================================
   */

  const handleLogout = () => {
    sessionStorage.removeItem(
      "chat_username"
    );

    sessionStorage.removeItem(
      "active_chat_user"
    );

    setUsername("");
    setLoggedIn(false);
    setActiveChatUser(null);
    setMessages([]);
    setChatRoom("");
    setMessageInput("");
    setTypingUser(null);

    usernameRef.current = "";
    activeChatUserRef.current =
      null;

    socket.disconnect();
  };

  /*
   * =====================================================
   * USERS
   * =====================================================
   */

  const allUsers =
    Object.entries(
      userStatuses
    ).filter(
      ([user]) =>
        user !== username
    );

  const filteredUsers =
    allUsers.filter(
      ([user]) =>
        user
          .toLowerCase()
          .includes(
            searchUser
              .toLowerCase()
              .trim()
          )
    );

  /*
   * =====================================================
   * LOGIN SCREEN
   * =====================================================
   */

  if (!loggedIn) {
    return (
      <>
        <style>{`
          * {
            box-sizing: border-box;
          }

          html,
          body,
          #root {
            margin: 0;
            width: 100%;
            min-height: 100%;
            font-family: Arial, Helvetica, sans-serif;
          }

          body {
            background: #d9dbd5;
          }

          button,
          input {
            font-family: inherit;
          }

          input {
            color: #111b21;
          }

          input::placeholder {
            color: #667781;
            opacity: 1;
          }
        `}</style>

        <div
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background:
              "linear-gradient(135deg, #d9dbd5 0%, #eef1ed 100%)",
            padding: "20px",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "420px",
              background: "#ffffff",
              borderRadius: "12px",
              padding: "40px",
              boxShadow:
                "0 8px 30px rgba(0,0,0,0.12)",
            }}
          >
            <div
              style={{
                textAlign: "center",
                marginBottom: "30px",
              }}
            >
              <div
                style={{
                  width: "72px",
                  height: "72px",
                  borderRadius: "50%",
                  background: "#25d366",
                  color: "#ffffff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 16px",
                  fontSize: "32px",
                  fontWeight: "700",
                }}
              >
                C
              </div>

              <h1
                style={{
                  margin: 0,
                  fontSize: "28px",
                  color: "#111b21",
                }}
              >
                Real-Time Chat
              </h1>

              <p
                style={{
                  color: "#667781",
                  marginTop: "8px",
                }}
              >
                Sign in to start chatting
              </p>
            </div>

            <input
              value={username}
              onChange={(event) =>
                setUsername(
                  event.target.value
                )
              }
              onKeyDown={(event) => {
                if (
                  event.key === "Enter"
                ) {
                  handleLogin();
                }
              }}
              placeholder="Enter your username"
              style={{
                width: "100%",
                padding: "14px 16px",
                border:
                  "1px solid #d1d7db",
                borderRadius: "8px",
                outline: "none",
                fontSize: "15px",
                marginBottom: "12px",
                color: "#111b21",
                background: "#ffffff",
                caretColor: "#111b21",
              }}
            />

            <button
              onClick={handleLogin}
              disabled={
                !connected ||
                !username.trim()
              }
              style={{
                width: "100%",
                padding: "14px",
                border: "none",
                borderRadius: "8px",
                background:
                  connected &&
                  username.trim()
                    ? "#25d366"
                    : "#d1d7db",
                color: "#ffffff",
                fontSize: "15px",
                fontWeight: "600",
                cursor:
                  connected &&
                  username.trim()
                    ? "pointer"
                    : "not-allowed",
              }}
            >
              {connected
                ? "Continue"
                : "Connecting..."}
            </button>
          </div>
        </div>
      </>
    );
  }

  /*
   * =====================================================
   * MAIN CHAT UI
   * =====================================================
   */

  return (
    <>
      <style>{`
        * {
          box-sizing: border-box;
        }

        html,
        body,
        #root {
          margin: 0;
          width: 100%;
          height: 100%;
          overflow: hidden;
          font-family: Arial, Helvetica, sans-serif;
        }

        body {
          background: #d9dbd5;
        }

        button,
        input {
          font-family: inherit;
        }

        input {
          color: #111b21;
        }

        input:focus {
          outline: none;
        }

        input::placeholder {
          color: #667781;
          opacity: 1;
        }

        ::-webkit-scrollbar {
          width: 6px;
        }

        ::-webkit-scrollbar-track {
          background: transparent;
        }

        ::-webkit-scrollbar-thumb {
          background: #b6b9b5;
          border-radius: 10px;
        }

        .chat-app {
          width: 100%;
          height: 100vh;
          display: flex;
          background: #ffffff;
        }

        .sidebar {
          width: 380px;
          min-width: 320px;
          border-right: 1px solid #d1d7db;
          display: flex;
          flex-direction: column;
          background: #ffffff;
        }

        .sidebar-header {
          height: 64px;
          min-height: 64px;
          background: #f0f2f5;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 18px;
        }

        .avatar {
          width: 42px;
          height: 42px;
          min-width: 42px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #ffffff;
          font-weight: 700;
          font-size: 17px;
          background: #25d366;
        }

        .search-container {
          padding: 8px 12px;
          background: #ffffff;
        }

        .search-box {
          width: 100%;
          border: none;
          outline: none;
          background: #f0f2f5;
          color: #111b21;
          caret-color: #111b21;
          border-radius: 8px;
          padding: 10px 14px;
          font-size: 14px;
        }

        .users-list {
          flex: 1;
          overflow-y: auto;
        }

        .user-row {
          display: flex;
          align-items: center;
          padding: 12px 14px;
          cursor: pointer;
          border-bottom: 1px solid #f0f2f5;
          transition: background 0.15s;
        }

        .user-row:hover {
          background: #f5f6f6;
        }

        .user-row.active {
          background: #e9edef;
        }

        .user-info {
          flex: 1;
          min-width: 0;
          margin-left: 12px;
        }

        .user-name {
          font-size: 16px;
          color: #111b21;
          margin-bottom: 4px;
        }

        .user-status {
          font-size: 13px;
          color: #667781;
        }

        .status-dot {
          width: 9px;
          height: 9px;
          border-radius: 50%;
          display: inline-block;
          margin-right: 5px;
        }

        .online {
          background: #25d366;
        }

        .offline {
          background: #aeb4b7;
        }

        .chat-panel {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          background: #efeae2;
          position: relative;
        }

        .chat-header {
          height: 64px;
          min-height: 64px;
          background: #f0f2f5;
          display: flex;
          align-items: center;
          padding: 0 18px;
          border-bottom: 1px solid #d1d7db;
        }

        .chat-header-info {
          margin-left: 12px;
        }

        .chat-header-name {
          font-size: 16px;
          font-weight: 500;
          color: #111b21;
        }

        .chat-header-status {
          font-size: 13px;
          color: #667781;
          margin-top: 3px;
        }

        .messages-area {
          flex: 1;
          overflow-y: auto;
          padding: 24px 7%;
          display: flex;
          flex-direction: column;
          background-color: #efeae2;
          background-image:
            radial-gradient(
              rgba(0, 0, 0, 0.025) 1px,
              transparent 1px
            );
          background-size: 18px 18px;
        }

        .date-divider {
          align-self: center;
          background: #ffffff;
          color: #667781;
          padding: 6px 12px;
          border-radius: 7px;
          font-size: 12px;
          margin-bottom: 16px;
          box-shadow:
            0 1px 1px rgba(0, 0, 0, 0.08);
        }

        .message-row {
          display: flex;
          margin-bottom: 5px;
          width: 100%;
        }

        .message-row.sent {
          justify-content: flex-end;
        }

        .message-row.received {
          justify-content: flex-start;
        }

        .message-bubble {
          max-width: min(65%, 520px);
          padding: 8px 10px;
          border-radius: 8px;
          position: relative;
          box-shadow:
            0 1px 1px rgba(0, 0, 0, 0.08);
          word-break: break-word;
          overflow-wrap: anywhere;
        }

        .message-bubble.sent {
          background: #d9fdd3;
          border-top-right-radius: 2px;
        }

        .message-bubble.received {
          background: #ffffff;
          border-top-left-radius: 2px;
        }

        /*
         * IMPORTANT:
         * Timestamp is part of normal document flow.
         * It no longer uses position:absolute.
         * This prevents the timestamp/checkmarks
         * from overlapping message text.
         */

        .message-text {
          color: #111b21;
          font-size: 14px;
          line-height: 1.45;
          white-space: pre-wrap;
          overflow-wrap: anywhere;
        }

        .message-meta {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          float: right;
          margin-left: 12px;
          margin-top: 5px;
          margin-bottom: -1px;
          color: #667781;
          font-size: 10px;
          line-height: 1;
          white-space: nowrap;
        }

        .message-status-read {
          color: #53bdeb;
          font-weight: 700;
        }

        .message-status-delivered {
          color: #667781;
          font-weight: 700;
        }

        .typing-container {
          padding: 0 7% 8px;
          background: #efeae2;
          color: #667781;
          font-size: 13px;
          font-style: italic;
        }

        .composer {
          min-height: 64px;
          background: #f0f2f5;
          display: flex;
          align-items: center;
          padding: 10px 18px;
          gap: 10px;
        }

        .composer-input {
          flex: 1;
          width: 100%;
          min-width: 0;
          border: none;
          outline: none;
          background: #ffffff;
          color: #111b21;
          caret-color: #111b21;
          border-radius: 8px;
          padding: 12px 16px;
          font-size: 15px;
          line-height: 20px;
        }

        .composer-input::placeholder {
          color: #667781;
          opacity: 1;
        }

        .composer-input:disabled {
          color: #667781;
          background: #ffffff;
          cursor: not-allowed;
        }

        .send-button {
          width: 44px;
          height: 44px;
          min-width: 44px;
          border: none;
          border-radius: 50%;
          background: #25d366;
          color: #ffffff;
          cursor: pointer;
          font-size: 18px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .send-button:disabled {
          background: #b7c0c5;
          cursor: not-allowed;
        }

        .empty-chat {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          text-align: center;
          color: #667781;
          padding: 30px;
        }

        .empty-chat-box {
          max-width: 420px;
        }

        .empty-chat-icon {
          width: 90px;
          height: 90px;
          border-radius: 50%;
          background: #d9fdd3;
          color: #25d366;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 20px;
          font-size: 40px;
          font-weight: 700;
        }

        .logout-button {
          border: none;
          background: transparent;
          color: #667781;
          cursor: pointer;
          font-size: 13px;
        }

        .logout-button:hover {
          color: #111b21;
        }

        .connection-status {
          font-size: 11px;
          color: #667781;
          margin-top: 2px;
        }

        @media (max-width: 700px) {
          .sidebar {
            width: 100%;
            min-width: 0;
          }

          .message-bubble {
            max-width: 82%;
          }

          .messages-area {
            padding-left: 12px;
            padding-right: 12px;
          }

          .typing-container {
            padding-left: 12px;
            padding-right: 12px;
          }
        }
      `}</style>

      <div className="chat-app">

        {/* SIDEBAR */}

        <aside className="sidebar">

          <div className="sidebar-header">

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
              }}
            >
              <div className="avatar">
                {username
                  .charAt(0)
                  .toUpperCase()}
              </div>

              <div>
                <div
                  style={{
                    fontWeight: "600",
                    color: "#111b21",
                    fontSize: "15px",
                  }}
                >
                  {username}
                </div>

                <div className="connection-status">
                  <span
                    className="status-dot online"
                    style={{
                      width: "7px",
                      height: "7px",
                    }}
                  />

                  {connected
                    ? "Online"
                    : "Connecting..."}
                </div>
              </div>
            </div>

            <button
              className="logout-button"
              onClick={handleLogout}
            >
              Logout
            </button>

          </div>

          <div className="search-container">
            <input
              className="search-box"
              value={searchUser}
              onChange={(event) =>
                setSearchUser(
                  event.target.value
                )
              }
              placeholder="Search or start new chat"
            />
          </div>

          <div className="users-list">

            {filteredUsers.length === 0 ? (
              <div
                style={{
                  padding: "30px 20px",
                  textAlign: "center",
                  color: "#667781",
                  fontSize: "14px",
                }}
              >
                No other users found.
              </div>
            ) : (
              filteredUsers.map(
                ([user, online]) => (
                  <div
                    key={user}
                    className={`user-row ${
                      activeChatUser ===
                      user
                        ? "active"
                        : ""
                    }`}
                    onClick={() =>
                      selectUser(user)
                    }
                  >
                    <div className="avatar">
                      {user
                        .charAt(0)
                        .toUpperCase()}
                    </div>

                    <div className="user-info">

                      <div className="user-name">
                        {user}
                      </div>

                      <div className="user-status">

                        <span
                          className={`status-dot ${
                            online
                              ? "online"
                              : "offline"
                          }`}
                        />

                        {online
                          ? "online"
                          : "offline"}

                      </div>

                    </div>
                  </div>
                )
              )
            )}

          </div>

        </aside>

        {/* CHAT */}

        <main className="chat-panel">

          {!activeChatUser ? (

            <div className="empty-chat">

              <div className="empty-chat-box">

                <div className="empty-chat-icon">
                  C
                </div>

                <h2
                  style={{
                    color: "#111b21",
                    fontWeight: "400",
                    marginBottom: "8px",
                  }}
                >
                  Real-Time Chat
                </h2>

                <p
                  style={{
                    lineHeight: "1.6",
                    margin: 0,
                  }}
                >
                  Select a user from
                  the left to start
                  chatting.
                </p>

              </div>

            </div>

          ) : (

            <>

              {/* CHAT HEADER */}

              <div className="chat-header">

                <div className="avatar">
                  {activeChatUser
                    .charAt(0)
                    .toUpperCase()}
                </div>

                <div className="chat-header-info">

                  <div className="chat-header-name">
                    {activeChatUser}
                  </div>

                  <div className="chat-header-status">
                    {typingUser
                      ? "typing..."
                      : userStatuses[
                          activeChatUser
                        ]
                      ? "online"
                      : "offline"}
                  </div>

                </div>

              </div>

              {/* MESSAGES */}

              <div className="messages-area">

                <div className="date-divider">
                  Messages are stored
                  securely in your
                  database
                </div>

                {loadingMessages ? (

                  <div
                    style={{
                      textAlign: "center",
                      color: "#667781",
                      marginTop: "30px",
                    }}
                  >
                    Loading messages...
                  </div>

                ) : messages.length === 0 ? (

                  <div
                    style={{
                      textAlign: "center",
                      color: "#667781",
                      marginTop: "30px",
                    }}
                  >
                    No messages yet.
                    <br />
                    Send a message to
                    start the
                    conversation.
                  </div>

                ) : (

                  messages.map(
                    (message) => {
                      const isSent =
                        message.sender ===
                        username;

                      const time =
                        new Date(
                          message.createdAt
                        ).toLocaleTimeString(
                          [],
                          {
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        );

                      return (
                        <div
                          key={
                            message._id
                          }
                          className={`message-row ${
                            isSent
                              ? "sent"
                              : "received"
                          }`}
                        >

                          <div
                            className={`message-bubble ${
                              isSent
                                ? "sent"
                                : "received"
                            }`}
                          >

                            <div className="message-text">
                              {message.content}

                              <span className="message-meta">

                                <span>
                                  {time}
                                </span>

                                {isSent && (
                                  <>
                                    {message.status ===
                                    "read" ? (
                                      <span className="message-status-read">
                                        ✓✓
                                      </span>
                                    ) : message.status ===
                                      "delivered" ? (
                                      <span className="message-status-delivered">
                                        ✓✓
                                      </span>
                                    ) : (
                                      <span className="message-status-delivered">
                                        ✓
                                      </span>
                                    )}
                                  </>
                                )}

                              </span>

                            </div>

                          </div>

                        </div>
                      );
                    }
                  )

                )}

                <div
                  ref={messagesEndRef}
                />

              </div>

              {/* TYPING */}

              {typingUser && (
                <div className="typing-container">
                  {typingUser} is
                  typing...
                </div>
              )}

              {/* MESSAGE INPUT */}

              <div className="composer">

                <input
                  className="composer-input"
                  value={messageInput}
                  onChange={
                    handleMessageInputChange
                  }
                  onKeyDown={
                    handleMessageKeyDown
                  }
                  placeholder={
                    chatRoom
                      ? "Type a message"
                      : "Connecting to chat..."
                  }
                  disabled={
                    !chatRoom ||
                    !connected
                  }
                />

                <button
                  className="send-button"
                  onClick={sendMessage}
                  disabled={
                    !chatRoom ||
                    !connected ||
                    !messageInput.trim()
                  }
                  title="Send"
                >
                  ➤
                </button>

              </div>

            </>

          )}

        </main>

      </div>
    </>
  );
}

export default App;