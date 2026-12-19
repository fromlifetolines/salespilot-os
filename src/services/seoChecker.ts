export type SeoCheckStatus = 'pass' | 'warn' | 'fail' | 'unverified';

export interface SeoAuditFinding {
  id: string;
  group: 'url' | 'technical' | 'content';
  label: string;
  status: SeoCheckStatus;
  detail: string;
}

export interface SeoAuditOutput {
  urlFindings: SeoAuditFinding[];
  htmlFindings: SeoAuditFinding[];
}

export function checkTargetUrl(rawUrl: string): SeoAuditFinding[] {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return [
      {
        id: 'url_empty',
        group: 'url',
        label: '預計上線網址格式',
        status: 'unverified',
        detail: '尚未輸入網址，可填寫如 https://example.tw/for/b2b-consulting/ 進行結構檢查。',
      },
    ];
  }

  let pathAndQuery = trimmed;
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const parsed = new URL(trimmed);
      pathAndQuery = `${parsed.pathname}${parsed.search}`;
    }
  } catch {
    return [
      {
        id: 'url_invalid',
        group: 'url',
        label: '網址語法檢查',
        status: 'fail',
        detail: '網址格式無效，無法解析路徑，請補齊正確網址（如 https://yourdomain.com/pricing/）後重試。',
      },
    ];
  }

  const findings: SeoAuditFinding[] = [];
  const len = trimmed.length;
  findings.push({
    id: 'url_length',
    group: 'url',
    label: '網址長度檢查',
    status: len <= 60 ? 'pass' : len <= 75 ? 'warn' : 'fail',
    detail:
      len <= 60
        ? `共 ${len} 字元，符合理想精簡長度（<= 60）。`
        : len <= 75
          ? `共 ${len} 字元，在上限 75 內，可評估再縮短路徑。`
          : `共 ${len} 字元，超過 75 字元上限，建議精簡重複資料夾名稱以便分享與搜尋顯示。`,
  });

  const hasUpper = /[A-Z]/.test(pathAndQuery);
  findings.push({
    id: 'url_lowercase',
    group: 'url',
    label: '路徑全小寫檢查',
    status: hasUpper ? 'fail' : 'pass',
    detail: hasUpper
      ? '路徑包含大寫字母，Linux 主機可能視為不同網址造成分散權重，請統一改為小寫。'
      : '路徑皆為小寫字母，符合標準。',
  });

  const hasUnderscore = pathAndQuery.includes('_');
  findings.push({
    id: 'url_hyphens',
    group: 'url',
    label: '連字號（-）與底線（_）檢查',
    status: hasUnderscore ? 'warn' : 'pass',
    detail: hasUnderscore
      ? '路徑含有底線 _，建議改用連字號 -，方便搜尋引擎切分關鍵詞。'
      : '未使用底線分隔，符合標準。',
  });

  const hasQuery = pathAndQuery.includes('?');
  findings.push({
    id: 'url_params',
    group: 'url',
    label: '冗餘查詢參數檢查',
    status: hasQuery ? 'warn' : 'pass',
    detail: hasQuery
      ? '正式標準網址含 ? 參數，可能引發重複頁面收錄，請移除非必要參數或設 canonical。'
      : '不含冗餘查詢參數，網址乾淨。',
  });

  return findings;
}

export function checkDraftHtmlOrCopy(rawInput: string): SeoAuditFinding[] {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return [
      {
        id: 'content_empty',
        group: 'technical',
        label: 'HTML / 文案草稿檢查',
        status: 'unverified',
        detail: '尚未貼上內容，請貼入完整 HTML 片段或純文字草稿以執行本機檢查。',
      },
    ];
  }

  const findings: SeoAuditFinding[] = [];
  const looksLikeHtml = /<[a-z][\s\S]*>/i.test(trimmed);

  if (looksLikeHtml && typeof DOMParser !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(trimmed, 'text/html');

    // 1. Single H1
    const h1Count = doc.querySelectorAll('h1').length;
    const h1Text = doc.querySelector('h1')?.textContent?.trim() ?? '';
    findings.push({
      id: 'html_h1',
      group: 'technical',
      label: '單一 <h1> 主標題檢查',
      status: h1Count === 1 ? 'pass' : 'fail',
      detail:
        h1Count === 1
          ? `共 1 個 <h1>（「${h1Text.slice(0, 32)}${h1Text.length > 32 ? '…' : ''}」），結構正確。`
          : h1Count === 0
            ? '找不到 <h1> 主標題，無法明確告訴搜尋引擎頁面主題，請補上唯一一個 <h1>。'
            : `偵測到 ${h1Count} 個 <h1>，可能分散主題焦點，請保留 1 個主標題並將其餘改為 <h2>。`,
    });

    if (h1Text) {
      findings.push({
        id: 'content_h1_length',
        group: 'content',
        label: '5 秒主標精煉度提醒',
        status: h1Text.length <= 28 ? 'pass' : 'warn',
        detail:
          h1Text.length <= 28
            ? `<h1> 長度 ${h1Text.length} 字，陌生訪客易於首屏快速讀懂。`
            : `<h1> 長度 ${h1Text.length} 字，建議精煉至 28 字內並直述利益點。`,
      });
    }

    // 2. Heading hierarchy skip check
    const headings = Array.from(doc.querySelectorAll('h1,h2,h3,h4,h5,h6')).map((el) =>
      Number(el.tagName.slice(1)),
    );
    let skipped = false;
    for (let i = 1; i < headings.length; i += 1) {
      if (headings[i] - headings[i - 1] > 1) {
        skipped = true;
        break;
      }
    }
    findings.push({
      id: 'html_heading_order',
      group: 'technical',
      label: '標題階層順序（H1→H2→H3）',
      status: headings.length === 0 ? 'warn' : skipped ? 'warn' : 'pass',
      detail:
        headings.length === 0
          ? '未偵測到標題標籤，建議分段補齊 H1/H2/H3 結構。'
          : skipped
            ? '偵測到跳級標題（例如 H1 直接跳 H3），建議依序遞進以利閱讀器與檢索理解。'
            : '標題階層連續無跳級。',
    });

    // 3. Meta description
    const metaDesc =
      doc.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() ?? '';
    findings.push({
      id: 'html_meta_desc',
      group: 'technical',
      label: 'Meta Description 描述長度',
      status: !metaDesc
        ? 'warn'
        : metaDesc.length >= 40 && metaDesc.length <= 160
          ? 'pass'
          : 'warn',
      detail: !metaDesc
        ? '未偵測到 <meta name="description">，搜尋結果可能隨機抓取段落，建議補寫 60–140 字摘要。'
        : `目前 ${metaDesc.length} 字，建議控制於 40–160 字內並自然包含核心關鍵詞。`,
    });

    // 4. Image alt & width/height CLS guard
    const imgs = Array.from(doc.querySelectorAll('img'));
    if (imgs.length === 0) {
      findings.push({
        id: 'html_imgs',
        group: 'technical',
        label: '圖片 alt 與 CLS 尺寸屬性',
        status: 'unverified',
        detail: '草稿中無 <img> 元素，略過圖片屬性檢查。',
      });
    } else {
      const missingAlt = imgs.filter((img) => !img.hasAttribute('alt')).length;
      const missingSize = imgs.filter(
        (img) => !img.getAttribute('width') || !img.getAttribute('height'),
      ).length;
      findings.push({
        id: 'html_imgs',
        group: 'technical',
        label: '圖片 alt 與 CLS 尺寸屬性',
        status: missingAlt > 0 ? 'fail' : missingSize > 0 ? 'warn' : 'pass',
        detail:
          missingAlt > 0 || missingSize > 0
            ? `共 ${imgs.length} 張圖：缺 alt ${missingAlt} 張、缺 width/height ${missingSize} 張（可能造成版面跳動 CLS），請補齊屬性。`
            : `共 ${imgs.length} 張圖片皆具備 alt 與 width/height 屬性。`,
      });
    }

    // 5. JSON-LD validation
    const ldScripts = Array.from(
      doc.querySelectorAll('script[type="application/ld+json"]'),
    );
    if (ldScripts.length === 0) {
      findings.push({
        id: 'html_jsonld',
        group: 'technical',
        label: 'JSON-LD 結構化資料驗證',
        status: 'warn',
        detail: '未偵測到 JSON-LD 標記；正式頁建議加入與可見內容一致的 Organization / FAQPage。',
      });
    } else {
      let badCount = 0;
      let missingKeys = 0;
      for (const s of ldScripts) {
        try {
          const parsed = JSON.parse(s.textContent ?? '') as Record<string, unknown>;
          if (!parsed['@context'] || !parsed['@type']) missingKeys += 1;
        } catch {
          badCount += 1;
        }
      }
      findings.push({
        id: 'html_jsonld',
        group: 'technical',
        label: 'JSON-LD 結構化資料驗證',
        status: badCount > 0 || missingKeys > 0 ? 'fail' : 'pass',
        detail:
          badCount > 0
            ? `共 ${ldScripts.length} 段 JSON-LD，其中 ${badCount} 段 JSON 語法解析失敗，請檢查逗號與引號後重試。`
            : missingKeys > 0
              ? `有 ${missingKeys} 段缺少 @context 或 @type，請補齊後再發布。`
              : `共 ${ldScripts.length} 段 JSON-LD 語法合法且含 @context/@type。`,
      });
    }

    // 6. Internal / CTA links
    const links = Array.from(doc.querySelectorAll('a[href]')).filter(
      (a) => a.getAttribute('href')?.trim() && a.getAttribute('href')?.trim() !== '#',
    );
    findings.push({
      id: 'html_links',
      group: 'technical',
      label: '有效內部連結與行動按鈕（無 href="#"）',
      status: links.length > 0 ? 'pass' : 'warn',
      detail:
        links.length > 0
          ? `共偵測到 ${links.length} 個有效連結。`
          : '未偵測到有效連結或存在空連結，請補齊明確的下一步導引連結。',
    });
  }

  // Plain-text extraction for content & buyer objection hints
  const plainText = looksLikeHtml
    ? trimmed.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    : trimmed;

  const firstSentence = plainText.split(/[。！？\n]/)[0]?.trim() ?? '';
  findings.push({
    id: 'content_direct_answer',
    group: 'content',
    label: '首句是否直述結論（Direct Answer）',
    status: firstSentence.length >= 10 && firstSentence.length <= 65 ? 'pass' : 'warn',
    detail:
      firstSentence.length >= 10 && firstSentence.length <= 65
        ? `首句共 ${firstSentence.length} 字，長度適中利於 AI 摘要引用。`
        : '首句過短或過長（建議 10–65 字內直接回答核心結論），方便讀者與 AI 搜尋擷取。',
  });

  const objections: Array<{ label: string; re: RegExp }> = [
    { label: '價格／費用說明', re: /價格|費用|預算|收費|免費|報價|試算/ },
    { label: '案例／證明依據', re: /案例|實測|數據|紀錄|依據|對比|比較/ },
    { label: '導入難度／時間', re: /步驟|時間|分鐘|天|上手|門檻|流程/ },
    { label: '資料安全／隱私', re: /安全|隱私|個資|權限|隔離|加密|RLS/ },
    { label: '轉寄摘要／下一步', re: /聯絡|預約|下載|試用|檢核|摘要|總結/ },
  ];
  const covered = objections.filter((o) => o.re.test(plainText)).map((o) => o.label);
  const missed = objections.filter((o) => !o.re.test(plainText)).map((o) => o.label);

  findings.push({
    id: 'content_objections',
    group: 'content',
    label: '常見買家疑慮覆蓋提示',
    status: covered.length >= 4 ? 'pass' : covered.length >= 2 ? 'warn' : 'fail',
    detail:
      missed.length === 0
        ? `5 項常見買家疑慮皆有觸及（${covered.join('、')}）。`
        : `已涵蓋 ${covered.length}/5 項；尚缺：${missed.join('、')}。`,
  });

  return findings;
}

export function runSeoAudit(urlInput: string, draftInput: string): SeoAuditOutput {
  return {
    urlFindings: checkTargetUrl(urlInput),
    htmlFindings: checkDraftHtmlOrCopy(draftInput),
  };
}
