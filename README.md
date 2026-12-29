# CMC Market Tamansourt

## التشغيل
1. صاوب حساب ومشروع فـ supabase.com.
2. SQL Editor: بدل الكود `CMC-TAMANSOURT-2026` فـ schema.sql، لصق الملف كامل ودير Run.
3. Authentication > Providers > Email: خلي "Confirm email" شاعل.
4. مهم: Authentication > SMTP Settings: دير SMTP ديالك، وإلا الإيميلات ما غاتوصلش للمتدربين. مع Gmail:
   host `smtp.gmail.com`، port `465`، user الإيميل ديالك، password هو "App Password" من حساب Google (خاص 2-Step Verification).
5. حط URL و key فـ config.js (Project Settings > API).
6. حط الفولدر فـ app.netlify.com/drop.
7. Authentication > URL Configuration: حط رابط الموقع فـ Site URL و Redirect URLs.

## كيفاش تولي أدمين
صاوب حساب عادي من الموقع وأكدو، ومن بعد فـ SQL Editor:

    update profiles set is_admin=true
    where id=(select id from auth.users where email='you@gmail.com');

حدث الصفحة، غادي يبان ليك "الإدارة".

## التعديل من بعد
- الألوان: السطر `:root` فـ index.html
- التصنيفات: `CATS` فـ app.js
- كود المتدربين: `update settings set code='...';`
- أي تعديل: بدل الملف وعاود حطو فـ Netlify (Deploys).

## التجربة قبل ما تنشرو
جرب بجوج حسابات: التأكيد، نسيت كلمة السر، نشر إعلان بالصور، ميساج بيناتهم، المفضلة، البلاغ، ولوحة الأدمين.
