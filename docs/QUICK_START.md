# 빠른 시작 가이드 (5분)

이 가이드를 따라하면 5분 안에 Claude Code Web Dashboard를 실행할 수 있습니다.

---

## 1️⃣ 사전 준비 체크리스트

터미널에서 다음 명령어들이 모두 작동하는지 확인하세요:

```bash
docker --version      # Docker version 24.x.x
node --version        # v18.x.x 이상
python3 --version     # Python 3.10.x 이상
claude --version      # Claude Code CLI
```

❌ 하나라도 없다면 → [README.md의 사전 요구사항](../README.md#사전-요구사항) 참고

---

## 2️⃣ 설정 (1분)

```bash
# 1. 프로젝트 폴더로 이동
cd /Volumes/shoney_SSD/dev/07_claude_web

# 2. 환경 변수 파일 생성
cp .env.example .env

# 3. 비밀번호 설정 (텍스트 에디터로 .env 파일 열기)
nano .env
```

**.env 파일에서 이것만 수정하세요:**

```env
AUTH_PASSWORD=내가원하는비밀번호
```

저장: `Ctrl + X` → `Y` → `Enter`

---

## 3️⃣ 실행 (3분)

```bash
# 시작 스크립트 실행
./scripts/start.sh
```

처음 실행 시 다음을 자동으로 설치합니다:
- Frontend 패키지 (npm install)
- Backend 패키지 (pip install)
- Frontend 빌드

**성공 시 이렇게 표시됩니다:**

```
╭─────────────────────────────────────╮
│   All services started!             │
╰─────────────────────────────────────╯

Dashboard: http://localhost
Backend:   http://localhost:8000

Press Ctrl+C to stop all services
```

---

## 4️⃣ 사용하기 (1분)

### 브라우저 열기
http://localhost 접속

### 로그인
`.env`에서 설정한 비밀번호 입력

### 프로젝트 추가
1. 왼쪽 **+** 버튼 클릭
2. 작업할 폴더 선택 (예: `01_my_project`)
3. 이름 입력 → **Create**

### Claude에게 질문
```
이 프로젝트 구조를 설명해줘
```

---

## 🎉 완료!

이제 웹에서 Claude Code를 사용할 수 있습니다.

### 자주 쓰는 단축키

| 키 | 기능 |
|----|------|
| `⌘K` | 입력창 포커스 |
| `⌘N` | 새 세션 |
| `⌘L` | 화면 클리어 |

### 종료 방법

터미널에서 `Ctrl + C`

---

## ❓ 문제가 생겼나요?

### "Docker is not running"
→ Docker Desktop 앱을 실행하세요

### "Claude CLI not found"
```bash
npm install -g @anthropic-ai/claude-code
claude  # 로그인
```

### 그 외 문제
→ [README.md 문제해결](../README.md#문제-해결) 참고

---

**다음 단계:** [README.md](../README.md)에서 자세한 사용법을 확인하세요!
