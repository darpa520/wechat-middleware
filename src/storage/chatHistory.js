const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

class ChatHistory {
  constructor() {
    this.dbPath = path.resolve(__dirname, '../../data/messages.db');
    this.init();
  }
  
  init() {
    // 确保目录存在
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    
    this.db = new Database(this.dbPath);
    this.createTables();
  }
  
  createTables() {
    // 聊天会话列表
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS chats (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,  -- contact/room
        name TEXT,
        avatar TEXT,
        lastMessage TEXT,
        lastTime INTEGER,
        unreadCount INTEGER DEFAULT 0,
        createdAt INTEGER DEFAULT (strftime('%s', 'now') * 1000)
      )
    `);
    
    // 消息记录
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY,
        chatId TEXT NOT NULL,
        type TEXT NOT NULL,  -- text/image/file/audio/video/card
        senderId TEXT NOT NULL,
        senderName TEXT,
        content TEXT,
        extra TEXT,  -- JSON 扩展字段
        timestamp INTEGER DEFAULT (strftime('%s', 'now') * 1000),
        isRead INTEGER DEFAULT 0,
        direction TEXT DEFAULT 'in'  -- in/out
      )
    `);
    
    // 联系人/群成员
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS contacts (
        wxid TEXT PRIMARY KEY,
        nickname TEXT,
        remark TEXT,
        avatar TEXT,
        gender INTEGER,
        province TEXT,
        city TEXT,
        signature TEXT,
        phone TEXT,
        alias TEXT,
        updatedAt INTEGER
      )
    `);
    
    // 群组
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS rooms (
        roomId TEXT PRIMARY KEY,
        name TEXT,
        owner TEXT,
        memberCount INTEGER,
        notice TEXT,
        avatar TEXT,
        updatedAt INTEGER
      )
    `);
    
    // 群成员
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS room_members (
        roomId TEXT,
        wxid TEXT,
        nickName TEXT,
        displayName TEXT,
        joinTime INTEGER,
        PRIMARY KEY (roomId, wxid)
      )
    `);
    
    // 创建索引
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_messages_chat ON messages(chatId, timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_chats_last ON chats(lastTime DESC);
    `);
  }
  
  // 保存消息
  saveMessage(message) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO messages (id, chatId, type, senderId, senderName, content, extra, timestamp, direction)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      message.id,
      message.chatId,
      message.type,
      message.senderId,
      message.senderName,
      message.content,
      message.extra ? JSON.stringify(message.extra) : null,
      message.timestamp || Date.now(),
      message.direction || 'in'
    );
    
    // 更新会话
    this.updateChat(message.chatId, message);
  }
  
  // 更新会话信息
  updateChat(chatId, lastMessage) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO chats (id, type, lastMessage, lastTime, unreadCount)
      VALUES (?, ?, ?, ?, COALESCE((SELECT unreadCount FROM chats WHERE id = ?), 0) + 1)
    `);
    
    stmt.run(chatId, lastMessage.chatType, lastMessage.content, Date.now(), chatId);
  }
  
  // 获取聊天列表
  getChatList(req, res) {
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    
    const stmt = this.db.prepare(`
      SELECT * FROM chats ORDER BY lastTime DESC LIMIT ? OFFSET ?
    `);
    
    const chats = stmt.all(limit, offset);
    res.json({ success: true, data: chats });
  }
  
  // 获取历史消息
  getHistory(req, res) {
    const { chatId, wxid, roomId, limit, before } = req.query;
    const targetId = chatId || wxid || roomId;
    
    if (!targetId) {
      return res.status(400).json({ success: false, error: '缺少 chatId/wxid/roomId 参数' });
    }
    
    const maxLimit = Math.min(parseInt(limit) || 50, 200);
    let query = `SELECT * FROM messages WHERE chatId = ?`;
    const params = [targetId];
    
    if (before) {
      query += ` AND timestamp < ?`;
      params.push(parseInt(before));
    }
    
    query += ` ORDER BY timestamp DESC LIMIT ?`;
    params.push(maxLimit);
    
    const stmt = this.db.prepare(query);
    const messages = stmt.all(...params);
    
    res.json({ success: true, data: messages.reverse() });
  }
  
  // 获取联系人列表
  getContacts() {
    return this.db.prepare('SELECT * FROM contacts ORDER BY nickname').all();
  }
  
  // 保存联系人
  saveContact(contact) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO contacts (wxid, nickname, remark, avatar, gender, province, city, signature, phone, alias, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    stmt.run(
      contact.wxid,
      contact.nickname,
      contact.remark,
      contact.avatar,
      contact.gender,
      contact.province,
      contact.city,
      contact.signature,
      contact.phone,
      contact.alias,
      Date.now()
    );
  }
  
  // 导出聊天记录
  exportChat(chatId, format = 'json') {
    const messages = this.db.prepare(`
      SELECT * FROM messages WHERE chatId = ? ORDER BY timestamp ASC
    `).all(chatId);
    
    if (format === 'json') {
      return JSON.stringify(messages, null, 2);
    }
    
    // 其他格式可以扩展
    return messages;
  }
}

module.exports = ChatHistory;
