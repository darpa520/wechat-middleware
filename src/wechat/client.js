const EventEmitter = require('events');
const config = require('../config');

class WeChatClient extends EventEmitter {
  constructor(middleware) {
    super();
    this.middleware = middleware;
    this.protocol = config.wechat.protocol;
    this.connected = false;
  }
  
  start() {
    console.log(`🔌 启动微信客户端 (协议: ${this.protocol})`);
    
    // 根据协议类型启动不同的客户端
    switch (this.protocol) {
      case 'hook':
        this.initHookProtocol();
        break;
      case 'reverse':
        this.initReverseProtocol();
        break;
      case 'pad':
        this.initPadProtocol();
        break;
      case 'auto':
        this.autoDetectProtocol();
        break;
      default:
        console.warn(`⚠️ 未知的协议类型: ${this.protocol}`);
    }
  }
  
  autoDetectProtocol() {
    // 尝试自动检测可用的协议
    console.log('🔍 自动检测可用协议...');
    // 默认使用 hook（需要 Windows 环境）
    this.initHookProtocol();
  }
  
  initHookProtocol() {
    // Windows Hook 协议实现
    // 需要配合 Windows DLL 使用
    console.log('📌 Hook 协议需要 Windows 环境 + 微信客户端');
    
    // 这里可以集成 Windows Hook DLL
    // 实际使用时需要编译对应的 DLL 并加载
  }
  
  initReverseProtocol() {
    // 逆向协议实现
    // 通过 WebSocket 或 HTTP 与外部协议服务通信
    console.log('🔄 逆向协议模式');
    
    // 示例：连接外部协议服务
    // const WebSocket = require('ws');
    // this.ws = new WebSocket('ws://localhost:8080');
  }
  
  initPadProtocol() {
    // PAD 协议实现
    console.log('📱 PAD 协议模式');
    
    // 需要 iOS/Android 设备运行协议服务
    // 通过 TCP/WebSocket 连接
  }
  
  // 发送消息
  async sendMessage(to, content, type = 'text', extra = {}) {
    throw new Error('子类必须实现 sendMessage 方法');
  }
  
  // 发送文本消息
  async sendText(to, content, roomId = null) {
    return this.sendMessage(to, content, 'text', { roomId });
  }
  
  // 发送图片消息
  async sendImage(to, imagePath) {
    return this.sendMessage(to, imagePath, 'image');
  }
  
  // 发送文件消息
  async sendFile(to, filePath) {
    return this.sendMessage(to, filePath, 'file');
  }
  
  // 撤回消息
  async recallMessage(messageId, chatId) {
    throw new Error('子类必须实现 recallMessage 方法');
  }
  
  // 获取联系人列表
  async getContacts() {
    return [];
  }
  
  // 获取群组列表
  async getRooms() {
    return [];
  }
  
  // 获取群成员
  async getRoomMembers(roomId) {
    return [];
  }
  
  // 处理收到的消息
  handleMessage(message) {
    // 保存到数据库
    this.middleware.chatHistory.saveMessage(message);
    
    // 广播到 WebSocket 订阅者
    this.middleware.broadcastMessage(message.chatType, message.chatId, message);
    
    // 触发事件
    this.emit('message', message);
    
    // 检查是否需要 AI 自动回复
    this.checkAutoReply(message);
  }
  
  // 检查是否触发自动回复
  checkAutoReply(message) {
    if (!config.ai.autoReply || message.direction !== 'in') return;
    
    // 检查触发词
    const triggerWords = config.ai.triggerWords || [];
    const hasTrigger = triggerWords.some(word => 
      message.content?.includes(word)
    );
    
    if (hasTrigger) {
      // 触发 AI 回复
      setTimeout(() => {
        this.middleware.aiProvider.chat({
          body: {
            messages: [
              { role: 'system', content: '你是一个微信助手，请用简洁友好的方式回复' },
              { role: 'user', content: message.content }
            ]
          }
        }, {
          json: (data) => {
            this.sendText(message.chatId, data.data.content, message.chatType === 'room' ? message.chatId : null);
          },
          status: () => {},
          statusCode: () => {}
        });
      }, config.ai.replyDelay || 1000);
    }
  }
  
  stop() {
    this.connected = false;
    console.log('👋 微信客户端已停止');
  }
}

module.exports = WeChatClient;
