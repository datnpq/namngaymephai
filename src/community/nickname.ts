// Lọc tên hiển thị công khai: từ tục, xúc phạm, mạo danh, quảng cáo. Dùng ở máy chủ, chạy được trong Node.
//
// Tiếng Việt phụ thuộc dấu: "lồn" là từ tục nhưng "lon" thì không, "bưởi" và "đèo" cũng vô hại.
// Vì vậy từ đơn được so CÒN DẤU và nguyên từ; chỉ những cụm và chữ viết tắt không thể hiểu khác
// mới được so sau khi bỏ dấu. Lọc máy không bắt hết được: phần còn lại nhờ nút báo cáo tên.

const WORDS_WITH_ACCENTS = new Set([
  'địt', 'đụ', 'đù', 'lồn', 'cặc', 'buồi', 'đéo', 'đĩ', 'cứt', 'đái', 'ỉa', 'dâm', 'nứng', 'hiếp', 'chịch'
])

const PLAIN_WORDS = new Set([
  'dkm', 'dcm', 'dmm', 'vcl', 'vkl', 'vcc', 'clgt', 'cmm', 'cmn', 'loz', 'djt', 'fuck', 'fucker', 'fucking', 'fck', 'shit',
  'bitch', 'cunt', 'dick', 'pussy', 'porn', 'sex', 'nigger', 'nigga', 'faggot', 'rape', 'nazi', 'hitler',
  'admin', 'administrator', 'moderator'
])

// So trên chuỗi đã bỏ dấu, viết liền: bắt cả "d.i.t m.e".
const PLAIN_PHRASES = [
  'ditme', 'dume', 'dumemay', 'ditconme', 'deome', 'matlon', 'conmemay', 'fuckyou', 'motherfuck',
  'quantrivien', 'namngaymephai'
]

function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
}

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', $: 's' }

/** Tên có được hiện công khai không (chỉ xét nội dung, không xét độ dài). */
export function isNicknameAllowed(name: string): boolean {
  if (/\p{C}/u.test(name)) return false // ký tự ẩn, đảo chiều chữ
  const lower = name.normalize('NFC').toLowerCase()
  // Quảng cáo, liên hệ: đường dẫn, tên miền, số điện thoại.
  if (/https?:|www\.|\.(com|vn|net|org|info|xyz|shop|me|io)(?![\p{L}\p{N}])/u.test(lower)) return false
  if (lower.replace(/[\s.\-()+]/g, '').match(/\d{8,}/)) return false

  const words = lower.split(/[^\p{L}\p{N}$]+/u).filter(Boolean)
  if (words.some((w) => WORDS_WITH_ACCENTS.has(w))) return false
  const plain = fold(lower).replace(/[013457$]/g, (c) => LEET[c])
  if (plain.split(/[^a-z]+/).some((w) => PLAIN_WORDS.has(w))) return false

  // Cụm tục: khớp trọn các từ liền nhau, hoặc các chữ cái bị tách rời. Không khớp giữa từ,
  // để "Bộ Tú Mến" hay "Edu Media" không bị oan.
  const tokens = plain.split(/[^a-z]+/).filter(Boolean)
  for (let from = 0; from < tokens.length; from++) {
    let joined = ''
    for (let to = from; to < tokens.length; to++) {
      joined += tokens[to]
      if (PLAIN_PHRASES.includes(joined)) return false
      if (PLAIN_WORDS.has(joined) && tokens.slice(from, to + 1).every((t) => t.length === 1)) return false
    }
  }
  return true
}
