// Cloudflare Worker: ICS Timezone Proxy (디버그 버전)
// 
// 필요한 파라미터:
// - token: 인증 토큰
// - ics: Outlook.com ICS URL
// - tz: 타겟 타임존
// - debug: 1 (디버그 모드)
//
// 사용 예시:
// https://your-worker.workers.dev/?token=YOUR_TOKEN&ics=https://...&tz=Asia/Seoul&debug=1

const SECRET_TOKEN = 'your-random-token-here-change-this';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    
    const token = url.searchParams.get('token');
    const outlookIcsUrl = url.searchParams.get('ics');
    const targetTimezone = url.searchParams.get('tz') || 'Asia/Seoul';
    const debug = url.searchParams.get('debug') === '1';
    
    // 토큰 검증
    if (token !== SECRET_TOKEN) {
      return new Response('Bad Request', { status: 400 });
    }
    
    if (!outlookIcsUrl) {
      return new Response('Bad Request', { status: 400 });
    }

    try {
      const icsResponse = await fetch(outlookIcsUrl);
      
      if (!icsResponse.ok) {
        return new Response(
          `Failed to fetch ICS: ${icsResponse.status}`, 
          { status: 502 }
        );
      }

      let originalContent = await icsResponse.text();
      let convertedContent = convertTimezones(originalContent, targetTimezone);

      if (debug) {
        // 디버그 모드: HTML로 비교 표시
        return new Response(generateDebugHtml(originalContent, convertedContent, targetTimezone), {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
          },
        });
      }

      // 일반 모드: ICS 파일 반환
      return new Response(convertedContent, {
        headers: {
          'Content-Type': 'text/calendar; charset=utf-8',
          'Cache-Control': 'public, max-age=1800',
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
  ];

  // 1. TZID 변환
  for (const windowsTz of windowsTimezones) {
    const tzidPattern = new RegExp(`TZID:${escapeRegex(windowsTz)}`, 'g');
    icsContent = icsContent.replace(tzidPattern, `TZID:${targetTimezone}`);
    
    const vtimezonePattern = new RegExp(
      `BEGIN:VTIMEZONE[\\s\\S]*?TZID:${escapeRegex(windowsTz)}[\\s\\S]*?END:VTIMEZONE\\r?\\n?`,
      'g'
    );
    icsContent = icsContent.replace(vtimezonePattern, '');
  }

  // 2. UTC 시간을 로컬 시간+TZID로 변환
  icsContent = icsContent.replace(
    /(DTSTART|DTEND|EXDATE):(\d{8}T\d{6})Z/g,
    `$1;TZID=${targetTimezone}:$2`
  );

  // 3. TZID 없는 시간에 TZID 추가
  icsContent = icsContent.replace(
    /(DTSTART|DTEND|EXDATE):(\d{8}T\d{6})(\r?\n)/g,
    (match, field, datetime, newline) => {
      if (match.includes('TZID=')) return match;
      return `${field};TZID=${targetTimezone}:${datetime}${newline}`;
    }
  );

  // 4. 기존 TZID를 타겟으로 교체
  for (const windowsTz of windowsTimezones) {
    const dtPattern = new RegExp(
      `(DTSTART|DTEND|EXDATE);TZID=${escapeRegex(windowsTz)}:`,
      'g'
    );
    icsContent = icsContent.replace(dtPattern, `$1;TZID=${targetTimezone}:`);
  }

  // 5. VTIMEZONE 블록 재생성
  const vtimezoneBlock = `BEGIN:VTIMEZONE\r\nTZID:${targetTimezone}\r\nEND:VTIMEZONE\r\n`;
  
  icsContent = icsContent.replace(
    /BEGIN:VTIMEZONE[\s\S]*?END:VTIMEZONE\r?\n?/g,
    ''
  );
  
  icsContent = icsContent.replace(
    /BEGIN:VCALENDAR\r?\n/,
    `BEGIN:VCALENDAR\r\n${vtimezoneBlock}`
  );

  return icsContent;
}

function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function generateDebugHtml(original, converted, timezone) {
  const originalLines = original.split('\n').slice(0, 100); // 처음 100줄만
  const convertedLines = converted.split('\n').slice(0, 100);
  
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>ICS Timezone Debug</title>
  <style>
    body { font-family: monospace; margin: 20px; }
    .container { display: flex; gap: 20px; }
    .column { flex: 1; }
    h2 { color: #333; }
    pre { 
      background: #f5f5f5; 
      padding: 15px; 
      border-radius: 4px; 
      font-size: 12px;
      overflow-x: auto;
      white-space: pre-wrap;
      word-wrap: break-word;
    }
    .highlight { background: yellow; }
    .info { background: #e7f3ff; padding: 15px; border-radius: 4px; margin-bottom: 20px; }
  </style>
</head>
<body>
  <h1>🔍 ICS Timezone Conversion Debug</h1>
  <div class="info">
    <strong>Target Timezone:</strong> ${timezone}<br>
    <strong>변환 내용:</strong> TZID, DTSTART, DTEND, VTIMEZONE
  </div>
  <div class="container">
    <div class="column">
      <h2>📥 Original (처음 100줄)</h2>
      <pre>${escapeHtml(originalLines.join('\n'))}</pre>
    </div>
    <div class="column">
      <h2>📤 Converted (처음 100줄)</h2>
      <pre>${escapeHtml(convertedLines.join('\n'))}</pre>
    </div>
  </div>
  <div class="info" style="margin-top: 20px;">
    <strong>확인사항:</strong>
    <ul>
      <li>TZID가 <code>${timezone}</code>로 변경되었는지</li>
      <li>DTSTART, DTEND에 <code>;TZID=${timezone}:</code>가 붙었는지</li>
      <li>Z suffix (UTC)가 제거되었는지</li>
    </ul>
  </div>
</body>
</html>`;
}

function escapeHtml(text) {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
