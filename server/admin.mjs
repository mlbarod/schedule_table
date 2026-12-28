// 관리자 등록: node server/admin.mjs <knox_id>
// 서버가 실행 중이어도 바로 반영된다.
import { createAccess } from './access.mjs'
import { DATA_DIR } from './api.mjs'

try {
  createAccess(DATA_DIR).save(process.argv[2], true)
  console.log(`${process.argv[2]}을(를) 관리자로 등록했습니다.`)
} catch (error) {
  console.error(`${error.message}\n사용법: node server/admin.mjs <knox_id>`)
  process.exit(1)
}
