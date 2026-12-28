
import { useState, useEffect } from "react";
import "./App.css";

const API = "http://localhost:5000/api";

function App() {
  const [message, setMessage] = useState("");
  const [loadingChatId, setLoadingChatId] = useState(null);
  const [search, setSearch] = useState("");
  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const [activePage, setActivePage] = useState("chat");
  const [theme, setTheme] = useState(
    () => localStorage.getItem("theme") || "light"
  );
  const [fontSize, setFontSize] = useState(
    () => localStorage.getItem("fontSize") || "16px"
  );
  const [profileName, setProfileName] = useState(
    () => localStorage.getItem("profileName") || "AI Assistant User"
  );
  const [profileEmail, setProfileEmail] = useState(
    () => localStorage.getItem("profileEmail") || ""
  );

  // Load chats from MongoDB
  async function loadChats() {
    try {
      const response = await fetch(`${API}/chats`);

      if (!response.ok) {
        throw new Error("Failed to load chats");
      }

      const data = await response.json();

      setChats(data);
      setActiveChatId((previous) => {
        if (data.length === 0) return null;

        return data.some((chat) => chat._id === previous)
          ? previous
          : data[0]._id;
      });
    } catch (error) {
      console.error("Load Chats Error:", error);
      alert("Unable to load chats. Check your backend connection.");
    }
  }

  useEffect(() => {
    loadChats();
  }, []);

  // Save settings
  useEffect(() => {
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("fontSize", fontSize);
  }, [fontSize]);

  useEffect(() => {
    localStorage.setItem("profileName", profileName);
  }, [profileName]);

  useEffect(() => {
    localStorage.setItem("profileEmail", profileEmail);
  }, [profileEmail]);

  const activeChat =
    chats.find((chat) => chat._id === activeChatId) || null;

  // New Chat
  function handleNewChat() {
    setActiveChatId(null);
    setMessage("");
    setActivePage("chat");
  }

  // Open Chat
  function handleOpenChat(chatId) {
    setActiveChatId(chatId);
    setMessage("");
    setActivePage("chat");
  }

  // Rename Chat
  function handleRenameChat(chatId) {
    const chat = chats.find((item) => item._id === chatId);
    if (!chat) return;

    const newTitle = window.prompt("Enter new chat name:", chat.title);

    if (!newTitle || !newTitle.trim()) return;

    setChats((previous) =>
      previous.map((item) =>
        item._id === chatId
          ? { ...item, title: newTitle.trim() }
          : item
      )
    );

    alert("Title changed in this session. Database rename API is not added yet.");
  }

  // Delete Chat
  async function handleDeleteChat(chatId) {
    if (loadingChatId === chatId) return;

    if (!window.confirm("Are you sure you want to delete this chat?")) {
      return;
    }

    try {
      const response = await fetch(`${API}/chats/${chatId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Delete API failed");
      }

      const updatedChats = chats.filter(
        (chat) => chat._id !== chatId
      );

      setChats(updatedChats);

      if (activeChatId === chatId) {
        setActiveChatId(updatedChats[0]?._id || null);
      }
    } catch (error) {
      console.error("Delete Chat Error:", error);
      alert("Unable to delete chat. Check the backend DELETE route.");
    }
  }

  // Clear All Chats
  async function handleClearAllChats() {
    if (loadingChatId !== null) {
      alert("Please wait until the current response is completed.");
      return;
    }

    if (!window.confirm("Are you sure you want to clear all chats?")) {
      return;
    }

    try {
      for (const chat of chats) {
        const response = await fetch(`${API}/chats/${chat._id}`, {
          method: "DELETE",
        });

        if (!response.ok) {
          throw new Error("Failed to delete all chats");
        }
      }

      setChats([]);
      setActiveChatId(null);
      setMessage("");
      setSearch("");
      setActivePage("chat");
    } catch (error) {
      console.error("Clear Chats Error:", error);
      alert("Unable to clear all chats.");
      loadChats();
    }
  }

  // Send Message
  async function handleSend(event) {
    event.preventDefault();

    const userMessage = message.trim();

    if (!userMessage || loadingChatId !== null) return;

    const currentChatId = activeChatId || `temp-${Date.now()}`;

    setMessage("");
    setLoadingChatId(currentChatId);

    // Show user message immediately
    const temporaryChat = {
      _id: currentChatId,
      title: userMessage.slice(0, 30),
      messages: [{ text: userMessage, sender: "user" }],
    };

    setChats((previous) => {
      const existing = previous.find(
        (chat) => chat._id === currentChatId
      );

      if (existing) {
        return previous.map((chat) =>
          chat._id === currentChatId
            ? {
                ...chat,
                messages: [
                  ...chat.messages,
                  { text: userMessage, sender: "user" },
                ],
              }
            : chat
        );
      }

      return [temporaryChat, ...previous];
    });

    try {
      const body = { message: userMessage };

      // Send chatId only for an existing MongoDB chat
      if (activeChatId) {
        body.chatId = activeChatId;
      }

      const response = await fetch(`${API}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Chat API failed");
      }

      // Update chat with MongoDB response
      const savedChat = data.chat;

      setChats((previous) => [
        savedChat,
        ...previous.filter(
          (chat) =>
            chat._id !== currentChatId &&
            chat._id !== savedChat._id
        ),
      ]);

      setActiveChatId(savedChat._id);
    } catch (error) {
      console.error("Chat Error:", error);

      setChats((previous) =>
        previous.map((chat) =>
          chat._id === currentChatId
            ? {
                ...chat,
                messages: [
                  ...chat.messages,
                  {
                    text: "Unable to connect to AI. Please try again.",
                    sender: "ai",
                  },
                ],
              }
            : chat
        )
      );

      alert(error.message);
    } finally {
      setLoadingChatId(null);
    }
  }

  // Search Chats
  const filteredChats = chats.filter((chat) =>
    chat.title.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className={`app ${theme}`}>
      {/* Sidebar */}
      <aside className="sidebar">
        <h2>🤖 AI Assistant</h2>

        <button className="new-chat" onClick={handleNewChat}>
          + New Chat
        </button>

        <input
          className="search-chat"
          type="text"
          placeholder="Search chats..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <h4>Recent Chats</h4>

        <div className="recent-chats">
          {filteredChats.length === 0 ? (
            <p className="no-chats">No chats found</p>
          ) : (
            filteredChats.map((chat) => (
              <div className="chat-item-row" key={chat._id}>
                <button
                  className={`chat-item ${
                    activeChatId === chat._id &&
                    activePage === "chat"
                      ? "active"
                      : ""
                  }`}
                  onClick={() => handleOpenChat(chat._id)}
                >
                  {chat.title}
                </button>

                <button
                  className="chat-action"
                  title="Rename chat"
                  onClick={() => handleRenameChat(chat._id)}
                >
                  ✏️
                </button>

                <button
                  className="chat-action"
                  title="Delete chat"
                  disabled={loadingChatId === chat._id}
                  onClick={() => handleDeleteChat(chat._id)}
                >
                  🗑️
                </button>
              </div>
            ))
          )}
        </div>

        <div className="sidebar-bottom">
          <button onClick={() => setActivePage("settings")}>
            ⚙️ Settings
          </button>

          <button onClick={() => setActivePage("profile")}>
            👤 Profile
          </button>

          <button
            className="clear-chats"
            onClick={handleClearAllChats}
          >
            🧹 Clear All Chats
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="chat-main">
        <header className="header">
          <h3>
            {activePage === "settings"
              ? "Settings"
              : activePage === "profile"
              ? "My Profile"
              : "AI Chat Assistant"}
          </h3>

          <span>Powered by Sarvam AI</span>
        </header>

        {/* Chat Page */}
        {activePage === "chat" && (
          <>
            <section className="messages" style={{ fontSize }}>
              {(!activeChat || activeChat.messages.length === 0) && (
                <div className="welcome">
                  <div className="ai-icon">AI</div>
                  <h1>How can I help you today?</h1>
                  <p>Ask me anything. Let's learn something new!</p>
                </div>
              )}

              {activeChat?.messages.map((item, index) => (
                <div
                  key={item._id || index}
                  className={
                    item.sender === "user"
                      ? "user-message"
                      : "assistant-message"
                  }
                >
                  {item.text}
                </div>
              ))}

              {loadingChatId !== null && (
                <div className="assistant-message">
                  AI is thinking...
                </div>
              )}
            </section>

            <form className="message-box" onSubmit={handleSend}>
              <input
                type="text"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Message AI Assistant..."
                disabled={loadingChatId !== null}
              />

              <button
                type="submit"
                disabled={!message.trim() || loadingChatId !== null}
              >
                ➤
              </button>
            </form>

            <p className="footer">
              AI can make mistakes. Please verify important information.
            </p>
          </>
        )}

        {/* Settings Page */}
        {activePage === "settings" && (
          <section className="settings-page">
            <h2>Chat Settings</h2>

            <div className="setting-card">
              <h3>Appearance</h3>
              <p>Choose your preferred theme.</p>

              <select
                value={theme}
                onChange={(event) => setTheme(event.target.value)}
              >
                <option value="light">Light Theme</option>
                <option value="dark">Dark Theme</option>
              </select>
            </div>

            <div className="setting-card">
              <h3>Font Size</h3>
              <p>Adjust chat message size.</p>

              <select
                value={fontSize}
                onChange={(event) => setFontSize(event.target.value)}
              >
                <option value="14px">Small</option>
                <option value="16px">Medium</option>
                <option value="18px">Large</option>
                <option value="20px">Extra Large</option>
              </select>
            </div>

            <button onClick={() => setActivePage("chat")}>
              Back to Chat
            </button>
          </section>
        )}

        {/* Profile Page */}
        {activePage === "profile" && (
          <section className="profile-page">
            <div className="profile-icon">👤</div>

            <h2>My Profile</h2>

            <label>Your Name</label>

            <input
              type="text"
              value={profileName}
              onChange={(event) => setProfileName(event.target.value)}
            />

            <label>Email Address</label>

            <input
              type="email"
              value={profileEmail}
              onChange={(event) => setProfileEmail(event.target.value)}
              placeholder="Enter your email"
            />

            <button onClick={() => setActivePage("chat")}>
              Save & Back to Chat
            </button>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;
