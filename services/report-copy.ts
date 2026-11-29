export function reportCheckTitle(check: { code: string; status: string; title: string }): string {
  return check.code === 'C5' && check.status === 'suspected' ? '입구로 이어지는 선형 안내 없음' : check.title;
}