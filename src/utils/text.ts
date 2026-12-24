// Bỏ dấu từng ký tự ngoài ASCII rồi nhớ lại: kết quả giống hệt NFD + bỏ dấu cho cả chuỗi
// (ký tự đã ghép sẵn tách ra đúng như vậy, dấu rời đứng một mình thì bị bỏ), nhưng nhanh gấp đôi
// trên ~24.000 trạm vì không phải chuẩn hóa Unicode cả chục MB chữ mỗi lần dựng chỉ mục tìm kiếm.
const foldCache = new Map<string, string>()

function foldChar(ch: string): string {
  let folded = foldCache.get(ch)
  if (folded === undefined) {
    folded = ch.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
    foldCache.set(ch, folded)
  }
  return folded
}

export function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^\x00-\x7f]/g, foldChar)
}
