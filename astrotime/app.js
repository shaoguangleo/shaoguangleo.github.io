(function () {
  "use strict";

  const A = window.AstroTime;
  const $ = function (id) { return document.getElementById(id); };

  function pad(n, width) {
    const sign = n < 0 ? "-" : "";
    const body = String(Math.trunc(Math.abs(n))).padStart(width, "0");
    return sign + body;
  }

  function fmtDate(y, m, d) {
    return pad(y, 4) + "-" + pad(m, 2) + "-" + pad(d, 2);
  }

  function fmtHms(h, m, s) {
    const text = s.toFixed(3);
    return pad(h, 2) + ":" + pad(m, 2) + ":" + text.padStart(6, "0");
  }

  function fmtFixed(n, digits) {
    if (!Number.isFinite(n)) return "—";
    return n.toFixed(digits);
  }

  function showError(id, message) {
    const el = $(id);
    el.innerHTML = message ? '<div class="banner" role="alert"></div>' : "";
    if (message) el.querySelector(".banner").textContent = message;
  }

  function showRows(id, rows) {
    const el = $(id);
    if (!rows || !rows.length) {
      el.innerHTML = "";
      return;
    }
    const dl = document.createElement("dl");
    rows.forEach(function (row) {
      const dt = document.createElement("dt");
      const dd = document.createElement("dd");
      dt.textContent = row.label;
      dd.textContent = row.value;
      dl.appendChild(dt);
      dl.appendChild(dd);
    });
    el.innerHTML = "";
    el.appendChild(dl);
  }

  function parseNumber(value) {
    const text = String(value == null ? "" : value).trim();
    if (!text) return null;
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) return undefined;
    const n = Number(text);
    return Number.isFinite(n) ? n : undefined;
  }

  function parseIntStrict(value) {
    const text = String(value == null ? "" : value).trim();
    if (!text) return null;
    if (!/^[+-]?\d+$/.test(text)) return undefined;
    const n = Number(text);
    if (!Number.isSafeInteger(n)) return undefined;
    return n;
  }

  function bundleRows(b) {
    return [
      { label: "公历", value: fmtDate(b.year, b.month, b.day) + " " + fmtHms(b.hour, b.minute, b.second) },
      { label: "MJD", value: fmtFixed(b.mjd, 6) },
      { label: "JD", value: fmtFixed(b.jd, 6) },
      { label: "1950 秒", value: fmtFixed(b.ts1950, 3) },
      { label: "年积日", value: b.doyYear + " 年第 " + fmtFixed(b.doy, 6) + " 日" },
    ];
  }

  function filled() {
    return Array.prototype.some.call(arguments, function (value) {
      return String(value || "").trim() !== "";
    });
  }

  function convertDatetime() {
    const dateText = $("dt-date").value.trim();
    const timeText = $("dt-time").value.trim();
    const mjdText = $("dt-mjd").value.trim();
    const jdText = $("dt-jd").value.trim();
    const tsText = $("dt-ts").value.trim();
    showError("dt-error", "");

    let mjd = null;
    if (dateText || timeText) {
      if (!dateText || !timeText) {
        showError("dt-error", "公历日期和时刻需要一起填写。");
        showRows("dt-result", []);
        return;
      }
      const date = /^(\d{1,6})-(\d{1,2})-(\d{1,2})$/.exec(dateText);
      const time = /^(\d{1,2}):(\d{1,2}):(\d+(?:\.\d+)?)$/.exec(timeText);
      if (!date || !time) {
        showError("dt-error", "日期用 YYYY-MM-DD，时刻用 HH:MM:SS。");
        showRows("dt-result", []);
        return;
      }
      const conv = A.cal2mjd(
        Number(date[1]), Number(date[2]), Number(date[3]),
        Number(time[1]), Number(time[2]), Number(time[3])
      );
      if (conv.error) {
        showError("dt-error", conv.error);
        showRows("dt-result", []);
        return;
      }
      mjd = conv.mjd;
    } else if (mjdText) {
      const n = parseNumber(mjdText);
      if (n == null) {
        showError("dt-error", "MJD 不是有效数字。");
        showRows("dt-result", []);
        return;
      }
      mjd = n;
    } else if (jdText) {
      const n = parseNumber(jdText);
      if (n == null) {
        showError("dt-error", "JD 不是有效数字。");
        showRows("dt-result", []);
        return;
      }
      mjd = A.jd2mjd(n);
    } else if (tsText) {
      const n = parseNumber(tsText);
      if (n == null) {
        showError("dt-error", "1950 秒不是有效数字。");
        showRows("dt-result", []);
        return;
      }
      mjd = A.ts2mjd(n);
    } else {
      showError("dt-error", "请先填写一组时间。");
      showRows("dt-result", []);
      return;
    }

    showRows("dt-result", bundleRows(A.bundleFromMjd(mjd)));
  }

  function clearDatetime() {
    ["dt-date", "dt-time", "dt-mjd", "dt-jd", "dt-ts"].forEach(function (id) {
      $(id).value = "";
    });
    showError("dt-error", "");
    showRows("dt-result", []);
  }

  function fillDatetime(kind) {
    clearDatetime();
    if (kind === "epoch") {
      $("dt-date").value = "2000-01-01";
      $("dt-time").value = "12:00:00";
    } else {
      const now = new Date();
      $("dt-date").value = fmtDate(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate());
      $("dt-time").value = fmtHms(
        now.getUTCHours(),
        now.getUTCMinutes(),
        now.getUTCSeconds() + now.getUTCMilliseconds() / 1000
      );
    }
    convertDatetime();
  }

  function convertDoyToDate() {
    showError("doy-error-a", "");
    const year = parseIntStrict($("doy-year").value);
    const doy = parseNumber($("doy-day").value);
    if (year == null || doy == null) {
      showError("doy-error-a", "请填写年份和年积日。");
      showRows("doy-result-a", []);
      return;
    }
    if (doy < 1 || doy >= 367) {
      showError("doy-error-a", "年积日应在 1 到 366 之间。");
      showRows("doy-result-a", []);
      return;
    }
    const mjd = A.doy2mjd(year, doy);
    const b = A.bundleFromMjd(mjd);
    showRows("doy-result-a", [
      { label: "公历", value: fmtDate(b.year, b.month, b.day) + " " + fmtHms(b.hour, b.minute, b.second) },
      { label: "MJD", value: fmtFixed(mjd, 6) },
      { label: "JD", value: fmtFixed(b.jd, 6) },
    ]);
  }

  function convertDateToDoy() {
    showError("doy-error-b", "");
    const year = parseIntStrict($("ymd-year").value);
    const month = parseIntStrict($("ymd-month").value);
    const day = parseIntStrict($("ymd-day").value);
    if (year == null || month == null || day == null) {
      showError("doy-error-b", "请填写年、月、日。");
      showRows("doy-result-b", []);
      return;
    }
    const g = A.gregorian2mjd(year, month, day);
    const problem = A.statusText(g.status);
    if (problem) {
      showError("doy-error-b", problem);
      showRows("doy-result-b", []);
      return;
    }
    showRows("doy-result-b", [
      { label: "年积日", value: String(A.ymd2doy(year, month, day)) },
      { label: "MJD", value: fmtFixed(g.mjd, 6) },
      { label: "JD", value: fmtFixed(A.mjd2jd(g.mjd), 6) },
    ]);
  }

  function convertSeconds() {
    showError("hms-error-a", "");
    const total = parseIntStrict($("hms-sec").value);
    if (total == null) {
      showError("hms-error-a", "请填写整数总秒数。");
      showRows("hms-result-a", []);
      return;
    }
    const packed = A.seconds2hms(total);
    const hour = Math.trunc(total / 3600);
    const minute = Math.trunc((total - hour * 3600) / 60);
    const second = total - hour * 3600 - minute * 60;
    showRows("hms-result-a", [
      { label: "时:分:秒", value: pad(hour, 2) + ":" + pad(Math.abs(minute), 2) + ":" + pad(Math.abs(second), 2) },
      { label: "库格式 HHMMSS", value: packed },
    ]);
  }

  function convertHms() {
    showError("hms-error-b", "");
    const hText = $("hms-h").value.trim();
    const mText = $("hms-m").value.trim();
    const sText = $("hms-s").value.trim();
    if (!hText && !mText && !sText) {
      showError("hms-error-b", "请至少填写时、分、秒中的一项。");
      showRows("hms-result-b", []);
      return;
    }
    const hour = hText ? parseIntStrict(hText) : 0;
    const minute = mText ? parseIntStrict(mText) : 0;
    const second = sText ? parseIntStrict(sText) : 0;
    if (hour == null || minute == null || second == null) {
      showError("hms-error-b", "时、分、秒需要是整数。");
      showRows("hms-result-b", []);
      return;
    }
    showRows("hms-result-b", [
      { label: "总秒数", value: String(hour * 3600 + minute * 60 + second) },
    ]);
  }

  function clockBundle(date, utc) {
    const y = utc ? date.getUTCFullYear() : date.getFullYear();
    const m = (utc ? date.getUTCMonth() : date.getMonth()) + 1;
    const d = utc ? date.getUTCDate() : date.getDate();
    const h = utc ? date.getUTCHours() : date.getHours();
    const mi = utc ? date.getUTCMinutes() : date.getMinutes();
    const s = (utc ? date.getUTCSeconds() : date.getSeconds()) + date.getMilliseconds() / 1000;
    const conv = A.cal2mjd(y, m, d, h, mi, s);
    return {
      text: fmtDate(y, m, d) + " " + fmtHms(h, mi, s),
      bundle: A.bundleFromMjd(conv.mjd),
      unix: Math.floor(date.getTime() / 1000),
    };
  }

  function renderNow() {
    const now = new Date();
    const utc = clockBundle(now, true);
    const local = clockBundle(now, false);
    $("live-utc").textContent = utc.text;
    $("live-mjd").textContent = "MJD " + fmtFixed(utc.bundle.mjd, 6);
    $("now-utc").textContent = utc.text;
    $("now-local").textContent = local.text;
    const extra = function (item) {
      return bundleRows(item.bundle).concat([
        { label: "Unix 秒", value: String(item.unix) },
      ]);
    };
    showRows("now-utc-result", extra(utc));
    showRows("now-local-result", extra(local));
  }

  function renderLsmjd() {
    showError("lsmjd-error", "");
    const year = parseIntStrict($("lsmjd-year").value);
    if (year == null) {
      showError("lsmjd-error", "请输入年份。");
      $("lsmjd-result").innerHTML = "";
      return;
    }
    if (year < 1900 || year > 2100) {
      showError("lsmjd-error", "年份需在 1900 到 2100 之间。");
      $("lsmjd-result").innerHTML = "";
      return;
    }
    const table = A.lsmjdTable(year);
    const wrap = document.createElement("div");
    wrap.className = "table-scroll";
    const el = document.createElement("table");
    const thead = document.createElement("thead");
    const head = document.createElement("tr");
    const corner = document.createElement("th");
    corner.textContent = "月 / 年";
    head.appendChild(corner);
    table.years.forEach(function (y) {
      const th = document.createElement("th");
      th.textContent = String(y);
      head.appendChild(th);
    });
    thead.appendChild(head);
    const tbody = document.createElement("tbody");
    table.rows.forEach(function (row) {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.textContent = row.month;
      tr.appendChild(th);
      row.cells.forEach(function (cell) {
        const td = document.createElement("td");
        td.textContent = String(cell);
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
    el.appendChild(thead);
    el.appendChild(tbody);
    wrap.appendChild(el);
    const host = $("lsmjd-result");
    host.innerHTML = "";
    host.appendChild(wrap);
  }

  function showAdvanced(which) {
    ["cal", "jd", "gre", "days"].forEach(function (name) {
      $("sub-" + name).setAttribute("aria-selected", name === which ? "true" : "false");
      $("page-" + name).classList.toggle("active", name === which);
      $("page-" + name).hidden = name !== which;
    });
    showError("adv-error", "");
    showRows("adv-result", []);
  }

  function runCal() {
    const nums = ["c-y", "c-m", "c-d", "c-h", "c-min"].map(function (id) {
      return parseIntStrict($(id).value);
    });
    const second = parseNumber($("c-s").value);
    if (nums.some(function (n) { return n == null; }) || second == null) {
      showError("adv-error", "请填完年、月、日、时、分、秒。");
      showRows("adv-result", []);
      return;
    }
    const conv = A.cal2mjd(nums[0], nums[1], nums[2], nums[3], nums[4], second);
    if (conv.error) {
      showError("adv-error", conv.error);
      showRows("adv-result", []);
      return;
    }
    showError("adv-error", "");
    showRows("adv-result", [
      {
        label: "cal2mjd",
        value: fmtFixed(conv.mjd, 11),
      },
    ]);
  }

  function runYmd2jd() {
    const year = parseIntStrict($("j-y").value);
    const month = parseIntStrict($("j-m").value);
    const day = parseIntStrict($("j-d").value);
    if (year == null || month == null || day == null) {
      showError("adv-error", "请填完年、月、日。");
      showRows("adv-result", []);
      return;
    }
    const g = A.gregorian2mjd(year, month, day);
    const problem = A.statusText(g.status);
    if (problem) {
      showError("adv-error", problem);
      showRows("adv-result", []);
      return;
    }
    const jd = A.ymd2jd(year, month, day);
    showError("adv-error", "");
    showRows("adv-result", [
      { label: "ymd2jd", value: fmtFixed(jd, 11) },
      { label: "同时的 MJD（午夜）", value: fmtFixed(g.mjd, 6) },
    ]);
  }

  function runGre() {
    const text = $("gre-s").value.trim();
    if (!text) {
      showError("adv-error", "请输入日期字符串。");
      showRows("adv-result", []);
      return;
    }
    const result = A.gre2mjd(text);
    if (result.error) {
      const messages = {
        "empty string": "日期字符串是空的。",
        "year missing": "缺少年份。",
        "month missing": "缺少月份。",
        "bad month": "月份无法唯一识别。",
        "day too big": "日超出该月天数。",
      };
      showError("adv-error", messages[result.error] || result.error);
      showRows("adv-result", []);
      return;
    }
    const ymd = A.shao_mjd2ymd(result.mjd);
    showError("adv-error", "");
    showRows("adv-result", [
      { label: "gre2mjd", value: String(result.mjd) },
      { label: "公历", value: fmtDate(ymd.year, ymd.month, ymd.day) },
    ]);
  }

  function runDays() {
    const year = parseIntStrict($("d-y").value);
    const month = parseIntStrict($("d-m").value);
    if (year == null || month == null) {
      showError("adv-error", "请填写年份和月份。");
      showRows("adv-result", []);
      return;
    }
    showError("adv-error", "");
    showRows("adv-result", [
      { label: "caldays", value: A.caldays(year, month) + " 天" },
    ]);
  }

  function selectTab(name) {
    document.querySelectorAll(".tabs button").forEach(function (button) {
      const on = button.id === "tab-" + name;
      button.setAttribute("aria-selected", on ? "true" : "false");
    });
    document.querySelectorAll(".panel").forEach(function (panel) {
      const on = panel.id === "panel-" + name;
      panel.classList.toggle("active", on);
      panel.hidden = !on;
    });
  }

  document.querySelectorAll(".tabs button").forEach(function (button) {
    button.addEventListener("click", function () {
      selectTab(button.id.replace("tab-", ""));
    });
  });

  $("dt-convert").addEventListener("click", convertDatetime);
  $("dt-clear").addEventListener("click", clearDatetime);
  document.querySelectorAll("[data-fill]").forEach(function (button) {
    button.addEventListener("click", function () { fillDatetime(button.getAttribute("data-fill")); });
  });
  $("panel-datetime").addEventListener("keydown", function (event) {
    if (event.key === "Enter") convertDatetime();
  });

  $("doy-to-date").addEventListener("click", convertDoyToDate);
  $("date-to-doy").addEventListener("click", convertDateToDoy);
  $("sec-to-hms").addEventListener("click", convertSeconds);
  $("hms-to-sec").addEventListener("click", convertHms);
  $("lsmjd-go").addEventListener("click", renderLsmjd);

  ["cal", "jd", "gre", "days"].forEach(function (name) {
    $("sub-" + name).addEventListener("click", function () { showAdvanced(name); });
  });
  $("cal-go").addEventListener("click", runCal);
  $("jd-go").addEventListener("click", runYmd2jd);
  $("gre-go").addEventListener("click", runGre);
  $("days-go").addEventListener("click", runDays);
  document.querySelectorAll("[data-gre]").forEach(function (button) {
    button.addEventListener("click", function () {
      $("gre-s").value = button.getAttribute("data-gre");
      runGre();
    });
  });

  ["panel-doy", "panel-hms", "panel-now", "panel-lsmjd", "panel-advanced", "panel-about"].forEach(function (id) {
    $(id).hidden = true;
  });
  ["page-jd", "page-gre", "page-days"].forEach(function (id) { $(id).hidden = true; });

  renderNow();
  setInterval(renderNow, 1000);
  renderLsmjd();
})();
