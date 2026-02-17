/**
 * SpreadsheetManager.gs - スプレッドシート操作モジュール
 * 投稿スケジュールシートと履歴シートの管理
 */

/** シート名定義 */
var SHEET_NAMES = {
  SCHEDULE: '投稿スケジュール',
  HISTORY: '投稿履歴',
  PERFORMANCE: 'パフォーマンス',
};

/** 投稿スケジュールシートの列定義 (0-indexed) */
var SCHEDULE_COLS = {
  DATE: 0,        // A列: 投稿予定日
  TIME: 1,        // B列: 投稿予定時刻
  CONTENT: 2,     // C列: 投稿内容
  POSTED: 3,      // D列: 自動投稿完了フラグ
  ACCOUNT: 4,     // E列: 投稿アカウント (複数アカウント対応)
  POST_ID: 5,     // F列: 投稿ID (API レスポンス)
  ERROR: 6,       // G列: エラー情報
};

/** 投稿履歴シートの列定義 (0-indexed) */
var HISTORY_COLS = {
  TIMESTAMP: 0,   // A列: 投稿日時
  ACCOUNT: 1,     // B列: アカウント名
  CONTENT: 2,     // C列: 投稿内容
  POST_ID: 3,     // D列: 投稿ID
  STATUS: 4,      // E列: ステータス
  ERROR: 5,       // F列: エラー
};

/** パフォーマンスシートの列定義 (0-indexed) */
var PERF_COLS = {
  POST_ID: 0,     // A列: 投稿ID
  CONTENT: 1,     // B列: 投稿内容 (先頭50文字)
  POSTED_AT: 2,   // C列: 投稿日時
  LIKES: 3,       // D列: いいね数
  VIEWS: 4,       // E列: 閲覧数
  REPLIES: 5,     // F列: リプライ数
  UPDATED_AT: 6,  // G列: 最終更新日時
};

/**
 * アクティブなスプレッドシートを取得
 * @return {Spreadsheet}
 */
function getSpreadsheet_() {
  var ssId = getConfig(CONFIG_KEYS.SPREADSHEET_ID);
  if (ssId) {
    return SpreadsheetApp.openById(ssId);
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * シートを取得 (存在しなければ作成)
 * @param {string} sheetName - シート名
 * @return {Sheet}
 */
function getOrCreateSheet_(sheetName) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  return sheet;
}

/**
 * スプレッドシートの初期セットアップ
 * 必要なシートとヘッダーを作成
 */
function setupSpreadsheet() {
  // 投稿スケジュールシート
  var scheduleSheet = getOrCreateSheet_(SHEET_NAMES.SCHEDULE);
  var scheduleHeaders = ['投稿予定日', '投稿予定時刻', '投稿内容', '投稿完了', 'アカウント', '投稿ID', 'エラー'];
  var existingHeader = scheduleSheet.getRange(1, 1, 1, scheduleHeaders.length).getValues()[0];
  if (existingHeader[0] !== scheduleHeaders[0]) {
    scheduleSheet.getRange(1, 1, 1, scheduleHeaders.length).setValues([scheduleHeaders]);
    scheduleSheet.getRange(1, 1, 1, scheduleHeaders.length)
      .setBackground('#4285f4')
      .setFontColor('#ffffff')
      .setFontWeight('bold');
    scheduleSheet.setFrozenRows(1);

    // 列幅を調整
    scheduleSheet.setColumnWidth(1, 120); // 日付
    scheduleSheet.setColumnWidth(2, 100); // 時刻
    scheduleSheet.setColumnWidth(3, 400); // 内容
    scheduleSheet.setColumnWidth(4, 80);  // 完了フラグ
    scheduleSheet.setColumnWidth(5, 120); // アカウント
    scheduleSheet.setColumnWidth(6, 180); // 投稿ID
    scheduleSheet.setColumnWidth(7, 250); // エラー

    // 日付列のフォーマット
    scheduleSheet.getRange('A2:A').setNumberFormat('yyyy/mm/dd');
    scheduleSheet.getRange('B2:B').setNumberFormat('hh:mm');
  }

  // 投稿履歴シート
  var historySheet = getOrCreateSheet_(SHEET_NAMES.HISTORY);
  var historyHeaders = ['投稿日時', 'アカウント', '投稿内容', '投稿ID', 'ステータス', 'エラー'];
  var existingHistoryHeader = historySheet.getRange(1, 1, 1, historyHeaders.length).getValues()[0];
  if (existingHistoryHeader[0] !== historyHeaders[0]) {
    historySheet.getRange(1, 1, 1, historyHeaders.length).setValues([historyHeaders]);
    historySheet.getRange(1, 1, 1, historyHeaders.length)
      .setBackground('#34a853')
      .setFontColor('#ffffff')
      .setFontWeight('bold');
    historySheet.setFrozenRows(1);
    historySheet.setColumnWidth(3, 400);
  }

  // パフォーマンスシート
  var perfSheet = getOrCreateSheet_(SHEET_NAMES.PERFORMANCE);
  var perfHeaders = ['投稿ID', '投稿内容 (先頭50字)', '投稿日時', 'いいね数', '閲覧数', 'リプライ数', '最終更新'];
  var existingPerfHeader = perfSheet.getRange(1, 1, 1, perfHeaders.length).getValues()[0];
  if (existingPerfHeader[0] !== perfHeaders[0]) {
    perfSheet.getRange(1, 1, 1, perfHeaders.length).setValues([perfHeaders]);
    perfSheet.getRange(1, 1, 1, perfHeaders.length)
      .setBackground('#fbbc04')
      .setFontColor('#000000')
      .setFontWeight('bold');
    perfSheet.setFrozenRows(1);
    perfSheet.setColumnWidth(2, 350);
  }

  SpreadsheetApp.getUi().alert('スプレッドシートのセットアップが完了しました。');
}

/**
 * 投稿予定の行を取得 (現在時刻に基づく)
 * @return {Array<Object>} 投稿対象の行データ配列
 */
function getPendingPosts() {
  var sheet = getOrCreateSheet_(SHEET_NAMES.SCHEDULE);
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  var data = sheet.getRange(2, 1, lastRow - 1, 7).getValues();
  var now = new Date();
  var today = Utilities.formatDate(now, Session.getScriptTimeZone(), 'yyyy/MM/dd');
  var currentHour = now.getHours();

  var pending = [];

  for (var i = 0; i < data.length; i++) {
    var row = data[i];
    var postDate = row[SCHEDULE_COLS.DATE];
    var postTime = row[SCHEDULE_COLS.TIME];
    var content = row[SCHEDULE_COLS.CONTENT];
    var posted = row[SCHEDULE_COLS.POSTED];

    // 完了済みはスキップ
    if (posted === true || posted === 'TRUE' || posted === '完了') continue;

    // 内容が空はスキップ
    if (!content || String(content).trim() === '') continue;

    // 日付チェック
    var formattedDate;
    if (postDate instanceof Date) {
      formattedDate = Utilities.formatDate(postDate, Session.getScriptTimeZone(), 'yyyy/MM/dd');
    } else {
      formattedDate = String(postDate);
    }

    if (formattedDate !== today) continue;

    // 時刻チェック
    var postHour;
    if (postTime instanceof Date) {
      postHour = postTime.getHours();
    } else {
      postHour = parseInt(String(postTime).split(':')[0], 10);
    }

    if (isNaN(postHour) || postHour !== currentHour) continue;

    pending.push({
      rowIndex: i + 2, // 1-indexed, ヘッダー分+1
      date: formattedDate,
      time: postHour,
      content: String(content),
      account: String(row[SCHEDULE_COLS.ACCOUNT] || 'default'),
    });
  }

  return pending;
}

/**
 * 投稿完了を記録
 * @param {number} rowIndex - シートの行番号 (1-indexed)
 * @param {string} postId - 投稿ID
 */
function markPostCompleted(rowIndex, postId) {
  var sheet = getOrCreateSheet_(SHEET_NAMES.SCHEDULE);
  sheet.getRange(rowIndex, SCHEDULE_COLS.POSTED + 1).setValue('完了');
  sheet.getRange(rowIndex, SCHEDULE_COLS.POST_ID + 1).setValue(postId);
}

/**
 * 投稿エラーを記録
 * @param {number} rowIndex - シートの行番号 (1-indexed)
 * @param {string} errorMsg - エラーメッセージ
 */
function markPostError(rowIndex, errorMsg) {
  var sheet = getOrCreateSheet_(SHEET_NAMES.SCHEDULE);
  sheet.getRange(rowIndex, SCHEDULE_COLS.POSTED + 1).setValue('エラー');
  sheet.getRange(rowIndex, SCHEDULE_COLS.ERROR + 1).setValue(errorMsg);
}

/**
 * 投稿履歴に記録を追加
 * @param {string} account - アカウント名
 * @param {string} content - 投稿内容
 * @param {string} postId - 投稿ID
 * @param {string} status - ステータス ('成功' or 'エラー')
 * @param {string} error - エラーメッセージ
 */
function addHistoryRecord(account, content, postId, status, error) {
  var sheet = getOrCreateSheet_(SHEET_NAMES.HISTORY);
  var timestamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy/MM/dd HH:mm:ss');
  sheet.appendRow([timestamp, account, content, postId || '', status, error || '']);
}

/**
 * パフォーマンスシートに記録を追加または更新
 * @param {string} postId - 投稿ID
 * @param {string} content - 投稿内容
 * @param {string} postedAt - 投稿日時
 * @param {number} likes - いいね数
 * @param {number} views - 閲覧数
 * @param {number} replies - リプライ数
 */
function upsertPerformanceRecord(postId, content, postedAt, likes, views, replies) {
  var sheet = getOrCreateSheet_(SHEET_NAMES.PERFORMANCE);
  var lastRow = sheet.getLastRow();
  var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy/MM/dd HH:mm:ss');
  var truncatedContent = String(content).substring(0, 50);

  // 既存レコードを検索
  if (lastRow > 1) {
    var postIds = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < postIds.length; i++) {
      if (String(postIds[i][0]) === String(postId)) {
        // 更新
        var rowIndex = i + 2;
        sheet.getRange(rowIndex, PERF_COLS.LIKES + 1).setValue(likes);
        sheet.getRange(rowIndex, PERF_COLS.VIEWS + 1).setValue(views);
        sheet.getRange(rowIndex, PERF_COLS.REPLIES + 1).setValue(replies);
        sheet.getRange(rowIndex, PERF_COLS.UPDATED_AT + 1).setValue(now);
        return;
      }
    }
  }

  // 新規追加
  sheet.appendRow([postId, truncatedContent, postedAt, likes, views, replies, now]);
}
