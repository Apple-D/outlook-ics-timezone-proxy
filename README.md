# Outlook ICS Timezone Proxy

> Cloudflare Worker를 사용하여 Outlook.com의 ICS 캘린더 피드를 Google Calendar가 인식할 수 있는 타임존으로 변환합니다.

## 🎯 문제 해결

Outlook.com의 ICS URL을 Google Calendar에 구독하면 타임존이 GMT+0000으로 고정되는 문제를 해결합니다.

**원인:** Outlook은 Windows 타임존 식별자(예: "Korea Standard Time")를 사용하지만, Google Calendar는 IANA 타임존(예: "Asia/Seoul")을 요구합니다.

**해결:** 이 Worker가 중간에서 타임존을 자동으로 변환합니다.

## ✨ 특징

- ✅ **완전 무료** - Cloudflare 무료 티어 사용
- ✅ **서버리스** - 서버 관리 불필요
- ✅ **빠른 응답** - 전 세계 엣지에서 실행
- ✅ **타임존 자유 선택** - URL 파라미터로 지정
- ✅ **보안** - 토큰 인증으로 무단 사용 방지
- ✅ **간단한 배포** - 코드 복붙만으로 완료

## 🚀 빠른 시작

### 1. Cloudflare Worker 생성

1. [Cloudflare Dashboard](https://dash.cloudflare.com) 접속
2. Workers & Pages → Create application → Create Worker
3. `ics-timezone-proxy.js` 내용 복사 & 붙여넣기

### 2. 보안 토큰 설정

코드에서 다음 라인을 수정:
```javascript
const SECRET_TOKEN = 'your-random-token-here-change-this';
```

**토큰 생성:**
```bash
openssl rand -hex 32
```

### 3. 저장 및 배포

"Save and Deploy" 클릭

### 4. URL 생성

```
https://your-worker.workers.dev/?token=YOUR_TOKEN&ics=OUTLOOK_ICS_URL&tz=Asia/Seoul
```

**[URL Generator](url-generator.html)** 를 사용하면 쉽게 생성할 수 있습니다.

### 5. Google Calendar에 추가

1. Google Calendar 설정
2. "다른 캘린더 추가" → "URL로 추가"
3. 생성한 URL 붙여넣기

## 📋 사용 예시

```
# 한국 시간
https://worker.dev/?token=abc123&ics=https://outlook.office365.com/.../calendar.ics&tz=Asia/Seoul

# 미국 동부 시간
https://worker.dev/?token=abc123&ics=https://outlook.office365.com/.../calendar.ics&tz=America/New_York

# 일본 시간
https://worker.dev/?token=abc123&ics=https://outlook.office365.com/.../calendar.ics&tz=Asia/Tokyo
```

## 🌍 지원 타임존

주요 타임존:
- 한국: `Asia/Seoul`
- 일본: `Asia/Tokyo`
- 중국: `Asia/Shanghai`
- 미국 동부: `America/New_York`
- 미국 서부: `America/Los_Angeles`
- 영국: `Europe/London`
- 독일: `Europe/Berlin`
- 호주: `Australia/Sydney`

[전체 타임존 목록](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones)

## 🔧 작동 원리

```
Outlook.com ICS (Windows timezone)
    ↓
Cloudflare Worker (변환)
    ↓
Google Calendar (IANA timezone)
```

Worker는 다음 작업을 수행합니다:
1. Windows 타임존 → IANA 타임존 변환
2. VTIMEZONE 블록 재생성
3. DTSTART/DTEND에 TZID 추가
4. UTC 시간을 로컬 시간으로 변환

## 🐛 문제 해결

### Google Calendar 캐시 문제

Google은 구독 URL을 캐싱하므로 변경 사항이 즉시 반영되지 않습니다.

**해결:**
```
# URL 끝에 버전 파라미터 추가
?token=abc&ics=...&tz=Asia/Seoul&v=1
?token=abc&ics=...&tz=Asia/Seoul&v=2  # 변경 시 증가
```

### 시간이 여전히 틀림

1. 디버그 모드로 확인:
   ```
   ?token=abc&ics=...&tz=Asia/Seoul&debug=1
   ```

2. Worker 로그 확인 (Cloudflare Dashboard)

3. 필요시 `windowsTimezones` 배열에 타임존 추가

## 🔐 보안

- ✅ 토큰 인증으로 무단 사용 방지
- ✅ Worker는 데이터를 저장하지 않음 (stateless)
- ✅ HTTPS로 모든 요청 암호화
- ⚠️ 생성된 URL(토큰 포함)을 공개하지 마세요
- ⚠️ 토큰은 주기적으로 변경 권장

## 📁 프로젝트 구조

```
outlook-ics-timezone-proxy/
├── ics-timezone-proxy.js          # 메인 Worker
├── ics-timezone-proxy-debug.js    # 디버그 버전
├── wrangler.toml                  # Cloudflare 설정
├── url-generator.html             # URL 생성 도구
├── README.md                      # 이 문서
├── LICENSE                        # MIT 라이센스
└── .gitignore
```

## 🤝 기여

이슈, 풀 리퀘스트 환영합니다!

## 📝 라이센스

MIT License - 자세한 내용은 [LICENSE](LICENSE) 참조

## 🙏 관련 프로젝트

- [ICS-Timezone-Fixer](https://github.com/bressanmarcos/ICS-Timezone-Fixer) - Python 기반 타임존 변환기
- [Outlook Google Calendar Sync (OGCS)](https://github.com/phw198/OutlookGoogleCalendarSync) - Windows용 동기화 도구

## 💡 사용 사례

이 프로젝트는 다음과 같은 상황에 유용합니다:

- Outlook.com 캘린더를 Google Calendar에서 정확한 시간으로 보고 싶을 때
- 여러 타임존의 캘린더를 관리할 때
- Windows Outlook 프로그램 없이 웹만으로 동기화하고 싶을 때
- 서버 없이 간단한 프록시가 필요할 때

---

**Made with ❤️ using Cloudflare Workers and Claude**
