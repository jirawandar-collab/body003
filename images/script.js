/* ==========================================================
   Body Scent — shared script (product / order / admin)
   Each section runs only if its page's elements exist.
   ========================================================== */

(function () {
  "use strict";

  var ORDER_ENDPOINT =
    "https://script.google.com/macros/s/AKfycbw0-jzPGhV_wxYC8H0hPFSP4fyjN8_wQUkc_5Bkq2HNsb1lrX6oQV6lwFVZn-Rfdle0/exec";

  var ORDERS_CSV_URL =
    "https://docs.google.com/spreadsheets/d/e/2PACX-1vS3UvpvR3eegQOb85IeKY0RkiMi1VmketrMlYaiijzfdzIAsb2sGG3shrnSNvkIYPuZSxc77GXpfT36/pub?gid=0&single=true&output=csv";

  var MOODS = [
    { key: "all", label: "ทั้งหมด" },
    { key: "fresh", label: "Fresh" },
    { key: "sweet", label: "Sweet" },
    { key: "confident", label: "Confident" },
    { key: "romance", label: "Romance" }
  ];

  var TYPE_LABELS = { spray: "น้ำหอมฉีดตัว", rollon: "โรลออน" };

  document.addEventListener("DOMContentLoaded", function () {
    if (document.getElementById("product-list")) initProductPage();
    if (document.getElementById("orderForm")) initOrderPage();
    if (document.querySelector("#ordersTable tbody")) initAdminPage();
  });

  /* ---------------------------------------------------------
     1) product.html — cards + mood filter
     --------------------------------------------------------- */
  function initProductPage() {
    var listEl = document.getElementById("product-list");
    var filterEl = document.getElementById("filter-bar");
    var products = [];

    var params = new URLSearchParams(window.location.search);
    var startMood = (params.get("mood") || "all").toLowerCase();
    var valid = MOODS.some(function (m) { return m.key === startMood; });
    var currentMood = valid ? startMood : "all";

    buildFilterBar();

    fetch("products.json")
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        products = data;
        render();
      })
      .catch(function (err) {
        console.error(err);
        listEl.textContent = "";
        listEl.appendChild(note("ไม่สามารถโหลดรายการสินค้าได้ กรุณาลองใหม่อีกครั้ง"));
      });

    function buildFilterBar() {
      if (!filterEl) return;
      filterEl.textContent = "";
      MOODS.forEach(function (m) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = m.label;
        btn.dataset.filter = m.key;
        if (m.key !== "all") btn.dataset.mood = m.key; // shows small mood dot
        btn.addEventListener("click", function () {
          currentMood = m.key;
          render();
        });
        filterEl.appendChild(btn);
      });
      updateFilterState();
    }

    function updateFilterState() {
      if (!filterEl) return;
      Array.prototype.forEach.call(filterEl.querySelectorAll("button"), function (btn) {
        var active = btn.dataset.filter === currentMood;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    function render() {
      updateFilterState();
      listEl.textContent = "";

      var shown = products.filter(function (p) {
        return currentMood === "all" || p.mood === currentMood;
      });

      if (shown.length === 0) {
        listEl.appendChild(note("ยังไม่มีสินค้าในหมวดนี้"));
        return;
      }
      shown.forEach(function (p) { listEl.appendChild(buildCard(p)); });
    }

    function buildCard(p) {
      var card = document.createElement("article");
      card.className = "product-card";
      card.dataset.mood = p.mood;

      var imgWrap = document.createElement("div");
      imgWrap.className = "product-card__image";
      var img = document.createElement("img");
      img.src = p.image;
      img.alt = p.name;
      img.loading = "lazy";
      imgWrap.appendChild(img);

      var body = document.createElement("div");
      body.className = "product-card__body";

      var moodLine = document.createElement("div");
      moodLine.className = "product-card__mood";
      var dot = document.createElement("span");
      dot.className = "dot";
      moodLine.appendChild(dot);
      moodLine.appendChild(document.createTextNode(capitalize(p.mood)));

      var title = document.createElement("h3");
      title.textContent = p.name;

      // size (roll-on has no size → show product type instead)
      var size = document.createElement("p");
      size.textContent = p.size ? "ขนาด " + p.size : (TYPE_LABELS[p.type] || "");

      var meta = document.createElement("div");
      meta.className = "product-card__meta";
      var price = document.createElement("span");
      price.className = "price";
      price.textContent = formatPrice(p.price) + " บาท";
      meta.appendChild(price);

      var btn = document.createElement("a");
      btn.className = "btn btn--small";
      btn.textContent = "สั่งซื้อ";
      btn.href =
        "order.html?item=" + encodeURIComponent(p.name) +
        "&price=" + encodeURIComponent(p.price);

      body.appendChild(moodLine);
      body.appendChild(title);
      body.appendChild(size);
      body.appendChild(meta);
      body.appendChild(btn);

      card.appendChild(imgWrap);
      card.appendChild(body);
      return card;
    }
  }

  /* ---------------------------------------------------------
     2) order.html — prefill from URL + submit
     --------------------------------------------------------- */
  function initOrderPage() {
    var form = document.getElementById("orderForm");
    var itemsEl = document.getElementById("items");
    var totalEl = document.getElementById("total");

    // prefill #items and #total from ?item=...&price=...
    var params = new URLSearchParams(window.location.search);
    var item = params.get("item");
    var price = params.get("price");
    if (itemsEl && item !== null) itemsEl.value = item;
    if (totalEl && price !== null) totalEl.value = price;

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      var payload = {
        customerName: valueOf("customerName"),
        contact: valueOf("contact"),
        items: valueOf("items"),
        total: valueOf("total"),
        note: valueOf("note")
      };

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      fetch(ORDER_ENDPOINT, {
        method: "POST",
        body: JSON.stringify(payload)
      })
        .then(function () { window.location.href = "thankyou.html"; })
        .catch(function (error) {
          console.error(error);
          alert("เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง");
          if (submitBtn) submitBtn.disabled = false;
        });
    });
  }

  /* ---------------------------------------------------------
     3) admin.html — orders table from published Google Sheet CSV
     --------------------------------------------------------- */
  function initAdminPage() {
    var tbody = document.querySelector("#ordersTable tbody");
    setMessageRow(tbody, "กำลังโหลดข้อมูล...");

    var url = ORDERS_CSV_URL + "&t=" + Date.now(); // avoid stale cached copy

    fetch(url)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);
        rows.shift(); // header row

        // drop fully empty rows; newest first (sheet appends new orders at the bottom)
        rows = rows
          .filter(function (r) {
            return r.some(function (c) { return c.trim() !== ""; });
          })
          .reverse();

        if (rows.length === 0) {
          setMessageRow(tbody, "ยังไม่มีรายการสั่งซื้อ");
          return;
        }

        tbody.textContent = "";
        rows.forEach(function (r) {
          var tr = document.createElement("tr");
          for (var i = 0; i < 6; i++) {
            var td = document.createElement("td");
            td.textContent = r[i] !== undefined ? r[i] : "";
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
        });
      })
      .catch(function (err) {
        console.error(err);
        setMessageRow(tbody, "ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง");
      });
  }

  /* Minimal CSV parser: quoted fields, "" escapes, commas and
     line breaks inside quotes, \r\n or \n row endings. */
  function parseCSV(text) {
    var rows = [];
    var row = [];
    var field = "";
    var inQuotes = false;

    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // strip BOM

    for (var i = 0; i < text.length; i++) {
      var ch = text[i];

      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else { inQuotes = false; }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else {
        field += ch;
      }
    }

    // last field/row without trailing newline
    if (field !== "" || row.length > 0) {
      row.push(field);
      rows.push(row);
    }
    return rows;
  }

  /* ---------- helpers ---------- */
  function valueOf(id) {
    var el = document.getElementById(id);
    return el ? el.value : "";
  }

  function note(text) {
    var p = document.createElement("p");
    p.className = "empty-note";
    p.textContent = text;
    return p;
  }

  function setMessageRow(tbody, text) {
    tbody.textContent = "";
    var tr = document.createElement("tr");
    var td = document.createElement("td");
    td.colSpan = 6;
    td.textContent = text;
    tr.appendChild(td);
    tbody.appendChild(tr);
  }

  function capitalize(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : "";
  }

  function formatPrice(n) {
    var num = Number(n);
    return isNaN(num) ? String(n) : num.toLocaleString("th-TH");
  }
})();
