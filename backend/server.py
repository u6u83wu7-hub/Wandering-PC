"""Run from project root: uvicorn backend.server:app --reload"""
from __future__ import annotations
import os
from pathlib import Path
from typing import List
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parents[1]
load_dotenv(ROOT / '.env')
app = FastAPI(title='Wandering AI Gateway')

class Place(BaseModel):
    name: str = Field(max_length=120)
    note: str = Field(default='', max_length=1200)

class JournalInput(BaseModel):
    date: str = Field(max_length=60)
    places: List[Place] = Field(min_length=1, max_length=30)

@app.get('/api/status')
def status():
    return {'ai_enabled': bool(os.getenv('OPENAI_API_KEY')), 'mode': 'ai' if os.getenv('OPENAI_API_KEY') else 'demo'}

@app.post('/api/journal')
def generate_journal(data: JournalInput):
    if not os.getenv('OPENAI_API_KEY'):
        return {'mode':'demo', 'title':'走錯路，才遇見對的風景', 'story':''}
    try:
        from openai import OpenAI
        client = OpenAI(api_key=os.environ['OPENAI_API_KEY'], timeout=25, max_retries=1)
        lines = '\n'.join(f'- {p.name}: {p.note or "沒有額外心得"}' for p in data.places)
        response = client.responses.create(
            model=os.getenv('OPENAI_MODEL', 'gpt-5-mini'),
            instructions=('你是繁體中文城市旅行遊記編輯。根據使用者提供的真實足跡和心得，寫一篇220到350字的優美但自然、文藝而不浮誇的完整旅程故事。'
                          '不可編造未提供的活動、交通、天氣、購買行為、餐點或人際互動。'
                          '請輸出純文字故事內容，不要加Markdown標題。'),
            input=f'旅行日期：{data.date}\n全部走訪地點與心得：\n{lines}',
            max_output_tokens=800,
        )
        story=(response.output_text or '').strip()
        if not story:
            raise ValueError('AI returned empty text')
        return {'mode':'ai','title':'走錯路，才遇見對的風景','story':story}
    except Exception as exc:
        # Avoid including tokens, upstream messages, or other secrets in API errors.
        raise HTTPException(status_code=503, detail='AI 暫時無法產生遊記，請檢查 API 額度、連線與模型設定。') from exc

app.mount('/assets', StaticFiles(directory=str(ROOT/'assets')), name='assets')
@app.get('/')
def index(): return FileResponse(ROOT/'index.html')
@app.get('/{page_name}')
def html_page(page_name: str):
    if page_name not in {'index.html','navigation.html','explore.html','footprints.html','journal.html','memories.html','avatar.html'}:
        raise HTTPException(status_code=404)
    return FileResponse(ROOT/page_name)
