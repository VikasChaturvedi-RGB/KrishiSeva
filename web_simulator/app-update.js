// ============================================================================
// MRIDAK — "UPDATE THE APP" SCREEN (Android app only)
// Not loaded by the website: AppUpdate.kt adds this file to the page when the
// installed app is older than android_app/min-version.txt. It covers the app until
// the farmer installs the new one. Never shown offline, so nobody is locked out
// in a field without network; the farm stays saved when the app is updated.
// ============================================================================
(function () {
  'use strict';
  if (document.getElementById('appUpdateScreen')) return;
  var APK = 'https://github.com/VikasChaturvedi-RGB/KrishiSeva/releases/latest/download/krishi-sahayak-mlkit-release.apk';
  var el = document.createElement('div');
  el.id = 'appUpdateScreen';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#fff;color:#1b2a1f;display:flex;flex-direction:column;justify-content:center;gap:16px;padding:24px;overflow:auto;text-align:center;font-size:17px;line-height:1.55';
  el.innerHTML =
    '<div style="font-size:52px;color:#14532d"><i class="fa-solid fa-circle-arrow-down"></i></div>' +
    '<h2 style="margin:0;font-size:24px">ऐप अपडेट करें</h2>' +
    '<p style="margin:0">यह ऐप पुराना हो गया है। नए ऐप में आपके खेत के मौसम अलर्ट सीधे फ़ोन पर आएंगे।</p>' +
    '<a id="appUpdateBtn" href="' + APK + '" style="display:block;padding:16px;border-radius:14px;background:#14532d;color:#fff;font-weight:700;font-size:19px;text-decoration:none">नया ऐप डाउनलोड करें</a>' +
    '<ol style="margin:0;padding-left:24px;text-align:left"><li>ऊपर का हरा बटन दबाएं।</li><li>डाउनलोड पूरा होने पर फ़ाइल खोलें।</li><li>"इंस्टॉल" या "अपडेट" दबाएं।</li></ol>' +
    '<p style="margin:0;font-size:15px;color:#4b5a50">आपका खेत और डायरी सुरक्षित रहेंगे। पुराना ऐप न हटाएं।</p>' +
    '<p style="margin:0;font-size:14px;color:#4b5a50">करीब 60 MB। हो सके तो वाई-फ़ाई से करें।</p>';
  document.body.appendChild(el);
  document.documentElement.style.overflow = 'hidden';
  document.getElementById('appUpdateBtn').focus();
})();
