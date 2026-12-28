
const mongoose = require("mongoose");

// Message Schema
const messageSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: true,
      trim: true,
    },
    sender: {
      type: String,
      enum: ["user", "ai"],
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Chat Schema
const chatSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      default: "New Chat",
      trim: true,
    },
    messages: {
      type: [messageSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Create or reuse Chat Model
const Chat =
  mongoose.models.Chat || mongoose.model("Chat", chatSchema);

// Export Model
module.exports = Chat;
