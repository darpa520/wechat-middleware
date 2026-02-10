const axios = require('axios');
const config = require('../config');

class AIProvider {
  constructor() {
    this.providers = config.ai.providers;
    this.defaultProvider = config.ai.defaultProvider;
  }
  
  async chat(req, res) {
    try {
      const { messages, model, provider, stream } = req.body;
      
      if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ 
          success: false, 
          error: '缺少 messages 参数' 
        });
      }
      
      const selectedProvider = provider || this.defaultProvider;
      const providerConfig = this.providers[selectedProvider];
      
      if (!providerConfig) {
        return res.status(400).json({ 
          success: false, 
          error: `不支持的 provider: ${selectedProvider}` 
        });
      }
      
      const apiKey = this.resolveEnv(providerConfig.apiKey);
      if (!apiKey) {
        return res.status(401).json({ 
          success: false, 
          error: `${selectedProvider} API Key 未配置` 
        });
      }
      
      // 构建请求
      const baseUrl = this.resolveEnv(providerConfig.baseUrl);
      const selectedModel = model || providerConfig.model;
      
      if (selectedProvider === 'openai') {
        await this.callOpenAI(res, baseUrl, apiKey, selectedModel, messages, stream);
      } else if (selectedProvider === 'claude') {
        await this.callClaude(res, baseUrl, apiKey, selectedModel, messages, stream);
      } else {
        res.status(400).json({ 
          success: false, 
          error: `Provider ${selectedProvider} 暂不支持` 
        });
      }
    } catch (e) {
      console.error('AI Chat Error:', e);
      res.status(500).json({ 
        success: false, 
        error: e.message 
      });
    }
  }
  
  async callOpenAI(res, baseUrl, apiKey, model, messages, stream) {
    const response = await axios.post(
      `${baseUrl}/chat/completions`,
      {
        model,
        messages,
        stream: stream !== false
      },
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        responseType: stream ? 'stream' : 'json'
      }
    );
    
    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      
      response.data.on('data', (chunk) => {
        const lines = chunk.toString().split('\n').filter(line => line.trim());
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data !== '[DONE]') {
              try {
                const parsed = JSON.parse(data);
                const content = parsed.choices?.[0]?.delta?.content;
                if (content) {
                  res.write(`data: ${JSON.stringify({ content })}\n\n`);
                }
              } catch (e) {}
            }
          }
        }
      });
      
      response.data.on('end', () => {
        res.write('data: [DONE]\n\n');
        res.end();
      });
    } else {
      const result = response.data.choices[0].message.content;
      res.json({ 
        success: true, 
        data: {
          content: result,
          usage: response.data.usage
        }
      });
    }
  }
  
  async callClaude(res, baseUrl, apiKey, model, messages, stream) {
    const response = await axios.post(
      `${baseUrl}/v1/messages`,
      {
        model,
        messages: messages.map(m => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: m.content
        })),
        stream: stream !== false,
        max_tokens: 4096
      },
      {
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json'
        },
        responseType: stream ? 'stream' : 'json'
      }
    );
    
    if (stream) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      
      response.data.on('data', (chunk) => {
        const lines = chunk.toString().split('\n').filter(line => line.trim());
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            if (data !== '[DONE]') {
              try {
                const parsed = JSON.parse(data);
                const content = parsed.delta?.text || parsed.completion;
                if (content) {
                  res.write(`data: ${JSON.stringify({ content })}\n\n`);
                }
              } catch (e) {}
            }
          }
        }
      });
      
      response.data.on('end', () => {
        res.write('data: [DONE]\n\n');
        res.end();
      });
    } else {
      const result = response.data.content[0].text;
      res.json({ 
        success: true, 
        data: {
          content: result,
          usage: response.data.usage
        }
      });
    }
  }
  
  async analyze(req, res) {
    try {
      const { content, type } = req.body;
      
      if (!content) {
        return res.status(400).json({ 
          success: false, 
          error: '缺少 content 参数' 
        });
      }
      
      // 分析消息内容
      const prompt = `分析以下微信消息内容，提取关键信息:\n\n${content}`;
      
      const response = await axios.post(
        `${this.providers[this.defaultProvider].baseUrl}/chat/completions`,
        {
          model: this.providers[this.defaultProvider].model,
          messages: [{ role: 'user', content: prompt }]
        },
        {
          headers: {
            'Authorization': `Bearer ${this.resolveEnv(this.providers[this.defaultProvider].apiKey)}`,
            'Content-Type': 'application/json'
          }
        }
      );
      
      res.json({
        success: true,
        data: {
          analysis: response.data.choices[0].message.content,
          original: content
        }
      });
    } catch (e) {
      res.status(500).json({ 
        success: false, 
        error: e.message 
      });
    }
  }
  
  resolveEnv(value) {
    if (typeof value === 'string' && value.startsWith('${') && value.endsWith('}')) {
      return process.env[value.slice(2, -1)] || '';
    }
    return value;
  }
}

module.exports = AIProvider;
