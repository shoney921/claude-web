# Claude Code 웹 대시보드 PRD

## Product Requirements Document
**버전**: 1.0
**작성일**: 2026-02-04
**프로젝트명**: Claude Code Web Dashboard (CCWD)

---

## 1. 개요

### 1.1 배경
Claude Code Max 구독자들은 월 $100~$200의 비용을 지불하면서도 사용량을 최대한 활용하지 못하는 경우가 많습니다. 로컬 터미널에서만 사용하다 보니 진행 상황 모니터링, 세션 관리, 연속적인 작업 수행에 한계가 있습니다.

### 1.2 목표
- Claude Code를 웹 인터페이스로 제어하고 모니터링
- 사용량을 실시간으로 추적하여 Max 플랜을 효율적으로 활용
- 작업 완료 후 자동으로 다음 작업을 제안/질문하여 연속성 유지
- 원격에서도 PC의 Claude Code 세션을 관리

### 1.3 대상 사용자
- Claude Code Max 구독자 (개인 개발자)
- 지속적으로 프로젝트를 발전시키고 싶은 1인 개발자

---

## 2. Claude Code Max 정책 및 제약사항

### 2.1 사용량 제한 구조

| 플랜 | 월 비용 | 주간 Sonnet 시간 | 주간 Opus 시간 |
|------|---------|------------------|----------------|
| Max 5x | $100 | 140-280시간 | 15-35시간 |
| Max 20x | $200 | 240-480시간 | 40-80시간 |

### 2.2 사용량 제한 메커니즘
1. **5시간 롤링 윈도우**: 버스트 활동 제어
2. **7일 주간 상한선**: 총 활성 컴퓨팅 시간 제한
3. **크로스 플랫폼 공유**: 웹, API, Claude Code 모두 동일 한도 사용

### 2.3 사용량 확인 방법
- `claude /status` 명령어로 남은 할당량 확인
- warning messages 모니터링
- JSON 출력의 `total_cost_usd` 필드 추적

### 2.4 Fair Use 정책 준수 사항
- 계정 공유 금지
- Claude 액세스 재판매 금지
- 무제한 자동화 스크립트 지양 (24시간 연속 실행 등)
- 합리적인 사용 패턴 유지

---

## 3. 기술 스택

### 3.1 프론트엔드
- **Framework**: React 18+ (TypeScript)
- **상태관리**: Zustand 또는 React Query
- **UI 라이브러리**: Tailwind CSS + shadcn/ui
- **실시간 통신**: WebSocket (Socket.io-client)
- **터미널 UI**: xterm.js (Claude Code 출력 표시용)

### 3.2 백엔드
- **Framework**: FastAPI (Python 3.11+)
- **비동기 처리**: asyncio + subprocess
- **WebSocket**: fastapi-websocket
- **데이터베이스**: SQLite (로컬 단일 사용자) 또는 PostgreSQL
- **ORM**: SQLAlchemy 2.0

### 3.3 Claude Code 연동
- **실행 방식**: `claude -p` (headless/print mode)
- **출력 형식**: `--output-format stream-json`
- **세션 관리**: `--resume {session_id}`

### 3.4 보조 AI (선택)
- **OpenAI GPT-4**: 작업 요약, 다음 작업 제안에 활용
- 주요 작업은 Claude Code가 수행, 메타 분석은 OpenAI 담당

### 3.5 인프라 및 배포
- **컨테이너**: Docker + Docker Compose
- **리버스 프록시**: Nginx (SSL 터미네이션, WebSocket 프록시)
- **CDN/보안**: Cloudflare (DDoS 방어, SSL, 캐싱)
- **데이터베이스**: PostgreSQL (Docker 컨테이너)

---

## 4. 인프라 아키텍처

### 4.1 전체 구성도

```
┌─────────────────────────────────────────────────────────────────┐
│                        Internet                                  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     Cloudflare                                   │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐             │
│  │ DDoS 방어   │  │ SSL/TLS    │  │ 캐싱        │             │
│  └─────────────┘  └─────────────┘  └─────────────┘             │
│                     (Proxy Mode)                                 │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼ (Origin: your-server:443)
┌─────────────────────────────────────────────────────────────────┐
│                     Your Server (Docker Host)                    │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                    Docker Network                          │  │
│  │                                                            │  │
│  │  ┌─────────────┐    ┌─────────────┐    ┌─────────────┐   │  │
│  │  │   Nginx     │───▶│  Frontend   │    │  PostgreSQL │   │  │
│  │  │  (443/80)   │    │  (React)    │    │   (5432)    │   │  │
│  │  │             │    │   :3000     │    └─────────────┘   │  │
│  │  │             │    └─────────────┘           ▲          │  │
│  │  │             │                              │          │  │
│  │  │             │    ┌─────────────┐           │          │  │
│  │  │             │───▶│  Backend    │───────────┘          │  │
│  │  │             │    │  (FastAPI)  │                      │  │
│  │  │             │    │   :8000     │                      │  │
│  │  └─────────────┘    └──────┬──────┘                      │  │
│  │                            │                              │  │
│  │                            ▼                              │  │
│  │                   ┌─────────────┐                        │  │
│  │                   │ Claude Code │                        │  │
│  │                   │   (Host)    │                        │  │
│  │                   └─────────────┘                        │  │
│  └───────────────────────────────────────────────────────────┘  │
│                                                                  │
│  Host Volumes:                                                   │
│  - /home/user/.claude (Claude Code 설정)                        │
│  - /home/user/projects (프로젝트 디렉토리)                       │
│  - ./data/postgres (DB 데이터)                                   │
└─────────────────────────────────────────────────────────────────┘
```

### 4.2 Docker 구성

#### 4.2.1 디렉토리 구조
```
claude-code-dashboard/
├── docker-compose.yml
├── docker-compose.prod.yml
├── .env
├── .env.example
│
├── frontend/
│   ├── Dockerfile
│   ├── Dockerfile.prod
│   ├── nginx.conf          # Frontend Nginx (React 서빙용)
│   ├── package.json
│   └── src/
│
├── backend/
│   ├── Dockerfile
│   ├── Dockerfile.prod
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py
│   │   ├── api/
│   │   ├── core/
│   │   ├── models/
│   │   └── services/
│   └── alembic/
│
├── nginx/
│   ├── nginx.conf
│   ├── conf.d/
│   │   └── default.conf
│   └── ssl/                # Cloudflare Origin 인증서
│       ├── cert.pem
│       └── key.pem
│
└── data/
    └── postgres/
```

#### 4.2.2 docker-compose.yml (개발용)
```yaml
version: '3.8'

services:
  # PostgreSQL 데이터베이스
  postgres:
    image: postgres:16-alpine
    container_name: ccwd-postgres
    environment:
      POSTGRES_USER: ${DB_USER:-ccwd}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-ccwd_secret}
      POSTGRES_DB: ${DB_NAME:-ccwd}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - ccwd-network
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER:-ccwd}"]
      interval: 10s
      timeout: 5s
      retries: 5

  # FastAPI 백엔드
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    container_name: ccwd-backend
    environment:
      - DATABASE_URL=postgresql://${DB_USER:-ccwd}:${DB_PASSWORD:-ccwd_secret}@postgres:5432/${DB_NAME:-ccwd}
      - OPENAI_API_KEY=${OPENAI_API_KEY}
      - SECRET_KEY=${SECRET_KEY}
      - CORS_ORIGINS=${CORS_ORIGINS:-http://localhost:3000}
    volumes:
      - ./backend/app:/app/app
      - ${CLAUDE_CONFIG_PATH:-~/.claude}:/root/.claude:ro
      - ${PROJECTS_PATH:-~/projects}:/projects
    ports:
      - "8000:8000"
    depends_on:
      postgres:
        condition: service_healthy
    networks:
      - ccwd-network
    # Claude Code CLI 접근을 위해 호스트 네트워크 일부 사용
    extra_hosts:
      - "host.docker.internal:host-gateway"

  # React 프론트엔드 (개발 서버)
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    container_name: ccwd-frontend
    environment:
      - VITE_API_URL=http://localhost:8000
      - VITE_WS_URL=ws://localhost:8000
    volumes:
      - ./frontend/src:/app/src
      - ./frontend/public:/app/public
    ports:
      - "3000:3000"
    depends_on:
      - backend
    networks:
      - ccwd-network

networks:
  ccwd-network:
    driver: bridge

volumes:
  postgres_data:
```

#### 4.2.3 docker-compose.prod.yml (프로덕션용)
```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    container_name: ccwd-postgres
    restart: always
    environment:
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: ${DB_NAME}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - ccwd-network
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER}"]
      interval: 10s
      timeout: 5s
      retries: 5

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile.prod
    container_name: ccwd-backend
    restart: always
    environment:
      - DATABASE_URL=postgresql://${DB_USER}:${DB_PASSWORD}@postgres:5432/${DB_NAME}
      - OPENAI_API_KEY=${OPENAI_API_KEY}
      - SECRET_KEY=${SECRET_KEY}
      - CORS_ORIGINS=https://${DOMAIN}
      - ENVIRONMENT=production
    volumes:
      - ${CLAUDE_CONFIG_PATH}:/root/.claude:ro
      - ${PROJECTS_PATH}:/projects
    expose:
      - "8000"
    depends_on:
      postgres:
        condition: service_healthy
    networks:
      - ccwd-network
    extra_hosts:
      - "host.docker.internal:host-gateway"

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile.prod
      args:
        - VITE_API_URL=https://${DOMAIN}/api
        - VITE_WS_URL=wss://${DOMAIN}/ws
    container_name: ccwd-frontend
    restart: always
    expose:
      - "80"
    depends_on:
      - backend
    networks:
      - ccwd-network

  nginx:
    image: nginx:alpine
    container_name: ccwd-nginx
    restart: always
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./nginx/conf.d:/etc/nginx/conf.d:ro
      - ./nginx/ssl:/etc/nginx/ssl:ro
    depends_on:
      - frontend
      - backend
    networks:
      - ccwd-network

networks:
  ccwd-network:
    driver: bridge

volumes:
  postgres_data:
```

#### 4.2.4 Backend Dockerfile.prod
```dockerfile
FROM python:3.11-slim

WORKDIR /app

# 시스템 의존성 설치
RUN apt-get update && apt-get install -y \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Claude Code CLI 설치
RUN curl -fsSL https://claude.ai/install.sh | sh

# Python 의존성 설치
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 애플리케이션 복사
COPY app/ ./app/
COPY alembic/ ./alembic/
COPY alembic.ini .

# 비루트 사용자 생성
RUN useradd -m -u 1000 appuser
USER appuser

# Gunicorn으로 실행
CMD ["gunicorn", "app.main:app", \
     "-k", "uvicorn.workers.UvicornWorker", \
     "-w", "4", \
     "-b", "0.0.0.0:8000", \
     "--access-logfile", "-", \
     "--error-logfile", "-"]
```

#### 4.2.5 Frontend Dockerfile.prod
```dockerfile
# Build stage
FROM node:20-alpine AS builder

WORKDIR /app

ARG VITE_API_URL
ARG VITE_WS_URL

ENV VITE_API_URL=$VITE_API_URL
ENV VITE_WS_URL=$VITE_WS_URL

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Production stage
FROM nginx:alpine

# React 빌드 결과물 복사
COPY --from=builder /app/dist /usr/share/nginx/html

# Nginx 설정 복사
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
```

### 4.3 Nginx 설정

#### 4.3.1 메인 Nginx 설정 (nginx/nginx.conf)
```nginx
user nginx;
worker_processes auto;
error_log /var/log/nginx/error.log warn;
pid /var/run/nginx.pid;

events {
    worker_connections 1024;
    use epoll;
    multi_accept on;
}

http {
    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    # 로깅 포맷
    log_format main '$remote_addr - $remote_user [$time_local] "$request" '
                    '$status $body_bytes_sent "$http_referer" '
                    '"$http_user_agent" "$http_x_forwarded_for"';

    access_log /var/log/nginx/access.log main;

    # 성능 최적화
    sendfile on;
    tcp_nopush on;
    tcp_nodelay on;
    keepalive_timeout 65;
    types_hash_max_size 2048;

    # Gzip 압축
    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types text/plain text/css text/xml application/json application/javascript
               application/xml application/xml+rss text/javascript;

    # 업스트림 정의
    upstream backend {
        server backend:8000;
        keepalive 32;
    }

    upstream frontend {
        server frontend:80;
    }

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;
    limit_req_zone $binary_remote_addr zone=ws_limit:10m rate=5r/s;

    include /etc/nginx/conf.d/*.conf;
}
```

#### 4.3.2 사이트 설정 (nginx/conf.d/default.conf)
```nginx
# HTTP -> HTTPS 리다이렉트
server {
    listen 80;
    server_name _;

    # Cloudflare Health Check용
    location /health {
        return 200 'OK';
        add_header Content-Type text/plain;
    }

    location / {
        return 301 https://$host$request_uri;
    }
}

# HTTPS 서버
server {
    listen 443 ssl http2;
    server_name _;

    # Cloudflare Origin 인증서
    ssl_certificate /etc/nginx/ssl/cert.pem;
    ssl_certificate_key /etc/nginx/ssl/key.pem;

    # SSL 설정 (Cloudflare 호환)
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 1d;

    # Cloudflare IP 검증 (선택적)
    # real_ip_header CF-Connecting-IP;
    # set_real_ip_from 173.245.48.0/20;
    # ... (Cloudflare IP 범위)

    # 보안 헤더
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # API 엔드포인트
    location /api/ {
        limit_req zone=api_limit burst=20 nodelay;

        proxy_pass http://backend/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # 타임아웃 설정 (긴 작업 대비)
        proxy_connect_timeout 60s;
        proxy_send_timeout 300s;
        proxy_read_timeout 300s;
    }

    # WebSocket 엔드포인트
    location /ws/ {
        limit_req zone=ws_limit burst=10 nodelay;

        proxy_pass http://backend/ws/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;

        # WebSocket 타임아웃 (긴 세션 유지)
        proxy_connect_timeout 7d;
        proxy_send_timeout 7d;
        proxy_read_timeout 7d;
    }

    # 프론트엔드 (React SPA)
    location / {
        proxy_pass http://frontend;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # SPA 라우팅 지원
        try_files $uri $uri/ @frontend;
    }

    location @frontend {
        proxy_pass http://frontend;
    }

    # 헬스체크
    location /health {
        return 200 'OK';
        add_header Content-Type text/plain;
    }
}
```

### 4.4 Cloudflare 설정

#### 4.4.1 DNS 설정
```
Type    Name              Content              Proxy
A       @                 YOUR_SERVER_IP       Proxied (Orange)
A       api               YOUR_SERVER_IP       Proxied (Orange)
CNAME   www               @                    Proxied (Orange)
```

#### 4.4.2 SSL/TLS 설정
| 설정 | 값 | 설명 |
|-----|-----|-----|
| SSL Mode | Full (Strict) | Origin 인증서 사용 |
| Minimum TLS | TLS 1.2 | 보안 강화 |
| TLS 1.3 | Enabled | 성능 및 보안 |
| Always Use HTTPS | On | HTTP 자동 리다이렉트 |
| Automatic HTTPS Rewrites | On | Mixed content 방지 |

#### 4.4.3 Origin 인증서 생성
1. Cloudflare Dashboard > SSL/TLS > Origin Server
2. Create Certificate 클릭
3. RSA (2048) 선택
4. Hostnames: `yourdomain.com`, `*.yourdomain.com`
5. Validity: 15년 (권장)
6. 생성된 인증서를 `nginx/ssl/cert.pem`에 저장
7. Private Key를 `nginx/ssl/key.pem`에 저장

#### 4.4.4 보안 설정
```
# Security > Settings
Security Level: Medium
Challenge Passage: 30 minutes
Browser Integrity Check: On

# Security > WAF
Enable WAF: On (Pro 이상)

# Security > Bots
Bot Fight Mode: On

# Firewall Rules (예시)
# 한국 IP만 허용 (선택적)
Rule: (ip.geoip.country ne "KR") -> Block
```

#### 4.4.5 성능 설정
```
# Speed > Optimization
Auto Minify: JavaScript, CSS, HTML
Brotli: On
Early Hints: On
Rocket Loader: Off (SPA와 충돌 가능)

# Caching > Configuration
Browser Cache TTL: 4 hours
Caching Level: Standard

# Caching > Cache Rules
# API 캐싱 비활성화
Match: /api/*
Cache Eligibility: Bypass cache

# 정적 자산 캐싱
Match: /assets/*
Edge TTL: 1 month
Browser TTL: 1 week
```

#### 4.4.6 WebSocket 지원
```
# Network
WebSockets: On (필수!)
```

### 4.5 환경 변수 (.env.example)
```bash
# ===================
# 서버 설정
# ===================
DOMAIN=ccwd.yourdomain.com

# ===================
# 데이터베이스
# ===================
DB_USER=ccwd
DB_PASSWORD=your_secure_password_here
DB_NAME=ccwd

# ===================
# 애플리케이션
# ===================
SECRET_KEY=your_super_secret_key_at_least_32_chars
OPENAI_API_KEY=sk-...

# ===================
# Claude Code 경로 (호스트 시스템)
# ===================
CLAUDE_CONFIG_PATH=/home/youruser/.claude
PROJECTS_PATH=/home/youruser/projects

# ===================
# Cloudflare (선택적)
# ===================
CF_API_TOKEN=your_cloudflare_api_token
CF_ZONE_ID=your_zone_id
```

### 4.6 배포 스크립트

#### 4.6.1 deploy.sh
```bash
#!/bin/bash
set -e

echo "🚀 Deploying Claude Code Web Dashboard..."

# 환경 변수 로드
if [ -f .env ]; then
    export $(cat .env | grep -v '#' | xargs)
fi

# 이전 컨테이너 정리
echo "📦 Stopping existing containers..."
docker compose -f docker-compose.prod.yml down

# 이미지 빌드
echo "🔨 Building images..."
docker compose -f docker-compose.prod.yml build --no-cache

# 데이터베이스 마이그레이션
echo "🗄️ Running database migrations..."
docker compose -f docker-compose.prod.yml run --rm backend alembic upgrade head

# 서비스 시작
echo "▶️ Starting services..."
docker compose -f docker-compose.prod.yml up -d

# 헬스체크
echo "🏥 Checking health..."
sleep 10
curl -f http://localhost/health || echo "Health check failed"

echo "✅ Deployment complete!"
echo "🌐 Access at: https://${DOMAIN}"
```

#### 4.6.2 backup.sh
```bash
#!/bin/bash
set -e

BACKUP_DIR="/backups/ccwd"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p $BACKUP_DIR

# 데이터베이스 백업
echo "📦 Backing up database..."
docker compose -f docker-compose.prod.yml exec -T postgres \
    pg_dump -U $DB_USER $DB_NAME | gzip > "$BACKUP_DIR/db_$DATE.sql.gz"

# 30일 이상 된 백업 삭제
find $BACKUP_DIR -name "*.sql.gz" -mtime +30 -delete

echo "✅ Backup complete: $BACKUP_DIR/db_$DATE.sql.gz"
```

---

## 5. 핵심 기능

### 4.1 세션 관리

#### 4.1.1 세션 생성
```
POST /api/sessions
{
  "project_path": "/path/to/project",
  "model": "opus" | "sonnet",
  "allowed_tools": ["Bash", "Read", "Edit", "Write"],
  "system_prompt_append": "optional custom instructions"
}
```

#### 4.1.2 세션 목록 및 상태
- 활성 세션 목록
- 각 세션의 상태 (running, waiting, completed, error)
- 세션별 사용량 (cost, tokens, duration)

#### 4.1.3 세션 이력
- 과거 세션 히스토리
- 세션 재개 (`--resume` 활용)
- 대화 내용 검색

### 4.2 실시간 모니터링

#### 4.2.1 스트리밍 출력
```python
# Backend: stream-json 파싱
async def stream_claude_output(session_id: str):
    process = await asyncio.create_subprocess_exec(
        "claude", "-p", prompt,
        "--output-format", "stream-json",
        "--verbose",
        stdout=asyncio.subprocess.PIPE
    )
    async for line in process.stdout:
        event = json.loads(line)
        await websocket.send_json(event)
```

#### 4.2.2 표시 정보
- Claude의 thinking/reasoning 과정
- 도구 사용 현황 (Read, Edit, Bash 등)
- 파일 변경 사항 (diff view)
- 실시간 토큰 사용량

### 4.3 사용량 대시보드

#### 4.3.1 사용량 추적
```python
class UsageTracker:
    # 5시간 롤링 윈도우
    rolling_window_hours: float = 0
    rolling_window_limit: float = 5.0

    # 주간 상한
    weekly_opus_hours: float = 0
    weekly_sonnet_hours: float = 0
    weekly_reset_date: datetime

    # 비용 추적
    total_cost_usd: float = 0
```

#### 4.3.2 시각화
- 주간 사용량 그래프 (Opus vs Sonnet)
- 5시간 롤링 윈도우 게이지
- 일별 사용 패턴 히트맵
- 예상 월말 사용량 예측

#### 4.3.3 알림 시스템
- 사용량 70%, 90% 도달 시 알림
- 롤링 윈도우 한계 접근 시 경고
- 주간 리셋 알림 (최적 사용 타이밍)

### 4.4 작업 큐 시스템

#### 4.4.1 작업 정의
```python
class Task(BaseModel):
    id: str
    title: str
    description: str
    priority: int  # 1-5
    status: Literal["pending", "running", "completed", "failed", "review"]
    prompt: str
    project_path: str
    dependencies: list[str]  # 선행 작업 ID
    created_at: datetime
    completed_at: datetime | None
    result_summary: str | None
```

#### 4.4.2 자동 다음 작업 제안
작업 완료 후 OpenAI를 활용하여:
1. 완료된 작업 결과 분석
2. 프로젝트 컨텍스트 기반 다음 작업 제안
3. 사용자에게 선택지 제공 (3-5개)
4. 사용자 승인 후 자동 실행

```python
async def suggest_next_tasks(completed_task: Task) -> list[TaskSuggestion]:
    # OpenAI로 작업 결과 분석
    analysis = await openai_client.chat.completions.create(
        model="gpt-4",
        messages=[
            {"role": "system", "content": "프로젝트 분석 및 다음 작업 제안"},
            {"role": "user", "content": f"""
                완료된 작업: {completed_task.title}
                결과: {completed_task.result_summary}
                프로젝트 경로: {completed_task.project_path}

                다음에 수행할 작업 3-5개를 제안해주세요.
            """}
        ]
    )
    return parse_suggestions(analysis)
```

### 4.5 프로젝트 관리

#### 4.5.1 프로젝트 등록
- 로컬 프로젝트 경로 등록
- 프로젝트별 설정 (기본 모델, 허용 도구 등)
- CLAUDE.md 자동 생성/관리

#### 4.5.2 프로젝트 컨텍스트
- 프로젝트 구조 캐싱
- 최근 변경 사항 추적
- 이슈/TODO 목록 관리

### 4.6 웹 터미널 인터페이스

#### 4.6.1 터미널 뷰
- xterm.js 기반 터미널 에뮬레이션
- Claude Code 출력 실시간 표시
- ANSI 색상 지원

#### 4.6.2 입력 인터페이스
- 프롬프트 입력창
- 자주 쓰는 프롬프트 템플릿
- 파일 드래그앤드롭 (컨텍스트 추가)

---

## 5. 화면 구성

### 5.1 메인 대시보드
```
+------------------------------------------------------------------+
|  [Logo] Claude Code Dashboard           [사용량: 45%] [설정] [?] |
+------------------------------------------------------------------+
|                                                                   |
|  +------------------+  +--------------------------------------+  |
|  | 프로젝트 목록     |  | 현재 세션                            |  |
|  |                  |  |                                      |  |
|  | > my-project     |  | [터미널 출력 영역]                    |  |
|  |   another-proj   |  |                                      |  |
|  |                  |  | $ Analyzing codebase...              |  |
|  +------------------+  | $ Reading src/main.py                |  |
|                        | $ Found 3 issues...                  |  |
|  +------------------+  |                                      |  |
|  | 작업 큐           |  +--------------------------------------+  |
|  |                  |                                          |
|  | ● 버그 수정 (진행) |  +--------------------------------------+  |
|  | ○ 테스트 추가     |  | 프롬프트 입력                         |  |
|  | ○ 리팩토링       |  | [                                   ] |  |
|  +------------------+  | [템플릿 ▼] [모델: Sonnet ▼] [실행 ▶]   |  |
|                        +--------------------------------------+  |
+------------------------------------------------------------------+
```

### 5.2 사용량 모니터링 페이지
```
+------------------------------------------------------------------+
|  사용량 대시보드                                    [이번 주] [▼] |
+------------------------------------------------------------------+
|                                                                   |
|  +-------------------------+  +-------------------------+        |
|  | 5시간 롤링 윈도우        |  | 주간 Opus 사용량         |        |
|  |  [====      ] 2.3/5h   |  |  [======    ] 12/35h    |        |
|  +-------------------------+  +-------------------------+        |
|                                                                   |
|  +-------------------------+  +-------------------------+        |
|  | 주간 Sonnet 사용량       |  | 이번 주 비용              |        |
|  |  [===       ] 45/280h  |  |  $23.45                 |        |
|  +-------------------------+  +-------------------------+        |
|                                                                   |
|  +------------------------------------------------------+        |
|  | 일별 사용량 그래프                                     |        |
|  |     ▄                                                |        |
|  |   ▄ █ ▄                                              |        |
|  | ▄ █ █ █ ▄ ▄                                          |        |
|  | 월 화 수 목 금 토 일                                   |        |
|  +------------------------------------------------------+        |
|                                                                   |
+------------------------------------------------------------------+
```

### 5.3 작업 완료 후 제안 화면
```
+------------------------------------------------------------------+
|  ✓ 작업 완료: "버그 수정 - 로그인 실패 처리"                       |
+------------------------------------------------------------------+
|                                                                   |
|  결과 요약:                                                       |
|  - auth.py의 예외 처리 로직 수정                                   |
|  - 테스트 케이스 3개 추가                                          |
|  - 모든 테스트 통과                                                |
|                                                                   |
|  +------------------------------------------------------+        |
|  | 다음 작업 제안                                         |        |
|  |                                                      |        |
|  | [1] 로그아웃 기능 구현                        [선택]   |        |
|  |     로그인 완료 후 자연스러운 다음 단계                 |        |
|  |                                                      |        |
|  | [2] 비밀번호 재설정 기능 추가                 [선택]   |        |
|  |     인증 시스템 완성을 위해 필요                       |        |
|  |                                                      |        |
|  | [3] 로그인 UI 개선                           [선택]   |        |
|  |     에러 메시지 표시 방식 개선                         |        |
|  |                                                      |        |
|  | [직접 입력...]                                       |        |
|  +------------------------------------------------------+        |
|                                                                   |
|  [대기] [자동 실행 (1번 선택)]                                     |
|                                                                   |
+------------------------------------------------------------------+
```

---

## 6. API 설계

### 6.1 세션 API
```
POST   /api/sessions              # 새 세션 생성
GET    /api/sessions              # 세션 목록
GET    /api/sessions/{id}         # 세션 상세
POST   /api/sessions/{id}/prompt  # 프롬프트 전송
POST   /api/sessions/{id}/stop    # 세션 중지
DELETE /api/sessions/{id}         # 세션 삭제
```

### 6.2 작업 API
```
POST   /api/tasks                 # 작업 생성
GET    /api/tasks                 # 작업 목록
GET    /api/tasks/{id}            # 작업 상세
PATCH  /api/tasks/{id}            # 작업 수정
DELETE /api/tasks/{id}            # 작업 삭제
POST   /api/tasks/{id}/run        # 작업 실행
GET    /api/tasks/{id}/suggestions # 다음 작업 제안
```

### 6.3 사용량 API
```
GET    /api/usage                 # 현재 사용량
GET    /api/usage/history         # 사용량 히스토리
GET    /api/usage/stats           # 통계
```

### 6.4 프로젝트 API
```
POST   /api/projects              # 프로젝트 등록
GET    /api/projects              # 프로젝트 목록
GET    /api/projects/{id}         # 프로젝트 상세
PATCH  /api/projects/{id}         # 프로젝트 수정
DELETE /api/projects/{id}         # 프로젝트 삭제
```

### 6.5 WebSocket
```
WS     /ws/session/{id}           # 세션 실시간 스트리밍
```

---

## 7. 데이터 모델

### 7.1 Session
```python
class Session(Base):
    id: str                    # UUID
    project_id: str            # FK
    status: str                # running, waiting, completed, error
    model: str                 # opus, sonnet
    claude_session_id: str     # Claude Code 세션 ID
    started_at: datetime
    ended_at: datetime | None
    total_cost_usd: float
    total_tokens: int
    messages: list[Message]    # 대화 내역
```

### 7.2 Task
```python
class Task(Base):
    id: str
    project_id: str
    session_id: str | None
    title: str
    description: str
    prompt: str
    status: str                # pending, running, completed, failed, review
    priority: int
    result_summary: str | None
    created_at: datetime
    completed_at: datetime | None
```

### 7.3 UsageLog
```python
class UsageLog(Base):
    id: str
    session_id: str
    model: str
    cost_usd: float
    tokens_input: int
    tokens_output: int
    duration_seconds: float
    recorded_at: datetime
```

### 7.4 Project
```python
class Project(Base):
    id: str
    name: str
    path: str
    default_model: str
    allowed_tools: list[str]
    custom_system_prompt: str | None
    created_at: datetime
```

---

## 8. 사용량 최적화 전략

### 8.1 효율적인 사용 패턴

#### 8.1.1 모델 선택 가이드
| 작업 유형 | 권장 모델 | 이유 |
|-----------|-----------|------|
| 간단한 버그 수정 | Sonnet | 빠르고 비용 효율적 |
| 복잡한 리팩토링 | Opus | 더 나은 이해도 필요 |
| 코드 리뷰 | Sonnet | 충분한 성능 |
| 아키텍처 설계 | Opus | 깊은 사고 필요 |
| 테스트 작성 | Sonnet | 패턴 기반 작업 |

#### 8.1.2 자동 모델 스위칭
```python
def recommend_model(task: Task) -> str:
    complexity_keywords = ["refactor", "architecture", "design", "complex"]
    simple_keywords = ["fix", "add", "test", "update", "typo"]

    if any(kw in task.description.lower() for kw in complexity_keywords):
        return "opus"
    return "sonnet"
```

### 8.2 사용량 스케줄링

#### 8.2.1 주간 예산 배분
```python
class WeeklyBudget:
    # Max 5x 기준
    total_opus_hours: float = 25  # 보수적 추정
    total_sonnet_hours: float = 200

    # 일별 목표 (균등 배분)
    daily_opus_target: float = total_opus_hours / 7  # ~3.5h
    daily_sonnet_target: float = total_sonnet_hours / 7  # ~28h
```

#### 8.2.2 스마트 스케줄링
- 사용량이 적은 시간대 자동 실행 (새벽)
- 주간 리셋 직전 집중 사용
- 롤링 윈도우 회복 시간 고려

### 8.3 비용 추적
```python
async def track_cost(session_id: str, output: dict):
    """stream-json 출력에서 비용 추적"""
    if output.get("type") == "result":
        cost = output.get("total_cost_usd", 0)
        await UsageLog.create(
            session_id=session_id,
            cost_usd=cost,
            # ...
        )
```

---

## 9. 보안 고려사항

### 9.1 네트워크 보안

#### 9.1.1 Cloudflare 보안 계층
- DDoS 방어 자동 적용
- WAF (Web Application Firewall) 활성화 권장
- Bot Fight Mode로 악성 봇 차단
- IP 기반 접근 제어 (국가별 허용/차단)

#### 9.1.2 방화벽 설정 (서버)
```bash
# UFW 예시
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow from 173.245.48.0/20   # Cloudflare IP
sudo ufw allow from 103.21.244.0/22   # Cloudflare IP
# ... (모든 Cloudflare IP 대역 추가)
sudo ufw enable
```

#### 9.1.3 Cloudflare Only 접근
```nginx
# Cloudflare IP 외 직접 접근 차단
# nginx/conf.d/cloudflare-only.conf
geo $is_cloudflare {
    default 0;
    173.245.48.0/20 1;
    103.21.244.0/22 1;
    103.22.200.0/22 1;
    # ... Cloudflare IP 목록
}

server {
    if ($is_cloudflare = 0) {
        return 403;
    }
}
```

### 9.2 인증 및 권한

#### 9.2.1 JWT 기반 인증
```python
# backend/app/core/security.py
from jose import jwt
from datetime import datetime, timedelta

def create_access_token(data: dict) -> str:
    expire = datetime.utcnow() + timedelta(hours=24)
    to_encode = data.copy()
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm="HS256")
```

#### 9.2.2 API 키 관리
- 환경 변수로 API 키 관리 (`.env`)
- Docker secrets 사용 권장 (프로덕션)
- `.env` 파일 gitignore 필수
- 정기적인 키 로테이션

### 9.3 Docker 보안

#### 9.3.1 컨테이너 권한
```yaml
# docker-compose.prod.yml 보안 설정
services:
  backend:
    security_opt:
      - no-new-privileges:true
    read_only: true
    tmpfs:
      - /tmp
    cap_drop:
      - ALL
    cap_add:
      - NET_BIND_SERVICE
```

#### 9.3.2 네트워크 격리
- 내부 서비스는 외부 포트 노출 금지 (`expose` 사용)
- Nginx만 80/443 포트 노출
- 서비스 간 통신은 Docker 네트워크 내부에서만

### 9.4 Claude Code 권한
- `--allowedTools` 명시적 설정
- `--dangerously-skip-permissions`는 격리된 환경에서만 사용
- 민감한 디렉토리 접근 제한 (볼륨 마운트 최소화)
- 프로젝트 디렉토리만 마운트 (읽기 전용 가능한 부분은 `:ro`)

### 9.5 데이터 보호
```yaml
# 민감 데이터 암호화
volumes:
  postgres_data:
    driver: local
    driver_opts:
      type: none
      o: bind
      device: /encrypted/postgres  # LUKS 암호화 볼륨 권장
```

---

## 10. 개발 로드맵

### Phase 1: MVP (2주)
- [ ] FastAPI 백엔드 기본 구조
- [ ] Claude Code headless 실행 연동
- [ ] 기본 웹 UI (React)
- [ ] 세션 생성/실행/모니터링
- [ ] WebSocket 스트리밍
- [ ] 개발용 Docker Compose 구성

### Phase 2: 사용량 관리 (1주)
- [ ] 사용량 추적 시스템
- [ ] 사용량 대시보드 UI
- [ ] 알림 시스템

### Phase 3: 작업 큐 (1주)
- [ ] 작업 생성/관리 UI
- [ ] 작업 큐 자동 실행
- [ ] OpenAI 연동 (다음 작업 제안)

### Phase 4: 고도화 (1주)
- [ ] 프로젝트 관리
- [ ] 프롬프트 템플릿
- [ ] 히스토리 검색
- [ ] 통계/분석

### Phase 5: 배포 및 인프라 (1주)
- [ ] 프로덕션용 Dockerfile 최적화
- [ ] docker-compose.prod.yml 구성
- [ ] Nginx 리버스 프록시 설정
- [ ] Cloudflare 연동 (DNS, SSL, 보안)
- [ ] 배포 스크립트 작성
- [ ] 백업/복구 스크립트
- [ ] 모니터링 및 로깅 설정

---

## 11. 참고 자료

### Claude Code 문서
- [Run Claude Code programmatically](https://code.claude.com/docs/en/headless)
- [CLI Reference](https://code.claude.com/docs/en/cli-reference)
- [Agent SDK](https://platform.claude.com/docs/en/agent-sdk/overview)

### 사용량 정책
- [Using Claude Code with Pro or Max plan](https://support.claude.com/en/articles/11145838-using-claude-code-with-your-pro-or-max-plan)
- [What is the Max plan?](https://support.claude.com/en/articles/11049741-what-is-the-max-plan)

### 주요 CLI 옵션
```bash
# 기본 headless 실행
claude -p "your prompt"

# JSON 출력
claude -p "prompt" --output-format json

# 스트리밍
claude -p "prompt" --output-format stream-json --verbose

# 세션 이어가기
claude -p "prompt" --resume {session_id}

# 도구 허용
claude -p "prompt" --allowedTools "Bash,Read,Edit,Write"

# 시스템 프롬프트 추가
claude -p "prompt" --append-system-prompt "custom instructions"
```

---

## 12. 리스크 및 대응

| 리스크 | 영향 | 대응 방안 |
|--------|------|----------|
| 사용량 제한 도달 | 작업 중단 | 사전 알림, 자동 일시정지 |
| Claude Code 업데이트 | API 변경 | 버전 체크, 업데이트 알림 |
| 네트워크 끊김 | 세션 손실 | 자동 저장, 세션 복구 |
| 과도한 자동화 | 계정 제재 | Fair Use 가이드라인 준수 |
| 컨테이너 장애 | 서비스 중단 | 자동 재시작 정책, 헬스체크 |
| DB 데이터 손실 | 히스토리 손실 | 자동 백업, 볼륨 영속화 |
| SSL 인증서 만료 | 접속 불가 | 15년 Origin 인증서 사용, 모니터링 |
| Cloudflare 장애 | 접속 불가 | 직접 접속 대비 (로컬 사용 시) |
| 보안 취약점 | 데이터 유출 | WAF 활성화, 정기 업데이트, IP 제한 |
| Docker 이미지 취약점 | 보안 위험 | 정기적인 이미지 업데이트, 스캐닝 |

---

## 부록 A: Claude Code 출력 형식 예시

### stream-json 이벤트 타입
```json
// 시작
{"type": "system", "message": "Starting session..."}

// 텍스트 출력
{"type": "stream_event", "event": {"delta": {"type": "text_delta", "text": "분석 중..."}}}

// 도구 사용
{"type": "tool_use", "tool": "Read", "input": {"file_path": "/path/to/file"}}

// 도구 결과
{"type": "tool_result", "tool": "Read", "output": "file contents..."}

// 완료
{"type": "result", "result": "작업 완료", "session_id": "abc123", "total_cost_usd": 0.05}
```

---

## 부록 B: 환경 변수

```bash
# .env 예시 (Docker 프로덕션)

# ===================
# 서버 설정
# ===================
DOMAIN=ccwd.yourdomain.com
ENVIRONMENT=production

# ===================
# 데이터베이스
# ===================
DB_USER=ccwd
DB_PASSWORD=your_secure_password_here
DB_NAME=ccwd

# ===================
# 애플리케이션
# ===================
SECRET_KEY=your_super_secret_key_at_least_32_chars
OPENAI_API_KEY=sk-...

# ===================
# Claude Code 경로 (호스트 시스템)
# ===================
CLAUDE_CONFIG_PATH=/home/youruser/.claude
PROJECTS_PATH=/home/youruser/projects

# ===================
# CORS 설정
# ===================
CORS_ORIGINS=https://ccwd.yourdomain.com
```

---

## 부록 C: Docker 명령어 참조

### 개발 환경
```bash
# 개발 서버 시작
docker compose up -d

# 로그 확인
docker compose logs -f backend

# 컨테이너 접속
docker compose exec backend bash

# 재빌드
docker compose up -d --build
```

### 프로덕션 환경
```bash
# 프로덕션 배포
docker compose -f docker-compose.prod.yml up -d --build

# 서비스 상태 확인
docker compose -f docker-compose.prod.yml ps

# 로그 확인
docker compose -f docker-compose.prod.yml logs -f

# 서비스 재시작
docker compose -f docker-compose.prod.yml restart backend

# 전체 중지 및 정리
docker compose -f docker-compose.prod.yml down

# 볼륨 포함 정리 (주의: 데이터 삭제)
docker compose -f docker-compose.prod.yml down -v
```

### 데이터베이스 관리
```bash
# 마이그레이션 실행
docker compose -f docker-compose.prod.yml exec backend alembic upgrade head

# 마이그레이션 생성
docker compose -f docker-compose.prod.yml exec backend alembic revision --autogenerate -m "description"

# DB 백업
docker compose -f docker-compose.prod.yml exec postgres pg_dump -U $DB_USER $DB_NAME > backup.sql

# DB 복원
docker compose -f docker-compose.prod.yml exec -T postgres psql -U $DB_USER $DB_NAME < backup.sql
```

---

## 부록 D: Cloudflare IP 목록

Cloudflare IP 대역 (방화벽 화이트리스트용):

### IPv4
```
173.245.48.0/20
103.21.244.0/22
103.22.200.0/22
103.31.4.0/22
141.101.64.0/18
108.162.192.0/18
190.93.240.0/20
188.114.96.0/20
197.234.240.0/22
198.41.128.0/17
162.158.0.0/15
104.16.0.0/13
104.24.0.0/14
172.64.0.0/13
131.0.72.0/22
```

### IPv6
```
2400:cb00::/32
2606:4700::/32
2803:f800::/32
2405:b500::/32
2405:8100::/32
2a06:98c0::/29
2c0f:f248::/32
```

최신 목록: https://www.cloudflare.com/ips/

---

## 부록 E: 트러블슈팅

### WebSocket 연결 실패
1. Cloudflare에서 WebSocket 활성화 확인 (Network > WebSockets)
2. Nginx의 WebSocket 프록시 설정 확인
3. 타임아웃 설정 확인 (7일 권장)

### 502 Bad Gateway
1. 백엔드 컨테이너 상태 확인: `docker compose ps`
2. 백엔드 로그 확인: `docker compose logs backend`
3. Nginx upstream 설정 확인

### SSL 인증서 오류
1. Cloudflare Origin 인증서 유효기간 확인
2. 인증서 파일 경로 확인
3. Cloudflare SSL 모드가 "Full (Strict)"인지 확인

### Claude Code 실행 실패
1. Claude Code CLI가 컨테이너에 설치되어 있는지 확인
2. `.claude` 볼륨 마운트 확인
3. 호스트의 Claude Code 인증 상태 확인: `claude /status`
