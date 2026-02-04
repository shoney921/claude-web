# 자주 묻는 질문 (FAQ)

## 목차
- [일반](#일반)
- [설치](#설치)
- [실행](#실행)
- [사용법](#사용법)
- [문제 해결](#문제-해결)

---

## 일반

### Q: 이 프로젝트가 뭔가요?

**A:** 웹 브라우저에서 Claude Code를 사용할 수 있게 해주는 도구입니다.
회사에서 집 PC의 코드를 원격으로 작업할 때 유용합니다.

---

### Q: Claude Code CLI는 뭔가요?

**A:** Anthropic에서 만든 AI 코딩 도우미입니다. 터미널에서 `claude` 명령으로 사용하며, 코드 작성, 수정, 분석 등을 도와줍니다.

설치: `npm install -g @anthropic-ai/claude-code`

---

### Q: 비용이 드나요?

**A:** Claude Code CLI 사용 시 Anthropic API 비용이 발생합니다. 각 대화 후 터미널에 비용이 표시됩니다 (예: `Cost: $0.0234`).

---

## 설치

### Q: Docker가 뭔가요? 왜 필요한가요?

**A:** Docker는 앱을 격리된 환경에서 실행하는 도구입니다. 이 프로젝트에서는:
- **PostgreSQL** (데이터베이스): 프로젝트, 세션, 대화 내용 저장
- **Nginx** (웹서버): 프론트엔드와 백엔드 연결

Docker Desktop을 설치하면 됩니다: https://www.docker.com/products/docker-desktop/

---

### Q: Node.js가 뭔가요?

**A:** JavaScript 런타임입니다. 프론트엔드(React) 빌드에 필요합니다.

설치: https://nodejs.org/ (LTS 버전 권장)

---

### Q: Python 가상환경(venv)이 뭔가요?

**A:** Python 패키지를 프로젝트별로 분리 설치하는 방법입니다.
시스템 Python과 충돌을 방지합니다.

```bash
# 가상환경 활성화 (매번 필요)
source backend/venv/bin/activate

# 비활성화
deactivate
```

---

### Q: .env 파일이 뭔가요?

**A:** 비밀번호, API 키 같은 민감한 설정을 저장하는 파일입니다.

**절대 Git에 커밋하지 마세요!** (이미 `.gitignore`에 추가되어 있음)

---

## 실행

### Q: 시작 스크립트가 뭘 하나요?

**A:** `./scripts/start.sh`는 다음을 자동으로 수행합니다:

1. Docker 서비스 시작 (PostgreSQL, Nginx)
2. 데이터베이스 준비 대기
3. 프론트엔드 빌드 (첫 실행 시)
4. Python 의존성 설치
5. 백엔드 서버 시작

---

### Q: 개발 모드로 실행하려면?

**A:** 코드 수정 시 자동 새로고침되는 개발 모드:

터미널 1:
```bash
docker compose up
```

터미널 2:
```bash
cd backend
source venv/bin/activate
uvicorn app.main:app --reload
```

터미널 3:
```bash
cd frontend
npm run dev
```

http://localhost:3000 으로 접속

---

### Q: 백그라운드에서 실행하려면?

**A:**
```bash
# Docker만 백그라운드로
docker compose up -d

# 백엔드는 별도 터미널에서 실행 필요
cd backend
source venv/bin/activate
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

---

## 사용법

### Q: 프로젝트는 어디에 추가하나요?

**A:** `.env` 파일의 `PROJECTS_BASE_DIR` 하위 폴더만 추가할 수 있습니다.

예: `PROJECTS_BASE_DIR=/Volumes/shoney_SSD/dev`라면
- ✅ `/Volumes/shoney_SSD/dev/my_project` (추가 가능)
- ❌ `/Users/me/Desktop/project` (추가 불가)

---

### Q: 세션이 뭔가요?

**A:** 하나의 대화 흐름입니다. Claude는 세션 내 이전 대화를 기억합니다.

- **새 세션**: 처음부터 시작
- **이어하기**: 이전 대화 컨텍스트 유지 (`--resume`)

---

### Q: Claude가 파일을 수정할 수 있나요?

**A:** 네! Claude Code는 파일 읽기, 쓰기, 수정, 삭제가 가능합니다.

```
src/App.tsx 파일에서 버튼 색상을 파란색으로 바꿔줘
```

---

### Q: Claude가 터미널 명령도 실행하나요?

**A:** 네, Bash 도구로 명령을 실행할 수 있습니다.

```
npm test를 실행해줘
```

---

### Q: 허용된 도구를 제한하려면?

**A:** `.env` 파일에서 설정:

```env
# 모든 도구 허용 (기본값)
CLAUDE_ALLOWED_TOOLS=all

# 특정 도구만 허용
CLAUDE_ALLOWED_TOOLS=Read,Glob,Grep
```

---

## 문제 해결

### Q: "Permission denied" 오류

**A:** 스크립트 실행 권한 부여:
```bash
chmod +x scripts/start.sh
```

---

### Q: 포트가 이미 사용 중

**A:**
```bash
# 어떤 프로세스가 사용 중인지 확인
lsof -i :8000  # 백엔드
lsof -i :80    # Nginx
lsof -i :5432  # PostgreSQL

# 프로세스 종료
kill -9 <PID>
```

---

### Q: 데이터베이스 초기화하려면?

**A:**
```bash
# 주의: 모든 데이터가 삭제됩니다!
docker compose down -v
docker compose up
```

---

### Q: 프론트엔드를 다시 빌드하려면?

**A:**
```bash
cd frontend
rm -rf dist
npm run build
```

또는 시작 스크립트에 `--build` 플래그:
```bash
./scripts/start.sh --build
```

---

### Q: 로그를 확인하려면?

**A:**

백엔드 로그:
```bash
# 실행 중인 터미널에서 바로 확인
```

Docker 로그:
```bash
# PostgreSQL
docker logs claude_web_db

# Nginx
docker logs claude_web_nginx
```

---

### Q: 모든 것을 초기화하고 처음부터 시작하려면?

**A:**
```bash
# 1. 모든 서비스 중지
docker compose down -v

# 2. 빌드 결과물 삭제
rm -rf frontend/dist
rm -rf frontend/node_modules
rm -rf backend/venv

# 3. 처음부터 시작
./scripts/start.sh
```

---

## 더 궁금한 점이 있나요?

[README.md](../README.md)를 확인하거나, 프로젝트 관리자에게 문의하세요!
