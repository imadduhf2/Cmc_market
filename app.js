const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const CATS = ["الكتب","الأدوات","الحواسيب","الهواتف","الملابس","إكسسوارات","خدمات"];
let me = null, recovery = false, channel = null;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const view = h => $("#app").innerHTML = h;
const toast = t => { $("#toast").textContent = t; $("#toast").style.display = "block"; setTimeout(() => $("#toast").style.display = "none", 4000); };
const run = async q => { const { data, error } = await q; if (error) { toast("وقع خطأ: " + error.message); throw error; } return data; };
const form = (id, fn) => $(id).onsubmit = async e => {
  e.preventDefault(); const b = e.target.querySelector("button"); b.disabled = true;
  try { await fn(Object.fromEntries(new FormData(e.target)), e.target); } finally { b.disabled = false; }
};
const opts = (list, sel) => list.map(c => `<option ${c === sel ? "selected" : ""}>${c}</option>`).join("");
const card = p => `<a class="item" href="#p/${p.id}"><img loading="lazy" src="${esc(p.images[0])}" alt=""><div>${esc(p.title)}<br><span class="price">${p.price} درهم</span>${p.sold ? " (تباع)" : ""}</div></a>`;
const grid = l => l.length ? `<div class="grid">${l.map(card).join("")}</div>` : "<p>ما كاين حتى إعلان هنا.</p>";

async function upload(file) {
  const path = `${me.id}/${crypto.randomUUID()}`;
  await run(db.storage.from("images").upload(path, file, { contentType: file.type }));
  return db.storage.from("images").getPublicUrl(path).data.publicUrl;
}

function authPage() {
  view(`<h2>دخول</h2><form id="in"><input name="email" type="email" placeholder="Gmail" required>
  <input name="password" type="password" placeholder="كلمة السر" required><button>دخل</button><a href="#" id="forgot">نسيت كلمة السر</a></form>
  <h2>حساب جديد</h2><form id="up"><input name="name" placeholder="الاسم الكامل" required><input name="filiere" placeholder="الشعبة (filière)" required>
  <input name="email" type="email" pattern=".+@gmail\\.com" placeholder="Gmail" required><input name="password" type="password" minlength="8" placeholder="كلمة السر (8 حروف على الأقل)" required>
  <input name="code" placeholder="كود المتدربين ديال CMC" required><button class="alt">صاوب الحساب</button></form>`);
  form("#in", async d => { await run(db.auth.signInWithPassword(d)); location.hash = "home"; });
  form("#up", async ({ email, password, ...data }) => {
    await run(db.auth.signUp({ email, password, options: { data, emailRedirectTo: location.origin + location.pathname } }));
    toast("شوف Gmail ديالك (حتى Spam) وكليكي على رابط التأكيد");
  });
  $("#forgot").onclick = async e => {
    e.preventDefault(); const email = $("#in [name=email]").value;
    if (!email) return toast("كتب الإيميل ديالك الأول");
    await run(db.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }));
    toast("صيفطنا ليك رابط فالإيميل");
  };
}

async function home() {
  view(`<div class="row"><input id="q" placeholder="قلب بالاسم"><select id="c"><option value="">كل التصنيفات</option>${opts(CATS)}</select>
  <select id="s"><option value="new">الجديد</option><option value="asc">من الأرخص</option><option value="desc">من الأغلى</option></select></div><div id="list"></div>`);
  let n = 0;
  const load = async () => {
    const mine = ++n, q = $("#q").value.trim(), c = $("#c").value, s = $("#s").value;
    let r = db.from("products").select().eq("sold", false).limit(100);
    if (q) r = r.ilike("title", `%${q}%`);
    if (c) r = r.eq("category", c);
    r = s === "new" ? r.order("created_at", { ascending: false }) : r.order("price", { ascending: s === "asc" });
    const data = await run(r);
    if (mine === n && $("#list")) $("#list").innerHTML = grid(data);
  };
  $("#q").oninput = $("#c").onchange = $("#s").onchange = load; load();
}

async function product(id) {
  const p = await run(db.from("products").select("*, seller:profiles!seller_id(*)").eq("id", id).single());
  const own = p.seller_id === me.id;
  view(`<div class="gallery">${p.images.map(u => `<img class="big" src="${esc(u)}" alt="">`).join("")}</div>
  <h2>${esc(p.title)}</h2><p class="price">${p.price} درهم ${p.sold ? "(تم البيع)" : ""}</p><p>${esc(p.category)}، ${esc(p.condition)}</p>
  <p style="white-space:pre-wrap">${esc(p.description)}</p><p>البائع: ${esc(p.seller.name)} (${esc(p.seller.filiere)})</p><div class="row">
  ${own ? `<a href="#edit/${p.id}">عدل</a><button class="alt" id="sold">${p.sold ? "رجعو للبيع" : "تم البيع"}</button><button class="red" id="del">مسح</button>`
  : `<button id="chat">تواصل مع البائع</button><button class="alt" id="fv">المفضلة</button><button class="red" id="rp">بلغ على الإعلان</button><button class="red" id="ru">بلغ على البائع</button>`}</div>`);
  if (own) {
    $("#sold").onclick = async () => { await run(db.from("products").update({ sold: !p.sold }).eq("id", id)); product(id); };
    $("#del").onclick = async () => { if (confirm("متأكد بغيتي تمسحو؟")) { await run(db.from("products").delete().eq("id", id)); location.hash = "home"; } };
    return;
  }
  $("#chat").onclick = async () => {
    let c = await run(db.from("conversations").select("id").eq("product_id", id).eq("buyer_id", me.id).maybeSingle());
    c ||= await run(db.from("conversations").insert({ product_id: p.id, seller_id: p.seller_id }).select("id").single());
    location.hash = "chat/" + c.id;
  };
  $("#fv").onclick = async () => {
    const k = { user_id: me.id, product_id: p.id };
    const old = await run(db.from("favorites").select().match(k));
    await run(old.length ? db.from("favorites").delete().match(k) : db.from("favorites").insert(k));
    toast(old.length ? "تحيد من المفضلة" : "تزاد للمفضلة");
  };
  const report = async target => {
    const reason = prompt("علاش كتبلغ؟");
    if (reason) { await run(db.from("reports").insert({ ...target, reason })); toast("وصل البلاغ للأدمين"); }
  };
  $("#rp").onclick = () => report({ product_id: p.id });
  $("#ru").onclick = () => report({ user_id: p.seller_id });
}

async function editor(id) {
  const p = id ? await run(db.from("products").select().eq("id", id).single()) : { images: [] };
  view(`<form id="f"><input name="title" placeholder="العنوان" maxlength="100" value="${esc(p.title)}" required>
  <textarea name="description" placeholder="الوصف" rows="5" required>${esc(p.description)}</textarea>
  <input name="price" type="number" min="0" step="0.5" placeholder="الثمن بالدرهم" value="${esc(p.price)}" required>
  <select name="category">${opts(CATS, p.category)}</select><select name="condition">${opts(["جديد","مستعمل"], p.condition)}</select>
  <label>الصور (حتى لـ 5، أقل من 3MB للوحدة)<input id="files" type="file" accept="image/jpeg,image/png,image/webp" multiple ${id ? "" : "required"}></label>
  <button>${id ? "سجل التعديلات" : "نشر الإعلان"}</button></form>`);
  form("#f", async d => {
    const files = [...$("#files").files];
    if (files.length > 5) return toast("غير 5 صور");
    const images = files.length ? await Promise.all(files.map(upload)) : p.images;
    const row = { ...d, images };
    const saved = await run((id ? db.from("products").update(row).eq("id", id) : db.from("products").insert(row)).select("id").single());
    location.hash = "p/" + saved.id;
  });
}

async function favorites() {
  const f = await run(db.from("favorites").select("products(*)"));
  view("<h2>المفضلة</h2>" + grid(f.map(x => x.products)));
}

async function chats() {
  const l = await run(db.from("conversations").select("id, buyer_id, products(title), buyer:profiles!buyer_id(name), seller:profiles!seller_id(name), messages(body, read, sender_id, created_at)"));
  const last = c => c.messages.sort((a, b) => a.created_at.localeCompare(b.created_at)).at(-1);
  l.sort((a, b) => (last(b)?.created_at || "").localeCompare(last(a)?.created_at || ""));
  view("<h2>المحادثات ديالي</h2>" + (l.map(c => `<p class="item"><a href="#chat/${c.id}"><div><b>${esc(c.buyer_id === me.id ? c.seller.name : c.buyer.name)}</b>، ${esc(c.products?.title || "إعلان ممسوح")}
  ${c.messages.some(m => !m.read && m.sender_id !== me.id) ? "(جديد)" : ""}<br>${esc(last(c)?.body)}</div></a></p>`).join("") || "<p>مازال ما عندك حتى محادثة.</p>"));
}

const bubble = m => `<div class="msg ${m.sender_id === me.id ? "me" : ""}">${esc(m.body)}</div>`;
async function chat(id) {
  const c = await run(db.from("conversations").select("*, products(id,title)").eq("id", id).single());
  const m = await run(db.from("messages").select().eq("conversation_id", id).order("created_at"));
  view(`<h3>${c.products ? `<a href="#p/${c.products.id}">${esc(c.products.title)}</a>` : "إعلان ممسوح"}</h3><div id="msgs">${m.map(bubble).join("")}</div>
  <form id="send"><input name="body" placeholder="كتب ميساج" maxlength="2000" required autocomplete="off"><button>صيفط</button></form>`);
  form("#send", async (d, f) => {
    const x = await run(db.from("messages").insert({ conversation_id: c.id, body: d.body }).select().single());
    $("#msgs").insertAdjacentHTML("beforeend", bubble(x)); f.reset(); f.scrollIntoView();
  });
  await run(db.from("messages").update({ read: true }).eq("conversation_id", id).neq("sender_id", me.id));
  badge(); $("#send").scrollIntoView();
}

async function profile() {
  const mine = await run(db.from("products").select().eq("seller_id", me.id));
  view(`<form id="f">${me.avatar ? `<img class="avatar" src="${esc(me.avatar)}" alt="">` : ""}<label>الصورة<input id="av" type="file" accept="image/*"></label>
  <input name="name" value="${esc(me.name)}" required><input name="filiere" value="${esc(me.filiere)}" placeholder="الشعبة">
  <input name="phone" value="${esc(me.phone)}" placeholder="الهاتف (اختياري)"><button>سجل</button></form>
  <div class="row"><button class="alt" id="nt">فعل الإشعارات</button><button class="red" id="out">خروج</button></div><h2>الإعلانات ديالي</h2>${grid(mine)}`);
  form("#f", async d => {
    const file = $("#av").files[0]; if (file) d.avatar = await upload(file);
    await run(db.from("profiles").update(d).eq("id", me.id)); Object.assign(me, d); toast("تسجل"); profile();
  });
  $("#nt").onclick = () => window.Notification ? Notification.requestPermission() : toast("المتصفح ما كيدعمش الإشعارات");
  $("#out").onclick = () => db.auth.signOut();
}

async function admin() {
  if (!me.is_admin) return home();
  const [r, u, p] = await Promise.all([run(db.from("reports").select()), run(db.from("profiles").select()), run(db.from("products").select("id,title"))]);
  view(`<h2>البلاغات</h2>${r.map(x => `<p>${esc(x.reason)}: ${x.product_id ? `<a href="#p/${x.product_id}">الإعلان</a>` : esc(u.find(y => y.id === x.user_id)?.name)} <button data-t="reports" data-id="${x.id}">تعالج</button></p>`).join("") || "<p>ما كاين بلاغات.</p>"}
  <h2>الإعلانات</h2>${p.map(x => `<p><a href="#p/${x.id}">${esc(x.title)}</a> <button class="red" data-t="products" data-id="${x.id}">مسح</button></p>`).join("")}
  <h2>المستخدمين</h2>${u.filter(x => x.id !== me.id).map(x => `<p>${esc(x.name)} (${esc(x.filiere)}) <button class="red" data-user="${x.id}">مسح الحساب</button></p>`).join("")}`);
  $("#app").querySelectorAll("button").forEach(b => b.onclick = async () => {
    if (!confirm("متأكد؟")) return;
    await run(b.dataset.user ? db.rpc("admin_delete_user", { uid: b.dataset.user }) : db.from(b.dataset.t).delete().eq("id", b.dataset.id));
    admin();
  });
}

async function badge() {
  const { count } = await db.from("messages").select("id", { count: "exact", head: true }).eq("read", false).neq("sender_id", me.id);
  $("#badge").textContent = count ? `(${count})` : "";
}

function listen() {
  channel = db.channel("inbox").on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, ({ new: m }) => {
    if (m.sender_id === me.id) return;
    if (location.hash === "#chat/" + m.conversation_id) {
      $("#msgs")?.insertAdjacentHTML("beforeend", bubble(m));
      db.from("messages").update({ read: true }).eq("id", m.id).then(badge);
    } else {
      badge(); toast("ميساج جديد: " + m.body.slice(0, 60));
      if (window.Notification?.permission === "granted" && document.hidden) try { new Notification("CMC Market", { body: m.body }); } catch {}
    }
  }).subscribe();
}

async function route() {
  const { data: { session } } = await db.auth.getSession();
  if (recovery) {
    view(`<form id="f"><input name="password" type="password" minlength="8" placeholder="كلمة السر الجديدة" required><button>بدل كلمة السر</button></form>`);
    return form("#f", async d => { await run(db.auth.updateUser(d)); recovery = false; toast("تبدلات"); location.hash = "home"; route(); });
  }
  if (session && !me) {
    me = await run(db.from("profiles").select().eq("id", session.user.id).single());
    listen(); badge();
  }
  if (!session) { me = null; if (channel) db.removeChannel(channel); channel = null; }
  $("#nav").hidden = !me; $("#adm").hidden = !me?.is_admin;
  if (!me) return authPage();
  if (me.banned) return view("<p>الحساب ديالك موقوف.</p>");
  const [page, id] = location.hash.slice(1).split("/");
  const pages = { new: () => editor(), edit: editor, p: product, fav: favorites, chats, chat, profile, admin };
  (pages[page] || home)(id);
}
db.auth.onAuthStateChange(e => {
  if (e === "PASSWORD_RECOVERY") recovery = true;
  if (["PASSWORD_RECOVERY", "SIGNED_OUT", "INITIAL_SESSION"].includes(e)) setTimeout(route);
});
addEventListener("hashchange", route);
