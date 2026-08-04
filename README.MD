# 학생회 주점 원터치 주문 및 경영 시스템 (stu-pub-order-system)

학생회 주점 운영을 효율화하기 위한 Next.js 16 + Supabase 기반 실시간 테이블 주문 & 주방/관리자 경영 관리 시스템입니다.

---

## 🌟 주요 기능

### 1. 📱 사용자 (테이블 주문)
- **테이블 QR / Direct URL 접속**: 테이블 번호 기반 즉시 주문 (`/order/[tableNo]`)
- **다국어 지원**: 한국어/영어 메뉴 지원
- **실시간 계좌이체 딥링크**: 토스(`supertoss://send`) 앱 바로가기 및 계좌번호 복사 기능
- **실시간 주문 내역**: 내 테이블 주문 진행 상황 및 조리 완료 알림

### 2. 👨‍🍳 주방 (Kitchen View)
- 실시간 주문 수신 및 메뉴별 조리 상태 체크 (Tick/Untick)
- 메뉴 완료 시 자동 업데이트

### 3. 📊 관리자 (Admin Panel)
- **실시간 주문 확인 및 입금 대조/승인**
- **마감 할인 모드 (Last Call Sale)**: 마감 직전 할인율 설정 및 일괄 적용
- **주점 매달 시스템 / 타이틀 부여**: 매출 및 서빙 속도 기반 실시간 랭킹 및 칭호
- **통계 및 매출 분석**: 실시간 총 매출, 수량, 인기 메뉴 데이터 시각화

---

## 🛠 Tech Stack

- **Framework**: Next.js 16 (App Router), React 19
- **Language**: TypeScript
- **Database / Backend**: Supabase (PostgreSQL, Realtime, SSR)
- **Styling**: Tailwind CSS v4, Lucide React Icons
- **Deployment**: Vercel

---

## 🚀 로컬 개발 및 실행 (Local Setup)

### 1. 의존성 설치
```bash
npm install
# 또는 pnpm / yarn
pnpm install
```

### 2. 환경 변수 설정
`.env.local` 파일을 생성하고 Supabase 프로젝트 정보를 입력합니다:
```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

### 3. 개발 서버 실행
```bash
npm run dev
# 또는 pnpm dev
```
브라우저에서 `http://localhost:3000` 로 접속합니다.

---

## 📌 주요 주요 경로 (Routes)

- `/` : 홈 및 주문/관리 접근 선택
- `/order/[tableNo]` : 테이블별 사용자 주문 페이지 (예: `/order/1`)
- `/kitchen` : 주방 조리 현황 전광판
- `/admin` : 관리자 대시보드 및 주문 승인/매출 통계