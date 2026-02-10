# WeChat Middleware

一个通用的微信消息中间件，支持 RPA 和 AI 接入，实现消息收发和聊天记录同步。

## 特性

- 📱 **多协议支持** - 兼容个人微信 4.0+ 多种接入方式
- 🔄 **消息桥接** - HTTP/WebSocket API 对接 RPA 和 AI
- 💾 **聊天记录** - 本地存储 + 云端同步
- 🤖 **AI Ready** - 原生支持对接 OpenAI Claude 等大模型
- 🔐 **安全加密** - 消息加密传输和存储

## 架构

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────┐
│  微信客户端  │────▶│  WeChat Middleware │────▶│  RPA / AI   │
│ (PC/Mobile) │     │    (本项目)        │     │  接入层      │
└─────────────┘     └──────────────────┘     └─────────────┘
                          │
                    ┌─────▼─────┐
                    │  存储层    │
                    │ SQLite    │
                    └───────────┘
```

## 快速开始

### 安装

```bash
git clone https://github.com/yourusername/wechat-middleware.git
cd wechat-middleware
npm install
```

### 配置

```bash
cp config.example.json config.json
# 编辑 config.json 设置参数
```

### 启动

```bash
npm start
```

## API 接口

### 发送消息

```bash
POST /api/message/send
{
  "type": "text|image|file",
  "to": "wxid_xxx",
  "content": "Hello",
  "roomId": "room_xxx"  // 群聊时必填
}
```

### 接收消息 (WebSocket)

```javascript
const ws = new WebSocket('ws://localhost:3000/ws');
ws.onmessage = (event) => {
  console.log('收到消息:', event.data);
};
```

### 获取聊天记录

```bash
GET /api/chat/history?wxid=xxx&limit=50
```

## 对接 RPA

### 示例：对接 UiPath

```csharp
// 使用 HTTP Activity 调用 API
POST http://localhost:3000/api/message/send
{
  "to": "filehelper",
  "content": "测试消息"
}
```

### 示例：对接 Power Automate

- 使用 HTTP Request 触发器
- 返回消息通过 Webhook 回传

## 对接 AI

```javascript
// OpenAI/Claude 对接示例
const response = await fetch('http://localhost:3000/api/ai/chat', {
  method: 'POST',
  body: JSON.stringify({
    messages: [...],
    model: 'claude-3-5-sonnet'
  })
});
```

## 支持的微信版本

| 接入方式 | 稳定性 | 系统 | 备注 |
|---------|-------|------|------|
| Windows Hook | ⭐⭐⭐ | Windows | PC微信4.0+ |
| 逆向协议 | ⭐⭐ | 多平台 | 需额外配置 |
| PAD协议 | ⭐⭐⭐ | iOS/Android | 需设备 |

## 配置项说明

```json
{
  "server": {
    "port": 3000,
    "wsPort": 3001
  },
  "storage": {
    "type": "sqlite",  // sqlite/mysql
    "path": "./data.db"
  },
  "wechat": {
    "protocol": "hook",  // hook/reverse/pad
    "autoReply": false
  },
  "ai": {
    "enabled": true,
    "providers": ["openai", "claude"]
  }
}
```

## 项目结构

```
wechat-middleware/
├── src/
│   ├── server.js        # HTTP 服务
│   ├── websocket.js     # WebSocket 服务
│   ├── wechat/          # 微信接入层
│   │   ├── hook.js      # Hook 协议
│   │   └── protocol.js  # 协议封装
│   ├── storage/         # 存储层
│   │   └── sqlite.js
│   └── ai/              # AI 对接
│       └── provider.js
├── config/
│   └── default.json
├── data/                # 数据库和文件
├── tests/
├── package.json
└── README.md
```

## 贡献

欢迎提交 Issue 和 PR！

## License

MIT License

## 交流

- GitHub Issues
- 飞书群：xxx
