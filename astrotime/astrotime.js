/**
 * AstroTime 浏览器端时间换算。
 * 算法按 src/ 下的 C 库逐函数移植（整数除法向零截断），供 web/index.html 调用。
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  if (typeof root === "object" && root) {
    root.AstroTime = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function idiv(a, b) {
    return Math.trunc(a / b);
  }

  function imod(a, b) {
    return a - idiv(a, b) * b;
  }

  function cint(x) {
    return Math.trunc(x);
  }

  function dint(dnum) {
    if (dnum < 0) return -Math.floor(-dnum);
    return Math.floor(dnum);
  }

  function dmod(dnum, dm) {
    const dnumx = dnum < 0 ? -dnum : dnum;
    const dnumi = dint(dnumx / dm);
    if (dnum < 0) return dnum + dnumi * dm;
    if (dnum > 0) return dnum - dnumi * dm;
    return 0;
  }

  function gregorian2mjd(iy, im, id) {
    let status = 0;
    let mjd = 0;
    if (iy < -4699) {
      status = 1;
    } else if (im >= 1 && im <= 12) {
      const leap = iy % 4 === 0 && !(iy % 100 === 0 && iy % 400 !== 0);
      const dim = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      if (id < 1 || id > dim[im - 1]) status = 3;
      const a = idiv((iy - idiv(12 - im, 10) + 4712) * 1461, 4);
      const b = idiv(imod(im + 9, 12) * 306 + 5, 10);
      const c = idiv(idiv(iy - idiv(12 - im, 10) + 4900, 100) * 3, 4);
      mjd = a + b - c + id - 2399904;
    } else {
      status = 2;
    }
    return { mjd: mjd, status: status };
  }

  function mjd2jd(mjd) {
    return mjd + 2400000.5;
  }

  function jd2mjd(jd) {
    return jd - 2400000.5;
  }

  function mjd2ts(mjd) {
    return (mjd - 33282.0) * 86400.0;
  }

  function ts2mjd(tsec) {
    return 33282.0 + tsec / 86400.0;
  }

  function ts2jd(tsec) {
    return 2433282.5 + tsec / 86400.0;
  }

  function jd2ts(jd) {
    return (jd - 2433282.5) * 86400.0;
  }

  function ymd2jd(year, month, day) {
    if (month <= 2) {
      year -= 1;
      month += 12;
    }
    const A = idiv(year, 100);
    const B = 2 - A + idiv(A, 4);
    return 365.25 * (year + 4716) + cint(30.6001 * (month + 1)) + day + B - 1524.5;
  }

  function ymd2mjd(year, month, day) {
    return cint(jd2mjd(ymd2jd(year, month, day)));
  }

  function caldays(year, month) {
    if (month < 1) {
      month = month + 12;
      year = year + 1;
    }
    if (month > 12) {
      month = month - 12;
      year = year + 1;
    }
    switch (month) {
      case 1:
      case 3:
      case 5:
      case 7:
      case 8:
      case 10:
      case 12:
        return 31;
      case 4:
      case 6:
      case 9:
      case 11:
        return 30;
      case 2:
        if (year % 400 === 0) return 29;
        if (year % 100 === 0) return 28;
        if (year % 4 === 0) return 29;
        return 28;
      default:
        return 0;
    }
  }

  function ymd2doy(yr, mo, day) {
    const monstart1 = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
    const monstart2 = [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335];
    const L2 =
      idiv(yr, 4) -
      idiv(yr + 7, 4) -
      idiv(yr, 100) +
      idiv(yr + 99, 100) +
      idiv(yr, 400) -
      idiv(yr + 399, 400);
    if (L2 === -1) return day + monstart2[mo - 1];
    return day + monstart1[mo - 1];
  }

  function dt2ts(date, time) {
    let tsec;
    if (time < 0) {
      tsec = time * -86400.0;
    } else {
      const dh = cint(time + 1e-10);
      const dm = cint((time - dh) * 100.0 + 1e-10);
      tsec = time * 10000.0 - dh * 10000.0 - dm * 100.0;
      tsec = cint(tsec * 100000.0 + 0.0001) / 100000.0;
      tsec = tsec + dm * 60.0 + dh * 3600.0;
    }
    if (date >= 0.0301) {
      let iy = cint(date + 1e-10);
      let im = cint((date - iy) * 10000.0 + 1e-8);
      let id = imod(im, 100);
      im = idiv(im, 100) + 9;
      if (im < 12) iy = iy - 1;
      im = imod(im, 12);
      id = id - 1;
      id =
        id +
        idiv(im + 1 + idiv(im, 6) + idiv(im, 11), 2) * 31 +
        idiv(im - idiv(im, 6) - idiv(im, 11), 2) * 30 +
        idiv(iy, 4) -
        idiv(iy, 100) +
        idiv(iy, 400);
      const dd = id + 365.0 * iy - 712163.0;
      tsec = tsec + dd * 86400.0;
    }
    return tsec;
  }

  function dt2jd(date, time) {
    const tsec = dt2ts(date, time);
    if (date === 0) return tsec / 86400.0;
    return ts2jd(tsec);
  }

  function dt2mjd(date, time) {
    const tsec = dt2ts(date, time);
    const dj = date === 0 ? tsec / 86400.0 : ts2jd(tsec);
    return dj - 2400000.5;
  }

  function doy2mjd(year, doy) {
    const dj0 = dt2jd(year + 0.0101, 0);
    return dj0 + doy - 1.0 - 2400000.5;
  }

  function shao_mjd2ymd(mjd) {
    const mjdInt = cint(mjd);
    const j = mjdInt + 32044 + 2400001;
    const g = idiv(j, 146097);
    const dg = imod(j, 146097);
    const c = idiv((idiv(dg, 36524) + 1) * 3, 4);
    const dc = dg - c * 36524;
    const b = idiv(dc, 1461);
    const db = imod(dc, 1461);
    const a = idiv((idiv(db, 365) + 1) * 3, 4);
    const da = db - a * 365;
    const y = g * 400 + c * 100 + b * 4 + a;
    const m = idiv(da * 5 + 308, 153) - 2;
    const d = da - idiv((m + 4) * 153, 5) + 122;
    return {
      year: y - 4800 + idiv(m + 2, 12),
      month: imod(m + 2, 12) + 1,
      day: d + 1,
    };
  }

  function fixdate(iyr, imon, iday, ihr, imin, sec, ndsec) {
    if (ndsec === 0) sec = dint(sec + 0.5);
    else if (ndsec < 2) sec = dint(sec * 10 + 0.5) / 10;
    else if (ndsec < 3) sec = dint(sec * 100 + 0.5) / 100;
    else if (ndsec < 4) sec = dint(sec * 1000 + 0.5) / 1000;
    else if (ndsec < 5) sec = dint(sec * 10000 + 0.5) / 10000;

    if (sec > 60) {
      sec -= 60;
      imin += 1;
    }
    if (imin > 60) {
      imin -= 60;
      ihr += 1;
    }
    if (iyr === 0 && imon === 0 && iday === 0) {
      return { year: iyr, month: imon, day: iday, hour: ihr, minute: imin, second: sec };
    }
    if (ihr > 23) {
      ihr -= 24;
      iday += 1;
    }
    let days = caldays(iyr, imon);
    if (iday > days) {
      iday -= days;
      imon += 1;
    }
    if (iday < 1) {
      imon -= 1;
      if (imon < 1) {
        imon += 12;
        iyr -= 1;
      }
      days = caldays(iyr, imon);
      iday += days;
    }
    if (imon < 1) {
      imon += 12;
      iyr -= 1;
      days = caldays(iyr, imon);
      if (iday > days) {
        iday -= days;
        imon += 1;
      }
    }
    if (imon > 12) {
      imon -= 12;
      iyr += 1;
    }
    return { year: iyr, month: imon, day: iday, hour: ihr, minute: imin, second: sec };
  }

  function ts2int(tsec, ndsec) {
    let ts = tsec + 61530883200.0;
    const dts = ts < 0 ? -0.5 : 0.5;
    let t;
    if (ndsec < 1) t = dint(ts + dts) * 10000.0;
    else if (ndsec < 2) t = dint(ts * 10 + dts) * 1000.0;
    else if (ndsec < 3) t = dint(ts * 100 + dts) * 100.0;
    else if (ndsec < 4) t = dint(ts * 1000 + dts) * 10.0;
    else t = dint(ts * 10000 + dts);
    ts = t / 10000.0;

    let ihr = cint(dmod(ts / 3600.0, 24.0));
    let imin = cint(dmod(ts / 60.0, 60.0));
    let sec = dmod(ts, 60.0);

    let days = dint(t / 864000000.0 + 0.000001);
    const nc4 = cint(days / 146097.0 + 0.00001);
    days = days - 146097.0 * nc4;
    let nc = cint(days / 36524.0 + 0.000001);
    if (nc > 3) nc = 3;
    days = days - 36524.0 * nc;
    const nly = cint(days / 1461.0 + 1e-10);
    days = days - 1461.0 * nly;
    let ny = cint(days / 365.0 + 1e-8);
    if (ny > 3) ny = 3;
    days = days - 365.0 * ny;

    let m;
    let iday;
    if (days < 0) {
      m = 0;
      iday = 29;
    } else {
      iday = cint(days + 1e-8) + 1;
      for (m = 1; m <= 12; m++) {
        const im = imod(m + idiv(m - 1, 5), 2);
        if (iday - 1 < im + 30) break;
        iday = iday - im - 30;
      }
    }
    const imon = imod(m + 1, 12) + 1;
    const iyr = nc4 * 400 + nc * 100 + nly * 4 + ny + idiv(m, 11);
    return fixdate(iyr, imon, iday, ihr, imin, sec, ndsec);
  }

  function shao_ts2dt(tsec) {
    const p = ts2int(tsec, 4);
    let date;
    if (p.year < 0) {
      date = -(-p.year + 0.01 * p.month + 0.0001 * p.day);
    } else {
      date = p.year + 0.01 * p.month + 0.0001 * p.day;
    }
    const time = p.hour + 0.01 * p.minute + 0.0001 * p.second;
    return { date: date, time: time, parts: p };
  }

  function shao_mjd2dt(mjd) {
    return shao_ts2dt(jd2ts(mjd + 2400000.5));
  }

  function jd2int(jd, ndsec) {
    let tsec = jd2ts(jd);
    const dts = tsec < 0 ? -0.5 : 0.5;
    let ts;
    if (ndsec < 1) ts = dint(tsec + dts);
    else if (ndsec < 2) ts = dint(tsec * 10 + dts) / 10;
    else if (ndsec < 3) ts = dint(tsec * 100 + dts) / 100;
    else if (ndsec < 4) ts = dint(tsec * 1000 + dts) / 1000;
    else ts = dint(tsec * 10000 + dts) / 10000;

    jd = ts2jd(ts);
    const frac = dmod(jd, 1.0);
    let jd1;
    let sday;
    if (frac < 0.5) {
      jd1 = cint(jd - frac);
      sday = (frac + 0.5) * 86400.0;
    } else {
      jd1 = cint(jd - frac) + 1;
      sday = (frac - 0.5) * 86400.0;
    }
    const ihr = cint(sday / 3600.0);
    sday = sday - ihr * 3600;
    const imin = cint(sday / 60.0);
    const sec = sday - imin * 60;

    let l = jd1 + 68569;
    const n = idiv(4 * l, 146097);
    l = l - idiv(146097 * n + 3, 4);
    const i = idiv(4000 * (l + 1), 1461001);
    l = l - idiv(1461 * i, 4) + 31;
    const j = idiv(80 * l, 2447);
    const iday = l - idiv(2447 * j, 80);
    l = idiv(j, 11);
    const imon = j + 2 - 12 * l;
    const iyr = 100 * (n - 49) + i + l;
    return { year: iyr, month: imon, day: iday, hour: ihr, minute: imin, second: sec };
  }

  function jd2dt(jd) {
    const p = jd2int(jd, 4);
    const date = p.year + 0.01 * p.month + 0.0001 * p.day;
    const time = p.hour + 0.01 * p.minute + 0.0001 * p.second;
    return { date: date, time: time, parts: p };
  }

  function jd2doy(jd) {
    const dt = jd2dt(jd);
    const year = cint(dt.date);
    const dj0 = dt2jd(year + 0.0101, 0);
    return { year: year, doy: jd - dj0 + 1.0 };
  }

  function shao_mjd2doy(mjd) {
    return jd2doy(mjd + 2400000.5);
  }

  function seconds2hms(totalSeconds) {
    const hour = idiv(totalSeconds, 3600);
    const minute = idiv(totalSeconds - hour * 3600, 60);
    const second = totalSeconds - hour * 3600 - minute * 60;
    const hh = String(Math.abs(hour)).padStart(2, "0");
    const mm = String(Math.abs(minute)).padStart(2, "0");
    const ss = String(Math.abs(second)).padStart(2, "0");
    return (hour < 0 ? "-" : "") + hh + mm + ss;
  }

  const MONLIST =
    "  JANUARY FEBRUARY    MARCH    APRIL      MAY     JUNE" +
    "     JULY   AUGUSTSEPTEMBER  OCTOBER NOVEMBER DECEMBER";
  const ITEMLEN = 9;

  function srclist(pstring, list, strsize) {
    let start = 0;
    while (start < pstring.length && /\s/.test(pstring[start])) start++;
    pstring = pstring.slice(start);
    let match = -1;
    let matches = 0;
    for (let pelement = 0; pelement < list.length && list[pelement]; pelement += strsize) {
      let plist = pelement;
      while (list[plist] === " ") plist++;
      let ptr = 0;
      while (
        ptr < pstring.length &&
        pstring[ptr] !== " " &&
        pstring[ptr] === list[plist]
      ) {
        ptr++;
        plist++;
      }
      if (ptr === pstring.length || pstring[ptr] === " ") {
        match = pelement / strsize;
        matches++;
        if (plist - pelement === strsize) {
          matches = 1;
          break;
        }
      }
    }
    return matches === 1 ? match : -1;
  }

  function gre2mjd(input) {
    if (input == null) return { error: "empty string" };
    let string = String(input);
    if (string.length === 0) return { error: "empty string" };
    if (!/[0-9]/.test(string[0])) return { error: "year missing" };

    let i = 0;
    let iyr = 0;
    while (i < string.length && /[0-9]/.test(string[i])) {
      iyr = iyr * 10 + (string.charCodeAt(i) - 48);
      i++;
    }
    if (iyr < 50) iyr += 2000;
    if (iyr < 100) iyr += 1900;

    let leap = iyr % 4 === 0 ? 1 : 0;
    if (iyr % 100 === 0) leap = 0;
    if (iyr % 400 === 0) leap = 1;

    let monstr = "";
    while (i < string.length && /[A-Za-z]/.test(string[i])) {
      monstr += string[i];
      i++;
    }
    if (!monstr) return { error: "month missing" };
    const imon = srclist(monstr.toUpperCase(), MONLIST, ITEMLEN);
    if (imon === -1) return { error: "bad month" };

    let iday = 0;
    while (i < string.length && /[0-9]/.test(string[i])) {
      iday = iday * 10 + (string.charCodeAt(i) - 48);
      i++;
    }

    const monlen = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if ((imon !== 1 && iday > monlen[imon]) || (imon === 1 && iday > monlen[1] + leap)) {
      return { error: "day too big" };
    }

    let yr = iyr - 1;
    let jd = yr * 365 + idiv(yr, 4) - idiv(yr, 100) + idiv(yr, 400);
    for (let k = 0; k < imon; k++) jd += monlen[k];
    if (imon >= 2) jd += leap;
    return { mjd: jd + iday - 678576, error: null };
  }

  function cal2mjd(year, month, day, hour, minute, second) {
    if (month < 1 || month > 12) return { error: "月份超出 1–12" };
    if (day < 1 || day > 31) return { error: "日期超出 1–31" };
    if (hour === 24) hour = 0;
    if (hour < 0 || hour > 23) return { error: "小时超出 0–23" };
    if (minute < 0 || minute > 59) return { error: "分钟超出 0–59" };
    if (second < 0 || second >= 60) return { error: "秒超出 0–59.999" };
    const g = gregorian2mjd(year, month, day);
    if (g.status === 1) return { error: "年份无效" };
    if (g.status === 2) return { error: "月份无效" };
    if (g.status === 3) return { error: "该月没有这一天" };
    const fracday = (hour + (minute + second / 60) / 60) / 24;
    return { mjd: g.mjd + fracday, error: null };
  }

  function lsmjdTable(dateyear) {
    const months = [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ];
    const years = [];
    for (let j = 0; j < 10; j++) years.push(dateyear + j);
    const rows = months.map(function (name, i) {
      const cells = [];
      for (let j = 0; j < 10; j++) {
        cells.push(gregorian2mjd(dateyear + j, i + 1, 1).mjd);
      }
      return { month: name, cells: cells };
    });
    return { years: years, rows: rows };
  }

  function hmsFromFraction(frac) {
    let secTotal = frac * 86400;
    if (secTotal < 0) secTotal = 0;
    let h = Math.floor(secTotal / 3600);
    let m = Math.floor((secTotal - h * 3600) / 60);
    let s = secTotal - h * 3600 - m * 60;
    s = Math.round(s * 1000) / 1000;
    if (s >= 60) {
      s = Math.round((s - 60) * 1000) / 1000;
      m += 1;
    }
    if (m >= 60) {
      m -= 60;
      h += 1;
    }
    return { hour: h, minute: m, second: s, rolled: h >= 24 };
  }

  function splitMjd(mjd) {
    let day = Math.trunc(mjd);
    let frac = mjd - day;
    if (frac < 0) {
      frac += 1;
      day -= 1;
    }
    const hms = hmsFromFraction(frac);
    if (hms.rolled) {
      day += 1;
      hms.hour = 0;
      hms.rolled = false;
    }
    const ymd = shao_mjd2ymd(day);
    return {
      year: ymd.year,
      month: ymd.month,
      day: ymd.day,
      hour: hms.hour,
      minute: hms.minute,
      second: hms.second,
      mjdDay: day,
    };
  }

  function bundleFromMjd(mjd) {
    const parts = splitMjd(mjd);
    const doy = shao_mjd2doy(mjd);
    return {
      mjd: mjd,
      jd: mjd2jd(mjd),
      ts1950: mjd2ts(mjd),
      year: parts.year,
      month: parts.month,
      day: parts.day,
      hour: parts.hour,
      minute: parts.minute,
      second: parts.second,
      doy: doy.doy,
      doyYear: doy.year,
    };
  }

  function statusText(status) {
    if (status === 1) return "年份无效（须不早于公元前 4699 年）";
    if (status === 2) return "月份无效";
    if (status === 3) return "该月没有这一天";
    return null;
  }

  function selfTest() {
    const errors = [];
    function check(name, cond) {
      if (!cond) errors.push(name);
    }
    const g = gregorian2mjd(2000, 1, 1);
    check("2000-01-01 MJD 51544", g.mjd === 51544 && g.status === 0);
    check("MJD epoch", gregorian2mjd(1858, 11, 17).mjd === 0);
    check("JD offset", mjd2jd(51544) === 2451544.5);
    check("ymd2jd 2000-01-01", Math.abs(ymd2jd(2000, 1, 1) - 2451545.25) < 1e-9);
    const noon = cal2mjd(2000, 1, 1, 12, 0, 0);
    check("noon", noon.mjd === 51544.5);

    const samples = [
      ["85may03", 46188],
      ["11may03", 55684],
      ["00may03", 51667],
      ["2000may03", 51667],
      ["85f1", 46097],
      ["85feb", 46096],
      ["85november", 46369],
    ];
    samples.forEach(function (pair) {
      const r = gre2mjd(pair[0]);
      check("gre2mjd " + pair[0] + " => " + (r.mjd || r.error), r.mjd === pair[1]);
    });
    check("ambiguous month", gre2mjd("85ma03").error === "bad month");
    check("year missing", gre2mjd("may03").error === "year missing");

    check("caldays leap", caldays(2000, 2) === 29 && caldays(1900, 2) === 28);
    check("doy leap", ymd2doy(2024, 3, 1) === 61 && ymd2doy(2023, 3, 1) === 60);
    check("seconds2hms", seconds2hms(3661) === "010101");

    const back = splitMjd(51544.5);
    check(
      "split noon",
      back.year === 2000 && back.month === 1 && back.day === 1 && back.hour === 12 && back.minute === 0
    );

    for (let y = 1900; y <= 2100; y++) {
      for (let m = 1; m <= 12; m++) {
        const dim = caldays(y, m);
        for (let d = 1; d <= dim; d += d === dim ? 1 : 7) {
          const conv = gregorian2mjd(y, m, d);
          const ymd = shao_mjd2ymd(conv.mjd);
          if (conv.status !== 0 || ymd.year !== y || ymd.month !== m || ymd.day !== d) {
            errors.push("roundtrip " + y + "-" + m + "-" + d + " -> " + conv.mjd);
            return errors;
          }
        }
      }
    }

    check("lsmjd jan 2024", lsmjdTable(2024).rows[0].cells[0] === 60310);
    return errors;
  }

  return {
    gregorian2mjd: gregorian2mjd,
    mjd2jd: mjd2jd,
    jd2mjd: jd2mjd,
    mjd2ts: mjd2ts,
    ts2mjd: ts2mjd,
    ts2jd: ts2jd,
    jd2ts: jd2ts,
    ymd2jd: ymd2jd,
    ymd2mjd: ymd2mjd,
    caldays: caldays,
    ymd2doy: ymd2doy,
    dt2ts: dt2ts,
    dt2jd: dt2jd,
    dt2mjd: dt2mjd,
    doy2mjd: doy2mjd,
    shao_mjd2ymd: shao_mjd2ymd,
    shao_ts2dt: shao_ts2dt,
    shao_mjd2dt: shao_mjd2dt,
    shao_mjd2doy: shao_mjd2doy,
    jd2doy: jd2doy,
    seconds2hms: seconds2hms,
    gre2mjd: gre2mjd,
    cal2mjd: cal2mjd,
    lsmjdTable: lsmjdTable,
    splitMjd: splitMjd,
    bundleFromMjd: bundleFromMjd,
    statusText: statusText,
    selfTest: selfTest,
  };
});
