// Cloudflare Worker: ICS Timezone Proxy
// Outlook.com의 Windows 타임존을 IANA 타임존으로 변환
//
// 필요한 파라미터:
// - token: 인증 토큰 (아래 SECRET_TOKEN 값과 일치해야 함)
// - ics: Outlook.com ICS URL
// - tz: 타겟 타임존 (예: Asia/Seoul, America/New_York)
//
// 사용 예시:
// https://your-worker.workers.dev/?token=YOUR_SECRET_TOKEN&ics=https://outlook.com/.../calendar.ics&tz=Asia/Seoul

// 여기에 원하는 토큰 값을 설정하세요 (예: 랜덤 문자열)
const SECRET_TOKEN = 'your-random-token-here-change-this';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    
    const token = url.searchParams.get('token');
    const outlookIcsUrl = url.searchParams.get('ics');
    const targetTimezone = url.searchParams.get('tz') || 'Asia/Seoul';
    
    // 토큰 검증
    if (token !== SECRET_TOKEN) {
      return new Response('Bad Request', { status: 400 });
    }
    
    if (!outlookIcsUrl) {
      return new Response('Bad Request', { status: 400 });
    }

    try {
      // Outlook.com ICS 가져오기
      const icsResponse = await fetch(outlookIcsUrl);
      
      if (!icsResponse.ok) {
        return new Response(
          `Failed to fetch ICS: ${icsResponse.status}`, 
          { status: 502 }
        );
      }

      let icsContent = await icsResponse.text();

      // Windows 타임존을 지정된 IANA 타임존으로 변환
      icsContent = convertTimezones(icsContent, targetTimezone);

      // ICS 파일로 반환
      return new Response(icsContent, {
        headers: {
          'Content-Type': 'text/calendar; charset=utf-8',
          'Cache-Control': 'public, max-age=1800', // 30분 캐싱
          'Access-Control-Allow-Origin': '*',
        },
      });

    } catch (error) {
      return new Response(
        `Error: ${error.message}`, 
        { status: 500 }
      );
    }
  },
};

function convertTimezones(icsContent, targetTimezone) {
  // 알려진 Windows 타임존 목록
  const windowsTimezones = [
    'Korea Standard Time',
    'GMT Standard Time',
    'Eastern Standard Time',
    'Pacific Standard Time',
    'Central Standard Time',
    'Mountain Standard Time',
    'W. Europe Standard Time',
    'Romance Standard Time',
    'Central Europe Standard Time',
    'Tokyo Standard Time',
    'China Standard Time',
    'AUS Eastern Standard Time',
    'India Standard Time',
    'Customized Time Zone',
    'UTC',
    // 필요시 추가...
  ];

  // 1. 모든 Windows 타임존을 타겟 타임존으로 변환
  for (const windowsTz of windowsTimezones) {
    const tzidPattern = new RegExp(`TZID:${escapeRegex(windowsTz)}`, 'g');
    icsContent = icsContent.replace(tzidPattern, `TZID:${targetTimezone}`);
    
    // VTIMEZONE 블록 제거
    const vtimezonePattern = new RegExp(
      `BEGIN:VTIMEZONE[\\s\\S]*?TZID:${escapeRegex(windowsTz)}[\\s\\S]*?END:VTIMEZONE\\r?\\n?`,
      'g'
    );
    icsContent = icsContent.replace(vtimezonePattern, '');
  }

  // 2. UTC 시간(Z suffix)을 로컬 시간으로 변환하고 TZID 추가
  // DTSTART:20260128T150000Z -> DTSTART;TZID=Asia/Seoul:20260128T150000
  icsContent = icsContent.replace(
    /(DTSTART|DTEND|EXDATE):(\d{8}T\d{6})Z/g,
    `$1;TZID=${targetTimezone}:$2`
  );

  // 3. TZID가 없는 일반 시간에도 TZID 추가
  // DTSTART:20260128T150000 -> DTSTART;TZID=Asia/Seoul:20260128T150000
  icsContent = icsContent.replace(
    /(DTSTART|DTEND|EXDATE):(\d{8}T\d{6})(\r?\n)/g,
    (match, field, datetime, newline) => {
      // 이미 TZID가 있으면 스킵
      if (match.includes('TZID=')) return match;
      return `${field};TZID=${targetTimezone}:${datetime}${newline}`;
    }
  );

  // 4. 기존 TZID 파라미터를 타겟 타임존으로 교체
  // DTSTART;TZID=Korea Standard Time:... -> DTSTART;TZID=Asia/Seoul:...
  for (const windowsTz of windowsTimezones) {
    const dtPattern = new RegExp(
      `(DTSTART|DTEND|EXDATE);TZID=${escapeRegex(windowsTz)}:`,
      'g'
    );
    icsContent = icsContent.replace(dtPattern, `$1;TZID=${targetTimezone}:`);
  }

  // 5. 타겟 타임존의 상세한 VTIMEZONE 블록 추가
  const vtimezoneBlock = generateVtimezone(targetTimezone);
  
  // 기존 VTIMEZONE 모두 제거 후 새로 추가
  icsContent = icsContent.replace(
    /BEGIN:VTIMEZONE[\s\S]*?END:VTIMEZONE\r?\n?/g,
    ''
  );
  
  icsContent = icsContent.replace(
    /BEGIN:VCALENDAR\r?\n/,
    `BEGIN:VCALENDAR\r\n${vtimezoneBlock}X-WR-TIMEZONE:${targetTimezone}\r\n`
  );

  return icsContent;
}

function generateVtimezone(tzid) {
  // 주요 타임존별 상세 정보
  const timezones = {
    'Asia/Seoul': {
      offset: '+0900',
      name: 'KST'
    },
    'Asia/Tokyo': {
      offset: '+0900',
      name: 'JST'
    },
    'America/New_York': {
      offset: '-0500',
      name: 'EST'
    },
    'America/Los_Angeles': {
      offset: '-0800',
      name: 'PST'
    },
    'Europe/London': {
      offset: '+0000',
      name: 'GMT'
    },
    'Europe/Berlin': {
      offset: '+0100',
      name: 'CET'
    }
  };

  const tz = timezones[tzid] || { offset: '+0900', name: 'STD' };

  return `BEGIN:VTIMEZONE\r
TZID:${tzid}\r
BEGIN:STANDARD\r
DTSTART:19700101T000000\r
TZOFFSETFROM:${tz.offset}\r
TZOFFSETTO:${tz.offset}\r
TZNAME:${tz.name}\r
END:STANDARD\r
END:VTIMEZONE\r
`;
}

function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
