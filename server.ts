import express from "express";
import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("goyda_bank.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    balance INTEGER DEFAULT 1000
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER,
    receiver_id INTEGER,
    amount INTEGER,
    note TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(sender_id) REFERENCES users(id),
    FOREIGN KEY(receiver_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS shops (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_id INTEGER,
    name TEXT,
    description TEXT,
    price INTEGER,
    FOREIGN KEY(owner_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS cards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    card_number TEXT,
    currency TEXT,
    balance INTEGER DEFAULT 0,
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

async function startServer() {
  const app = express();
  const server = createServer(app);
  const wss = new WebSocketServer({ server });

  app.use(express.json());

  const clients = new Set<WebSocket>();

  wss.on("connection", (ws) => {
    clients.add(ws);
    ws.on("close", () => clients.delete(ws));
  });

  const broadcast = (data: any) => {
    const message = JSON.stringify(data);
    clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  };

  // Auth / Login
  app.post("/api/login", (req, res) => {
    const { username } = req.body;
    if (!username) return res.status(400).json({ error: "Username required" });

    let user = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as any;
    if (!user) {
      const info = db.prepare("INSERT INTO users (username) VALUES (?)").run(username);
      user = { id: info.lastInsertRowid, username, balance: 1000 };
      broadcast({ type: "NEW_USER", username });
    }
    res.json(user);
  });

  // Get Users
  app.get("/api/users", (req, res) => {
    const users = db.prepare("SELECT id, username FROM users").all();
    res.json(users);
  });

  // Get Balance & History
  app.get("/api/account/:id", (req, res) => {
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id);
    const transactions = db.prepare(`
      SELECT t.*, s.username as sender_name, r.username as receiver_name 
      FROM transactions t
      JOIN users s ON t.sender_id = s.id
      JOIN users r ON t.receiver_id = r.id
      WHERE sender_id = ? OR receiver_id = ?
      ORDER BY timestamp DESC
    `).all(req.params.id, req.params.id);
    
    res.json({ user, transactions });
  });

  // Global Ledger
  app.get("/api/ledger", (req, res) => {
    const transactions = db.prepare(`
      SELECT t.*, s.username as sender_name, r.username as receiver_name 
      FROM transactions t
      JOIN users s ON t.sender_id = s.id
      JOIN users r ON t.receiver_id = r.id
      ORDER BY timestamp DESC LIMIT 50
    `).all();
    res.json(transactions);
  });

  // Transfer
  app.post("/api/transfer", (req, res) => {
    const { senderId, receiverId, amount, note } = req.body;
    
    if (amount <= 0) return res.status(400).json({ error: "Invalid amount" });
    
    const transfer = db.transaction(() => {
      const sender = db.prepare("SELECT balance FROM users WHERE id = ?").get(senderId) as any;
      if (!sender || sender.balance < amount) throw new Error("Insufficient funds");

      db.prepare("UPDATE users SET balance = balance - ? WHERE id = ?").run(amount, senderId);
      db.prepare("UPDATE users SET balance = balance + ? WHERE id = ?").run(amount, receiverId);
      
      const info = db.prepare("INSERT INTO transactions (sender_id, receiver_id, amount, note) VALUES (?, ?, ?, ?)")
        .run(senderId, receiverId, amount, note || "");
      
      return info.lastInsertRowid;
    });

    try {
      const txId = transfer();
      const tx = db.prepare(`
        SELECT t.*, s.username as sender_name, r.username as receiver_name 
        FROM transactions t
        JOIN users s ON t.sender_id = s.id
        JOIN users r ON t.receiver_id = r.id
        WHERE t.id = ?
      `).get(txId);

      broadcast({ type: "TRANSACTION", transaction: tx });
      res.json({ success: true, transaction: tx });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  // Shops
  app.get("/api/shops", (req, res) => {
    const shops = db.prepare(`
      SELECT s.*, u.username as owner_name 
      FROM shops s
      JOIN users u ON s.owner_id = u.id
    `).all();
    res.json(shops);
  });

  app.post("/api/shops", (req, res) => {
    const { ownerId, name, description, price } = req.body;
    db.prepare("INSERT INTO shops (owner_id, name, description, price) VALUES (?, ?, ?, ?)")
      .run(ownerId, name, description, price);
    broadcast({ type: "SHOP_CREATED" });
    res.json({ success: true });
  });

  app.post("/api/shops/buy", (req, res) => {
    const { userId, shopId } = req.body;
    const shop = db.prepare("SELECT * FROM shops WHERE id = ?").get(shopId) as any;
    if (!shop) return res.status(404).json({ error: "Shop not found" });

    const purchase = db.transaction(() => {
      const user = db.prepare("SELECT balance FROM users WHERE id = ?").get(userId) as any;
      if (!user || user.balance < shop.price) throw new Error("Insufficient funds");

      db.prepare("UPDATE users SET balance = balance - ? WHERE id = ?").run(shop.price, userId);
      db.prepare("UPDATE users SET balance = balance + ? WHERE id = ?").run(shop.price, shop.owner_id);
      
      db.prepare("INSERT INTO transactions (sender_id, receiver_id, amount, note) VALUES (?, ?, ?, ?)")
        .run(userId, shop.owner_id, shop.price, `Purchase from ${shop.name}`);
    });

    try {
      purchase();
      broadcast({ type: "PURCHASE" });
      res.json({ success: true });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
    }
  });

  // Cards
  app.get("/api/cards/:userId", (req, res) => {
    const cards = db.prepare("SELECT * FROM cards WHERE user_id = ?").all(req.params.userId);
    res.json(cards);
  });

  app.post("/api/cards", (req, res) => {
    const { userId, currency, balance } = req.body;
    const cardNumber = Math.random().toString().slice(2, 14);
    db.prepare("INSERT INTO cards (user_id, card_number, currency, balance) VALUES (?, ?, ?, ?)")
      .run(userId, cardNumber, currency, balance || 0);
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  const PORT = 3000;
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
