/**
 * Main.gs - メインエントリーポイント
 * スケジュール実行、メニュー、トリガー管理
 */

/**
 * スプレッドシートを開いた時にカスタムメニューを追加
 */
function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu('Threads 自動投稿')
    .addItem('初期セットアップ', 'setupSpreadsheet')
    .addItem('設定', 'showConfigDialog')
    .addSeparator()
    .addItem('手動で投稿実行', 'manualPostExecution')
    .addItem('投稿文を AI で生成', 'showGeneratePostDialog')
    .addSeparator()
    .addItem('パフォーマンス更新', 'manualUpdatePerformance')
    .addItem('API 接続テスト', 'testThreadsConnection')
    .addSeparator()
    .addItem('トリガー設定', 'setupTriggers')
    .addItem('トリガー削除', 'removeTriggers')
    .addToUi();
}

/**
 * メインの自動投稿処理 (トリガーから実行)
 * 現在時刻に該当するスケジュール済みの投稿を実行
 */
function scheduledPostExecution() {
  Logger.log('=== 自動投稿処理開始 ===');

  var pendingPosts = getPendingPosts();
  if (pendingPosts.length === 0) {
    Logger.log('投稿対象がありません');
    return;
  }

  var accounts = getThreadsAccounts();
  if (accounts.length === 0) {
    Logger.log('Threads アカウントが設定されていません');
    sendSlackNotification('Threads アカウントが未設定のため投稿できませんでした', 'error');
    return;
  }

  // アカウント名でマップ化
  var accountMap = {};
  accounts.forEach(function(acc) {
    accountMap[acc.name] = acc;
  });

  var successCount = 0;
  var errorCount = 0;

  pendingPosts.forEach(function(post) {
    var account = accountMap[post.account];
    if (!account) {
      // デフォルトアカウントを使用
      account = accounts[0];
    }

    Logger.log('投稿実行: [' + account.name + '] ' + post.content.substring(0, 30) + '...');

    var result = postToThreads(post.content, account.accessToken, account.userId);

    if (result.success) {
      markPostCompleted(post.rowIndex, result.postId);
      addHistoryRecord(account.name, post.content, result.postId, '成功', '');
      notifyPostSuccess(account.name, post.content);
      successCount++;
      Logger.log('投稿成功: postId=' + result.postId);
    } else {
      markPostError(post.rowIndex, result.error);
      addHistoryRecord(account.name, post.content, '', 'エラー', result.error);
      notifyPostError(account.name, result.error);
      errorCount++;
      Logger.log('投稿エラー: ' + result.error);
    }

    // API レートリミット対策
    Utilities.sleep(1000);
  });

  Logger.log('=== 自動投稿処理完了: 成功=' + successCount + ', エラー=' + errorCount + ' ===');

  // 投稿後にパフォーマンスも更新 (直近の投稿はインサイト未取得の可能性あり)
  try {
    updateAllPerformance();
  } catch (e) {
    Logger.log('パフォーマンス更新エラー: ' + e.message);
  }
}

/**
 * 手動投稿実行 (メニューから呼び出し)
 */
function manualPostExecution() {
  var ui = SpreadsheetApp.getUi();
  var response = ui.alert(
    '手動投稿実行',
    '現在時刻にスケジュールされた投稿を実行します。\n続行しますか？',
    ui.ButtonSet.YES_NO
  );

  if (response !== ui.Button.YES) return;

  scheduledPostExecution();
  ui.alert('投稿処理が完了しました。\n投稿スケジュールシートと投稿履歴シートを確認してください。');
}

/**
 * GAS トリガーをセットアップ (毎日 9:00, 12:00, 18:00)
 */
function setupTriggers() {
  // 既存トリガーを削除
  removeTriggers_();

  var scheduleHours = (getConfig(CONFIG_KEYS.POST_SCHEDULE_HOURS) || '9,12,18').split(',');

  scheduleHours.forEach(function(hourStr) {
    var hour = parseInt(hourStr.trim(), 10);
    if (isNaN(hour) || hour < 0 || hour > 23) return;

    ScriptApp.newTrigger('scheduledPostExecution')
      .timeBased()
      .everyDays(1)
      .atHour(hour)
      .create();
  });

  // パフォーマンス更新用トリガー (毎日21:00)
  ScriptApp.newTrigger('updateAllPerformance')
    .timeBased()
    .everyDays(1)
    .atHour(21)
    .create();

  SpreadsheetApp.getUi().alert(
    'トリガーを設定しました。\n'
    + '投稿実行: 毎日 ' + scheduleHours.join(':00, ') + ':00\n'
    + 'パフォーマンス更新: 毎日 21:00'
  );
}

/**
 * 全トリガーを削除 (内部用)
 * @private
 */
function removeTriggers_() {
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function(trigger) {
    var handler = trigger.getHandlerFunction();
    if (handler === 'scheduledPostExecution' || handler === 'updateAllPerformance') {
      ScriptApp.deleteTrigger(trigger);
    }
  });
}

/**
 * トリガー削除 (メニューから呼び出し)
 */
function removeTriggers() {
  removeTriggers_();
  SpreadsheetApp.getUi().alert('全てのトリガーを削除しました。');
}
