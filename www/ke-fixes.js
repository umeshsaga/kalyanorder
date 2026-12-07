/* ===== KALYAN ENTERPRISES VER41 - ALL FIXES + APK + LIVE TRAVEL GPS ===== */
(function () {
  'use strict';

  function isCapNative() {
    try {
      return !!(window.Capacitor && (
        (typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) ||
        window.Capacitor.isNative
      ));
    } catch (e) { return false; }
  }
  function capPlugin(name) {
    try { return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins[name]) || null; }
    catch (e) { return null; }
  }

  /* 1. FIX: Ensure manifest link + Service Worker for PWA/offline */
  try {
    if (!document.querySelector('link[rel="manifest"]')) {
      var mLink = document.createElement('link');
      mLink.rel = 'manifest';
      mLink.href = './manifest.json';
      document.head.appendChild(mLink);
    }
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    }
  } catch (e) {}

  /* 2. FIX: Supabase URL migration (original code referenced undefined OLD_LIST) */
  try {
    var OLD_URLS = ['https://abtpqtcryxhwzyuaeann.supabase.co'];
    var NEW_URL = 'https://lqfjdphopabjwzbggekp.supabase.co';
    var savedSbUrl = (localStorage.getItem('kalyan_sb_url') || '').replace(/\/$/, '');
    if (OLD_URLS.indexOf(savedSbUrl) >= 0) {
      localStorage.setItem('kalyan_sb_url', NEW_URL);
      localStorage.removeItem('kalyan_sb_key');
    }
  } catch (e) {}

  /* 3. FIX: Cloud Users message box CSS class mismatch */
  try {
    var cuMsgEl = document.getElementById('kclCuMsg');
    if (cuMsgEl && cuMsgEl.className === 'kclCuMsg') cuMsgEl.className = 'cuMsg';
    var origOpenCU = window.openCloudUsers;
    if (typeof origOpenCU === 'function') {
      window.openCloudUsers = function () {
        var r = origOpenCU.apply(this, arguments);
        var m = document.getElementById('kclCuMsg');
        if (m) { m.className = 'cuMsg'; m.textContent = ''; }
        return r;
      };
    }
  } catch (e) {}

  /* 4. FIX: Safe localStorage writer for orders (handles 5MB quota from Base64 proofs) */
  function safeSaveOrders(arr) {
    var json = JSON.stringify(arr);
    try {
      localStorage.setItem('kalyan_orders_v1', json);
      return true;
    } catch (e) {
      try {
        var cleaned = arr.map(function (o, idx) {
          if (idx > 5 && o && Array.isArray(o.payments)) {
            o.payments.forEach(function (p) { if (p && p.proof) p.proof = ''; });
          }
          return o;
        });
        localStorage.setItem('kalyan_orders_v1', JSON.stringify(cleaned));
        return true;
      } catch (e2) {
        alert('⚠️ Phone storage full hai! Purane orders ka BACKUP DOWNLOAD karke clean karo.');
        return false;
      }
    }
  }

  /* 5. FIX: editProduct(name) - actually populate all fields */
  window.editProduct = function (name) {
    var cat = (typeof getCatalog === 'function') ? getCatalog() : [];
    var pp = null;
    for (var i = 0; i < cat.length; i++) {
      if (cat[i].name === name) { pp = cat[i]; break; }
    }
    if (!pp) { alert('Product not found'); return; }
    KE._addProductFrom = 'edit';
    if (typeof openAddProductForm === 'function') openAddProductForm();
    KE._editingProductName = name;
    var set = function (id, v) { var el = document.getElementById(id); if (el) el.value = (v == null ? '' : v); };
    set('npName', pp.name);
    set('npCat', pp.cat);
    set('npMrp', pp.mrp);
    set('npRate', pp.rate);
    set('npCase', pp.caseQty || '');
    set('npHsn', pp.hsn || '');
    var un = document.getElementById('npUnit');
    if (un) {
      var uVal = pp.unitLabel || 'UNIT';
      var hasOpt = false;
      for (var j = 0; j < un.options.length; j++) {
        if (un.options[j].value === uVal) { hasOpt = true; break; }
      }
      if (!hasOpt) {
        var opt = document.createElement('option');
        opt.value = uVal; opt.textContent = uVal;
        un.appendChild(opt);
      }
      un.value = uVal;
    }
    var nm = document.getElementById('npName'); if (nm) nm.disabled = true;
    var ab = document.querySelector('#adminAddSection button[onclick="addProduct()"]');
    if (ab) ab.innerText = '✅ UPDATE PRODUCT';
    var er = document.getElementById('npErr');
    if (er) { er.style.display = 'block'; er.innerText = '✏️ MODIFY MODE — Naam nahi badal sakta'; }
  };

  /* 6. FIX: confirmBill & advanceStage now sync stage/driver/helper to Supabase */
  var origConfirmBill = window.confirmBill;
  window.confirmBill = function (orderNo) {
    if (typeof origConfirmBill === 'function') origConfirmBill.apply(this, arguments);
    try {
      var arr = getLocalOrders();
      for (var i = 0; i < arr.length; i++) {
        if (arr[i].orderNo === orderNo) { pushOrderToSb(arr[i]); break; }
      }
    } catch (e) {}
  };

  var origAdvanceStage = window.advanceStage;
  window.advanceStage = function (orderNo) {
    if (typeof origAdvanceStage === 'function') origAdvanceStage.apply(this, arguments);
    try {
      var arr = getLocalOrders();
      for (var i = 0; i < arr.length; i++) {
        if (arr[i].orderNo === orderNo) { pushOrderToSb(arr[i]); break; }
      }
    } catch (e) {}
  };

  /* 7. FIX: savePaymentReceive also pushes updated paid/paid_amt to Supabase orders table */
  var origSavePay = window.savePaymentReceive;
  window.savePaymentReceive = function () {
    var orderNo = (document.getElementById('payModalOrderNo') || {}).value || '';
    var beforeLen = 0;
    try {
      var bArr = getLocalOrders();
      var bOrd = bArr.find(function (x) { return x.orderNo === orderNo; });
      beforeLen = (bOrd && bOrd.payments) ? bOrd.payments.length : 0;
    } catch (e) {}
    if (typeof origSavePay === 'function') origSavePay.apply(this, arguments);
    try {
      var aArr = getLocalOrders();
      var aOrd = aArr.find(function (x) { return x.orderNo === orderNo; });
      var afterLen = (aOrd && aOrd.payments) ? aOrd.payments.length : 0;
      if (aOrd && afterLen > beforeLen) {
        pushOrderToSb(aOrd);
      }
    } catch (e) {}
  };

  /* 8. FIX: pullOrdersFromSb reads cloud stage & updates existing orders */
  window.pullOrdersFromSb = async function (showMsg) {
    var sb = null;
    try { sb = getSB(); } catch (e) {}
    if (!sb) {
      if (showMsg) alert('⛔ Supabase is not connected. Save the URL + Key in Admin > SETTING.');
      return 0;
    }
    try {
      var res = await sbFetch(sb, 'orders?select=*&order=created_at.desc&limit=5000', 'GET');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var data = await res.json();
      var arr = getLocalOrders();
      var byNo = {};
      arr.forEach(function (o, idx) { if (o.orderNo) byNo[o.orderNo] = idx; });
      var sm = {};
      try { sm = JSON.parse(localStorage.getItem('kalyan_synced_v1') || '{}'); } catch (e) {}
      var stages = window.DELIVERY_STAGES || ['order', 'godown', 'packing', 'delivery', 'delivered'];
      var added = 0, updated = 0;

      (data || []).forEach(function (r) {
        var ono = r.order_no || '';
        if (!ono) return;
        var cloudStage = (r.stage || r.status || 'order');
        if (stages.indexOf(cloudStage) === -1) cloudStage = (r.delivery_status === 'delivered' ? 'delivered' : 'order');
        var cloudTot = parseFloat(r.total) || 0;
        var cloudPaid = r.paid ? 1 : 0;
        var cloudPaidAmt = parseFloat(r.paid_amt) || (cloudPaid ? cloudTot : 0);

        if (byNo[ono] == null) {
          arr.push({
            stage: cloudStage, orderNo: ono, dt: r.dt || '', shop: r.shop || '',
            mobile: r.mobile || '', items: r.items || '', total: r.total || 0,
            units: r.units || 0, salesman: r.salesman || '', paid: cloudPaid,
            paidAmt: cloudPaidAmt, payType: cloudPaid ? 'full' : (cloudPaidAmt > 0 ? 'part' : 'udhar'),
            balance: Math.max(0, cloudTot - cloudPaidAmt), payMode: '', receivedBy: '',
            receiptNo: '', payments: []
          });
          sm[ono] = 1;
          byNo[ono] = arr.length - 1;
          added++;
        } else {
          var loc = arr[byNo[ono]];
          var changed = false;
          var locStageIdx = stages.indexOf(loc.stage || 'order');
          var cldStageIdx = stages.indexOf(cloudStage);
          if (cldStageIdx > locStageIdx) { loc.stage = cloudStage; changed = true; }
          var locPaidAmt = parseFloat(loc.paidAmt) || 0;
          if (cloudPaidAmt > locPaidAmt || (cloudPaid && !loc.paid)) {
            loc.paidAmt = Math.max(locPaidAmt, cloudPaidAmt);
            loc.paid = (cloudPaid || loc.paidAmt >= (parseFloat(loc.total) || cloudTot)) ? 1 : 0;
            loc.balance = Math.max(0, (parseFloat(loc.total) || cloudTot) - loc.paidAmt);
            loc.payType = loc.paid ? 'full' : (loc.paidAmt > 0 ? 'part' : 'udhar');
            changed = true;
          }
          sm[ono] = 1;
          if (changed) updated++;
        }
      });

      if (added || updated) {
        safeSaveOrders(arr);
        try { localStorage.setItem('kalyan_synced_v1', JSON.stringify(sm)); } catch (e) {}
      }
      if (showMsg) {
        alert((added || updated)
          ? ('✅ Cloud sync done! Naye bill: ' + added + ' | Updated: ' + updated)
          : '✅ Cloud se sab up-to-date hai.');
      }
      if (typeof updateSyncBadge === 'function') updateSyncBadge();
      return added + updated;
    } catch (e) {
      if (showMsg) alert('❌ Failed to get bills from cloud: ' + ((e && e.message) || e));
      return 0;
    }
  };

  /* 9. APK COMPAT: External URL launcher for WhatsApp */
  function openExternalUrl(url) {
    if (!url) return;
    if (isCapNative()) {
      var a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { try { a.remove(); } catch (e) {} }, 200);
    } else {
      window.location.href = url;
    }
  }

  window.sendOrderFromPreview = function () {
    var pv = KE._previewOrder; if (!pv) return;
    var p = pv.p;
    pv._toDec.forEach(function (d) { if (typeof decreaseStock === 'function') decreaseStock(d[0], d[1]); });
    try {
      KE._lines4 = {
        orderNo: pv.orderNo,
        lines: (pv.items || []).map(function (it) {
          return { name: it.name, u: it.u, cs: it.cs, cq: it.cq, rate: it.rate, orig: it.orig, unitLabel: it.unitLabel, scheme: it.scheme || '' };
        })
      };
    } catch (e) {}
    try {
      saveOrderToSheet(p.shop, p.mobile, pv._items.join(' | '), String(pv.tot), pv.units, pv.orderNo, p.salesman, p.payType, 0, { mode: p.payMode, receivedBy: p.receivedBy, receiptNo: '' });
    } catch (e) {}
    KE._editingOrderNo = ''; KE._modifyRestored = false;
    try { var wb2 = document.querySelector('button.wa'); if (wb2 && KE._waBtnOrig) wb2.textContent = KE._waBtnOrig; } catch (e) {}
    var m = document.getElementById('msgPreviewModal'); if (m) m.style.display = 'none';
    KE._pendingOrder = null; KE._ordering = false; KE._previewOrder = null;
    if (typeof afterOrderDone === 'function') afterOrderDone(p.shop, p.mobile, pv.orderNo, p.salesman);
    openExternalUrl(pv.waUrl);
  };

  var origShareBillFromPreview = window.shareBillFromPreview;
  window.shareBillFromPreview = function () {
    if (!isCapNative() && typeof origShareBillFromPreview === 'function') {
      return origShareBillFromPreview.apply(this, arguments);
    }
    var pv = KE._billPreview; if (!pv || !pv.o) return;
    var o = pv.o;
    var lines = parseBillItems(o.items, parseFloat(o.total) || 0);
    var msg = ['*KALYAN ENTERPRISES - BILL*', '*Invoice No:* ' + (o.orderNo || '-'), '*Date:* ' + (o.dt || ''), '', '*Shop:* ' + o.shop, '*Mobile:* ' + o.mobile, ''];
    if (o.salesman) msg.push('*Salesman:* ' + o.salesman, '');
    lines.forEach(function (l) { msg.push('• ' + l.name + ' - ' + l.qtyTxt + ' = Rs ' + l.amount.toFixed(2)); });
    var total = parseFloat(o.total) || 0;
    var received = o.paid ? (parseFloat(o.paidAmt) || total) : 0;
    msg.push('', '*Total: Rs ' + total.toFixed(2) + '*', 'Received: Rs ' + received.toFixed(2), 'Balance: Rs ' + (total - received).toFixed(2));
    openExternalUrl('https://wa.me/' + String(o.mobile || '').replace(/\D/g, '') + '?text=' + encodeURIComponent(msg.join('\n')));
  };

  /* 10. APK COMPAT: Native File Save / Share for Backups, CSV, and Printable Bills */
  async function saveOrShareFile(filename, content, mimeType) {
    var fs = capPlugin('Filesystem');
    var share = capPlugin('Share');
    if (isCapNative() && fs) {
      var savedUri = null;
      try {
        var r1 = await fs.writeFile({ path: filename, data: content, directory: 'DOCUMENTS', encoding: 'utf8' });
        savedUri = r1 && r1.uri;
      } catch (e) {}
      if (!savedUri) {
        try {
          var r2 = await fs.writeFile({ path: filename, data: content, directory: 'CACHE', encoding: 'utf8' });
          savedUri = r2 && r2.uri;
        } catch (e) {}
      }
      if (savedUri && share) {
        try {
          await share.share({ title: filename, url: savedUri, dialogTitle: 'Save or Share ' + filename });
          return true;
        } catch (e) {}
      }
      if (savedUri) {
        alert('✅ File phone me save ho gayi:\nDocuments/' + filename);
        return true;
      }
    }
    var blob = new Blob([content], { type: mimeType || 'text/plain' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      try { document.body.removeChild(a); URL.revokeObjectURL(a.href); } catch (e) {}
    }, 1500);
    return true;
  }

  window.backupDownload = async function () {
    try {
      var data = {}; var n = 0;
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf('kalyan_') === 0 && k !== 'kalyan_sb_url' && k !== 'kalyan_sb_key') {
          data[k] = localStorage.getItem(k);
          n++;
        }
      }
      var d = new Date(), pad = function (x) { return (x < 10 ? '0' : '') + x; };
      var name = 'Kalyan-Backup-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes()) + '.json';
      var txt = JSON.stringify({ app: 'kalyan', version: 1, saved: d.toISOString(), data: data });
      await saveOrShareFile(name, txt, 'application/json');
      KE._dbBackupDone = true;
      if (typeof refreshDbCleanStatus === 'function') refreshDbCleanStatus();
      if (typeof bkStatus === 'function') bkStatus('✅ Backup ban gaya (' + n + ' items): ' + name, true);
    } catch (e) {
      if (typeof bkStatus === 'function') bkStatus('❌ Backup fail: ' + ((e && e.message) || e), false);
    }
  };

  window.downloadCSV = function () {
    var arr = getOrders();
    if (!arr.length) { alert('Abhi koi order nahi hai'); return; }
    var csv = 'Order No,Date-Time,Shop,Mobile,Order Items,Total,Units\n' +
      arr.map(function (o) {
        return '"' + (o.orderNo || '') + '","' + o.dt + '","' + String(o.shop || '').replace(/"/g, '') + '","' + o.mobile + '","' + String(o.items || '').replace(/"/g, '') + '",' + o.total + ',' + o.units;
      }).join('\n');
    saveOrShareFile('kalyan-orders.csv', csv, 'text/csv');
  };

  window.downloadHistCSV = function () {
    var arr = [];
    try { arr = JSON.parse(localStorage.getItem('kalyan_orders_v1') || '[]'); } catch (e) { arr = []; }
    if (!arr.length) { alert('Koi history nahi hai'); return; }
    var csv = 'Order No,Date-Time,Shop,Mobile,Items,Total,Units\n' +
      arr.map(function (o) {
        return '"' + (o.orderNo || '') + '","' + o.dt + '","' + String(o.shop || '').replace(/"/g, '') + '","' + o.mobile + '","' + String(o.items || '').replace(/"/g, '') + '",' + o.total + ',' + o.units;
      }).join('\n');
    saveOrShareFile('kalyan-history.csv', csv, 'text/csv');
  };

  /* 11. APK COMPAT: In-app Print Preview Modal for Pick List & Selected Bills (replaces blocked window.open) */
  function showPrintModal(title, htmlBody, fileName) {
    var m = document.getElementById('kePrintModal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'kePrintModal';
      m.style.cssText = 'position:fixed;inset:0;z-index:9500;background:#fff;overflow:auto;padding:14px;display:none';
      document.body.appendChild(m);
    }
    KE._kePrintHtml = '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>' + title + '</title></head><body style="font-family:sans-serif;padding:18px">' + htmlBody + '</body></html>';
    KE._kePrintName = fileName || 'kalyan-print.html';
    m.innerHTML =
      '<div class="no-print" style="display:flex;gap:8px;margin-bottom:12px;position:sticky;top:0;background:#fff;padding:6px 0;border-bottom:1px solid #eee">' +
      '<button onclick="keDoModalPrint()" style="flex:1;background:#1A8A3A;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:900;cursor:pointer">🖨️ PRINT</button>' +
      '<button onclick="keDoModalShare()" style="flex:1;background:#FF7A00;color:#fff;border:none;border-radius:10px;padding:12px;font-weight:900;cursor:pointer">📤 SAVE / SHARE</button>' +
      '<button onclick="document.getElementById(\'kePrintModal\').style.display=\'none\'" style="background:#eee;color:#111;border:none;border-radius:10px;padding:12px 14px;font-weight:900;cursor:pointer">✖</button>' +
      '</div><div id="kePrintBody">' + htmlBody + '</div>';
    m.style.display = 'block';
  }
  window.keDoModalPrint = function () {
    if (isCapNative()) {
      alert('📱 Android App me direct print ke liye "📤 SAVE / SHARE" dabao aur Chrome / Printer app me kholo.');
    }
    try { window.print(); } catch (e) {}
  };
  window.keDoModalShare = function () {
    saveOrShareFile(KE._kePrintName || 'kalyan-print.html', KE._kePrintHtml || '', 'text/html');
  };

  window.printSelectedPickList = function () {
    var sel = getSelectedOrderNos();
    if (!sel.length) { alert('First select bills from Pending for Delivery (Godown / Packing) - tick them'); return; }
    var arr = getLocalOrders().filter(function (o) { return sel.indexOf(o.orderNo || '') !== -1; });
    var pick = {};
    arr.forEach(function (o) {
      try {
        parseBillItems(o.items, parseFloat(o.total) || 0).forEach(function (l) {
          if (!pick[l.name]) pick[l.name] = { name: l.name, units: 0 };
          pick[l.name].units += (l.units || 0);
        });
      } catch (e) {}
    });
    var keys = Object.keys(pick);
    var rows = keys.length
      ? keys.map(function (k) { return '<tr><td style="padding:8px;border:1px solid #ccc">' + pick[k].name + '</td><td style="padding:8px;border:1px solid #ccc;text-align:right"><b>' + pick[k].units + ' UNIT</b></td></tr>'; }).join('')
      : '<tr><td colspan="2">No items</td></tr>';
    var html = '<h2>🏭 GODOWN PICK LIST</h2><p>' + sel.length + ' bill select hue - ' + new Date().toLocaleString('en-IN') + '</p>' +
      '<table style="border-collapse:collapse;width:100%"><tr><th style="padding:8px;border:1px solid #ccc;text-align:left">Product</th><th style="padding:8px;border:1px solid #ccc;text-align:right">Total Qty</th></tr>' + rows + '</table>' +
      '<h3 style="margin-top:16px">Bills:</h3><ul>' + arr.map(function (o) { return '<li><b>' + o.shop + '</b> - ' + (o.orderNo || '') + ' - Rs ' + o.total + '</li>'; }).join('') + '</ul>';
    showPrintModal('Pick List - ' + sel.length + ' Bills', html, 'pick-list-' + Date.now() + '.html');
  };

  window.printSelectedBills = function () {
    var sel = getSelectedOrderNos();
    if (!sel.length) { alert('First select bills from Pending for Delivery (Godown / Packing) - tick them'); return; }
    var arr = getLocalOrders().filter(function (o) { return sel.indexOf(o.orderNo || '') !== -1; });
    var bills = arr.map(function (o) {
      var addrHtml = '';
      try {
        var sh = getShopForOrder(o);
        if (sh) {
          var parts = [sh.address1, sh.address2, sh.landmark, sh.location, sh.beat, sh.district, sh.state].filter(Boolean);
          var full = sh.addr || parts.join(', ');
          if (full) addrHtml = '<div style="font-size:13px">📍 ' + full + '</div>';
        }
      } catch (e) {}
      return '<div style="border:1.5px solid #333;border-radius:10px;padding:12px;margin-bottom:14px;page-break-inside:avoid">' +
        '<h3 style="margin:0">KALYAN ENTERPRISES - BILL</h3><div><b>' + o.shop + '</b> - ' + o.mobile + '</div>' + addrHtml +
        '<div style="font-size:13px;color:#555">Order No: ' + (o.orderNo || '-') + ' | ' + (o.dt || '') + (o.salesman ? ' | Salesman: ' + o.salesman : '') + (o.driver ? ' | Driver: ' + o.driver + ' | Helper: ' + (o.helper || '-') : '') + '</div>' +
        '<div style="font-size:14px;margin-top:6px">' + (o.items || '').split(' | ').join('<br>') + '</div>' +
        '<div style="font-weight:900;margin-top:6px">Total: Rs ' + o.total + '</div></div>';
    }).join('');
    showPrintModal('Delivery Bills (' + sel.length + ')', '<h2>🖨️ DELIVERY BILLS (' + sel.length + ')</h2><p>' + new Date().toLocaleString('en-IN') + '</p>' + bills, 'delivery-bills-' + Date.now() + '.html');
  };

  var origPrintBill = window.printBill;
  window.printBill = function () {
    if (isCapNative()) {
      var content = (document.getElementById('billContent') || {}).innerHTML || '';
      if (content) {
        saveOrShareFile('Kalyan-Bill-' + ((KE._billPreview && KE._billPreview.orderNo) || Date.now()) + '.html',
          '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Bill</title></head><body style="font-family:Arial,sans-serif;padding:14px">' + content + '</body></html>',
          'text/html');
        return;
      }
    }
    if (typeof origPrintBill === 'function') origPrintBill.apply(this, arguments);
  };

  /* 12. APK + BROWSER GPS: Native Capacitor Geolocation for Add Shop + Live Auto KM in MY TRAVEL */
  async function getNativeOrWebPosition() {
    var capGeo = capPlugin('Geolocation');
    if (capGeo) {
      try {
        var perm = await capGeo.requestPermissions();
        if (perm && perm.location === 'denied' && perm.coarseLocation === 'denied') return null;
        var pos = await capGeo.getCurrentPosition({ enableHighAccuracy: true, timeout: 10000 });
        if (pos && pos.coords) return { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy || 0 };
      } catch (e) {}
    }
    return new Promise(function (res) {
      if (!('geolocation' in navigator)) { res(null); return; }
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; res(null); } }, 10000);
      try {
        navigator.geolocation.getCurrentPosition(
          function (p) { if (done) return; done = true; clearTimeout(t); res({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy || 0 }); },
          function () { if (done) return; done = true; clearTimeout(t); res(null); },
          { enableHighAccuracy: true, timeout: 9000, maximumAge: 30000 }
        );
      } catch (e) { if (!done) { done = true; clearTimeout(t); res(null); } }
    });
  }

  window.autoFillLiveLocation = async function () {
    var st = document.getElementById('asLocStatus');
    if (st) st.innerText = '⏳ Getting live location...';
    var pos = await getNativeOrWebPosition();
    if (!pos) {
      if (st) st.innerText = '⚠️ Location not found — Phone me Location ON + Allow karo';
      return;
    }
    var lat = pos.lat, lon = pos.lng;
    KE._liveLoc = { lat: lat, lon: lon };
    KE._liveLocText = lat.toFixed(6) + ', ' + lon.toFixed(6);
    if (st) st.innerText = '📍 GPS found: ' + KE._liveLocText + ' - fetching address...';
    var locEl = document.getElementById('asLocation');
    if (locEl && !locEl.value.trim()) locEl.value = KE._liveLocText;
    try {
      var r = await fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + lat + '&lon=' + lon + '&addressdetails=1&accept-language=en', { headers: { 'Accept': 'application/json' } });
      var data = await r.json();
      var a = (data && data.address) || {};
      var disp = (data && data.display_name) || '';
      function fill(id, val) { var el = document.getElementById(id); if (el && val && !el.value.trim()) el.value = val; }
      var locEl2 = document.getElementById('asLocation');
      if (locEl2 && (!locEl2.value.trim() || locEl2.value.trim() === KE._liveLocText)) locEl2.value = disp || KE._liveLocText;
      fill('asAddr1', [a.house_number, a.road].filter(Boolean).join(' '));
      fill('asLandmark', a.neighbourhood || a.suburb || a.amenity || a.road || '');
      fill('asDistrict', a.city_district || a.city || a.town || a.village || a.county || '');
      fill('asState', a.state || '');
      if (st) st.innerText = '✅ Live location + address filled automatically';
      if (typeof checkAddShopForm === 'function') checkAddShopForm();
    } catch (e) {
      if (st) st.innerText = '📍 GPS found (offline: address text net hone par aata hai)';
    }
  };

  /* Live GPS Distance Tracker inside MY TRAVEL (Ascending Only + Slow-step & Spike filter) */
  var TRV_GPS_KEY = 'kalyan_travel_gps_v1';
  var trvWatchId = null, trvWatchType = null;

  function haversineM(a, b) {
    var R = 6371000;
    var dLat = (b.lat - a.lat) * Math.PI / 180;
    var dLon = (b.lng - a.lng) * Math.PI / 180;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  function getActiveTravelRec() {
    try {
      var r = typeof getRole === 'function' ? getRole() : null;
      if (!r || r.role !== 'salesman') return null;
      var nm = String(r.name || '').toLowerCase();
      var all = JSON.parse(localStorage.getItem('kalyan_travel_v1') || '[]') || [];
      var on = all.filter(function (x) { return x.status === 'on' && String(x.salesman || '').toLowerCase() === nm; });
      return on.length ? on[on.length - 1] : null;
    } catch (e) { return null; }
  }
  function loadGpsState(tripId) {
    try {
      var s = JSON.parse(localStorage.getItem(TRV_GPS_KEY) || 'null');
      if (s && s.id === tripId) return s;
    } catch (e) {}
    return { id: tripId, meters: 0, peak: 0, pts: 0, lastPos: null, spike: 0 };
  }
  function saveGpsState(s) {
    try { localStorage.setItem(TRV_GPS_KEY, JSON.stringify(s)); } catch (e) {}
  }
  function ensureTravelGpsBox() {
    var stateEl = document.getElementById('trvState');
    if (!stateEl) return null;
    var box = document.getElementById('trvLiveGpsBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'trvLiveGpsBox';
      box.style.cssText = 'display:none;background:#E8F5E9;border:1.5px solid #1A8A3A;border-radius:12px;padding:10px;margin-bottom:10px;text-align:center';
      stateEl.parentNode.insertBefore(box, stateEl.nextSibling);
    }
    return box;
  }
  function renderTravelGpsBox(st, accText) {
    var box = ensureTravelGpsBox();
    if (!box) return;
    if (!st) { box.style.display = 'none'; return; }
    box.style.display = 'block';
    var km = (st.meters / 1000).toFixed(2);
    var m = Math.round(st.meters);
    box.innerHTML = '<div style="font-size:12px;font-weight:900;color:#1A8A3A">🛰️ LIVE GPS DISTANCE (AUTO • ONLY ASCENDING)</div>' +
      '<div style="font-size:24px;font-weight:900;color:#111;margin:2px 0">' + km + ' KM <span style="font-size:14px;color:#1A8A3A">(' + m + ' m)</span></div>' +
      '<div style="font-size:11.5px;color:#555">' + (accText || ('Points: ' + st.pts)) + '</div>';
  }
  function onTravelGpsPoint(tripId, pos) {
    if (!pos || !pos.coords) return;
    var acc = Number(pos.coords.accuracy || 0);
    var st = loadGpsState(tripId);
    if (acc > 80) { renderTravelGpsBox(st, 'Weak GPS (±' + Math.round(acc) + 'm)'); return; }
    var cur = { lat: pos.coords.latitude, lng: pos.coords.longitude, t: Date.now() };
    if (!st.lastPos) {
      st.lastPos = cur; st.pts++; st.spike = 0;
    } else {
      var d = haversineM(st.lastPos, cur);
      var dt = Math.max(0.5, (cur.t - st.lastPos.t) / 1000);
      var kmh = (d / dt) * 3.6;
      var minStep = Math.max(3, Math.min(12, acc * 0.25));
      if (kmh > 180 && d > 150) {
        st.spike = (st.spike || 0) + 1;
        if (st.spike >= 3) { st.lastPos = cur; st.spike = 0; }
      } else if (d >= minStep) {
        st.spike = 0;
        var nt = st.meters + d;
        if (nt >= st.peak) { st.meters = nt; st.peak = nt; }
        st.lastPos = cur;
        st.pts++;
      } else {
        st.spike = 0;
      }
    }
    saveGpsState(st);
    renderTravelGpsBox(st, 'GPS: ±' + Math.round(acc) + 'm • Points: ' + st.pts);
  }
  async function startTravelGpsWatch() {
    var act = getActiveTravelRec();
    if (!act) { renderTravelGpsBox(null); return; }
    var st = loadGpsState(act.id);
    renderTravelGpsBox(st, 'GPS connecting...');
    if (trvWatchId !== null) return;
    trvWatchId = 'starting';
    var capGeo = capPlugin('Geolocation');
    if (capGeo) {
      try {
        await capGeo.requestPermissions();
        trvWatchType = 'cap';
        trvWatchId = await capGeo.watchPosition({ enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }, function (pos, err) {
          if (!err && pos) onTravelGpsPoint(act.id, pos);
        });
        return;
      } catch (e) { trvWatchId = null; }
    }
    if ('geolocation' in navigator) {
      trvWatchType = 'web';
      trvWatchId = navigator.geolocation.watchPosition(
        function (pos) { onTravelGpsPoint(act.id, pos); },
        function () {},
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
      );
    } else {
      trvWatchId = null;
    }
  }
  async function stopTravelGpsWatch() {
    var id = trvWatchId, type = trvWatchType;
    trvWatchId = null; trvWatchType = null;
    if (id === null || id === 'starting') return;
    try {
      if (type === 'cap' && capPlugin('Geolocation')) await capPlugin('Geolocation').clearWatch({ id: String(id) });
      else if ('geolocation' in navigator) navigator.geolocation.clearWatch(id);
    } catch (e) {}
  }

  var origOpenTravel = window.openSalesmanTravel;
  if (typeof origOpenTravel === 'function') {
    window.openSalesmanTravel = function () {
      var r = origOpenTravel.apply(this, arguments);
      setTimeout(startTravelGpsWatch, 150);
      return r;
    };
  }
  var origTrvAction = window.trvAction;
  if (typeof origTrvAction === 'function') {
    window.trvAction = async function () {
      var wasActive = getActiveTravelRec();
      await origTrvAction.apply(this, arguments);
      var nowActive = getActiveTravelRec();
      if (!wasActive && nowActive) {
        saveGpsState({ id: nowActive.id, meters: 0, peak: 0, pts: 0, lastPos: null, spike: 0 });
        startTravelGpsWatch();
      } else if (wasActive && !nowActive) {
        await stopTravelGpsWatch();
        var gps = loadGpsState(wasActive.id);
        try {
          var all = JSON.parse(localStorage.getItem('kalyan_travel_v1') || '[]') || [];
          var changed = false;
          for (var i = all.length - 1; i >= 0; i--) {
            if (all[i].id === wasActive.id && all[i].status === 'done') {
              if (gps && gps.meters > 0) {
                var gpsKm = Math.round((gps.meters / 1000) * 10) / 10;
                if (all[i].distanceKm == null) {
                  all[i].distanceKm = gpsKm;
                }
                var tag = 'GPS: ' + (gps.meters / 1000).toFixed(2) + ' km';
                if (String(all[i].note || '').indexOf('GPS:') === -1) {
                  all[i].note = all[i].note ? (all[i].note + ' | ' + tag) : tag;
                }
                all[i].synced = 0;
                all[i].rev = (all[i].rev || 0) + 1;
                changed = true;
              }
              break;
            }
          }
          if (changed) {
            localStorage.setItem('kalyan_travel_v1', JSON.stringify(all));
            if (typeof travelPushPending === 'function') travelPushPending();
            if (typeof window.openSalesmanTravel === 'function') {
              var trvPg = document.getElementById('salesmanTravelPage');
              if (trvPg && trvPg.style.display === 'block') {
                setTimeout(function () { origOpenTravel(); renderTravelGpsBox(null); }, 100);
              }
            }
          }
        } catch (e) {}
        try { localStorage.removeItem(TRV_GPS_KEY); } catch (e) {}
        renderTravelGpsBox(null);
      }
    };
  }

  /* 13. FIX: Ensure adminMenuDrop stays hidden for shop/salesman roles on showTab */
  var origShowTab = window.showTab;
  if (typeof origShowTab === 'function') {
    window.showTab = function () {
      var pm = document.getElementById('kePrintModal');
      if (pm) pm.style.display = 'none';
      var res = origShowTab.apply(this, arguments);
      try {
        var r = typeof getRole === 'function' ? getRole() : null;
        var md = document.getElementById('adminMenuDrop');
        if (md && r && (r.role === 'shop' || r.role === 'salesman')) {
          md.style.display = 'none';
        }
      } catch (e) {}
      return res;
    };
  }
})();
