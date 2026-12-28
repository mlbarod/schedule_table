# 팀 근무 캘린더

직원별 특근·연차·교육·재택·출장·재충전 일정을 한 화면에서 보고 관리하는 사내 웹서비스입니다. PC 화면 전용입니다.

- 화면: `src` (React + TypeScript + Vite)
- 서버: `server` (Node 기본 기능만 사용, 화면과 저장 API를 같은 포트에서 제공)
- 데이터: `data/schedule.json` (Git과 Docker 이미지에 포함하지 않음)

## 개발 실행

Node.js 22 이상에서 실행합니다.

```bash
npm install
npm run dev
```

`http://localhost:5173`으로 접속합니다. 개발 서버도 `data/schedule.json`에 실제로 저장합니다.

## Node로 바로 실행

Docker 없이 리눅스 서버에서 실행합니다. 시작할 때마다 화면을 자동으로 빌드하므로, 코드를 바꾼 뒤에는 서버만 재시작하면 됩니다. `npm ci`는 처음 한 번과 패키지가 바뀌었을 때만 실행합니다.

```bash
npm ci
node server.mjs 3000
```

`http://서버주소:3000`으로 접속합니다. 포트를 생략하면 `PORT` 환경변수, 그것도 없으면 `8080`을 사용합니다. 로그인이 없으므로 이 서버에서만 접속을 받으려면 `HOST=127.0.0.1 node server.mjs 3000`으로 실행합니다.

## 운영 배포

운영은 Docker Compose로 실행합니다. 컨테이너 포트는 운영 서버의 `127.0.0.1`에만 연결하고, 기존 사내 리버스 프록시에서 HTTPS와 허용 IP를 처리합니다.

```bash
cp .env.compose.example .env.compose
mkdir -p data && sudo chown -R 1000:1000 data
docker compose --env-file .env.compose config --quiet
docker compose --env-file .env.compose build --pull
docker compose --env-file .env.compose up -d
curl -fsS http://127.0.0.1:4174/readyz
```

직접 입력할 값은 [환경변수 입력 안내](docs/ENVIRONMENT.md)에서 확인합니다. 데이터 이전, 리버스 프록시, C-DEP 빌드, 업데이트와 롤백은 [운영 배포 가이드](docs/OPERATIONS.md)를 따릅니다. SSO 인증은 아직 구현하지 않았습니다.
