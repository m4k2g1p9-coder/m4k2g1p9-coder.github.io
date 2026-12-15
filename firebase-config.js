/* =====================================================================
   방명록·댓글용 Firebase 설정
   ---------------------------------------------------------------------
   ▶ FIREBASE_CONFIG: Firebase 콘솔 > 프로젝트 설정 > 내 앱 > SDK 설정의
     firebaseConfig 값을 그대로 붙여 넣으세요. null이면 방명록이 '준비 중'으로 나옵니다.
     (이 값은 원래 웹페이지에 공개되는 값입니다. 실제 보호는 Firestore 보안 규칙이 합니다.)
   ▶ RECAPTCHA_SITE_KEY: App Check(reCAPTCHA v3) 사이트 키. 비우면 App Check를 쓰지 않습니다.
   ▶ ADMIN_UIDS: 관리자 UID. admin.html에서 구글로 로그인하면 내 UID가 나옵니다.
     여기에 넣으면 글마다 삭제 버튼이 보입니다(실제 삭제 권한은 보안 규칙이 정합니다).
   ===================================================================== */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyAaYVTyKxqcoNtjOIlPYUUczrf16xneM2M",
  authDomain: "guest-3e69e.firebaseapp.com",
  projectId: "guest-3e69e",
  storageBucket: "guest-3e69e.firebasestorage.app",
  messagingSenderId: "30522560474",
  appId: "1:30522560474:web:5b288ac90b9a2b1ecdfae3",
};
window.RECAPTCHA_SITE_KEY = "";
window.ADMIN_UIDS = ["pFgXNhvyi2fgpHTA4LuubBd5FY62", "JuTuwUUk5bOASyu4JZKbJSOckIk2"];
