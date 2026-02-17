/**
 * PerformanceTracker.gs - パフォーマンス取得モジュール
 * 投稿のいいね数・閲覧数・リプライ数を定期取得
 */

/**
 * 全投稿のパフォーマンスを更新
 * 履歴シートの成功した投稿を対象にインサイトを取得
 */
function updateAllPerformance() {
  var historySheet = getOrCreateSheet_(SHEET_NAMES.HISTORY);
  var lastRow = historySheet.getLastRow();
  if (lastRow <= 1) {
    Logger.log('投稿履歴が空のため、パフォーマンス更新をスキップ');
    return;
  }

  var data = historySheet.getRange(2, 1, lastRow - 1, 6).getValues();
  var accounts = getThreadsAccounts();

  // アカウント名でトークンを引けるマップを作成
  var tokenMap = {};
  accounts.forEach(function(acc) {
    tokenMap[acc.name] = acc.accessToken;
  });

  var updatedCount = 0;

  for (var i = 0; i < data.length; i++) {
    var timestamp = data[i][HISTORY_COLS.TIMESTAMP];
    var accountName = data[i][HISTORY_COLS.ACCOUNT];
    var content = data[i][HISTORY_COLS.CONTENT];
    var postId = data[i][HISTORY_COLS.POST_ID];
    var status = data[i][HISTORY_COLS.STATUS];

    // 成功した投稿のみ対象
    if (status !== '成功' || !postId) continue;

    var token = tokenMap[accountName];
    if (!token) {
      Logger.log('アカウント "' + accountName + '" のトークンが見つかりません');
      continue;
    }

    var insights = getPostInsights(String(postId), token);
    if (insights.error) {
      Logger.log('投稿 ' + postId + ' のインサイト取得エラー: ' + insights.error);
      continue;
    }

    upsertPerformanceRecord(
      String(postId),
      content,
      String(timestamp),
      insights.likes,
      insights.views,
      insights.replies
    );

    updatedCount++;

    // API レートリミット対策
    Utilities.sleep(500);
  }

  Logger.log('パフォーマンス更新完了: ' + updatedCount + ' 件');
}

/**
 * メニューからパフォーマンスを手動更新
 */
function manualUpdatePerformance() {
  updateAllPerformance();
  SpreadsheetApp.getUi().alert('パフォーマンスデータを更新しました。\n「パフォーマンス」シートを確認してください。');
}
