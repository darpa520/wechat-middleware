# -*- coding: utf-8 -*-
"""
Power Automate / Python RPA 对接微信中间件示例
"""

import requests
import json
from datetime import datetime

WECHAT_API_BASE = "http://localhost:3000"


def send_message(to: str, content: str, msg_type: str = "text", room_id: str = None):
    """
    发送微信消息
    
    Args:
        to: 接收者 wxid (文件助手: filehelper)
        content: 消息内容
        msg_type: 消息类型 (text/image/file)
        room_id: 群聊ID (群聊时必填)
    """
    url = f"{WECHAT_API_BASE}/api/message/send"
    payload = {
        "to": to,
        "content": content,
        "type": msg_type
    }
    if room_id:
        payload["roomId"] = room_id
    
    response = requests.post(url, json=payload)
    return response.json()


def get_chat_history(wxid: str, limit: int = 50, before: int = None):
    """
    获取聊天记录
    
    Args:
        wxid: 联系人或群聊 ID
        limit: 返回消息数量
        before: 时间戳，获取此时间之前的消息
    """
    url = f"{WECHAT_API_BASE}/api/chat/history"
    params = {"wxid": wxid, "limit": limit}
    if before:
        params["before"] = before
    
    response = requests.get(url, params=params)
    return response.json()


def get_contact_list():
    """获取联系人列表"""
    url = f"{WECHAT_API_BASE}/api/contacts"
    response = requests.get(url)
    return response.json()


def ai_chat(messages: list, provider: str = "openai", model: str = None):
    """
    AI 对话
    
    Args:
        messages: 消息历史 [{role: 'user'|'assistant', content: 'xxx'}]
        provider: AI 提供商 (openai/claude)
        model: 模型名称
    """
    url = f"{WECHAT_API_BASE}/api/ai/chat"
    payload = {
        "messages": messages,
        "provider": provider
    }
    if model:
        payload["model"] = model
    
    response = requests.post(url, json=payload)
    return response.json()


def analyze_with_ai(content: str):
    """使用 AI 分析内容"""
    url = f"{WECHAT_API_BASE}/api/ai/analyze"
    payload = {"content": content}
    response = requests.post(url, json=payload)
    return response.json()


# =================== 使用示例 ===================

if __name__ == "__main__":
    # 1. 发送消息给文件助手
    result = send_message(
        to="filehelper",
        content=f"测试消息 - {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}"
    )
    print("发送结果:", json.dumps(result, ensure_ascii=False, indent=2))
    
    # 2. 获取聊天记录
    history = get_chat_history(wxid="filehelper", limit=10)
    print("\n聊天记录:", json.dumps(history, ensure_ascii=False, indent=2))
    
    # 3. AI 对话
    chat_result = ai_chat([
        {"role": "system", "content": "你是一个助手"},
        {"role": "user", "content": "你好，请介绍一下自己"}
    ])
    print("\nAI 回复:", json.dumps(chat_result, ensure_ascii=False, indent=2))
    
    # 4. AI 分析
    analysis = analyze_with_ai("这是一段需要分析的文本内容...")
    print("\n分析结果:", json.dumps(analysis, ensure_ascii=False, indent=2))
