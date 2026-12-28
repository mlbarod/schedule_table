# 팀 근무 캘린더 운영 배포 가이드

## 현재 운영 범위

팀 근무 캘린더는 Docker Compose의 단일 Node 컨테이너로 운영한다. 컨테이너는 Vite 빌드 화면과 저장 API를 같은 포트에서 제공한다. 기존 사내 리버스 프록시가 HTTPS와 허용 IP를 처리하며 컨테이너 포트는 기본적으로 운영 서버의 `127.0.0.1`에만 공개한다.

Quality Hub와 배포 구조는 같고 다음이 다르다.

| 항목 | Quality Hub | 팀 근무 캘린더 |
| --- | --- | --- |
| 데이터 저장 | MariaDB/MySQL | 배포 폴더의 `data/schedule.json` |
| 필수 환경파일 | DB·RAG·OpenWebUI·SSO 등 | 없음 (`.env.compose`만 사용) |
| 서버 기본 포트 | 4173 | 4174 (컨테이너 내부는 4173) |
| SSO | 코드 구현 | **미구현, 추후 개발** |

접속자는 IP와 knox_id로 구분하며 비밀번호는 확인하지 않는다([접속 권한](../README.md#접속-권한)). 사내망·허용 IP 제한 없이 공개하지 않는다.

> **현재 접속 권한은 서버에 직접 접속하는 방식만 지원한다.** 아래의 리버스 프록시·C-DEP 구성에서는 사용자의 IP를 알 수 없어 접속이 거부된다. 프록시가 전달한 IP를 읽도록 개발한 뒤 사용한다.

## 운영 서버 준비

- Docker Engine과 Docker Compose v2를 설치한다.
- 리버스 프록시에서 전용 도메인의 `/`를 `http://127.0.0.1:<SCHEDULE_TABLE_PORT>`로 전달한다. 하위 경로(`/schedule/` 등)는 지원하지 않는다.
- 리버스 프록시에서 HTTPS, 사내망·허용 IP 제한과 HSTS를 적용한다.
- 빌드할 때 베이스 이미지와 npm 패키지를 받을 수 있어야 한다. 실행 중에는 외부 연결이 필요 없다.
- 단일 컨테이너 교체 중에는 짧은 접속 중단이 발생할 수 있다. 열려 있던 화면은 자동으로 다시 저장을 시도한다.

리버스 프록시가 다른 서버나 별도 컨테이너에 있다면 `127.0.0.1` 바인딩을 그대로 사용할 수 없다. 이 경우 운영 네트워크에 맞는 주소 또는 전용 Docker 네트워크를 사용하되 앱 포트를 사내 전체에 불필요하게 공개하지 않는다.

## 운영 설정

입력할 값의 자세한 설명은 [환경변수 입력 안내](ENVIRONMENT.md)를 참고한다.

저장소를 운영 서버의 전용 배포 경로에 두고 배포 설정과 데이터 폴더를 준비한다.

```bash
cp .env.compose.example .env.compose
mkdir -p data
sudo chown -R 1000:1000 data
```

- `.env.compose`: 이미지 태그와 호스트 바인딩 주소·포트. Git에 추가하지 않는다.
- `data/`: 직원·근무 데이터. 컨테이너의 `/app/data`에 연결된다. 컨테이너는 UID 1000(`node`)으로 실행되므로 이 사용자가 쓸 수 있어야 한다. 폴더가 없으면 컨테이너가 시작되지 않는다.

기존 데이터를 옮기려면 첫 접속 전에 `schedule.json`을 `data/`에 복사하고 소유자를 다시 맞춘다. 파일이 없으면 처음 접속한 브라우저에 남아 있던 데이터 또는 샘플 직원 10명으로 새 파일이 만들어진다.

## 배포

설정과 Compose 구성을 먼저 확인한다.

```bash
docker compose --env-file .env.compose config --quiet
docker compose --env-file .env.compose build --pull
docker compose --env-file .env.compose up -d
```

새 배포마다 `.env.compose`의 `SCHEDULE_TABLE_IMAGE_TAG`를 고유하게 변경한다. 같은 태그를 다시 빌드하면 이전 이미지와 구분하기 어렵다.

컨테이너는 반드시 1개만 실행한다. 여러 개가 같은 파일에 동시에 저장하면 변경이 사라질 수 있다.

### C-DEP 빌드

C-DEP의 빌드 버튼을 사용하는 환경은 `docker/Dockerfile-prod`를 사용한다. 작업 경로는 `/opt/work`, 포트는 `8080`이며 추가로 제공할 환경파일은 없다.

**`/opt/work/data`에 영구 저장소를 반드시 연결한다.** 연결하지 않으면 재배포하거나 컨테이너가 다시 만들어질 때 모든 근무 데이터가 사라진다. 저장소는 컨테이너의 `node` 사용자가 쓸 수 있어야 하고, 실행 개수(replica)는 1로 고정하며, 교체할 때 이전 컨테이너를 먼저 종료하는 방식을 사용한다.

## 기동 확인

```bash
docker compose --env-file .env.compose ps
curl -fsS http://127.0.0.1:4174/healthz
curl -fsS http://127.0.0.1:4174/readyz
docker compose --env-file .env.compose logs --tail=100 app
```

포트를 바꿨다면 `4174` 대신 `.env.compose`의 `SCHEDULE_TABLE_PORT` 값을 사용한다. 두 주소의 정상 응답은 `{"status":"ok"}`다.

- `/healthz`: 앱 프로세스의 생존 상태만 확인한다.
- `/readyz`: `data/`에 쓸 수 있고 저장 파일을 읽을 수 있는지 확인한다. 문제가 있으면 HTTP 503을 반환한다. 영구 저장소가 연결됐는지는 확인하지 못한다.

첫 배포에서는 일정을 하나 바꾼 뒤 컨테이너를 다시 만들어 데이터가 유지되는지 확인한다.

```bash
docker compose --env-file .env.compose up -d --force-recreate
```

리버스 프록시의 기본 전달 예시는 다음과 같다. 실제 인증서·IP 정책과 설정 위치는 사내 운영 기준을 따른다.

```nginx
location / {
    proxy_pass http://127.0.0.1:4174;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

## 업데이트와 롤백

업데이트 전 현재 이미지 태그를 기록하고 `data/`를 별도 위치에 복사한다. 코드를 교체할 때 `data/`는 덮어쓰지 않는다.

문제가 생기면 `.env.compose`의 `SCHEDULE_TABLE_IMAGE_TAG`를 이전 태그로 되돌린 뒤 실행한다.

```bash
docker compose --env-file .env.compose up -d --no-build
```

이미지 롤백은 이미 저장된 근무 데이터를 되돌리지 않는다.

## 데이터 백업과 복구

- 저장 파일: `data/schedule.json`
- 자동 백업: `data/backup/schedule-날짜.json`. 그날 첫 변경 직전의 내용이며 자동으로 삭제하지 않는다.
- 자동 백업은 같은 디스크에 있으므로 서버 장애에 대비해 `data/`를 다른 곳에도 정기적으로 복사한다.

복구하면 백업 이후의 변경은 사라진다. 현재 파일을 먼저 보관한 뒤 교체한다.

```bash
docker compose --env-file .env.compose stop app
sudo cp -p data/schedule.json data/schedule.before-restore.json
sudo cp data/backup/schedule-2026-12-26.json data/schedule.json
sudo chown 1000:1000 data/schedule.json
docker compose --env-file .env.compose start app
```

복구한 뒤 열려 있던 화면은 새로고침한다.

## 추후 SSO 적용

SSO는 아직 개발하지 않았으며 관련 환경파일과 Compose 설정도 없다. 구현할 때 Quality Hub와 같은 방식(`.env.sso`, `compose.sso.yaml`, `/auth/callback`, `docs/SSO_OPERATIONS.md`)으로 추가할 예정이다. 그 전까지 접근 통제는 사내망·허용 IP에 의존하며 누가 변경했는지 기록되지 않는다.
