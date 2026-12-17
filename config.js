// ضع بيانات مشروع Supabase هنا (Project Settings → API).
// استخدم مفتاح anon / publishable فقط — لا تضع service_role أبدًا.
window.APP_CONFIG = {
  // مفتاح وضع التجربة: true = يظهر خيار «وضع تجربة (بيانات محلية)» في شاشة الدخول ويشتغل الدخول المحلي.
  // بدّله لـ false (سطر واحد) قبل أي عرض رسمي — الخيار والشريط بيختفوا فورًا، والدخول يرجع للسحابة بس.
  DEMO_LOCAL_MODE: false,
  SUPABASE_URL: 'https://nxuuypdorxbndxjvjtvw.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_G9CUaKcX25TYCRQWsEksSA_P_6795e6',
  // مفتاح VAPID العام لإشعارات الموبايل — عام بطبيعته (المفتاح الخاص في أسرار Supabase مش هنا)
  VAPID_PUBLIC_KEY: 'BJB2MqLFTynyAxeG1EiP6hba9Xw5Hf_rF3KYCF7kdTYqIGVzzhDwo_BYlxIrqjDwuplWd6SkrHkCwIO9crb6wTo',
  LOGIN_DOMAIN: 'helpdesk.local' // يُستخدم داخليًا لتحويل اسم المستخدم إلى بريد
};
