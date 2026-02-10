const express = require('express');
const { WebSocketServer } = require('ws');
const http = require('http');
const path = require('path');
const fs = require('fs');

// 加载配置
const config = require('./config');

// 导入模块
const WeChatClient = require('./wechat/client');
const MessageHandler = require('./api/message');
const ChatHistory = require('./storage/chatHistory');
const AIProvider = require('./ai/provider');

class WeChatMiddleware {
  constructor() {
    this.app = express();
    this.server = http.createServer(this.app);
    this.wss = new WebSocketServer({ server: this.server });
    
    this.chatHistory = new ChatHistory();
    this.aiProvider = new AIProvider();
    this.wechat = new WeChatClient(this);
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupWebSocket();
  }
  
  setupMiddleware() {
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));
    
    // 静态文件
    this.app.use('/files', express.static(path.join(__dirname, '../data/files')));
  }
  
  setupRoutes() {
    // 健康检查
    this.app.get('/health', (req, res) => {
      res.json({ status: 'ok', timestamp: new Date().toISOString() });
    });
    
    // 消息相关
    const messageApi = new MessageHandler(this);
    this.app.post('/api/message/send', (req, res) => messageApi.send(req, res));
    this.app.get('/api/message/recall', (req, res) => messageApi.recall(req, res));
    
    // 聊天记录
    this.app.get('/api/chat/history', (req, res) => this.chatHistory.getHistory(req, res));
    this.app.get('/api/chat/list', (req, res) => this.chatHistory.getChatList(req, res));
    
    // AI 对接
    this.app.post('/api/ai/chat', (req, res) => this.aiProvider.chat(req, res));
    this.app.post('/api/ai/analyze', (req, res) => this.aiProvider.analyze(req, res));
    
    // 联系人
    this.app.get('/api/contacts', (req, res) => this.wechat.getContacts(req, res));
    this.app.get('/api/contacts/:wxid', (req, res) => this.wechat.getContactDetail(req, res));
    
    // 群组
    this.app.get('/api/rooms', (req, res) => this.wechat.getRooms(req, res));
    this.app.get('/api/rooms/:roomId/members', (req, res) => this.wechat.getRoomMembers(req, res));
  }
  
  setupWebSocket() {
    this.wss.on('connection', (ws) => {
      console.log('🔌 新 WebSocket 连接');
      
      ws.on('message', (data) => {
        try {
          const msg = JSON.parse(data);
          this.handleWsMessage(ws, msg);
        } catch (e) {
          console.error('WebSocket 消息解析错误:', e);
        }
      });
      
      ws.on('close', () => {
        console.log('🔌 WebSocket 断开');
      });
      
      // 发送连接成功消息
      ws.send(JSON.stringify({ type: 'connected', timestamp: Date.now() }));
    });
  }
  
  handleWsMessage(ws, msg) {
    switch (msg.type) {
      case 'subscribe':
        // 订阅特定聊天
        if (msg.chatType === 'contact') {
          this.contactSubscribers.set(msg.wxid, ws);
        } else if (msg.chatType === 'room') {
          this.roomSubscribers.set(msg.roomId, ws);
        }
        break;
        
      case 'unsubscribe':
        // 取消订阅
        this.contactSubscribers.delete(msg.wxid);
        this.roomSubscribers.delete(msg.roomId);
        break;
    }
  }
  
  // 广播消息到订阅者
  broadcastMessage(chatType, targetId, message) {
    const subscribers = chatType === 'room' 
      ? this.roomSubscribers 
      : this.contactSubscribers;
    
    const ws = subscribers.get(targetId);
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify({ type: 'message', data: message }));
    }
  }
  
  start() {
    const port = config.server.port || 3000;
    this.server.listen(port, () => {
      console.log(`
╔════════════════════════════════════════════════╗
║       🚀 WeChat Middleware 已启动              ║
╠════════════════════════════════════════════════╣
║  HTTP:  http://localhost:${port}                   ║
║  WS:    ws://localhost:${port}/ws                 ║
║  Health: http://localhost:${port}/health          ║
╚════════════════════════════════════════════════╝
      `);
    });
    
    // 启动微信客户端
    this.wechat.start();
  }
}

// 启动服务
const middleware = new WeChatMiddleware();
middleware.start();

// 优雅退出
process.on('SIGINT', () => {
  console.log('\n👋 正在关闭服务...');
  process.exit(0);
});
