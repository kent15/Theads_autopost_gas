/**
 * SlackNotifier.gs - Slack 通知モジュール (オプション)
 * Incoming Webhook を使用して投稿結果を Slack に通知
 */

/**
 * Slack に通知を送信
 * @param {string} message - 通知メッセージ
 * @param {string} type - 通知タイプ ('success', 'error', 'info')
 */
function sendSlackNotification(message, type) {
  if (getConfig(CONFIG_KEYS.SLACK_ENABLED) !== 'true') return;

  var webhookUrl = getConfig(CONFIG_KEYS.SLACK_WEBHOOK_URL);
  if (!webhookUrl) return;

  var emoji = ':information_source:';
  var color = '#2196F3';
  if (type === 'success') {
    emoji = ':white_check_mark:';
    color = '#4CAF50';
  } else if (type === 'error') {
    emoji = ':x:';
    color = '#F44336';
  }

  var payload = {
    attachments: [
      {
        color: color,
        text: emoji + ' ' + message,
        footer: 'Threads 自動投稿システム',
        ts: Math.floor(Date.now() / 1000),
      },
    ],
  };

  try {
    UrlFetchApp.fetch(webhookUrl, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });
  } catch (e) {
    Logger.log('Slack 通知送信エラー: ' + e.message);
  }
}

/**
 * 投稿成功通知
 * @param {string} account - アカウント名
 * @param {string} content - 投稿内容 (先頭50文字)
 */
function notifyPostSuccess(account, content) {
  var truncated = String(content).substring(0, 50);
  sendSlackNotification(
    '*投稿成功* [' + account + ']\n' + truncated + (content.length > 50 ? '...' : ''),
    'success'
  );
}

/**
 * 投稿エラー通知
 * @param {string} account - アカウント名
 * @param {string} error - エラーメッセージ
 */
function notifyPostError(account, error) {
  sendSlackNotification(
    '*投稿エラー* [' + account + ']\n' + error,
    'error'
  );
}

/**
 * 日次サマリー通知
 * @param {number} successCount - 成功数
 * @param {number} errorCount - エラー数
 */
function notifyDailySummary(successCount, errorCount) {
  sendSlackNotification(
    '*本日の投稿サマリー*\n'
    + '成功: ' + successCount + ' 件\n'
    + 'エラー: ' + errorCount + ' 件',
    successCount > 0 && errorCount === 0 ? 'success' : (errorCount > 0 ? 'error' : 'info')
  );
}
