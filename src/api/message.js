class MessageHandler {
  constructor(middleware) {
    this.middleware = middleware;
  }
  
  async send(req, res) {
    try {
      const { to, content, type, roomId, extra } = req.body;
      
      if (!to) {
        return res.status(400).json({ 
          success: false, 
          error: '缺少 to 参数（接收者 wxid）' 
        });
      }
      
      if (!content && type !== 'image' && type !== 'file') {
        return res.status(400).json({ 
          success: false, 
          error: '缺少 content 参数' 
        });
      }
      
      const messageType = type || 'text';
      
      let result;
      switch (messageType) {
        case 'text':
          result = await this.middleware.wechat.sendText(to, content, roomId);
          break;
        case 'image':
          result = await this.middleware.wechat.sendImage(to, content);
          break;
        case 'file':
          result = await this.middleware.wechat.sendFile(to, content);
          break;
        default:
          return res.status(400).json({ 
            success: false, 
            error: `不支持的消息类型: ${messageType}` 
          });
      }
      
      res.json({ 
        success: true, 
        data: result,
        message: '消息已发送'
      });
    } catch (e) {
      console.error('发送消息失败:', e);
      res.status(500).json({ 
        success: false, 
        error: e.message 
      });
    }
  }
  
  async recall(req, res) {
    try {
      const { messageId, chatId } = req.query;
      
      if (!messageId || !chatId) {
        return res.status(400).json({ 
          success: false, 
          error: '缺少 messageId 或 chatId 参数' 
        });
      }
      
      await this.middleware.wechat.recallMessage(messageId, chatId);
      
      res.json({ 
        success: true, 
        message: '消息已撤回' 
      });
    } catch (e) {
      res.status(500).json({ 
        success: false, 
        error: e.message 
      });
    }
  }
}

module.exports = MessageHandler;
