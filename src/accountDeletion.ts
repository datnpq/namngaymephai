// Xóa tài khoản ngay trong app (App Store và Google Play bắt buộc).
//
// Thứ tự cố định, vì xóa tài khoản Firebase là bước không quay lại được và hai bước xóa dữ liệu
// đều cần người dùng còn đăng nhập:
//   1. Xác nhận lại bằng Google nếu lần đăng nhập gần nhất đã lâu (Firebase đòi "đăng nhập gần đây"
//      mới cho xóa). Làm TRƯỚC khi xóa bất cứ thứ gì: hủy ở bước này thì chưa mất gì.
//   2. DELETE /api/me: xóa hồ sơ Community trên D1 (xem deleteAccount trong server/community.ts).
//   3. Xóa bản lưu trạm trên Firestore users/{uid}.
//   4. Xóa tài khoản Firebase Auth.
//   5. Đăng xuất, gỡ cờ nnmp.signedIn.
// Bước nào hỏng thì dừng ở đó; mọi bước đều gọi lại được nên người dùng chỉ cần bấm xóa lần nữa.
//
// Dữ liệu trên máy (trạm đã lưu, xe đã chọn, giao diện) không thuộc tài khoản nên được giữ nguyên,
// giống như khi đăng xuất.
//
// File này được test trong Node: import cùng thư mục phải có đuôi .ts, SDK Firebase chỉ nạp bằng
// import() bên trong hàm.
import { getAuthInstance, getFirebaseApp, signOutUser } from './firebase.ts'
import { isNative } from './platform.ts'
import { deleteMe } from './community/api.ts'

export type DeletionStage = 'reauth' | 'community' | 'saved' | 'auth'

export class AccountDeletionError extends Error {
  stage: DeletionStage
  code: string
  constructor(stage: DeletionStage, cause: unknown) {
    const message = String((cause as { message?: unknown } | null)?.message ?? cause ?? '')
    super(message)
    this.name = 'AccountDeletionError'
    this.stage = stage
    this.code = String((cause as { code?: unknown } | null)?.code ?? '')
  }
}

export interface DeletionSteps {
  /** Lần đăng nhập gần nhất đã quá lâu, phải hỏi lại Google trước khi xóa. */
  needsReauth: () => boolean
  reauthenticate: () => Promise<void>
  deleteCommunity: () => Promise<void>
  deleteCloudSaved: () => Promise<void>
  deleteAuthUser: () => Promise<void>
  /** Dọn dẹp sau khi xóa xong (đăng xuất, gỡ cờ). Lỗi ở đây được bỏ qua. */
  cleanup: () => Promise<void>
}

const RECENT_LOGIN = 'auth/requires-recent-login'

/** Điều phối các bước xóa. Tách riêng khỏi Firebase để test được trong Node. */
export async function runAccountDeletion(
  steps: DeletionSteps,
  onStage: (stage: DeletionStage) => void = () => {}
): Promise<void> {
  async function step(stage: DeletionStage, run: () => Promise<void>) {
    onStage(stage)
    try {
      await run()
    } catch (err) {
      throw err instanceof AccountDeletionError ? err : new AccountDeletionError(stage, err)
    }
  }

  if (steps.needsReauth()) await step('reauth', steps.reauthenticate)
  await step('community', steps.deleteCommunity)
  await step('saved', steps.deleteCloudSaved)
  try {
    await step('auth', steps.deleteAuthUser)
  } catch (err) {
    // Đồng hồ máy lệch hoặc để lâu ở màn hình xác nhận: Firebase vẫn đòi đăng nhập lại.
    if (!(err instanceof AccountDeletionError) || err.code !== RECENT_LOGIN) throw err
    // Dữ liệu đã xóa rồi, nên lỗi ở lần xác nhận này cũng tính là lỗi của bước cuối.
    onStage('reauth')
    await steps.reauthenticate().catch((cause) => {
      throw new AccountDeletionError('auth', cause)
    })
    await step('auth', steps.deleteAuthUser)
  }
  await steps.cleanup().catch(() => {})
}

// Firebase cho xóa trong khoảng 5 phút sau khi đăng nhập; chừa 1 phút cho các bước phía trước.
const RECENT_MS = 4 * 60 * 1000

export function signedInRecently(lastSignInTime: string | undefined | null, now = Date.now()): boolean {
  const at = lastSignInTime ? Date.parse(lastSignInTime) : NaN
  if (!Number.isFinite(at)) return false
  const age = now - at
  // Thời điểm ở tương lai nghĩa là đồng hồ máy sai: coi như chưa đăng nhập gần đây.
  return age >= -60_000 && age < RECENT_MS
}

/** Câu báo lỗi cho người dùng, nói rõ đã xóa tới đâu. */
export function deletionErrorMessage(error: unknown): string {
  const stage = error instanceof AccountDeletionError ? error.stage : null
  const code = error instanceof AccountDeletionError ? error.code : ''
  const message = error instanceof Error ? error.message : ''
  const offline = code === 'auth/network-request-failed' || code === 'unavailable'

  if (stage === 'auth') {
    return offline
      ? 'Dữ liệu của bạn đã xóa xong, nhưng mất mạng ở bước gỡ tài khoản đăng nhập. Có mạng lại thì bấm xóa lần nữa để hoàn tất nhé.'
      : 'Dữ liệu của bạn đã xóa xong, còn bước gỡ tài khoản đăng nhập chưa xong. Bấm xóa lần nữa để hoàn tất nhé.'
  }
  if (stage === 'saved') {
    return 'Đã xóa hồ sơ Community, nhưng chưa xóa được danh sách trạm đã lưu trên tài khoản. Bấm xóa lần nữa để làm nốt nhé.'
  }
  if (stage === 'community') {
    return offline || !message
      ? 'Chưa kết nối được máy chủ nên chưa xóa được. Bạn kiểm tra mạng rồi thử lại nhé.'
      : `${message} Chưa xóa được, bạn thử lại sau nhé.`
  }
  // Bước xác nhận lại bằng Google.
  if (code === 'auth/user-mismatch') {
    return 'Bạn vừa chọn một tài khoản Google khác. Hãy chọn đúng tài khoản đang đăng nhập ở đây. Chưa có gì bị xóa.'
  }
  if (code === 'auth/popup-blocked') {
    return 'Trình duyệt đã chặn cửa sổ xác nhận của Google. Hãy cho phép popup rồi thử lại. Chưa có gì bị xóa.'
  }
  if (code === 'account/unsupported-provider') {
    return 'Để xóa tài khoản, bạn hãy đăng xuất, đăng nhập lại rồi bấm xóa trong vòng vài phút. Chưa có gì bị xóa.'
  }
  if (code === 'account/not-signed-in') return 'Phiên đăng nhập đã hết, bạn đăng nhập lại rồi thử nhé. Chưa có gì bị xóa.'
  if (offline) return 'Không có mạng nên chưa xác nhận được tài khoản. Chưa có gì bị xóa.'
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' || /cancel/i.test(message)) {
    return 'Bạn chưa xác nhận lại bằng Google nên chưa có gì bị xóa.'
  }
  return 'Chưa xác nhận lại được tài khoản Google nên chưa có gì bị xóa. Bạn thử lại nhé.'
}

// Firebase đã từng từ chối vì đăng nhập quá lâu: lần bấm sau phải hỏi lại Google ngay từ đầu
// (popup chỉ mở được ngay sau cú bấm, không mở được ở cuối chuỗi xóa).
let mustReauth = false

function coded(code: string): Error {
  return Object.assign(new Error(code), { code })
}

// Hỏi lại Google cho đúng tài khoản đang đăng nhập. reauthenticate* của Firebase không bao giờ
// đổi sang người dùng khác: chọn nhầm tài khoản thì báo auth/user-mismatch.
async function reauthenticate(uid: string): Promise<void> {
  const { GoogleAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup } = await import('firebase/auth')
  const user = (await getAuthInstance()).currentUser
  if (!user || user.uid !== uid) throw coded('account/not-signed-in')
  if (!user.providerData.some((p) => p.providerId === 'google.com')) throw coded('account/unsupported-provider')
  if (isNative) {
    // App: cùng màn hình Google gốc như signInWithGoogle() trong firebase.ts (skipNativeAuth),
    // nhưng dùng token để xác nhận lại chứ không đăng nhập mới.
    const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
    const result = await FirebaseAuthentication.signInWithGoogle({ skipNativeAuth: true })
    const idToken = result.credential?.idToken
    if (!idToken) throw coded('auth/native-no-token')
    await reauthenticateWithCredential(user, GoogleAuthProvider.credential(idToken))
  } else {
    await reauthenticateWithPopup(user, new GoogleAuthProvider())
  }
  mustReauth = false
}

async function deleteCloudSaved(uid: string): Promise<void> {
  const { getFirestore, doc, deleteDoc, setDoc } = await import('firebase/firestore/lite')
  const ref = doc(getFirestore(await getFirebaseApp()), 'users', uid)
  try {
    await deleteDoc(ref)
  } catch {
    // Rules có thể chưa cho xóa document: ít nhất ghi đè để không còn dữ liệu nào của người dùng.
    await setDoc(ref, { savedStations: [] })
  }
}

/**
 * Xóa tài khoản đang đăng nhập. Phải gọi trực tiếp từ một cú bấm của người dùng,
 * vì trên web bước xác nhận lại mở popup Google.
 */
export async function deleteMyAccount(onStage?: (stage: DeletionStage) => void): Promise<void> {
  const user = (await getAuthInstance()).currentUser
  if (!user) throw new AccountDeletionError('reauth', coded('account/not-signed-in'))
  const uid = user.uid
  await runAccountDeletion(
    {
      needsReauth: () => mustReauth || !signedInRecently(user.metadata.lastSignInTime),
      reauthenticate: () => reauthenticate(uid),
      deleteCommunity: async () => {
        await deleteMe().catch((err) => {
          // fetch ném TypeError khi mất mạng; lỗi do máy chủ trả về thì đã có câu tiếng Việt.
          throw err instanceof TypeError ? coded('unavailable') : err
        })
      },
      deleteCloudSaved: () => deleteCloudSaved(uid),
      deleteAuthUser: async () => {
        const { deleteUser } = await import('firebase/auth')
        const current = (await getAuthInstance()).currentUser
        // Đã xóa xong từ lần trước (hoặc đã đăng xuất): không còn gì để gỡ.
        if (!current) return
        if (current.uid !== uid) throw coded('account/not-signed-in')
        await deleteUser(current).catch((err) => {
          if ((err as { code?: string } | null)?.code === RECENT_LOGIN) mustReauth = true
          throw err
        })
      },
      cleanup: () => signOutUser()
    },
    onStage
  )
}
