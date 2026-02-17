/**
 * ClaudeAPI.gs - Claude API 連携モジュール (オプション)
 * 投稿文の自動生成機能
 */

var CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';

/**
 * Claude API で投稿文を生成
 * @param {string} theme - テーマ / トピック
 * @param {Object} options - オプション
 * @param {string} options.tone - トーン (例: 'カジュアル', 'ビジネス')
 * @param {number} options.maxLength - 最大文字数 (デフォルト: 500)
 * @param {string} options.additionalInstructions - 追加指示
 * @return {Object} { success: boolean, text: string|null, error: string|null }
 */
function generatePostWithClaude(theme, options) {
  var apiKey = getConfig(CONFIG_KEYS.ANTHROPIC_API_KEY);
  if (!apiKey) {
    return {
      success: false,
      text: null,
      error: 'ANTHROPIC_API_KEY が設定されていません',
    };
  }

  options = options || {};
  var tone = options.tone || 'カジュアルで親しみやすい';
  var maxLength = options.maxLength || 500;
  var additionalInstructions = options.additionalInstructions || '';

  var prompt = 'あなたは Threads (Meta のSNS) の投稿文を作成するライターです。\n'
    + '以下の条件で投稿文を1つ作成してください。\n\n'
    + '【テーマ】\n' + theme + '\n\n'
    + '【条件】\n'
    + '- トーン: ' + tone + '\n'
    + '- 最大文字数: ' + maxLength + '文字\n'
    + '- ハッシュタグは2〜3個程度含める\n'
    + '- 読者のエンゲージメントを高める内容にする\n'
    + '- 投稿文のみを出力し、説明や前置きは不要\n';

  if (additionalInstructions) {
    prompt += '- 追加指示: ' + additionalInstructions + '\n';
  }

  var model = getConfig(CONFIG_KEYS.CLAUDE_MODEL) || 'claude-sonnet-4-5-20250929';

  try {
    var response = UrlFetchApp.fetch(CLAUDE_API_URL, {
      method: 'post',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      payload: JSON.stringify({
        model: model,
        max_tokens: 1024,
        messages: [
          { role: 'user', content: prompt },
        ],
      }),
      muteHttpExceptions: true,
    });

    if (response.getResponseCode() !== 200) {
      var errBody = JSON.parse(response.getContentText());
      return {
        success: false,
        text: null,
        error: 'Claude API エラー: ' + (errBody.error ? errBody.error.message : response.getContentText()),
      };
    }

    var result = JSON.parse(response.getContentText());
    var generatedText = '';
    if (result.content && result.content.length > 0) {
      generatedText = result.content[0].text;
    }

    return {
      success: true,
      text: generatedText.trim(),
      error: null,
    };

  } catch (e) {
    return {
      success: false,
      text: null,
      error: '例外発生: ' + e.message,
    };
  }
}

/**
 * スプレッドシートのメニューから投稿文を生成するダイアログ
 */
function showGeneratePostDialog() {
  var apiKey = getConfig(CONFIG_KEYS.ANTHROPIC_API_KEY);
  if (!apiKey) {
    SpreadsheetApp.getUi().alert('Claude API を使用するには、設定メニューから ANTHROPIC_API_KEY を登録してください。');
    return;
  }

  var html = HtmlService.createHtmlOutput(
    '<style>'
    + 'body { font-family: Arial, sans-serif; padding: 16px; }'
    + 'label { display: block; margin-top: 12px; font-weight: bold; }'
    + 'input, textarea, select { width: 100%; padding: 8px; margin-top: 4px; box-sizing: border-box; }'
    + 'textarea { height: 80px; resize: vertical; }'
    + 'button { margin-top: 16px; padding: 10px 24px; background: #7c3aed; color: white; border: none; cursor: pointer; border-radius: 4px; }'
    + 'button:hover { background: #6d28d9; }'
    + '#result { margin-top: 12px; padding: 12px; background: #f3f4f6; border-radius: 4px; white-space: pre-wrap; display: none; }'
    + '#loading { display: none; margin-top: 12px; color: #6b7280; }'
    + '</style>'
    + '<label>テーマ / トピック</label>'
    + '<input type="text" id="theme" placeholder="例: プログラミングの学習方法">'
    + '<label>トーン</label>'
    + '<select id="tone">'
    + '<option value="カジュアルで親しみやすい">カジュアル</option>'
    + '<option value="プロフェッショナル">ビジネス</option>'
    + '<option value="ユーモアたっぷり">ユーモア</option>'
    + '<option value="情報提供型で教育的">情報提供型</option>'
    + '</select>'
    + '<label>追加指示 (任意)</label>'
    + '<textarea id="instructions" placeholder="例: 初心者向けの内容にしてください"></textarea>'
    + '<button onclick="generate()">生成</button>'
    + '<div id="loading">生成中...</div>'
    + '<div id="result"></div>'
    + '<button id="insertBtn" style="display:none; background:#34a853;" onclick="insertToSheet()">スプレッドシートに挿入</button>'
    + '<script>'
    + 'var generatedText = "";'
    + 'function generate() {'
    + '  var theme = document.getElementById("theme").value;'
    + '  if (!theme) { alert("テーマを入力してください"); return; }'
    + '  document.getElementById("loading").style.display = "block";'
    + '  document.getElementById("result").style.display = "none";'
    + '  document.getElementById("insertBtn").style.display = "none";'
    + '  google.script.run.withSuccessHandler(function(res) {'
    + '    document.getElementById("loading").style.display = "none";'
    + '    if (res.success) {'
    + '      generatedText = res.text;'
    + '      document.getElementById("result").textContent = res.text;'
    + '      document.getElementById("result").style.display = "block";'
    + '      document.getElementById("insertBtn").style.display = "inline-block";'
    + '    } else {'
    + '      alert("エラー: " + res.error);'
    + '    }'
    + '  }).generatePostWithClaude(theme, {'
    + '    tone: document.getElementById("tone").value,'
    + '    additionalInstructions: document.getElementById("instructions").value'
    + '  });'
    + '}'
    + 'function insertToSheet() {'
    + '  google.script.run.withSuccessHandler(function() {'
    + '    alert("投稿内容をスプレッドシートに挿入しました");'
    + '    google.script.host.close();'
    + '  }).insertGeneratedPost(generatedText);'
    + '}'
    + '</script>'
  )
    .setWidth(500)
    .setHeight(500)
    .setTitle('投稿文を AI で生成');

  SpreadsheetApp.getUi().showModalDialog(html, '投稿文を AI で生成');
}

/**
 * 生成された投稿をスプレッドシートの次の空行に挿入
 * @param {string} text - 投稿テキスト
 */
function insertGeneratedPost(text) {
  var sheet = getOrCreateSheet_(SHEET_NAMES.SCHEDULE);
  var lastRow = sheet.getLastRow();
  var newRow = lastRow + 1;

  // 今日の日付と次のスケジュール時刻をデフォルト設定
  var now = new Date();
  var scheduleHours = (getConfig(CONFIG_KEYS.POST_SCHEDULE_HOURS) || '9,12,18').split(',');
  var currentHour = now.getHours();
  var nextHour = null;
  for (var i = 0; i < scheduleHours.length; i++) {
    var h = parseInt(scheduleHours[i].trim(), 10);
    if (h > currentHour) {
      nextHour = h;
      break;
    }
  }

  var dateStr = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy/MM/dd');
  var timeStr = (nextHour !== null ? nextHour : parseInt(scheduleHours[0], 10)) + ':00';

  // 次の時刻が見つからなければ翌日の最初の時刻
  if (nextHour === null) {
    var tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    dateStr = Utilities.formatDate(tomorrow, Session.getScriptTimeZone(), 'yyyy/MM/dd');
    timeStr = parseInt(scheduleHours[0], 10) + ':00';
  }

  sheet.getRange(newRow, 1).setValue(dateStr);
  sheet.getRange(newRow, 2).setValue(timeStr);
  sheet.getRange(newRow, 3).setValue(text);
}
