/**
 * Config.gs - 設定管理モジュール
 * GAS Script Properties を使用して API キーや設定を管理
 */

/**
 * 全設定キーの定義
 */
var CONFIG_KEYS = {
  // Threads API
  THREADS_ACCESS_TOKEN: 'THREADS_ACCESS_TOKEN',
  THREADS_USER_ID: 'THREADS_USER_ID',

  // 複数アカウント対応 (JSON配列)
  THREADS_ACCOUNTS: 'THREADS_ACCOUNTS',

  // Claude API (オプション)
  ANTHROPIC_API_KEY: 'ANTHROPIC_API_KEY',
  CLAUDE_MODEL: 'CLAUDE_MODEL',

  // Slack (オプション)
  SLACK_WEBHOOK_URL: 'SLACK_WEBHOOK_URL',
  SLACK_ENABLED: 'SLACK_ENABLED',

  // スプレッドシート
  SPREADSHEET_ID: 'SPREADSHEET_ID',

  // 投稿設定
  POST_SCHEDULE_HOURS: 'POST_SCHEDULE_HOURS',
};

/**
 * デフォルト設定値
 */
var CONFIG_DEFAULTS = {
  CLAUDE_MODEL: 'claude-sonnet-4-5-20250929',
  SLACK_ENABLED: 'false',
  POST_SCHEDULE_HOURS: '9,12,18',
};

/**
 * 設定値を取得
 * @param {string} key - 設定キー
 * @return {string|null} 設定値
 */
function getConfig(key) {
  var props = PropertiesService.getScriptProperties();
  var value = props.getProperty(key);
  if (value === null && CONFIG_DEFAULTS[key]) {
    return CONFIG_DEFAULTS[key];
  }
  return value;
}

/**
 * 設定値を保存
 * @param {string} key - 設定キー
 * @param {string} value - 設定値
 */
function setConfig(key, value) {
  var props = PropertiesService.getScriptProperties();
  props.setProperty(key, value);
}

/**
 * 複数設定を一括保存
 * @param {Object} configs - {key: value} のオブジェクト
 */
function setConfigs(configs) {
  var props = PropertiesService.getScriptProperties();
  props.setProperties(configs);
}

/**
 * Threads アカウント一覧を取得
 * 複数アカウント対応: THREADS_ACCOUNTS に JSON 配列を格納
 * 単一アカウントの場合は THREADS_ACCESS_TOKEN / THREADS_USER_ID を使用
 * @return {Array<Object>} [{name, accessToken, userId}, ...]
 */
function getThreadsAccounts() {
  var accountsJson = getConfig(CONFIG_KEYS.THREADS_ACCOUNTS);
  if (accountsJson) {
    try {
      return JSON.parse(accountsJson);
    } catch (e) {
      Logger.log('THREADS_ACCOUNTS のパースに失敗: ' + e.message);
    }
  }

  // フォールバック: 単一アカウント設定
  var token = getConfig(CONFIG_KEYS.THREADS_ACCESS_TOKEN);
  var userId = getConfig(CONFIG_KEYS.THREADS_USER_ID);
  if (token && userId) {
    return [{ name: 'default', accessToken: token, userId: userId }];
  }

  return [];
}

/**
 * 設定ダイアログを表示 (スプレッドシートのメニューから呼び出し)
 */
function showConfigDialog() {
  var html = HtmlService.createHtmlOutput(buildConfigHtml_())
    .setWidth(500)
    .setHeight(600)
    .setTitle('Threads 自動投稿 - 設定');
  SpreadsheetApp.getUi().showModalDialog(html, 'Threads 自動投稿 - 設定');
}

/**
 * 設定画面の HTML を生成
 * @return {string} HTML 文字列
 * @private
 */
function buildConfigHtml_() {
  var currentToken = getConfig(CONFIG_KEYS.THREADS_ACCESS_TOKEN) || '';
  var currentUserId = getConfig(CONFIG_KEYS.THREADS_USER_ID) || '';
  var currentAnthropicKey = getConfig(CONFIG_KEYS.ANTHROPIC_API_KEY) || '';
  var currentSlackUrl = getConfig(CONFIG_KEYS.SLACK_WEBHOOK_URL) || '';
  var slackEnabled = getConfig(CONFIG_KEYS.SLACK_ENABLED) === 'true';

  return '<style>'
    + 'body { font-family: Arial, sans-serif; padding: 16px; }'
    + 'label { display: block; margin-top: 12px; font-weight: bold; }'
    + 'input[type=text], input[type=password] { width: 100%; padding: 8px; margin-top: 4px; box-sizing: border-box; }'
    + 'button { margin-top: 16px; padding: 10px 24px; background: #1877f2; color: white; border: none; cursor: pointer; border-radius: 4px; }'
    + 'button:hover { background: #166fe5; }'
    + '.section { border-bottom: 1px solid #ddd; padding-bottom: 12px; margin-bottom: 12px; }'
    + '</style>'
    + '<div class="section">'
    + '<h3>Threads API 設定</h3>'
    + '<label>Access Token</label>'
    + '<input type="password" id="token" value="' + currentToken + '">'
    + '<label>User ID</label>'
    + '<input type="text" id="userId" value="' + currentUserId + '">'
    + '</div>'
    + '<div class="section">'
    + '<h3>Claude API 設定 (オプション)</h3>'
    + '<label>Anthropic API Key</label>'
    + '<input type="password" id="anthropicKey" value="' + currentAnthropicKey + '">'
    + '</div>'
    + '<div class="section">'
    + '<h3>Slack 通知 (オプション)</h3>'
    + '<label>Webhook URL</label>'
    + '<input type="text" id="slackUrl" value="' + currentSlackUrl + '">'
    + '<label><input type="checkbox" id="slackEnabled" ' + (slackEnabled ? 'checked' : '') + '> Slack 通知を有効にする</label>'
    + '</div>'
    + '<button onclick="saveSettings()">保存</button>'
    + '<script>'
    + 'function saveSettings() {'
    + '  var settings = {'
    + '    "' + CONFIG_KEYS.THREADS_ACCESS_TOKEN + '": document.getElementById("token").value,'
    + '    "' + CONFIG_KEYS.THREADS_USER_ID + '": document.getElementById("userId").value,'
    + '    "' + CONFIG_KEYS.ANTHROPIC_API_KEY + '": document.getElementById("anthropicKey").value,'
    + '    "' + CONFIG_KEYS.SLACK_WEBHOOK_URL + '": document.getElementById("slackUrl").value,'
    + '    "' + CONFIG_KEYS.SLACK_ENABLED + '": document.getElementById("slackEnabled").checked.toString()'
    + '  };'
    + '  google.script.run.withSuccessHandler(function() {'
    + '    alert("設定を保存しました");'
    + '    google.script.host.close();'
    + '  }).saveConfigFromDialog(settings);'
    + '}'
    + '</script>';
}

/**
 * 設定ダイアログからの保存処理
 * @param {Object} settings - 設定オブジェクト
 */
function saveConfigFromDialog(settings) {
  setConfigs(settings);
}
