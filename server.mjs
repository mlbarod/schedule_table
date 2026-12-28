// 실행: node server.mjs [포트]
// 최신 코드로 화면을 빌드한 뒤 서버를 시작한다. Docker는 이미지에서 미리 빌드하므로 server/index.mjs를 바로 실행한다.
import { spawnSync } from 'node:child_process'

const { status } = spawnSync('npm', ['run', 'build'], { cwd: import.meta.dirname, stdio: 'inherit' })
if (status !== 0) {
  console.error('빌드에 실패해 서버를 시작하지 않았습니다. 위 오류를 확인하세요. 패키지가 없다면 npm ci를 먼저 실행하세요.')
  process.exit(1)
}

await import('./server/index.mjs')
