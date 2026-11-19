/* 京东 · 首页交互（本地实现版）
 * 数据来自 data.js (window.SEED)；登录/购物车走 localStorage 演示会话。
 * 后续接入云端：把 SEED 读取替换为 cloud.database 查询、登录替换为 cloud.auth 即可。
 */
(function () {
  "use strict";
  var SEED = window.SEED || { banners: [], categories: [], products: [], promotions: [] };
  var $ = function (id) { return document.getElementById(id); };

  // ---------- 京东风格演示配置（仅用于视觉还原，不影响数据层） ----------
  var JD = {
    channels: ["京东超市", "京东生鲜", "京东国际", "京东家电", "京东买菜", "京东健康", "京东汽车", "京东图书", "京东工业"],
    hotWords: ["京东秒杀", "京东超市", "蓝牙耳机", "运动手表", "氮化镓", "卫衣", "冰糖橙", "面膜", "瑜伽垫", "移动电源"],
    news: [
      "京东 11.18 周年庆 全场低至 5 折",
      "PLUS 会员专享 立减 50 元券",
      "京东秒杀 每日 10/20 点准时开抢",
      "新人首单包邮 再领 100 元礼包",
      "京东物流 211 限时达 今日下单明日达"
    ],
    flyouts: {
      digital: [["手机通讯", ["手机", "游戏手机", "老人机", "以旧换新"]], ["电脑办公", ["笔记本", "平板", "显示器", "键鼠"]], ["智能设备", ["智能手表", "耳机", "音箱", "充电"]], ["影音娱乐", ["相机", "投影", "智能屏"]]],
      fashion: [["女装", ["连衣裙", "卫衣", "衬衫", "半身裙"]], ["男装", ["T恤", "夹克", "牛仔裤", "休闲裤"]], ["鞋包", ["跑步鞋", "皮鞋", "双肩包", "钱包"]]],
      food: [["生鲜", ["水果", "蔬菜", "海鲜", "肉禽"]], ["食品", ["零食", "坚果", "咖啡", "茶饮"]], ["酒水", ["白酒", "红酒", "啤酒", "饮料"]]],
      home: [["家居", ["收纳", "床品", "灯具", "布艺"]], ["厨具", ["锅具", "餐具", "刀具", "保鲜"]], ["家具", ["沙发", "桌椅", "床垫", "衣柜"]]],
      beauty: [["护肤", ["面膜", "精华", "面霜", "防晒"]], ["彩妆", ["口红", "粉底", "眼影", "卸妆"]], ["个护", ["洗发", "沐浴", "牙膏", "纸巾"]]],
      sports: [["运动", ["跑步鞋", "瑜伽垫", "健身", "球类"]], ["户外", ["登山", "骑行", "露营", "钓鱼"]], ["器材", ["哑铃", "护具", "水壶"]]]
    }
  };
  function catNameById(id) {
    var c = SEED.categories.filter(function (x) { return x.id === id; })[0];
    return c ? c.name : "";
  }

  // ---------- 状态 ----------
  var state = {
    catFilter: "all",
    keyword: "",
    slideIndex: 0,
    slideTimer: null,
  };

  // ---------- 工具 ----------
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function fmtPrice(n) { return "¥" + Number(n).toFixed(Number.isInteger(n) ? 0 : 2); }
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.hidden = true; }, 1800);
  }

  // ---------- 轮播 ----------
  function renderBanners() {
    var slides = $("slides");
    var dots = $("carDots");
    slides.innerHTML = "";
    dots.innerHTML = "";
    SEED.banners.forEach(function (b, i) {
      var div = document.createElement("div");
      div.className = "slide";
      div.style.background = b.gradient;
      div.innerHTML =
        '<span class="badge">' + esc(b.badge) + "</span>" +
        "<h3>" + esc(b.title) + "</h3>" +
        "<p>" + esc(b.subtitle) + "</p>";
      slides.appendChild(div);

      var dot = document.createElement("button");
      dot.className = "dot" + (i === 0 ? " active" : "");
      dot.setAttribute("aria-label", "第" + (i + 1) + "张");
      dot.addEventListener("click", function () { goSlide(i); });
      dots.appendChild(dot);
    });
    Array.prototype.forEach.call(slides.children, function (s, idx) {
      s.classList.toggle("active", idx === 0);
    });
    state.slideIndex = 0;
    startAuto();
  }
  function goSlide(i) {
    var n = SEED.banners.length;
    if (!n) return;
    state.slideIndex = (i + n) % n;
    Array.prototype.forEach.call($("slides").children, function (s, idx) {
      s.classList.toggle("active", idx === state.slideIndex);
    });
    Array.prototype.forEach.call($("carDots").children, function (d, idx) {
      d.className = "dot" + (idx === state.slideIndex ? " active" : "");
    });
    startAuto();
  }
  function startAuto() {
    clearInterval(state.slideTimer);
    if (SEED.banners.length > 1) {
      state.slideTimer = setInterval(function () { goSlide(state.slideIndex + 1); }, 4000);
    }
  }

  // ---------- 分类导航 ----------
  function renderCats() {
    var nav = $("catNav");
    nav.innerHTML = "";
    var all = [{ id: "all", name: "全部", emoji: "🏠" }].concat(SEED.categories);
    all.forEach(function (c) {
      var btn = document.createElement("button");
      btn.className = "cat-chip" + (c.id === state.catFilter ? " active" : "");
      btn.textContent = c.emoji + " " + c.name;
      btn.addEventListener("click", function () {
        hideFlyout();
        state.catFilter = c.id;
        renderCats();
        renderProducts();
        var cEl = document.querySelector(".container");
        if (cEl) window.scrollTo({ top: cEl.offsetTop - 64, behavior: "smooth" });
      });
      // 京东经典：悬停分类显示二级菜单
      if (c.id !== "all" && JD.flyouts[c.id]) {
        btn.addEventListener("mouseenter", function () { clearTimeout(flyoutTimer); showFlyout(c.id); });
        btn.addEventListener("mouseleave", scheduleHideFlyout);
      }
      nav.appendChild(btn);
    });
    var f = $("catFlyout");
    if (f) {
      f.addEventListener("mouseenter", function () { clearTimeout(flyoutTimer); });
      f.addEventListener("mouseleave", scheduleHideFlyout);
    }
  }

  // ---------- 顶部红色分类导航条（京东频道） ----------
  function renderMainNav() {
    var nav = $("mainnav");
    if (!nav) return;
    nav.innerHTML = "";
    var all = document.createElement("a");
    all.className = "mainnav-link all-cat";
    all.href = "#";
    all.innerHTML = '<span class="mc-ico">☰</span> 全部商品分类';
    all.addEventListener("click", function (e) {
      e.preventDefault();
      var cEl = document.querySelector(".container");
      if (cEl) window.scrollTo({ top: cEl.offsetTop - 64, behavior: "smooth" });
    });
    nav.appendChild(all);
    JD.channels.forEach(function (name) {
      var a = document.createElement("a");
      a.className = "mainnav-link";
      a.href = "#";
      a.textContent = name;
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var cEl = document.querySelector(".container");
        if (cEl) window.scrollTo({ top: cEl.offsetTop - 64, behavior: "smooth" });
      });
      nav.appendChild(a);
    });
  }

  // ---------- 热搜词 ----------
  function renderHotWords() {
    var box = $("hotWords");
    if (!box) return;
    box.innerHTML = '<span class="hw-label">热门搜索：</span>' +
      JD.hotWords.map(function (w) {
        return '<a href="#" data-kw="' + esc(w) + '">' + esc(w) + "</a>";
      }).join("");
    Array.prototype.forEach.call(box.querySelectorAll("a[data-kw]"), function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var kw = a.getAttribute("data-kw");
        state.keyword = kw;
        state.catFilter = "all";
        $("searchInput").value = kw;
        renderCats();
        renderProducts();
        var cEl = document.querySelector(".container");
        if (cEl) window.scrollTo({ top: cEl.offsetTop - 64, behavior: "smooth" });
      });
    });
  }

  // ---------- 京东快报 ----------
  function renderNews() {
    var box = $("newsList");
    if (!box) return;
    box.innerHTML = JD.news.map(function (n) {
      return '<li>' + esc(n) + "</li>";
    }).join("");
  }

  // ---------- 左侧分类悬停二级菜单（flyout） ----------
  var flyoutTimer = null;
  function showFlyout(id) {
    var data = JD.flyouts[id];
    var f = $("catFlyout");
    if (!data || !f) { hideFlyout(); return; }
    var html = '<div class="cf-title">' + esc(catNameById(id)) + " 分类</div><div class=\"cf-groups\">";
    data.forEach(function (g) {
      html += '<div class="cf-group"><b>' + esc(g[0]) + '</b><div class="cf-items">';
      g[1].forEach(function (it) {
        html += '<a href="#" data-kw="' + esc(it) + '">' + esc(it) + "</a>";
      });
      html += "</div></div>";
    });
    html += "</div>";
    f.innerHTML = html;
    f.hidden = false;
    Array.prototype.forEach.call(f.querySelectorAll("a[data-kw]"), function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var kw = a.getAttribute("data-kw");
        state.keyword = kw;
        state.catFilter = "all";
        $("searchInput").value = kw;
        hideFlyout();
        renderCats();
        renderProducts();
        var cEl = document.querySelector(".container");
        if (cEl) window.scrollTo({ top: cEl.offsetTop - 64, behavior: "smooth" });
      });
    });
  }
  function hideFlyout() {
    var f = $("catFlyout");
    if (f) f.hidden = true;
  }
  function scheduleHideFlyout() {
    clearTimeout(flyoutTimer);
    flyoutTimer = setTimeout(hideFlyout, 200);
  }

  // ---------- 限时秒杀楼层 ----------
  function renderFlash() {
    var grid = $("flashGrid");
    if (!grid) return;
    var hot = SEED.products.filter(function (p) { return p.hot; }).slice(0, 10);
    grid.innerHTML = hot.map(function (p) {
      var off = p.original && p.original > p.price ? Math.round((1 - p.price / p.original) * 100) : 0;
      return '<div class="flash-card" data-id="' + p.id + '">' +
        '<div class="thumb"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy" /></div>' +
        '<div class="body">' +
          '<div class="name">' + esc(p.name) + "</div>" +
          '<div class="price-row">' +
            '<span class="price"><small>¥</small>' + (Number.isInteger(p.price) ? p.price : p.price.toFixed(2)) + "</span>" +
            (p.original ? '<span class="original">' + fmtPrice(p.original) + "</span>" : "") +
          "</div>" +
          (off ? '<div class="off-tag">' + off + "% off</div>" : "") +
        "</div>" +
      "</div>";
    }).join("");
    Array.prototype.forEach.call(grid.querySelectorAll(".flash-card"), function (card) {
      card.addEventListener("click", function () {
        openDetail(parseInt(card.getAttribute("data-id"), 10));
      });
    });
  }

  // ---------- 商品 ----------
  function visibleProducts() {
    var kw = state.keyword.trim().toLowerCase();
    return SEED.products.filter(function (p) {
      var okCat = state.catFilter === "all" || p.category === state.catFilter;
      var okKw = !kw || p.name.toLowerCase().indexOf(kw) >= 0;
      return okCat && okKw;
    });
  }
  function renderProducts() {
    var grid = $("productGrid");
    var list = visibleProducts();
    grid.innerHTML = "";
    $("emptyTip").hidden = list.length > 0;
    list.forEach(function (p) {
      var card = document.createElement("div");
      card.className = "card";
      var off = p.original && p.original > p.price
        ? Math.round((1 - p.price / p.original) * 100) : 0;
      card.innerHTML =
        '<div class="thumb">' +
          (p.hot ? '<span class="hot-badge">🔥 热门</span>' : "") +
          '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" loading="lazy" />' +
        "</div>" +
        '<div class="body">' +
          '<div class="name">' + esc(p.name) + "</div>" +
          '<div class="meta">⭐ ' + p.rating + " · 已售 " + p.sales + "</div>" +
          '<div class="price-row">' +
            '<span class="price"><small>¥</small>' + (Number.isInteger(p.price) ? p.price : p.price.toFixed(2)) + "</span>" +
            (p.original ? '<span class="original">' + fmtPrice(p.original) + "</span>" : "") +
            (off ? '<span class="off-tag">' + off + "% off</span>" : "") +
          "</div>" +
          '<button class="add-btn" data-id="' + p.id + '">加入购物车</button>' +
        "</div>";
      card.querySelector(".add-btn").addEventListener("click", function (e) {
        e.stopPropagation();
        addToCart(p.id);
      });
      card.addEventListener("click", function () { openDetail(p.id); });
      grid.appendChild(card);
    });
    // 标题随筛选变化
    if (state.catFilter !== "all") {
      var c = SEED.categories.filter(function (x) { return x.id === state.catFilter; })[0];
      $("prodTitle").textContent = (c ? c.emoji + " " : "") + (c ? c.name : "商品");
      $("prodSub").textContent = "共 " + list.length + " 件商品";
    } else {
      $("prodTitle").textContent = "🔥 京东热卖";
      $("prodSub").textContent = "为你精选的全品类好物";
    }
  }

  // ---------- 促销 ----------
  function renderPromos() {
    var g = $("promoGrid");
    g.innerHTML = "";
    SEED.promotions.forEach(function (p) {
      var div = document.createElement("div");
      div.className = "promo";
      div.style.background = p.gradient;
      div.innerHTML =
        '<span class="p-badge">' + esc(p.badge) + "</span>" +
        "<h3>" + esc(p.title) + "</h3>" +
        '<div class="p-sub">' + esc(p.subtitle) + "</div>" +
        '<div class="p-desc">' + esc(p.desc) + "</div>";
      g.appendChild(div);
    });
  }

  // ---------- 购物车（本地演示） ----------
  function getCart() {
    try { return JSON.parse(localStorage.getItem("yc_cart") || "{}"); }
    catch (e) { return {}; }
  }
  function saveCart(c) { localStorage.setItem("yc_cart", JSON.stringify(c)); }
  function cartTotal() {
    var c = getCart(), n = 0;
    for (var k in c) n += c[k];
    return n;
  }
  function refreshCart() { $("cartCount").textContent = cartTotal(); }
  function addToCart(id) {
    if (!getSession()) { openLogin(); toast("请先登录后再加入购物车"); return; }
    var c = getCart();
    c[id] = (c[id] || 0) + 1;
    saveCart(c);
    refreshCart();
    toast("已加入购物车 🛒");
  }

  // ---------- 登录（本地演示会话） ----------
  function getUsers() {
    try { return JSON.parse(localStorage.getItem("yc_users") || "{}"); }
    catch (e) { return {}; }
  }
  function getSession() {
    try { return JSON.parse(localStorage.getItem("yc_session") || "null"); }
    catch (e) { return null; }
  }
  function setSession(u) {
    if (u) localStorage.setItem("yc_session", JSON.stringify(u));
    else localStorage.removeItem("yc_session");
    refreshUser();
  }
  function refreshUser() {
    var s = getSession();
    if (s) {
      $("loginBtn").hidden = true;
      $("userBox").hidden = false;
      $("userAvatar").textContent = (s.email || "U").charAt(0).toUpperCase();
      $("userName").textContent = s.email;
    } else {
      $("loginBtn").hidden = false;
      $("userBox").hidden = true;
    }
  }
  function openLogin() {
    $("loginMask").hidden = false;
    $("authMsg").textContent = "";
  }
  function closeLogin() { $("loginMask").hidden = true; }

  var mode = "login";
  function setMode(m) {
    mode = m;
    $("tabLogin").classList.toggle("active", m === "login");
    $("tabRegister").classList.toggle("active", m === "register");
    $("authSubmit").textContent = m === "login" ? "登录" : "注册";
    $("authHint").textContent = m === "login"
      ? "还没有账号？点击「注册」创建本地演示账号。"
      : "已有账号？点击「登录」直接进入。";
    $("authMsg").textContent = "";
  }

  function submitAuth() {
    var email = $("authEmail").value.trim();
    var pwd = $("authPwd").value;
    if (!email || !pwd) { $("authMsg").textContent = "请填写邮箱和密码"; return; }
    if (pwd.length < 6) { $("authMsg").textContent = "密码至少 6 位"; return; }
    var users = getUsers();
    if (mode === "register") {
      if (users[email]) { $("authMsg").textContent = "该邮箱已注册，请直接登录"; return; }
      users[email] = pwd; // 演示用明文，生产应使用云端鉴权
      localStorage.setItem("yc_users", JSON.stringify(users));
      setSession({ email: email });
      toast("注册成功，已登录 🎉");
      closeLogin();
    } else {
      if (!users[email] || users[email] !== pwd) {
        $("authMsg").textContent = "邮箱或密码错误";
        return;
      }
      setSession({ email: email });
      toast("登录成功 👋");
      closeLogin();
    }
  }

  // ---------- 商品详情 ----------
  function findProduct(id) {
    return SEED.products.filter(function (p) { return p.id === id; })[0] || null;
  }
  function openDetail(id) {
    var p = findProduct(id);
    if (!p) return;
    var off = p.original && p.original > p.price ? Math.round((1 - p.price / p.original) * 100) : 0;
    var specs = Object.keys(p.specs || {}).map(function (k) {
      return '<div class="sp"><b>' + esc(k) + "</b><span>" + esc(p.specs[k]) + "</span></div>";
    }).join("");
    $("detailBody").innerHTML =
      '<div class="detail-figure"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" /></div>' +
      '<div class="detail-info">' +
        '<div class="d-name">' + esc(p.name) + "</div>" +
        '<div class="d-meta">⭐ ' + p.rating + " · 已售 " + p.sales + " · 库存 " + p.stock + "</div>" +
        '<div class="d-price-row">' +
          '<span class="d-price"><small>¥</small>' + (Number.isInteger(p.price) ? p.price : p.price.toFixed(2)) + "</span>" +
          (p.original ? '<span class="d-original">' + fmtPrice(p.original) + "</span>" : "") +
          (off ? '<span class="d-off">' + off + "% off</span>" : "") +
        "</div>" +
        '<div class="d-desc">' + esc(p.desc) + "</div>" +
        '<div class="detail-specs">' + specs + "</div>" +
        '<div class="detail-buy">' +
          '<div class="stepper" id="dStepper">' +
            '<button type="button" data-d="-1">−</button>' +
            '<span class="qty" id="dQty">1</span>' +
            '<button type="button" data-d="1">+</button>' +
          "</div>" +
          '<button class="buy-btn cart" id="dAdd">加入购物车</button>' +
          '<button class="buy-btn now" id="dNow">立即购买</button>' +
        "</div>" +
      "</div>";
    var qty = 1;
    $("dStepper").addEventListener("click", function (e) {
      var d = e.target.getAttribute("data-d");
      if (!d) return;
      qty = Math.max(1, Math.min(p.stock, qty + parseInt(d, 10)));
      $("dQty").textContent = qty;
    });
    $("dAdd").addEventListener("click", function () {
      if (!getSession()) { closeDetail(); openLogin(); toast("请先登录后再加入购物车"); return; }
      var c = getCart();
      c[p.id] = (c[p.id] || 0) + qty;
      saveCart(c); refreshCart(); toast("已加入购物车 🛒");
    });
    $("dNow").addEventListener("click", function () {
      if (!getSession()) { closeDetail(); openLogin(); toast("请先登录后再结算"); return; }
      var c = getCart();
      c[p.id] = (c[p.id] || 0) + qty;
      saveCart(c); refreshCart(); closeDetail(); openCheckout();
    });
    $("detailMask").hidden = false;
  }
  function closeDetail() { $("detailMask").hidden = true; }

  // ---------- 购物车抽屉 ----------
  function cartItems() {
    var c = getCart();
    return Object.keys(c).map(function (id) {
      return { p: findProduct(parseInt(id, 10)), qty: c[id] };
    }).filter(function (it) { return it.p; });
  }
  function cartSubtotal() {
    return cartItems().reduce(function (s, it) { return s + it.p.price * it.qty; }, 0);
  }
  function openCart() {
    renderCart();
    $("cartMask").hidden = false;
  }
  function closeCart() { $("cartMask").hidden = true; }
  function renderCart() {
    var box = $("cartItems");
    var items = cartItems();
    if (!items.length) {
      box.innerHTML = '<div class="drawer-empty">购物车还是空的～<br>去挑点好物吧 🛍️</div>';
      $("cartFoot").innerHTML = "";
      return;
    }
    box.innerHTML = items.map(function (it) {
      var p = it.p;
      return '<div class="cart-row" data-id="' + p.id + '">' +
        '<div class="ci-img"><img src="' + esc(p.image) + '" alt="' + esc(p.name) + '" /></div>' +
        '<div class="ci-main">' +
          '<div class="ci-name">' + esc(p.name) + "</div>" +
          '<div class="ci-price">' + fmtPrice(p.price) + "</div>" +
          '<div class="ci-ctrl">' +
            '<div class="stepper">' +
              '<button type="button" data-d="-1">−</button>' +
              '<span class="qty">' + it.qty + "</span>" +
              '<button type="button" data-d="1">+</button>' +
            "</div>" +
            '<button class="ci-del" data-del="' + p.id + '">删除</button>' +
          "</div>" +
        "</div>" +
      "</div>";
    }).join("");
    Array.prototype.forEach.call(box.querySelectorAll(".stepper button"), function (b) {
      b.addEventListener("click", function () {
        var row = b.closest(".cart-row");
        changeQty(parseInt(row.getAttribute("data-id"), 10), parseInt(b.getAttribute("data-d"), 10));
      });
    });
    Array.prototype.forEach.call(box.querySelectorAll(".ci-del"), function (b) {
      b.addEventListener("click", function () { removeFromCart(parseInt(b.getAttribute("data-del"), 10)); });
    });
    $("cartFoot").innerHTML =
      '<div class="sum"><span>合计（' + cartTotal() + " 件）</span><span class=\"total\">" + fmtPrice(cartSubtotal()) + "</span></div>" +
      '<button class="checkout-btn" id="goCheckout">去结算</button>';
    $("goCheckout").addEventListener("click", function () { closeCart(); openCheckout(); });
  }
  function changeQty(id, delta) {
    var c = getCart();
    var p = findProduct(id);
    var q = (c[id] || 0) + delta;
    if (p) q = Math.min(p.stock, q);
    if (q <= 0) delete c[id];
    else c[id] = q;
    saveCart(c); refreshCart(); renderCart();
  }
  function removeFromCart(id) {
    var c = getCart();
    delete c[id];
    saveCart(c); refreshCart(); renderCart();
    toast("已从购物车移除");
  }

  // ---------- 结算 ----------
  function openCheckout() {
    if (!cartItems().length) { toast("购物车是空的"); return; }
    if (!getSession()) { openLogin(); toast("请先登录后再结算"); return; }
    var s = getSession();
    var subtotal = cartSubtotal();
    var ship = subtotal >= 99 ? 0 : 8;
    var total = subtotal + ship;
    $("checkoutBody").innerHTML =
      "<h3>提交订单</h3>" +
      '<div class="co-field"><label>收货人</label><input id="coName" placeholder="请输入姓名" value="' + esc((s.email || "").split("@")[0]) + '" /></div>' +
      '<div class="co-field"><label>手机号</label><input id="coPhone" placeholder="11 位手机号" inputmode="numeric" /></div>' +
      '<div class="co-field"><label>收货地址</label><textarea id="coAddr" placeholder="省 / 市 / 区 详细地址"></textarea></div>' +
      '<div class="co-pay">' +
        '<label><input type="radio" name="pay" value="微信支付" checked><span>💚 微信支付</span></label>' +
        '<label><input type="radio" name="pay" value="支付宝"><span>🔵 支付宝</span></label>' +
        '<label><input type="radio" name="pay" value="货到付款"><span>📦 货到付款</span></label>' +
      "</div>" +
      '<div class="co-summary">' +
        '<div class="line"><span>商品 ' + cartTotal() + " 件</span><span>" + fmtPrice(subtotal) + "</span></div>" +
        '<div class="line"><span>运费</span><span>' + (ship ? fmtPrice(ship) : "包邮") + "</span></div>" +
        '<div class="line total"><span>应付</span><span>' + fmtPrice(total) + "</span></div>" +
      "</div>" +
      '<button class="co-submit" id="coSubmit">提交订单 · ' + fmtPrice(total) + "</button>";
    $("coSubmit").addEventListener("click", submitOrder);
    $("checkoutMask").hidden = false;
  }
  function closeCheckout() { $("checkoutMask").hidden = true; }
  function submitOrder() {
    var name = $("coName").value.trim();
    var phone = $("coPhone").value.trim();
    var addr = $("coAddr").value.trim();
    if (!name) { toast("请填写收货人"); return; }
    if (!/^1\d{10}$/.test(phone)) { toast("请填写正确的手机号"); return; }
    if (!addr) { toast("请填写收货地址"); return; }
    var payEl = document.querySelector('input[name="pay"]:checked');
    var pay = payEl ? payEl.value : "微信支付";
    var subtotal = cartSubtotal();
    var ship = subtotal >= 99 ? 0 : 8;
    var total = subtotal + ship;
    var order = {
      id: "YC" + String(Date.now()).slice(-10),
      time: new Date().toISOString(),
      name: name, phone: phone, addr: addr, pay: pay,
      items: cartItems().map(function (it) { return { id: it.p.id, name: it.p.name, price: it.p.price, qty: it.qty }; }),
      subtotal: subtotal, ship: ship, total: total,
    };
    var orders = [];
    try { orders = JSON.parse(localStorage.getItem("yc_orders") || "[]"); } catch (e) {}
    orders.unshift(order);
    localStorage.setItem("yc_orders", JSON.stringify(orders));
    localStorage.removeItem("yc_cart");
    refreshCart();
    $("checkoutBody").innerHTML =
      '<div class="co-success">' +
        '<div class="ok">✅</div>' +
        "<h3>下单成功！</h3>" +
        '<p>订单号 <span class="oid">' + order.id + "</span></p>" +
        "<p>" + esc(pay) + " · 应付 " + fmtPrice(total) + "</p>" +
        "<p>我们会尽快为你打包发货 🚚</p>" +
        '<button id="coDone">完成</button>' +
      "</div>";
    $("coDone").addEventListener("click", closeCheckout);
  }

  // ---------- 事件绑定 ----------
  function bind() {
    $("carPrev").addEventListener("click", function () { goSlide(state.slideIndex - 1); });
    $("carNext").addEventListener("click", function () { goSlide(state.slideIndex + 1); });

    $("searchForm").addEventListener("submit", function () {
      state.keyword = $("searchInput").value;
      state.catFilter = "all";
      renderCats();
      renderProducts();
    });
    $("searchInput").addEventListener("input", function () {
      state.keyword = this.value;
      renderProducts();
    });

    $("loginBtn").addEventListener("click", openLogin);
    if ($("scLogin")) $("scLogin").addEventListener("click", function (e) { e.preventDefault(); openLogin(); });
    if ($("scReg")) $("scReg").addEventListener("click", function (e) { e.preventDefault(); setMode("register"); openLogin(); });
    if ($("sideLogin")) $("sideLogin").addEventListener("click", openLogin);
    if ($("sideReg")) $("sideReg").addEventListener("click", function () { setMode("register"); openLogin(); });
    $("loginClose").addEventListener("click", closeLogin);
    $("loginMask").addEventListener("click", function (e) {
      if (e.target === this) closeLogin();
    });
    $("tabLogin").addEventListener("click", function () { setMode("login"); });
    $("tabRegister").addEventListener("click", function () { setMode("register"); });
    $("authSubmit").addEventListener("click", submitAuth);
    $("logoutBtn").addEventListener("click", function () {
      setSession(null);
      toast("已退出登录");
    });
    $("cartBtn").addEventListener("click", openCart);

    // 详情弹层关闭
    $("detailClose").addEventListener("click", closeDetail);
    $("detailMask").addEventListener("click", function (e) { if (e.target === this) closeDetail(); });
    // 购物车抽屉关闭
    $("cartClose").addEventListener("click", closeCart);
    $("cartMask").addEventListener("click", function (e) { if (e.target === this) closeCart(); });
    // 结算弹层关闭
    $("checkoutClose").addEventListener("click", closeCheckout);
    $("checkoutMask").addEventListener("click", function (e) { if (e.target === this) closeCheckout(); });
  }

  // ---------- 启动 ----------
  function init() {
    renderBanners();
    renderMainNav();
    renderCats();
    renderHotWords();
    renderNews();
    renderFlash();
    renderProducts();
    renderPromos();
    refreshCart();
    refreshUser();
    bind();
  }
  document.addEventListener("DOMContentLoaded", init);
})();
