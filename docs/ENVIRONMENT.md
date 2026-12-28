# 환경변수 입력 안내

운영 배포 전에 직접 입력하거나 준비할 항목을 정리한다. 배포 순서는 [운영 배포 가이드](OPERATIONS.md)를 따른다.

## 한눈에 보기

| 배포 방식 | 입력할 환경변수 파일 | 추가로 준비할 것 |
| --- | --- | --- |
| Docker Compose | `.env.compose` 1개 | `data/` 폴더와 쓰기 권한 |
| C-DEP | 없음 | `/opt/work/data` 영구 저장소, 컨테이너 포트 `8080`, 실행 개수 1 |

비밀번호, 토큰, DB 접속정보처럼 숨겨야 하는 값은 현재 없다.

## Docker Compose: `.env.compose`

`compose.yaml`과 같은 폴더에서 예시 파일을 복사한 뒤 값을 수정한다. 이 파일은 Git에 올라가지 않는다.

```bash
cp .env.compose.example .env.compose
```

| 변수 | 입력할 값 | 예시 | 변경 시점 |
| --- | --- | --- | --- |
| `SCHEDULE_TABLE_IMAGE_TAG` | 배포 버전 이름. 영문·숫자·`.`·`_`·`-`만 사용 | `2026-12-26-01` | **배포할 때마다** |
| `SCHEDULE_TABLE_BIND_ADDRESS` | 접속을 받을 서버 주소. 리버스 프록시가 같은 서버에 있으면 `127.0.0.1` 그대로 사용 | `127.0.0.1` | 프록시가 다른 서버에 있을 때만 |
| `SCHEDULE_TABLE_PORT` | 운영 서버에서 비어 있는 포트. 리버스 프록시의 전달 포트와 같아야 함 | `4174` | 포트가 겹칠 때만 |

작성 예시:

```dotenv
SCHEDULE_TABLE_IMAGE_TAG=2026-12-26-01
SCHEDULE_TABLE_BIND_ADDRESS=127.0.0.1
SCHEDULE_TABLE_PORT=4174
```

- `SCHEDULE_TABLE_BIND_ADDRESS`를 `0.0.0.0`으로 바꾸면 리버스 프록시를 거치지 않고도 접속할 수 있다. 비밀번호 확인이 없으므로 방화벽 제한 없이 사용하지 않는다.
- 포트 사용 여부는 `ss -ltn | grep 4174`로 확인한다. 아무것도 나오지 않으면 비어 있다.
- 서버 셸에 같은 이름의 환경변수가 있으면 파일보다 그 값이 우선한다.

입력한 값이 반영됐는지 확인한다.

```bash
docker compose --env-file .env.compose config | grep -E 'image:|host_ip:|published:'
```

## 데이터 폴더

환경변수는 아니지만 첫 배포 전에 반드시 필요하다.

```bash
mkdir -p data
sudo chown -R 1000:1000 data
```

지금 쓰던 근무 데이터를 이어서 사용하려면 `schedule.json`을 이 폴더에 복사한 뒤 위의 `chown` 명령을 실행한다.

## 입력하지 않아도 되는 값

아래 값은 `Dockerfile`, `docker/Dockerfile-prod`, `compose.yaml`에 이미 들어 있다. 바꾸면 상태 확인이나 포트 연결이 맞지 않을 수 있으므로 그대로 둔다.

| 변수 | Compose | C-DEP | 의미 |
| --- | --- | --- | --- |
| `HOST` | `0.0.0.0` | `0.0.0.0` | 컨테이너 안에서 접속을 받는 주소 |
| `PORT` | `4173` | `8080` | 컨테이너 안의 포트 |
| `NODE_ENV` | `production` | `production` | 운영 모드 |
| `TZ` | `Asia/Seoul` | `Asia/Seoul` | 백업 파일의 날짜 기준 |

## 추후 SSO

SSO는 아직 구현하지 않았으므로 `.env.sso`를 만들지 않는다. 만들어도 사용되지 않는다. SSO를 개발할 때 필요한 변수를 확정해 이 문서에 추가한다.
