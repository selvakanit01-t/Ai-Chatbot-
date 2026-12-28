
const express = require("express");
const cors = require("cors");
const axios = require("axios");
const mongoose = require("mongoose");
require("dotenv").config();

const connectDB = require("./config/db");
const Chat = require("./models/Chat");
const systemPrompt = require("./prompts/systemPrompt");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Home route
app.get("/", (req, res) => {
  res.send("AI Chat Assistant Backend is Running!");
});

// Get all chats
app.get("/api/chats", async (req, res) => {
  try {
    console.log("Fetching chats from MongoDB...");

    const chats = await Chat.find().sort({ updatedAt: -1 });

    console.log("Chats fetched:", chats.length);

    res.status(200).json(chats);
  } catch (error) {
    console.error("Fetch Chats Error:", error);

    res.status(500).json({
      error: "Failed to fetch chats",
      details: error.message,
    });
  }
});

// Get single chat
app.get("/api/chats/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        error: "Invalid chat ID",
      });
    }

    const chat = await Chat.findById(id);

    if (!chat) {
      return res.status(404).json({
        error: "Chat not found",
      });
    }

    res.status(200).json(chat);
  } catch (error) {
    console.error("Get Single Chat Error:", error);

    res.status(500).json({
      error: "Failed to fetch chat",
      details: error.message,
    });
  }
});

// Send message and get AI response
app.post("/api/chat", async (req, res) => {
  try {
    const { message, chatId } = req.body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Message is required",
      });
    }

    if (!process.env.SARVAM_API_KEY) {
      return res.status(500).json({
        error: "Sarvam API key is missing",
      });
    }

    let chat;

    // Find existing chat or create new chat
    if (chatId) {
      if (!mongoose.Types.ObjectId.isValid(chatId)) {
        return res.status(400).json({
          error: "Invalid chat ID",
        });
      }

      chat = await Chat.findById(chatId);

      if (!chat) {
        return res.status(404).json({
          error: "Chat not found",
        });
      }
    } else {
      chat = new Chat({
        title: message.trim().slice(0, 40),
        messages: [],
      });
    }

    // Save user message
    chat.messages.push({
      text: message.trim(),
      sender: "user",
    });

    await chat.save();

    // Prepare conversation history
    const messages = [
      {
        role: "system",
        content: systemPrompt,
      },
      ...chat.messages.map((msg) => ({
        role: msg.sender === "user" ? "user" : "assistant",
        content: msg.text,
      })),
    ];

    // Sarvam AI API
    const response = await axios.post(
      "https://api.sarvam.ai/v2/chat/completions",
      {
        model: "sarvam-105b",
        messages: messages,
      },
      {
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": process.env.SARVAM_API_KEY,
        },
        timeout: 60000,
      }
    );

    const reply =
      response.data?.choices?.[0]?.message?.content?.trim();

    if (!reply) {
      throw new Error("Empty response received from Sarvam AI");
    }

    // Save AI response
    chat.messages.push({
      text: reply,
      sender: "ai",
    });

    await chat.save();

    res.status(200).json({
      success: true,
      chatId: chat._id,
      title: chat.title,
      reply: reply,
      chat: chat,
    });
  } catch (error) {
    console.error(
      "Chat API Error:",
      error.response?.data || error.message
    );

    res.status(500).json({
      error: "Failed to get AI response",
      details: error.response?.data || error.message,
    });
  }
});

// Delete chat
app.delete("/api/chats/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        error: "Invalid chat ID",
      });
    }

    const chat = await Chat.findByIdAndDelete(id);

    if (!chat) {
      return res.status(404).json({
        error: "Chat not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Chat deleted successfully",
    });
  } catch (error) {
    console.error("Delete Chat Error:", error);

    res.status(500).json({
      error: "Failed to delete chat",
      details: error.message,
    });
  }
});

// Start server
const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
