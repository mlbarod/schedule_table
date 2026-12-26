# 사내 서버에서 실행하기

## 1. 빌드 (인터넷이 되는 PC에서)

```bash
npm ci
npm run build
```

## 2. 서버로 복사

같은 폴더 안에 아래 항목을 둡니다. `node_modules`는 필요 없습니다.

```
schedule_table/
  dist/      화면 파일
  server/    서버 코드
  data/      직원·근무 데이터 (지금 쓰던 내용을 옮길 때만 복사)
```

## 3. 실행 (Node.js 18.17 이상)

```bash
node server/index.mjs             # 기본 포트 8080
PORT=3000 node server/index.mjs   # 포트 변경
```

팀원은 `http://서버주소:8080`으로 접속합니다.

### 서버를 켤 때 자동 실행 (systemd)

`/etc/systemd/system/schedule-table.service`

```ini
[Unit]
Description=Schedule Table
After=network.target

[Service]
ExecStart=/usr/bin/node /설치경로/schedule_table/server/index.mjs
Environment=PORT=8080
User=실행계정
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now schedule-table
```

실행 계정에는 `schedule_table` 폴더에 `data/`를 만들고 쓸 수 있는 권한이 필요합니다.

## 데이터

- 저장 파일: `data/schedule.json`
- 백업: `data/backup/schedule-날짜.json` (그날 첫 변경 직전의 내용, 자동 삭제하지 않음)
- 되돌리기: 백업 파일을 `data/schedule.json`으로 복사하면 재시작 없이 반영됩니다.
- **업데이트할 때는 `dist/`와 `server/`만 교체하고 `data/`는 덮어쓰지 마세요.** 교체한 뒤 서버를 재시작합니다.
- 로그인이 없으므로 접속할 수 있는 사람은 누구나 수정할 수 있습니다. 사내망에서만 열어 두세요.
