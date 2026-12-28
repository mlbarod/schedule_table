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

`http://서버주소:3000`으로 접속합니다. 포트를 생략하면 `PORT` 환경변수, 그것도 없으면 `8080`을 사용합니다. 이 서버에서만 접속을 받으려면 `HOST=127.0.0.1 node server.mjs 3000`으로 실행합니다.

## 접속 권한

접속한 PC의 IP와 knox_id를 `data/access.json`에 연결해 사용자를 구분합니다.

1. 서버에서 첫 관리자를 등록합니다. 서버가 실행 중이어도 바로 반영됩니다.

   ```bash
   node server/admin.mjs <knox_id>
   ```

2. 관리자가 화면의 `권한관리`에서 접속할 knox_id를 추가합니다.
3. 처음 접속한 사람이 본인의 knox_id를 입력하면 IP가 연결되고, 다음부터는 자동으로 접속됩니다.

| | 조회 | 본인 근무 수정 | 다른 직원 근무 수정 | 직원 추가·수정·삭제 | 권한관리 |
| --- | --- | --- | --- | --- | --- |
| 일반 사용자 | O | O | X | X | X |
| 관리자 | O | O | O | O | O |

본인 근무는 직원 정보의 knox_id로 구분하므로, 직원 정보에 knox_id가 없으면 관리자만 수정할 수 있습니다.

비밀번호가 없어 허용된 knox_id를 아는 사람은 다른 PC에서 그 사람으로 접속할 수 있습니다. 관리자 knox_id도 마찬가지이므로 권한관리에서 연결된 IP를 확인하고, 잘못 연결된 IP는 해제합니다.

리버스 프록시를 거치면 모든 사람이 같은 IP로 보이므로 `X-Forwarded-For` 헤더가 있는 요청은 거부합니다. 서버 주소로 직접 접속해야 합니다.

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
