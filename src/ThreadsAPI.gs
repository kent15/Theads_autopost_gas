/**
 * ThreadsAPI.gs - Threads API 連携モジュール
 * Meta Threads API を使用してテキスト投稿を行う
 */

var THREADS_API_BASE = 'https://graph.threads.net/v1.0';

/**
 * Threads に投稿を作成する (2ステップ: コンテナ作成 → 公開)
 * @param {string} text - 投稿テキスト
 * @param {string} accessToken - アクセストークン
 * @param {string} userId - Threads ユーザー ID
 * @return {Object} { success: boolean, postId: string|null, error: string|null }
 */
function postToThreads(text, accessToken, userId) {
  try {
    // Step 1: メディアコンテナ作成
    var containerUrl = THREADS_API_BASE + '/' + userId + '/threads';
    var containerPayload = {
      media_type: 'TEXT',
      text: text,
      access_token: accessToken,
    };

    var containerResponse = UrlFetchApp.fetch(containerUrl, {
      method: 'post',
      payload: containerPayload,
      muteHttpExceptions: true,
    });

    var containerResult = JSON.parse(containerResponse.getContentText());

    if (containerResponse.getResponseCode() !== 200) {
      return {
        success: false,
        postId: null,
        error: 'コンテナ作成失敗: ' + (containerResult.error ? containerResult.error.message : containerResponse.getContentText()),
      };
    }

    var containerId = containerResult.id;

    // Step 2: コンテナの公開
    var publishUrl = THREADS_API_BASE + '/' + userId + '/threads_publish';
    var publishPayload = {
      creation_id: containerId,
      access_token: accessToken,
    };

    var publishResponse = UrlFetchApp.fetch(publishUrl, {
      method: 'post',
      payload: publishPayload,
      muteHttpExceptions: true,
    });

    var publishResult = JSON.parse(publishResponse.getContentText());

    if (publishResponse.getResponseCode() !== 200) {
      return {
        success: false,
        postId: null,
        error: '公開失敗: ' + (publishResult.error ? publishResult.error.message : publishResponse.getContentText()),
      };
    }

    return {
      success: true,
      postId: publishResult.id,
      error: null,
    };

  } catch (e) {
    return {
      success: false,
      postId: null,
      error: '例外発生: ' + e.message,
    };
  }
}

/**
 * 投稿のインサイト (パフォーマンス) を取得
 * @param {string} postId - 投稿 ID
 * @param {string} accessToken - アクセストークン
 * @return {Object} { likes: number, views: number, replies: number, error: string|null }
 */
function getPostInsights(postId, accessToken) {
  try {
    var url = THREADS_API_BASE + '/' + postId + '/insights'
      + '?metric=likes,views,replies'
      + '&access_token=' + accessToken;

    var response = UrlFetchApp.fetch(url, {
      method: 'get',
      muteHttpExceptions: true,
    });

    if (response.getResponseCode() !== 200) {
      var errBody = JSON.parse(response.getContentText());
      return {
        likes: 0,
        views: 0,
        replies: 0,
        error: 'インサイト取得失敗: ' + (errBody.error ? errBody.error.message : response.getContentText()),
      };
    }

    var result = JSON.parse(response.getContentText());
    var metrics = { likes: 0, views: 0, replies: 0, error: null };

    if (result.data) {
      result.data.forEach(function(item) {
        if (item.name === 'likes') {
          metrics.likes = item.values && item.values[0] ? item.values[0].value : 0;
        } else if (item.name === 'views') {
          metrics.views = item.values && item.values[0] ? item.values[0].value : 0;
        } else if (item.name === 'replies') {
          metrics.replies = item.values && item.values[0] ? item.values[0].value : 0;
        }
      });
    }

    return metrics;

  } catch (e) {
    return {
      likes: 0,
      views: 0,
      replies: 0,
      error: '例外発生: ' + e.message,
    };
  }
}

/**
 * ユーザープロフィール情報を取得 (接続テスト用)
 * @param {string} accessToken - アクセストークン
 * @param {string} userId - ユーザー ID
 * @return {Object} プロフィール情報
 */
function getThreadsProfile(accessToken, userId) {
  try {
    var url = THREADS_API_BASE + '/' + userId
      + '?fields=id,username,threads_profile_picture_url'
      + '&access_token=' + accessToken;

    var response = UrlFetchApp.fetch(url, {
      method: 'get',
      muteHttpExceptions: true,
    });

    if (response.getResponseCode() !== 200) {
      return { error: 'プロフィール取得失敗: ' + response.getContentText() };
    }

    return JSON.parse(response.getContentText());

  } catch (e) {
    return { error: '例外発生: ' + e.message };
  }
}

/**
 * API 接続テスト
 */
function testThreadsConnection() {
  var accounts = getThreadsAccounts();
  if (accounts.length === 0) {
    SpreadsheetApp.getUi().alert('Threads アカウントが設定されていません。\n設定メニューから API 情報を登録してください。');
    return;
  }

  var messages = [];
  accounts.forEach(function(account) {
    var profile = getThreadsProfile(account.accessToken, account.userId);
    if (profile.error) {
      messages.push('❌ ' + account.name + ': ' + profile.error);
    } else {
      messages.push('✅ ' + account.name + ': @' + (profile.username || profile.id) + ' に接続成功');
    }
  });

  SpreadsheetApp.getUi().alert(messages.join('\n'));
}
