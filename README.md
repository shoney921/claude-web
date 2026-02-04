# Claude Code Web Dashboard

회사에서 집 PC의 소스코드를 웹 브라우저를 통해 Claude Code로 원격 개발할 수 있는 대시보드입니다.

## 목차

1. [개요](#개요)
2. [사전 요구사항](#사전-요구사항)
3. [설치 방법](#설치-방법)
4. [실행 방법](#실행-방법)
5. [사용 방법](#사용-방법)
6. [단축키](#단축키)
7. [문제 해결](#문제-해결)
8. [아키텍처](#아키텍처)

---

## 개요

이 프로젝트는 웹 브라우저에서 Claude Code CLI를 사용할 수 있게 해주는 대시보드입니다.

**주요 기능:**
- 웹 브라우저에서 Claude Code 사용
- 프로젝트별 작업 디렉토리 관리
- 세션 저장 및 이어하기 (--resume)
- 실시간 스트리밍 출력
- 터미널 스타일 UI

---

## 사전 요구사항

시작하기 전에 다음이 설치되어 있어야 합니다:

### 1. Docker Desktop

Docker가 설치되어 있어야 합니다.

```bash
# Docker 설치 확인
docker --version
# 예: Docker version 24.0.0

# Docker가 실행 중인지 확인
docker info
```

**설치 방법:**
- Mac: [Docker Desktop for Mac](https://docs.docker.com/desktop/install/mac-install/) 다운로드
- Windows: [Docker Desktop for Windows](https://docs.docker.com/desktop/install/windows-install/) 다운로드

### 2. Node.js (v18 이상)

```bash
# Node.js 설치 확인
node --version
# 예: v18.17.0 이상

npm --version
# 예: 9.6.0 이상
```

**설치 방법:**
- [Node.js 공식 사이트](https://nodejs.org/)에서 LTS 버전 다운로드
- 또는 homebrew: `brew install node`

### 3. Python (v3.10 이상)

```bash
# Python 설치 확인
python3 --version
# 예: Python 3.10.0 이상
```

**설치 방법:**
- Mac: `brew install python`
- Windows: [Python 공식 사이트](https://www.python.org/downloads/)

### 4. Claude Code CLI

```bash
# Claude Code CLI 설치
npm install -g @anthropic-ai/claude-code

# 설치 확인
claude --version

# Claude에 로그인 (처음 한 번만)
claude
# 브라우저가 열리면 Anthropic 계정으로 로그인
```

> ⚠️ **중요:** Claude Code CLI에 로그인이 되어 있어야 합니다!

---

## 설치 방법

### Step 1: 프로젝트 클론 또는 다운로드

```bash
# 프로젝트 폴더로 이동
cd /Volumes/shoney_SSD/dev/07_claude_web
```

### Step 2: 환경 변수 설정

```bash
# 예제 파일 복사
cp .env.example .env
```

`.env` 파일을 열어서 다음 값들을 수정합니다:

```bash
# 텍스트 에디터로 열기
nano .env
# 또는
code .env
```

**필수 수정 항목:**

```env
# 데이터베이스 비밀번호 (원하는 값으로 변경)
POSTGRES_PASSWORD=your_secure_password_here

# 웹 대시보드 로그인 비밀번호 (중요! 꼭 변경하세요)
AUTH_PASSWORD=your_login_password

# 보안 키 (랜덤 문자열로 변경)
SECRET_KEY=change-this-to-random-string-abc123

# 프로젝트 기본 경로 (Claude가 접근할 수 있는 디렉토리)
PROJECTS_BASE_DIR=/Volumes/shoney_SSD/dev
```

> 💡 **팁:** SECRET_KEY는 다음 명령으로 생성할 수 있습니다:
> ```bash
> openssl rand -hex 32
> ```

### Step 3: Frontend 의존성 설치

```bash
cd frontend
npm install
cd ..
```

### Step 4: Backend 가상환경 설정

```bash
cd backend
python3 -m venv venv
source venv/bin/activate  # Mac/Linux
# 또는 Windows: venv\Scripts\activate

pip install -r requirements.txt
cd ..
```

---

## 실행 방법

### 방법 1: 시작 스크립트 사용 (권장)

```bash
# 프로젝트 루트에서
./scripts/start.sh
```

스크립트가 자동으로:
1. Docker 서비스 시작 (PostgreSQL, Nginx)
2. Frontend 빌드
3. Backend 서버 시작

**종료:** `Ctrl + C`

### 방법 2: 수동 실행

터미널 3개를 열어서 각각 실행합니다.

**터미널 1 - Docker 서비스:**
```bash
cd /Volumes/shoney_SSD/dev/07_claude_web
docker compose up
```

**터미널 2 - Backend:**
```bash
cd /Volumes/shoney_SSD/dev/07_claude_web/backend
source venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

**터미널 3 - Frontend (개발 모드):**
```bash
cd /Volumes/shoney_SSD/dev/07_claude_web/frontend
npm run dev
```

### 방법 3: Frontend 빌드 후 실행 (프로덕션)

```bash
# Frontend 빌드
cd frontend
npm run build
cd ..

# Docker + Backend 실행
docker compose up -d
cd backend
source venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

---

## 사용 방법

### Step 1: 대시보드 접속

웹 브라우저에서 다음 주소로 접속합니다:

- **프로덕션 (Nginx):** http://localhost
- **개발 모드:** http://localhost:3000

### Step 2: 로그인

![로그인 화면](docs/images/login.png)

`.env` 파일에서 설정한 `AUTH_PASSWORD`를 입력하고 로그인합니다.

### Step 3: 프로젝트 추가

1. 왼쪽 사이드바에서 **+ 버튼** 클릭
2. 원하는 프로젝트 폴더로 이동 (예: `01_my_project`)
3. 프로젝트 이름 입력
4. **Create** 버튼 클릭

### Step 4: 프로젝트 선택

왼쪽 목록에서 작업할 프로젝트를 클릭합니다.

### Step 5: Claude와 대화

하단 입력창에 프롬프트를 입력하고 **Enter**를 누릅니다.

**예시 프롬프트:**
```
이 프로젝트의 구조를 분석해줘
```

```
src/App.tsx 파일에서 버그를 찾아줘
```

```
새로운 API 엔드포인트를 추가해줘
```

### Step 6: 세션 관리

- **새 세션:** 사이드바에서 프로젝트 선택 후 **+ 버튼**
- **이전 세션 이어하기:** 세션 목록에서 선택
- **세션 삭제:** 세션 항목에 마우스 올리고 **× 버튼**

---

## 단축키

| 단축키 | 기능 |
|--------|------|
| `⌘ + K` (Mac) / `Ctrl + K` (Windows) | 입력창으로 포커스 |
| `⌘ + N` / `Ctrl + N` | 새 세션 시작 |
| `⌘ + L` / `Ctrl + L` | 터미널 화면 클리어 |
| `Enter` | 프롬프트 전송 |
| `Shift + Enter` | 줄바꿈 (여러 줄 입력) |

---

## 문제 해결

### Docker가 실행되지 않음

```
Error: Docker is not running
```

**해결:**
1. Docker Desktop 앱 실행
2. 상태바에서 Docker 아이콘이 "Running" 상태인지 확인

### Claude CLI를 찾을 수 없음

```
Error: Claude CLI is not found
```

**해결:**
```bash
# Claude CLI 설치
npm install -g @anthropic-ai/claude-code

# PATH 확인
which claude
```

### 데이터베이스 연결 실패

```
Connection refused to localhost:5432
```

**해결:**
```bash
# Docker 컨테이너 상태 확인
docker ps

# 데이터베이스 컨테이너 재시작
docker compose restart db
```

### 인증 실패 (401 Unauthorized)

**해결:**
1. `.env` 파일의 `AUTH_PASSWORD` 확인
2. 브라우저 캐시/쿠키 삭제 후 재로그인

### 포트 충돌

```
Port 8000 is already in use
```

**해결:**
```bash
# 사용 중인 프로세스 찾기
lsof -i :8000

# 프로세스 종료
kill -9 <PID>
```

### Frontend 빌드 오류

```bash
# node_modules 재설치
cd frontend
rm -rf node_modules
npm install
npm run build
```

### WebSocket 연결 실패

**해결:**
1. Backend가 실행 중인지 확인: http://localhost:8000/health
2. 브라우저 개발자 도구 > Network > WS 탭 확인
3. Nginx 설정 확인

---

## 아키텍처

```
┌─────────────────────────────────────────────────────────────┐
│                        웹 브라우저                           │
│  ┌─────────────────────────────────────────────────────┐   │
│  │              React Frontend (xterm.js)              │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                    Nginx (Docker)                           │
│         포트 80 → /api, /ws 프록시                          │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                  FastAPI Backend (호스트)                    │
│                      포트 8000                              │
│  ┌─────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │ Auth API    │  │ Projects API │  │ WebSocket Handler│   │
│  └─────────────┘  └──────────────┘  └──────────────────┘   │
│                              │                              │
│                              ▼                              │
│                   ┌──────────────────┐                      │
│                   │ Claude CLI Service│                     │
│                   │ (subprocess)      │                     │
│                   └──────────────────┘                      │
│                              │                              │
│                              ▼                              │
│                   ┌──────────────────┐                      │
│                   │   Claude Code    │                      │
│                   │   CLI (claude)   │                      │
│                   └──────────────────┘                      │
│                              │                              │
│                              ▼                              │
│                   ┌──────────────────┐                      │
│                   │    소스코드       │                      │
│                   │ /Volumes/.../dev │                      │
│                   └──────────────────┘                      │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                  PostgreSQL (Docker)                        │
│                      포트 5432                              │
│            프로젝트, 세션, 메시지 저장                        │
└─────────────────────────────────────────────────────────────┘
```

---

## 파일 구조

```
07_claude_web/
├── docker-compose.yml      # Docker 설정 (DB, Nginx)
├── .env                    # 환경 변수 (비밀번호 등)
├── .env.example            # 환경 변수 예제
│
├── backend/                # Python FastAPI 서버
│   ├── app/
│   │   ├── main.py         # 앱 진입점
│   │   ├── config.py       # 설정
│   │   ├── models.py       # DB 모델
│   │   ├── schemas.py      # API 스키마
│   │   ├── database.py     # DB 연결
│   │   ├── core/
│   │   │   └── security.py # 인증
│   │   ├── routes/
│   │   │   ├── auth.py     # 인증 API
│   │   │   ├── projects.py # 프로젝트 API
│   │   │   └── websocket.py# WebSocket
│   │   └── services/
│   │       └── claude_cli.py# Claude CLI 연동
│   ├── requirements.txt
│   └── venv/               # Python 가상환경
│
├── frontend/               # React 프론트엔드
│   ├── src/
│   │   ├── App.tsx         # 메인 컴포넌트
│   │   ├── api.ts          # API 호출
│   │   ├── types.ts        # TypeScript 타입
│   │   ├── components/
│   │   │   ├── Terminal.tsx      # xterm.js 터미널
│   │   │   ├── ProjectSelector.tsx# 프로젝트 선택
│   │   │   ├── ChatInput.tsx     # 입력창
│   │   │   └── Login.tsx         # 로그인
│   │   └── hooks/
│   │       └── useWebSocket.ts   # WebSocket 훅
│   ├── package.json
│   └── dist/               # 빌드 결과물
│
├── nginx/
│   └── nginx.conf          # Nginx 설정
│
└── scripts/
    └── start.sh            # 시작 스크립트
```

---

## 원격 접속 설정 (Cloudflare Tunnel)

집 밖에서 접속하려면 Cloudflare Tunnel을 설정합니다.

### Step 1: Cloudflare 계정 생성

[Cloudflare](https://www.cloudflare.com/) 가입

### Step 2: cloudflared 설치

```bash
# Mac
brew install cloudflared

# 로그인
cloudflared tunnel login
```

### Step 3: 터널 생성

```bash
# 터널 생성
cloudflared tunnel create claude-web

# 설정 파일 생성
nano ~/.cloudflared/config.yml
```

```yaml
tunnel: <터널-ID>
credentials-file: /Users/<사용자>/.cloudflared/<터널-ID>.json

ingress:
  - hostname: claude.yourdomain.com
    service: http://localhost:80
  - service: http_status:404
```

### Step 4: DNS 설정

```bash
cloudflared tunnel route dns claude-web claude.yourdomain.com
```

### Step 5: 터널 실행

```bash
cloudflared tunnel run claude-web
```

이제 `https://claude.yourdomain.com`으로 접속할 수 있습니다.

---

## 지원 및 문의

문제가 발생하면 다음을 확인해주세요:

1. 이 문서의 [문제 해결](#문제-해결) 섹션
2. Docker, Node.js, Python 버전이 요구사항을 충족하는지
3. Claude Code CLI에 로그인되어 있는지

---

**Happy Coding with Claude! 🚀**
