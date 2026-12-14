var background = {
  "port": null,
  "message": {},
  "receive": function (id, callback) {
    if (id) {
      background.message[id] = callback;
    }
  },
  "connect": function (port) {
    chrome.runtime.onMessage.addListener(background.listener);
    /*  */
    if (port) {
      background.port = port;
      background.port.onMessage.addListener(background.listener);
      background.port.onDisconnect.addListener(function () {
        background.port = null;
      });
    }
  },
  "send": function (id, data) {
    if (id) {
      if (document.documentElement.getAttribute("context") !== "webapp") {
        chrome.runtime.sendMessage({
          "method": id,
          "data": data,
          "path": "interface-to-background"
        }, function () {
          return chrome.runtime.lastError;
        });
      }
    }
  },
  "post": function (id, data) {
    if (id) {
      if (background.port) {
        background.port.postMessage({
          "method": id,
          "data": data,
          "port": background.port.name,
          "path": "interface-to-background"
        });
      }
    }
  },
  "listener": function (e) {
    if (e) {
      for (let id in background.message) {
        if (background.message[id]) {
          if ((typeof background.message[id]) === "function") {
            if (e.path === "background-to-interface") {
              if (e.method === id) {
                background.message[id](e.data);
              }
            }
          }
        }
      }
    }
  }
};

var config = {
  "split": {
    "element": null
  },
  "merge": {
    "element": null
  },
  "drop": {
    "size": null,
    "type": null,
    "chunks": null,
    "outname": null,
    "element": null,
    "radio": []
  },
  "files": [],
  "current": null,
  "mode": "",
  "dropMode": "count",
  "warnings": [],
  "warnText": "",
  "settingsOpen": false,
  "outnameAuto": true,
  "typeManual": false,
  "job": {
    "running": null,
    "cancel": false,
    "ids": {}
  },
  "downloads": {
    "pending": {},
    "listening": false,
    "native": typeof chrome !== "undefined" && !!(chrome.downloads && chrome.downloads.download && chrome.downloads.onChanged)
  },
  "ui": {},
  "addon": {
    "homepage": function () {
      return chrome.runtime.getManifest().homepage_url;
    }
  },
  "map": {
    "data": {},
    "types": [],
    "byType": {},
    "byExt": {},
    "legacy": []
  },
  "settingDefs": [
    {"key": "drop.engine", "id": "set-engine", "def": "stream", "values": ["stream", "buffered"]},
    {"key": "drop.naming", "id": "set-naming", "def": "modern", "values": ["modern", "classic"]},
    {"key": "drop.template", "id": "set-template", "def": "", "values": null},
    {"key": "merge.sort", "id": "set-merge-sort", "def": "on", "values": ["on", "off"]},
    {"key": "merge.warning", "id": "set-merge-warning", "def": "on", "values": ["on", "off"]},
    {"key": "merge.detect", "id": "set-detect", "def": "balanced", "values": ["strict", "balanced", "loose"]},
    {"key": "drop.conflict", "id": "set-conflict", "def": "overwrite", "values": ["overwrite", "uniquify"]},
    {"key": "drop.zip", "id": "set-zip", "def": "off", "values": ["off", "on"]},
    {"key": "drop.saveas", "id": "set-saveas", "def": "on", "values": ["on", "off"]},
    {"key": "parts.warning", "id": "set-parts-warning", "def": "on", "values": ["on", "off"]},
    {"key": "theme", "id": "set-theme", "def": "system", "values": ["system", "light", "dark"]},
    {"key": "fontcolor", "id": "set-fontcolor", "def": "grey", "values": ["grey", "charcoal", "blue"]},
    {"key": "ui.filelist", "id": "set-filelist", "def": "on", "values": ["on", "off"]},
    {"key": "files.append", "id": "set-append", "def": "on", "values": ["on", "off"]},
    {"key": "ui.preview", "id": "set-preview", "def": "on", "values": ["on", "off"]},
    {"key": "ui.checksum", "id": "set-checksum", "def": "on", "values": ["on", "off"]},
    {"key": "ui.quickactions", "id": "set-quickactions", "def": "on", "values": ["on", "off"]}
  ],
  "extraDefs": [
    {"key": "drop.bytes", "def": "b", "values": ["b", "kb", "mb", "gb"]},
    {"key": "drop.size", "def": "", "values": null},
    {"key": "drop.chunks", "def": "2", "values": null},
    {"key": "drop.mode", "def": "count", "values": ["count", "size"]},
    {"key": "drop.mimetype", "def": "application/octet-stream", "values": null}
  ],
  "getSetting": function (key, def, values) {
    const val = config.storage.read(key);
    if (values && values.indexOf(val) === -1) return def;
    return val !== undefined ? val : def;
  },
  "isOn": function (key, def) {
    return config.getSetting(key, def === "off" ? "off" : "on", ["on", "off"]) === "on";
  },
  "store": {
    "interface": {
      "metrics": function () {
        const tmp = document.querySelector("input[name='filesize']:checked");
        /*  */
        config.storage.write("drop.bytes", tmp ? tmp.id : "b");
        config.storage.write("drop.size", config.drop.size ? config.drop.size.value : "");
        config.storage.write("drop.chunks", config.drop.chunks ? config.drop.chunks.value : "");
        config.storage.write("drop.mode", config.dropMode);
        config.storage.write("drop.mimetype", config.drop.type ? config.drop.type.value.trim() : "");
      }
    }
  },
  "retrieve": {
    "interface": {
      "metrics": function () {
        config.dropMode = config.storage.read("drop.mode") === "size" ? "size" : "count";
        config.drop.size.value = config.storage.read("drop.size") !== undefined ? config.storage.read("drop.size") : "";
        config.drop.chunks.value = config.storage.read("drop.chunks") !== undefined ? config.storage.read("drop.chunks") : 2;
        /*  */
        const unit = config.storage.read("drop.bytes");
        const unitEl = unit ? document.getElementById(unit) : null;
        if (unitEl && unitEl.type === "radio") {
          unitEl.checked = true;
        } else {
          document.getElementById("b").checked = true;
        }
        /*  */
        let mime = config.storage.read("drop.mimetype");
        if (!mime) {
          const idx = config.storage.read("drop.type");
          if (typeof idx === "number" && config.map.legacy[idx]) {
            mime = config.map.legacy[idx].type;
            /*  */
            config.storage.write("drop.mimetype", mime);
            config.storage.write("drop.type", "");
          }
        }
        config.drop.type.value = mime ? mime : "application/octet-stream";
      }
    }
  },
  "resize": {
    "timeout": null,
    "suppress": false,
    "clamp": async function (persist) {
      try {
        const current = await chrome.windows.getCurrent();
        /*  */
        const availW = window.screen.availWidth || current.width;
        const availH = window.screen.availHeight || current.height;
        const width = Math.min(current.width || 1080, availW);
        const height = Math.min(current.height || 700, availH);
        const left = Math.max(window.screen.availLeft || 0, Math.min(current.left || 0, (window.screen.availLeft || 0) + availW - width));
        const top = Math.max(window.screen.availTop || 0, Math.min(current.top || 0, (window.screen.availTop || 0) + availH - height));
        /*  */
        if (current.id && (width !== current.width || height !== current.height || left !== current.left || top !== current.top)) {
          await chrome.windows.update(current.id, {"width": width, "height": height, "left": left, "top": top});
          /*  */
          config.resize.suppress = true;
          window.setTimeout(function () {
            config.resize.suppress = false;
          }, 1500);
        }
        /*  */
        if (persist) config.storage.write("interface.size", {"top": top, "left": left, "width": width, "height": height});
      } catch (e) {}
    },
    "method": function () {
      if (config.port.name === "win") {
        if (config.resize.suppress) return;
        if (config.resize.timeout) window.clearTimeout(config.resize.timeout);
        config.resize.timeout = window.setTimeout(function () {
          config.resize.clamp(true);
        }, 1000);
      }
    }
  },
  "port": {
    "name": "",
    "connect": function () {
      config.port.name = "webapp";
      const context = document.documentElement.getAttribute("context");
      /*  */
      if (typeof chrome !== "undefined" && chrome.runtime) {
        if (chrome.runtime.connect) {
          if (context !== config.port.name) {
            if (document.location.search === "?win") config.port.name = "win";
            background.connect(chrome.runtime.connect({"name": config.port.name}));
          }
        }
      }
      /*  */
      document.documentElement.setAttribute("context", config.port.name);
    }
  },
  "storage": {
    "local": {},
    "key": "binary-split-and-merge.storage",
    "native": typeof chrome !== "undefined" && !!(chrome.storage && chrome.storage.local),
    "read": function (id) {
      return config.storage.local[id];
    },
    "blobRead": function () {
      try {
        const raw = window.localStorage.getItem(config.storage.key);
        return raw ? JSON.parse(raw) : {};
      } catch (e) {
        return {};
      }
    },
    "blobWrite": function () {
      try {
        window.localStorage.setItem(config.storage.key, JSON.stringify(config.storage.local));
      } catch (e) {}
    },
    "load": function (callback) {
      if (config.storage.native) {
        chrome.storage.local.get(null, function (e) {
          config.storage.local = e;
          callback();
        });
      } else {
        config.storage.local = config.storage.blobRead();
        callback();
      }
    },
    "write": function (id, data) {
      if (id) {
        if (data !== "" && data !== null && data !== undefined) {
          config.storage.local[id] = data;
          if (config.storage.native) {
            let tmp = {};
            tmp[id] = data;
            chrome.storage.local.set(tmp, function () {});
          } else {
            config.storage.blobWrite();
          }
        } else {
          delete config.storage.local[id];
          if (config.storage.native) {
            chrome.storage.local.remove(id, function () {});
          } else {
            config.storage.blobWrite();
          }
        }
      }
    },
    "clear": function (callback) {
      if (config.storage.native) {
        chrome.storage.local.clear(function () {
          callback();
        });
      } else {
        try {
          window.localStorage.removeItem(config.storage.key);
        } catch (e) {}
        callback();
      }
    }
  },
  "convert": {
    "fmt": function (bytes) {
      if (bytes === null || bytes === undefined || isNaN(bytes)) return "0 B";
      const units = ["B", "KiB", "MiB", "GiB", "TiB"];
      let value = bytes;
      let unit = 0;
      /*  */
      while (value >= 1024 && unit < units.length - 1) {
        value = value / 1024;
        unit = unit + 1;
      }
      /*  */
      return (unit === 0 ? String(Math.round(value)) : value.toFixed(2)) + " " + units[unit];
    },
    "unitBytes": function () {
      const tmp = document.querySelector("input[name='filesize']:checked");
      if (!tmp) return 1;
      if (tmp.id === "kb") return Math.pow(2, 10);
      if (tmp.id === "mb") return Math.pow(2, 20);
      if (tmp.id === "gb") return Math.pow(2, 30);
      return 1;
    },
    "parseSize": function () {
      const raw = config.drop.size && config.drop.size.value ? config.drop.size.value.trim() : "";
      if (!/^\d+(?:\.\d+)?$/.test(raw)) return null;
      const num = parseFloat(raw);
      /*  */
      if (isNaN(num) || num <= 0) return null;
      const bytes = Math.round(num * config.convert.unitBytes());
      return bytes > 0 ? bytes : null;
    },
    "parseCount": function () {
      const raw = config.drop.chunks && config.drop.chunks.value ? config.drop.chunks.value.trim() : "";
      if (!/^\d+$/.test(raw)) return null;
      const num = parseInt(raw, 10);
      /*  */
      if (isNaN(num) || num <= 0) return null;
      return num;
    },
    "sanitizeName": function (name) {
      let out = String(name === null || name === undefined ? "" : name);
      /*  */
      out = out.replace(/[\\/:*?"<>|]/g, "_");
      out = out.replace(/[\u0000-\u001f]/g, "");
      out = out.trim();
      out = out.replace(/[. ]+$/, "");
      /*  */
      if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.[^.]*)?$/i.test(out)) out = "_" + out;
      if (out.length > 255) out = out.slice(0, 255);
      return out;
    },
    "extOf": function (name) {
      const str = String(name || "");
      const dot = str.lastIndexOf(".");
      /*  */
      if (dot <= 0 || dot === str.length - 1) return "";
      return str.slice(dot + 1).toLowerCase();
    },
    "nameOf": function (name) {
      const str = String(name || "");
      const dot = str.lastIndexOf(".");
      /*  */
      if (dot <= 0) return str;
      return str.slice(0, dot);
    },
    "natural": function (a, b) {
      return String(a).localeCompare(String(b), undefined, {"numeric": true, "sensitivity": "base"});
    }
  },
  "validateMime": function (value) {
    const val = String(value || "").trim().toLowerCase();
    const parts = val.split("/");
    /*  */
    if (parts.length !== 2 || !parts[0] || !parts[1] || /\s/.test(val)) {
      return "application/octet-stream";
    }
    /*  */
    return val;
  },
  "inferredExt": function (type) {
    const list = config.map.byType[type];
    return list && list.length ? list[0] : null;
  },
  "inferredType": function (ext) {
    return config.map.byExt[String(ext || "").toLowerCase()] || null;
  },
  "buildMap": function (data) {
    config.map.data = data;
    config.map.types = [];
    config.map.byType = {};
    config.map.byExt = {};
    config.map.legacy = [];
    /*  */
    for (const mime of Object.keys(data)) {
      config.map.types.push(mime);
      const exts = [];
      /*  */
      for (const raw of data[mime]) {
        config.map.legacy.push({"type": mime, "ext": raw});
        const ext = String(raw).replace(/^\*+/, "");
        if (ext && exts.indexOf(ext) === -1) exts.push(ext);
      }
      /*  */
      config.map.byType[mime] = exts;
      for (const ext of exts) {
        if (!(ext in config.map.byExt)) config.map.byExt[ext] = mime;
      }
    }
    /*  */
    const list = document.getElementById("mimetypes");
    if (list) {
      list.textContent = "";
      for (const mime of config.map.types) {
        const option = document.createElement("option");
        option.value = mime;
        list.appendChild(option);
      }
    }
  },
  "partCount": function (size) {
    if (!size || size <= 0) return null;
    /*  */
    if (config.dropMode === "size") {
      const chunk = config.convert.parseSize();
      if (!chunk) return null;
      /*  */
      return Math.ceil(size / chunk);
    }
    /*  */
    const count = config.convert.parseCount();
    if (!count) return null;
    /*  */
    return Math.min(count, size);
  },
  "ranges": function (size) {
    if (!size || size <= 0) return null;
    /*  */
    if (config.dropMode === "size") {
      const chunk = config.convert.parseSize();
      if (!chunk) return null;
      /*  */
      const out = [];
      for (let start = 0; start < size; start = start + chunk) {
        out.push([start, Math.min(start + chunk, size)]);
      }
      /*  */
      return out;
    }
    /*  */
    let count = config.convert.parseCount();
    if (!count) return null;
    count = Math.min(count, size);
    /*  */
    const base = Math.floor(size / count);
    const rem = size % count;
    const out = [];
    let start = 0;
    /*  */
    for (let i = 0; i < count; i++) {
      const len = base + (i < rem ? 1 : 0);
      out.push([start, start + len]);
      start = start + len;
    }
    /*  */
    return out;
  },
  "template": function () {
    const custom = String(config.getSetting("drop.template", "") || "").trim();
    if (custom) return custom;
    return config.getSetting("drop.naming", "modern", ["modern", "classic"]) === "classic" ? "{name}.part.{n}" : "{name}.part{n}";
  },
  "templateValid": function () {
    const tpl = config.template();
    return tpl.indexOf("{n}") !== -1 || tpl.indexOf("{index}") !== -1;
  },
  "partName": function (file, index, total) {
    const width = Math.max(3, String(total).length);
    const num = String(index).padStart(width, "0");
    /*  */
    let out = config.template();
    out = out.replace(/\{name\}|\{ext\}|\{index\}|\{n\}/g, function (token) {
      if (token === "{name}") return file.name;
      if (token === "{ext}") return config.convert.extOf(file.name);
      if (token === "{index}") return String(index);
      return num;
    });
    /*  */
    return config.convert.sanitizeName(out);
  },
  "detectMode": function () {
    return config.getSetting("merge.detect", "balanced", ["strict", "balanced", "loose"]);
  },
  "parsePart": function (name) {
    const str = String(name || "");
    /*  */
    let match = str.match(/^(.*)\.part\.?(\d+)$/i);
    if (match) return {"base": match[1], "num": parseInt(match[2], 10), "kind": "strong", "padded": match[2].charAt(0) === "0"};
    /*  */
    match = str.match(/^(.*)\.(\d+)$/);
    if (match) return {"base": match[1], "num": parseInt(match[2], 10), "kind": "medium", "padded": match[2].charAt(0) === "0"};
    /*  */
    match = str.match(/^(.*)[._-](\d+)$/);
    if (match) return {"base": match[1], "num": parseInt(match[2], 10), "kind": "weak", "padded": match[2].charAt(0) === "0"};
    return null;
  },
  "partSet": function (files) {
    if (!files || files.length < 2) return null;
    /*  */
    const parsed = files.map(function (f) {
      return config.parsePart(f.name);
    });
    /*  */
    if (parsed.some(function (p) {return !p})) return null;
    const base = parsed[0].base.toLowerCase();
    /*  */
    if (!parsed.every(function (p) {return p.base.toLowerCase() === base})) return null;
    /*  */
    const mode = config.detectMode();
    if (mode === "strict") {
      if (!parsed.every(function (p) {return p.kind === "strong"})) return null;
    } else if (mode === "balanced") {
      if (parsed.some(function (p) {return p.kind === "weak"})) {
        const nums = parsed.map(function (p) {return p.num}).sort(function (a, b) {return a - b});
        for (let i = 0; i < nums.length; i++) {
          if (nums[i] !== i + 1) return null;
        }
      }
    }
    /*  */
    return {
      "base": parsed[0].base,
      "nums": parsed.map(function (p) {return p.num}),
      "padded": parsed.some(function (p) {return p.padded})
    };
  },
  "computeWarnings": function () {
    config.warnings = [];
    config.warnText = "";
    /*  */
    if (config.files.length < 2) return;
    const set = config.partSet(config.files);
    if (!set) return;
    /*  */
    const counts = {};
    for (const num of set.nums) {
      counts[num] = (counts[num] || 0) + 1;
    }
    /*  */
    const dupes = Object.keys(counts).filter(function (n) {return counts[n] > 1}).map(Number).sort(function (a, b) {return a - b});
    const unique = Object.keys(counts).map(Number).sort(function (a, b) {return a - b});
    const missing = [];
    /*  */
    const mode = config.detectMode();
    if (unique[0] > 1) {
      const allow = mode === "strict" || (mode === "balanced" && set.padded);
      if (allow) missing.push({"from": 1, "to": unique[0] - 1});
    }
    /*  */
    for (let i = 1; i < unique.length; i++) {
      if (unique[i] - unique[i - 1] > 1) missing.push({"from": unique[i - 1] + 1, "to": unique[i] - 1});
    }
    /*  */
    if (config.isOn("merge.warning")) {
      if (missing.length) {
        const labels = [];
        /*
          Gaps render as single numbers when tiny and as a-b ranges when wide,
          so a huge span never materializes a billion-entry string
        */
        for (const gap of missing) {
          if (gap.to - gap.from < 3) {
            for (let n = gap.from; n <= gap.to; n++) labels.push(String(n));
          } else {
            labels.push(gap.from + "-" + gap.to);
          }
        }
        const shown = labels.slice(0, 20).join(", ");
        const suffix = labels.length > 20 ? ", \u2026 (+" + (labels.length - 20) + " more)" : "";
        config.warnings.push("missing part " + shown + suffix);
      }
      if (dupes.length) {
        const shown = dupes.slice(0, 20).join(", ");
        const suffix = dupes.length > 20 ? ", \u2026 (+" + (dupes.length - 20) + " more)" : "";
        config.warnings.push("duplicate part " + shown + suffix);
      }
    }
    /*  */
    const ordered = config.files.slice().sort(function (a, b) {
      return config.parsePart(a.name).num - config.parsePart(b.name).num;
    });
    let uneven = false;
    /*
      Legit splits: every part except the last is the full size (count mode
      parts differ by at most the 1-byte remainder), and the last part may be
      smaller (leftover) but never larger than a full part by more than 1 byte
    */
    for (let i = 1; i < ordered.length - 1; i++) {
      if (Math.abs(ordered[i].size - ordered[0].size) > 1) uneven = true;
    }
    if (ordered.length > 1 && ordered[ordered.length - 1].size > ordered[0].size + 1) uneven = true;
    /*  */
    let text = "";
    if (config.warnings.length) text = "Warning: " + config.warnings.join("; ");
    if (uneven && config.isOn("merge.warning")) text = (text ? text + "; " : "Warning: ") + "uneven part sizes";
    config.warnText = text;
  },
  "orderedFiles": function () {
    const files = config.files.slice();
    /*  */
    if (config.partSet(files) && config.isOn("merge.sort")) {
      files.sort(function (a, b) {
        const diff = config.parsePart(a.name).num - config.parsePart(b.name).num;
        return diff !== 0 ? diff : config.convert.natural(a.name, b.name);
      });
    }
    /*  */
    return files;
  },
  "deriveName": function () {
    if (config.files.length < 2) return;
    /*  */
    const set = config.partSet(config.files);
    if (set) {
      config.drop.outname.value = set.base;
      /*  */
      if (!config.typeManual) {
        const type = config.inferredType(config.convert.extOf(set.base));
        if (type) config.drop.type.value = type;
      } else {
        const ext = config.inferredExt(config.validateMime(config.drop.type.value));
        if (ext) config.drop.outname.value = config.convert.nameOf(set.base) + "." + ext;
      }
      /*  */
      return;
    }
    /*  */
    let ext = config.inferredExt(config.validateMime(config.drop.type.value));
    if (!ext) ext = config.convert.extOf(config.files[0].name) || "bin";
    config.drop.outname.value = "merged." + ext;
  },
  "adjustOutnameForType": function () {
    if (!config.outnameAuto) return;
    /*
      Only a complete-looking MIME type may rename the output; partial text
      while typing must not fall back to octet-stream and force a .bin name
    */
    const rawType = String(config.drop.type.value || "").trim().toLowerCase();
    const typeParts = rawType.split("/");
    if (typeParts.length !== 2 || !typeParts[0] || !typeParts[1] || /\s/.test(rawType)) return;
    /*  */
    const ext = config.inferredExt(config.validateMime(config.drop.type.value));
    if (!ext) return;
    /*  */
    const current = config.drop.outname.value.trim();
    if (!current) {
      if (config.files.length > 1) config.deriveName();
      return;
    }
    /*  */
    const stem = config.convert.nameOf(current);
    config.drop.outname.value = stem + "." + ext;
  },
  "refreshOutline": function () {
    const box = config.ui.outline;
    if (!box) return;
    /*  */
    const preview = config.ui.preview;
    const status = config.ui.statusline;
    const showPreview = preview && !preview.hidden && preview.textContent;
    const showStatus = status && status.textContent;
    box.hidden = !(showPreview || showStatus);
  },
  "setStatus": function (msg) {
    if (config.ui.statusline) {
      config.ui.statusline.textContent = msg;
      config.ui.statusline.title = msg;
    }
    /*  */
    config.refreshOutline();
  },
  "setSetStatus": function (msg) {
    if (config.ui.setstatus) {
      config.ui.setstatus.textContent = msg;
      config.ui.setstatus.title = msg;
    }
  },
  "downloadAnchor": function (blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    /*  */
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
  "downloadListener": function () {
    if (!config.downloads.native) return;
    if (config.downloads.listening) return;
    config.downloads.listening = true;
    /*  */
    chrome.downloads.onChanged.addListener(function (delta) {
      const pending = config.downloads.pending[delta.id];
      if (!pending) return;
      /*  */
      let state = delta.state && delta.state.current ? delta.state.current : "";
      let errorText = "";
      if (delta.error) {
        state = "interrupted";
        errorText = typeof delta.error === "string" ? delta.error : (delta.error.current ? String(delta.error.current) : "");
      }
      /*  */
      if (state === "complete" || state === "interrupted") {
        delete config.downloads.pending[delta.id];
        URL.revokeObjectURL(pending.url);
        if (state === "complete") {
          pending.resolve(delta.id);
        } else if (pending.failover) {
          pending.failover(new Error(errorText || "Download interrupted"));
        } else {
          pending.reject(new Error(errorText || "Download interrupted"));
        }
      }
    });
  },
  "downloadBlob": function (blob, filename, conflict, recover) {
    if (!config.downloads.native) {
      return new Promise(function (resolve) {
        config.downloadAnchor(blob, filename);
        resolve(null);
      });
    }
    config.downloadListener();
    /*  */
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(blob);
      /*  */
      const failover = function (err) {
        if (recover && !config.job.cancel && blob.size <= 256 * Math.pow(2, 20)) {
          config.setStatus("Preparing merged file for download...");
          config.retryInMemory(blob, filename, conflict).then(resolve, reject);
          return;
        }
        /*  */
        reject(err);
      };
      /*  */
      chrome.downloads.download({"url": url, "filename": filename, "conflictAction": conflict || "overwrite", "saveAs": false}, function (id) {
        const err = chrome.runtime.lastError;
        /*  */
        if (err || id === undefined || id === null) {
          URL.revokeObjectURL(url);
          failover(new Error(err && err.message ? err.message : "Download failed"));
          return;
        }
        /*  */
        config.job.ids[id] = true;
        config.downloads.pending[id] = {"url": url, "failover": failover, "resolve": resolve, "reject": reject};
      });
    });
  },
  "retryInMemory": async function (blob, filename, conflict) {
    const buffer = await blob.arrayBuffer();
    if (config.job.cancel) throw {"cancelled": true};
    /*  */
    return config.downloadBlob(new Blob([buffer], {"type": blob.type}), filename, conflict);
  },
  "issueAll": async function (items, conflict, recover) {
    const promises = [];
    /*  */
    for (let i = 0; i < items.length; i++) {
      if (config.job.cancel) throw {"cancelled": true};
      /*  */
      if (items.length === 1) {
        config.setStatus("Downloading " + items[0].name + "...");
      } else {
        config.setStatus("Part " + (i + 1) + " of " + items.length + "...");
      }
      /*  */
      const pending = config.downloadBlob(items[i].blob, items[i].name, conflict, recover);
      pending.catch(function () {});
      promises.push(pending);
      /*  */
      await new Promise(function (resolve) {
        window.setTimeout(resolve, 0);
      });
    }
    /*  */
    if (config.job.cancel) throw {"cancelled": true};
    if (items.length > 1) config.setStatus("Downloading " + items.length + " parts...");
    const results = await Promise.allSettled(promises);
    /*  */
    let ok = 0;
    let error = "";
    for (const result of results) {
      if (result.status === "fulfilled") {
        ok = ok + 1;
      } else if (!error) {
        error = result.reason && result.reason.message ? result.reason.message : "Download failed";
      }
    }
    /*  */
    return {"ok": ok, "error": error, "failed": results.length - ok};
  },
  "crcTable": null,
  "crcUpdate": function (crc, bytes) {
    if (!config.crcTable) {
      config.crcTable = [];
      /*  */
      for (let n = 0; n < 256; n++) {
        let c = n;
        /*  */
        for (let k = 0; k < 8; k++) {
          c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        }
        /*  */
        config.crcTable[n] = c >>> 0;
      }
    }
    /*  */
    let out = crc;
    /*  */
    for (let i = 0; i < bytes.length; i++) {
      out = config.crcTable[(out ^ bytes[i]) & 0xFF] ^ (out >>> 8);
    }
    /*  */
    return out >>> 0;
  },
  "dosStamp": function () {
    const now = new Date();
    const year = Math.max(1980, now.getFullYear());
    /*  */
    return {
      "time": ((now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2)) & 0xFFFF,
      "date": (((year - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF
    };
  },
  "buildZip": async function (parts) {
    const enc = new TextEncoder();
    const stamp = config.dosStamp();
    const blobs = [];
    const central = [];
    let offset = 0;
    /*  */
    for (let i = 0; i < parts.length; i++) {
      if (config.job.cancel) throw {"cancelled": true};
      /*  */
      const entry = parts[i];
      if (entry.blob.size > 0xFFFFFFFF) throw new Error("A part is too large for ZIP (over 4 GiB)");
      /*  */
      config.setStatus("Building ZIP: part " + (i + 1) + " of " + parts.length + " (" + entry.name + ")...");
      const nameBytes = enc.encode(entry.name);
      const chunks = [];
      let crc = 0xFFFFFFFF;
      /*  */
      for (let start = 0; start < entry.blob.size; start = start + 262144) {
        if (config.job.cancel) throw {"cancelled": true};
        const slice = entry.blob.slice(start, Math.min(start + 262144, entry.blob.size));
        chunks.push(slice);
        const buf = new Uint8Array(await slice.arrayBuffer());
        crc = config.crcUpdate(crc, buf);
      }
      /*  */
      crc = (crc ^ 0xFFFFFFFF) >>> 0;
      /*  */
      const header = new DataView(new ArrayBuffer(30));
      header.setUint32(0, 0x04034B50, true);
      header.setUint16(4, 20, true);
      header.setUint16(6, 0x0800, true);
      header.setUint16(8, 0, true);
      header.setUint16(10, stamp.time, true);
      header.setUint16(12, stamp.date, true);
      header.setUint32(14, crc, true);
      header.setUint32(18, entry.blob.size, true);
      header.setUint32(22, entry.blob.size, true);
      header.setUint16(26, nameBytes.length, true);
      header.setUint16(28, 0, true);
      /*  */
      blobs.push(new Blob([header.buffer, nameBytes]));
      for (const chunk of chunks) {
        blobs.push(chunk);
      }
      /*  */
      const centralView = new DataView(new ArrayBuffer(46));
      centralView.setUint32(0, 0x02014B50, true);
      centralView.setUint16(4, 20, true);
      centralView.setUint16(6, 20, true);
      centralView.setUint16(8, 0x0800, true);
      centralView.setUint16(10, 0, true);
      centralView.setUint16(12, stamp.time, true);
      centralView.setUint16(14, stamp.date, true);
      centralView.setUint32(16, crc, true);
      centralView.setUint32(20, entry.blob.size, true);
      centralView.setUint32(24, entry.blob.size, true);
      centralView.setUint16(28, nameBytes.length, true);
      centralView.setUint16(30, 0, true);
      centralView.setUint16(32, 0, true);
      centralView.setUint16(34, 0, true);
      centralView.setUint16(36, 0, true);
      centralView.setUint32(38, 0, true);
      centralView.setUint32(42, offset, true);
      central.push(new Blob([centralView.buffer, nameBytes]));
      /*  */
      offset = offset + 30 + nameBytes.length + entry.blob.size;
      if (offset > 0xFFFFFFFF) throw new Error("ZIP is too large (over 4 GiB)");
    }
    /*  */
    let centralSize = 0;
    for (const blob of central) {
      blobs.push(blob);
      centralSize = centralSize + blob.size;
    }
    /*  */
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054B50, true);
    end.setUint16(4, 0, true);
    end.setUint16(6, 0, true);
    end.setUint16(8, parts.length, true);
    end.setUint16(10, parts.length, true);
    end.setUint32(12, centralSize, true);
    end.setUint32(16, offset, true);
    end.setUint16(20, 0, true);
    blobs.push(new Blob([end.buffer]));
    /*  */
    return new Blob(blobs, {"type": "application/zip"});
  },
  "partBlob": function (file, range, buffer) {
    if (buffer) {
      return new Blob([buffer.slice(range[0], range[1])], {"type": "application/octet-stream"});
    }
    /*  */
    return file.slice(range[0], range[1], "application/octet-stream");
  },
  "mergedBlob": async function (files, type) {
    if (config.getSetting("drop.engine", "stream", ["stream", "buffered"]) === "buffered") {
      const buffers = [];
      /*  */
      for (const file of files) {
        if (config.job.cancel) throw {"cancelled": true};
        config.setStatus("Reading " + file.name + "...");
        buffers.push(await file.arrayBuffer());
      }
      /*  */
      return new Blob(buffers, {"type": type});
    }
    /*  */
    return new Blob(files, {"type": type});
  },
  "setBusy": function (element, on) {
    if (!element) return;
    /*  */
    if (on) {
      element.setAttribute("state", "loading");
    } else {
      element.removeAttribute("state");
    }
    /*  */
    const label = element.querySelector(".b");
    if (label) label.textContent = on ? "Cancel" : "Loading...";
  },
  "beginJob": function (name) {
    config.job = {"running": name, "cancel": false, "ids": {}};
    if (config.drop.element) config.drop.element.disabled = true;
  },
  "endJob": function () {
    config.job.running = null;
    config.job.cancel = false;
    config.job.ids = {};
    if (config.drop.element) config.drop.element.disabled = false;
  },
  "requestCancel": function () {
    if (!config.job.running) return;
    config.job.cancel = true;
    /*  */
    for (const id of Object.keys(config.job.ids)) {
      try {
        chrome.downloads.cancel(parseInt(id, 10));
      } catch (e) {}
    }
    /*  */
    config.setStatus("Cancelling...");
  },
  "hashOf": async function (blob) {
    if (!crypto || !crypto.subtle) {
      config.setStatus("SHA-256 is not available in this browser.");
      return null;
    }
    /*  */
    if (blob.size > 256 * Math.pow(2, 20)) {
      if (!window.confirm("Hashing a " + config.convert.fmt(blob.size) + " file needs it in memory. Continue?")) {
        config.setStatus("Hashing cancelled.");
        return null;
      }
    }
    /*  */
    const buffer = await blob.arrayBuffer();
    if (config.job.cancel) {
      config.setStatus("Cancelled.");
      return null;
    }
    /*  */
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    if (config.job.cancel) {
      config.setStatus("Cancelled.");
      return null;
    }
    const bytes = new Uint8Array(digest);
    let hex = "";
    /*  */
    for (const byte of bytes) {
      hex = hex + byte.toString(16).padStart(2, "0");
    }
    /*  */
    return hex;
  },
  "applyTheme": function (value) {
    let attr = value;
    /*  */
    if (value === "system") {
      attr = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    /*  */
    document.documentElement.setAttribute("theme", attr);
    return attr;
  },
  "applySettings": function () {
    /*  */
    for (const def of config.settingDefs) {
      const el = document.getElementById(def.id);
      if (el) el.value = config.getSetting(def.key, def.def, def.values);
    }
    /*  */
    config.applyTheme(config.getSetting("theme", "system", ["system", "light", "dark"]));
    document.documentElement.setAttribute("fontcolor", config.getSetting("fontcolor", "grey", ["grey", "charcoal", "blue"]));
    config.renderList();
    config.updatePreview();
  },
  "toggleSettings": function (force) {
    config.settingsOpen = force !== undefined ? force : !config.settingsOpen;
    /*  */
    if (config.ui.settingspanel) config.ui.settingspanel.hidden = !config.settingsOpen;
    document.body.classList.toggle("settings-open", config.settingsOpen);
  },
  "exportSettings": async function () {
    if (config.job.running) {
      config.setSetStatus("Please wait for the current operation to finish.");
      return;
    }
    /*  */
    const settings = {};
    /*  */
    for (const def of config.settingDefs) {
      settings[def.key] = config.getSetting(def.key, def.def, def.values);
    }
    /*  */
    for (const def of config.extraDefs) {
      settings[def.key] = config.getSetting(def.key, def.def, def.values);
    }
    /*  */
    const payload = {"app": "binary-split-and-merge", "format": 1, "settings": settings};
    const blob = new Blob([JSON.stringify(payload, null, 2)], {"type": "application/json"});
    /*  */
    try {
      config.beginJob("export");
      await config.downloadBlob(blob, "binary-split-and-merge-settings.json", "overwrite");
      config.setSetStatus("Settings exported.");
    } catch (e) {
      config.setSetStatus("Export failed: " + (e && e.message ? e.message : e));
    } finally {
      config.endJob();
    }
  },
  "importSettings": async function (file) {
    if (!file) return;
    /*  */
    if (config.job.running) {
      config.setSetStatus("Please wait for the current operation to finish.");
      return;
    }
    /*  */
    try {
      const payload = JSON.parse(await file.text());
      /*  */
      if (!payload || typeof payload !== "object" || !payload.settings || typeof payload.settings !== "object") {
        throw new Error("the file has no settings block");
      }
      /*  */
      if (payload.app && payload.app !== "binary-split-and-merge") {
        throw new Error("the settings belong to a different app");
      }
      /*  */
      const allowed = config.settingDefs.concat(config.extraDefs);
      let written = 0;
      /*  */
      for (const def of allowed) {
        if (!(def.key in payload.settings)) continue;
        const val = payload.settings[def.key];
        /*  */
        if (typeof val !== "string") continue;
        if (def.values && def.values.indexOf(val) === -1) continue;
        if (val.length > 500) continue;
        config.storage.write(def.key, val);
        written = written + 1;
      }
      /*  */
      if (!written) throw new Error("no known settings were found in the file");
      /*  */
      config.applySettings();
      config.retrieve.interface.metrics();
      config.typeManual = false;
      config.syncFromFiles();
      config.setSetStatus("Settings imported.");
    } catch (e) {
      if (e instanceof SyntaxError) {
        config.setSetStatus("Import failed: the file is not valid JSON.");
      } else {
        config.setSetStatus("Import failed: " + (e && e.message ? e.message : "invalid settings file."));
      }
    }
  },
  "resetSettings": function () {
    if (config.job.running) {
      config.setSetStatus("Please wait for the current operation to finish.");
      return;
    }
    /*  */
    if (!window.confirm("Reset all settings to their defaults? Stored data will be cleared.")) return;
    /*  */
    config.storage.clear(function () {
      config.storage.local = {};
      config.dropMode = "count";
      config.outnameAuto = true;
      config.typeManual = false;
      /*  */
      config.applySettings();
      config.retrieve.interface.metrics();
      config.syncFromFiles();
      config.setSetStatus("Settings reset to defaults.");
    });
  },
  "renderDetails": function () {
    const details = config.ui.details;
    if (!details) return;
    /*  */
    if (!config.files.length) {
      details.textContent = "";
      details.title = "";
      return;
    }
    /*  */
    if (config.files.length === 1) {
      details.textContent = config.files[0].name + " - " + config.convert.fmt(config.files[0].size);
      details.title = config.files[0].name;
      return;
    }
    /*  */
    const total = config.files.reduce(function (sum, f) {
      return sum + f.size;
    }, 0);
    details.textContent = config.files.length + " files - total " + config.convert.fmt(total);
    details.title = details.textContent;
  },
  "renderList": function () {
    const box = config.ui.filelist;
    if (!box) return;
    /*  */
    const on = config.isOn("ui.filelist");
    box.hidden = !on;
    /*  */
    if (config.ui.flactions) config.ui.flactions.hidden = !config.isOn("ui.quickactions");
    if (config.ui.flhash) {
      config.ui.flhash.hidden = !config.isOn("ui.checksum");
      config.ui.flhash.disabled = !config.files.length;
    }
    /*  */
    if (config.ui.flsort) config.ui.flsort.disabled = config.files.length < 2;
    if (config.ui.flclear) config.ui.flclear.disabled = !config.files.length;
    /*  */
    if (config.ui.filecount) {
      if (!config.files.length) {
        config.ui.filecount.textContent = "No files selected";
      } else if (config.files.length === 1) {
        config.ui.filecount.textContent = config.files[0].name + " - " + config.convert.fmt(config.files[0].size);
      } else {
        const total = config.files.reduce(function (sum, f) {
          return sum + f.size;
        }, 0);
        config.ui.filecount.textContent = config.files.length + " files - total " + config.convert.fmt(total);
      }
      config.ui.filecount.title = config.ui.filecount.textContent;
    }
    /*  */
    if (!on || !config.ui.flrows) return;
    config.ui.flrows.textContent = "";
    /*  */
    if (!config.files.length) {
      const empty = document.createElement("div");
      empty.className = "fl-empty";
      empty.textContent = "Drop file(s) here or click the area above.";
      config.ui.flrows.appendChild(empty);
      return;
    }
    /*  */
    config.files.forEach(function (file, index) {
      const row = document.createElement("div");
      row.className = "fl-row";
      /*  */
      const name = document.createElement("span");
      name.className = "fl-name";
      name.textContent = file.name;
      name.title = file.name;
      /*  */
      const size = document.createElement("span");
      size.className = "fl-size";
      size.textContent = config.convert.fmt(file.size);
      size.title = String(file.size) + " bytes";
      /*  */
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "fl-remove";
      remove.textContent = "\u2715";
      remove.title = "Remove " + file.name;
      remove.addEventListener("click", function () {
        if (config.job.running) return;
        config.files.splice(index, 1);
        if (config.drop.element) config.drop.element.value = "";
        config.syncFromFiles();
        config.setStatus(config.files.length ? config.files.length + " file(s) ready." : "");
      }, false);
      /*  */
      row.appendChild(name);
      row.appendChild(size);
      row.appendChild(remove);
      config.ui.flrows.appendChild(row);
    });
  },
  "updateModeMarker": function () {
    const count = config.dropMode === "count";
    /*  */
    config.drop.chunks.classList.toggle("mode-inactive", !count);
    config.drop.size.classList.toggle("mode-inactive", count);
    for (const radio of config.drop.radio) {
      radio.classList.toggle("mode-inactive", count);
    }
  },
  "updatePreview": function () {
    config.updateModeMarker();
    const preview = config.ui.preview;
    if (!preview) return;
    /*  */
    const on = config.isOn("ui.preview");
    preview.hidden = !on;
    if (!on) {
      config.refreshOutline();
      return;
    }
    /*  */
    let text = "";
    /*  */
    if (!config.files.length) {
      text = "Add a file to see the split preview";
    } else if (config.files.length > 1) {
      const total = config.files.reduce(function (sum, f) {
        return sum + f.size;
      }, 0);
      const name = config.convert.sanitizeName(config.drop.outname.value) || "merged";
      text = "Merge " + config.files.length + " files into " + name + " (" + config.convert.fmt(total) + ")";
    } else {
      const file = config.files[0];
      /*  */
      if (file.size === 0) {
        text = "Empty file cannot be split";
      } else {
        const est = config.partCount(file.size);
        /*  */
        if (!est) {
          text = config.dropMode === "size" ? "Enter a valid chunk size" : "Enter a valid number of segments";
        } else if (est > 20000) {
          /*
            Huge part counts: show the estimate only, never build the ranges
            array (or a size string per part) while the user is typing
          */
          if (config.dropMode === "size") {
            const chunk = config.convert.parseSize();
            const last = file.size - (est - 1) * chunk;
            text = "" + est + " parts of " + config.convert.fmt(chunk) + " (last " + config.convert.fmt(last) + ")";
          } else {
            text = "" + est + " parts of about " + config.convert.fmt(Math.round(file.size / est));
          }
          /*  */
          if (config.templateValid()) {
            text = text + " \u00b7 " + config.partName(file, 1, est) + " \u2026 " + config.partName(file, est, est);
          } else {
            text = text + " \u00b7 template must include {n}";
          }
        } else {
          const ranges = config.ranges(file.size);
          /*  */
          if (!ranges) {
            text = config.dropMode === "size" ? "Enter a valid chunk size" : "Enter a valid number of segments";
          } else if (config.dropMode === "size") {
            const sizes = ranges.map(function (r) {
              return config.convert.fmt(r[1] - r[0]);
            });
            /*  */
            if (ranges.length <= 6) {
              text = "" + ranges.length + (ranges.length === 1 ? " part: " : " parts: ") + sizes.join(", ");
            } else {
              text = "" + ranges.length + " parts of " + config.convert.fmt(config.convert.parseSize()) + " (last " + sizes[sizes.length - 1] + ")";
            }
          } else {
            text = "" + ranges.length + (ranges.length === 1 ? " part" : " parts") + " of about " + config.convert.fmt(Math.round(file.size / ranges.length));
          }
          /*  */
          if (ranges && ranges.length > 1) {
            if (config.templateValid()) {
              text = text + " \u00b7 " + config.partName(file, 1, ranges.length) + " \u2026 " + config.partName(file, ranges.length, ranges.length);
            } else {
              text = text + " \u00b7 template must include {n}";
            }
          }
        }
      }
    }
    /*  */
    config.ui.previewtext.textContent = text;
    preview.title = text;
    config.refreshOutline();
  },
  "update": {
    "active": function () {
      const role = config.files.length === 1 ? "split" : (config.files.length > 1 ? "merge" : "");
      config.mode = role;
      /*  */
      const actions = document.querySelector(".actions");
      if (actions) actions.setAttribute("role", role);
      /*  */
      const dark = document.documentElement.getAttribute("theme") === "dark";
      const tds = document.querySelectorAll(".actions table tr td");
      /*  */
      for (const td of tds) {
        if (!td.querySelector("input, select, label") && !td.classList.contains("button")) continue;
        /*  */
        const enabled = (role === "split" && td.cellIndex === 0) || (role === "merge" && td.cellIndex === 1);
        td.style.opacity = enabled ? "1.00" : "0.50";
        td.style.pointerEvents = enabled ? "unset" : "none";
        td.style.cursor = enabled ? "default" : "not-allowed";
        td.style.fontWeight = enabled ? "600" : "normal";
        td.style.backgroundColor = enabled ? (dark ? "#272727" : "#f5f5f5") : (dark ? "#333333" : "#ffffff");
        /*  */
        for (const control of td.querySelectorAll("input, select")) {
          control.disabled = !enabled;
        }
      }
    },
    "interface": function () {
      config.renderDetails();
      config.renderList();
      config.update.active();
      config.updatePreview();
    }
  },
  "render": function () {
    config.renderDetails();
    config.renderList();
    config.update.active();
    config.updatePreview();
  },
  "syncFromFiles": function () {
    config.current = config.files.length ? config.files[0] : null;
    config.mode = config.files.length === 1 ? "split" : (config.files.length > 1 ? "merge" : "");
    /*  */
    if (config.files.length === 1) {
      const file = config.files[0];
      const ext = config.convert.extOf(file.name);
      /*  */
      let type = file.type && config.map.byType[file.type] ? file.type : config.inferredType(ext);
      if (type) config.drop.type.value = type;
      config.drop.outname.value = file.name;
      config.outnameAuto = true;
      config.typeManual = false;
    } else if (config.files.length > 1 && config.outnameAuto) {
      config.deriveName();
    }
    /*  */
    config.computeWarnings();
    config.render();
  },
  "loadFiles": function (list) {
    if (config.job.running) {
      config.setStatus("Please wait for the current operation to finish.");
      return;
    }
    /*  */
    const files = [];
    for (const file of list || []) {
      if (file && file.name !== undefined) files.push(file);
    }
    /*  */
    if (!files.length) {
      config.setStatus("Please add a file(s) and try again.");
      return;
    }
    /*  */
    let added = files.length;
    let skipped = 0;
    /*  */
    if (config.isOn("files.append") && config.files.length) {
      const seen = {};
      for (const file of config.files) {
        seen[file.name + "\n" + file.size + "\n" + file.lastModified] = true;
      }
      const merged = config.files.slice();
      added = 0;
      /*  */
      for (const file of files) {
        const key = file.name + "\n" + file.size + "\n" + file.lastModified;
        if (seen[key]) {
          skipped = skipped + 1;
          continue;
        }
        seen[key] = true;
        merged.push(file);
        added = added + 1;
      }
      /*  */
      if (!added) {
        config.setStatus("No new files \u2014 " + skipped + " duplicate(s) skipped.");
        return;
      }
      config.files = merged;
    } else {
      config.files = files;
      config.outnameAuto = true;
      config.typeManual = false;
    }
    /*  */
    config.syncFromFiles();
    /*  */
    if (config.warnText) {
      config.setStatus(config.warnText);
    } else if (skipped) {
      config.setStatus(added + " file(s) added, " + skipped + " duplicate(s) skipped.");
    } else {
      config.setStatus(files.length + " file(s) ready.");
    }
    /*  */
    config.store.interface.metrics();
  },
  "load": function () {
    const theme = document.getElementById("theme");
    const reload = document.getElementById("reload");
    const support = document.getElementById("support");
    const donation = document.getElementById("donation");
    /*  */
    config.drop.size = document.getElementById("filesize");
    config.drop.type = document.getElementById("filetype");
    config.drop.chunks = document.getElementById("chunks");
    config.split.element = document.getElementById("split");
    config.merge.element = document.getElementById("merge");
    config.drop.element = document.getElementById("fileio");
    config.drop.outname = document.getElementById("outname");
    config.drop.radio = [...document.querySelectorAll("input[name='filesize']")];
    /*  */
    config.ui.filelist = document.getElementById("filelist");
    config.ui.filecount = document.getElementById("filecount");
    config.ui.flrows = document.getElementById("fl-rows");
    config.ui.flsort = document.getElementById("fl-sort");
    config.ui.flhash = document.getElementById("fl-hash");
    config.ui.flclear = document.getElementById("fl-clear");
    config.ui.flactions = document.getElementById("fl-actions");
    config.ui.preview = document.getElementById("preview");
    config.ui.previewtext = document.getElementById("previewtext");
    config.ui.statusline = document.getElementById("statusline");
    config.ui.outline = document.getElementById("outline");
    config.ui.setstatus = document.getElementById("set-status");
    config.ui.settingspanel = document.getElementById("settingspanel");
    config.ui.settingsbtn = document.getElementById("settings");
    config.ui.backbutton = document.getElementById("backbutton");
    config.ui.reloadbutton = document.getElementById("reloadbutton");
    config.ui.details = document.querySelector(".details");
    config.ui.droparea = document.querySelector(".fileio-td");
    /*  */
    config.downloadListener();
    /*  */
    config.drop.element.addEventListener("change", config.listeners.drop, false);
    config.split.element.addEventListener("click", config.listeners.split, false);
    config.merge.element.addEventListener("click", config.listeners.merge, false);
    /*  */
    reload.addEventListener("click", function () {
      document.location.reload();
    }, false);
    /*  */
    support.addEventListener("click", function () {
      const url = config.addon.homepage();
      chrome.tabs.create({"url": url, "active": true});
    }, false);
    /*  */
    donation.addEventListener("click", function () {
      const url = config.addon.homepage() + "?reason=support";
      chrome.tabs.create({"url": url, "active": true});
    }, false);
    /*  */
    theme.addEventListener("click", function () {
      const current = document.documentElement.getAttribute("theme");
      const next = current === "dark" ? "light" : "dark";
      /*  */
      document.documentElement.setAttribute("theme", next);
      config.storage.write("theme", next);
      const select = document.getElementById("set-theme");
      if (select) select.value = next;
      config.update.active();
    }, false);
    /*  */
    config.ui.settingsbtn.addEventListener("click", function () {
      config.toggleSettings();
    }, false);
    /*  */
    config.ui.backbutton.addEventListener("click", function () {
      config.toggleSettings(false);
    }, false);
    /*  */
    config.ui.reloadbutton.addEventListener("click", function () {
      document.location.reload();
    }, false);
    /*  */
    config.drop.chunks.addEventListener("input", function () {
      config.dropMode = "count";
      config.store.interface.metrics();
      config.updatePreview();
    }, false);
    /*  */
    config.drop.size.addEventListener("input", function () {
      config.dropMode = "size";
      config.store.interface.metrics();
      config.updatePreview();
    }, false);
    /*  */
    config.drop.radio.forEach(function (radio) {
      radio.addEventListener("change", function () {
        config.dropMode = "size";
        config.store.interface.metrics();
        config.updatePreview();
      }, false);
    });
    /*  */
    config.drop.type.addEventListener("input", function () {
      config.typeManual = true;
      config.adjustOutnameForType();
      config.updatePreview();
    }, false);
    /*  */
    config.drop.type.addEventListener("change", function () {
      config.typeManual = true;
      config.adjustOutnameForType();
      config.store.interface.metrics();
      config.updatePreview();
    }, false);
    /*  */
    config.drop.outname.addEventListener("input", function () {
      config.outnameAuto = false;
      config.updatePreview();
    }, false);
    /*  */
    config.drop.outname.addEventListener("change", function () {
      config.drop.outname.value = config.convert.sanitizeName(config.drop.outname.value);
      config.updatePreview();
    }, false);
    /*  */
    config.ui.flsort.addEventListener("click", function () {
      if (config.job.running || config.files.length < 2) return;
      config.files.sort(function (a, b) {
        return config.convert.natural(a.name, b.name);
      });
      config.syncFromFiles();
      config.setStatus("Files sorted by name.");
    }, false);
    /*  */
    config.ui.flclear.addEventListener("click", function () {
      if (config.job.running) return;
      config.files = [];
      config.outnameAuto = true;
      config.typeManual = false;
      if (config.drop.outname) config.drop.outname.value = "";
      if (config.drop.element) config.drop.element.value = "";
      config.syncFromFiles();
      config.setStatus("");
    }, false);
    /*  */
    config.ui.flhash.addEventListener("click", config.listeners.hash, false);
    /*  */
    for (const def of config.settingDefs) {
      const el = document.getElementById(def.id);
      if (!el) continue;
      /*  */
      const eventName = def.key === "drop.template" ? "input" : "change";
      el.addEventListener(eventName, function () {
        config.storage.write(def.key, el.value);
        if (def.key === "theme") {
          config.applyTheme(el.value);
          config.update.active();
        }
        if (def.key === "fontcolor") {
          document.documentElement.setAttribute("fontcolor", el.value);
        }
        if (def.key === "merge.warning") {
          config.computeWarnings();
          if (config.warnText) config.setStatus(config.warnText);
        }
        if (def.key === "merge.detect") {
          if (config.outnameAuto && config.files.length > 1) config.deriveName();
          config.computeWarnings();
          if (config.warnText) config.setStatus(config.warnText);
        }
        config.renderList();
        config.updatePreview();
        config.setSetStatus("Setting saved.");
        if (def.key === "drop.template") config.updatePreview();
      }, false);
    }
    /*  */
    const exportBtn = document.getElementById("export");
    const importBtn = document.getElementById("import");
    const resetBtn = document.getElementById("reset");
    const settingsInput = document.getElementById("settings-io");
    /*  */
    exportBtn.addEventListener("click", function () {
      config.exportSettings();
    }, false);
    /*  */
    importBtn.addEventListener("click", function () {
      settingsInput.click();
    }, false);
    /*  */
    resetBtn.addEventListener("click", function () {
      config.resetSettings();
    }, false);
    /*  */
    settingsInput.addEventListener("change", async function () {
      const file = settingsInput.files && settingsInput.files[0] ? settingsInput.files[0] : null;
      settingsInput.value = "";
      await config.importSettings(file);
    }, false);
    /*  */
    for (const span of [exportBtn, importBtn, resetBtn, config.ui.settingsbtn, config.ui.backbutton, config.ui.reloadbutton, theme, reload, support, donation]) {
      span.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          span.click();
        }
      }, false);
    }
    /*  */
    window.addEventListener("dragover", function (e) {
      const types = e.dataTransfer && e.dataTransfer.types ? [...e.dataTransfer.types] : [];
      const hasFiles = types.indexOf("Files") !== -1 || (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0);
      /*  */
      if (!hasFiles) {
        const editable = e.target && e.target.closest && e.target.closest("input, textarea");
        if (!editable) e.preventDefault();
        return;
      }
      e.preventDefault();
      if (config.ui.droparea) config.ui.droparea.classList.add("dragover");
    }, false);
    /*  */
    window.addEventListener("dragleave", function (e) {
      if (e.relatedTarget === null && config.ui.droparea) {
        config.ui.droparea.classList.remove("dragover");
      }
    }, false);
    /*  */
    window.addEventListener("drop", function (e) {
      if (config.ui.droparea) config.ui.droparea.classList.remove("dragover");
      const types = e.dataTransfer && e.dataTransfer.types ? [...e.dataTransfer.types] : [];
      const hasFiles = types.indexOf("Files") !== -1 || (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0);
      /*  */
      if (!hasFiles) {
        const editable = e.target && e.target.closest && e.target.closest("input, textarea");
        if (!editable) e.preventDefault();
        return;
      }
      e.preventDefault();
      /*  */
      if (e.dataTransfer.files && e.dataTransfer.files.length) {
        const files = [...e.dataTransfer.files];
        if (config.drop.element) config.drop.element.value = "";
        config.loadFiles(files);
      }
    }, false);
    /*  */
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        if (config.settingsOpen) {
          config.toggleSettings(false);
        } else if (config.job.running) {
          config.requestCancel();
        }
        /*  */
        return;
      }
      /*  */
      if (e.key !== "Enter") return;
      if (config.settingsOpen) return;
      if (config.job.running) return;
      /*  */
      const target = e.target;
      if (target && target.tagName && (target.tagName === "SELECT" || target.tagName === "BUTTON" || target.tagName === "TEXTAREA")) return;
      if (target && target.closest && (target.closest(".settings") || target.closest(".toolbar"))) return;
      if (target && target.id === "fileio") return;
      if (target && target.id === "filetype") return;
      /*  */
      e.preventDefault();
      if (config.mode === "split") {
        config.listeners.split();
      } else if (config.mode === "merge") {
        config.listeners.merge();
      }
    }, false);
    /*  */
    if (window.matchMedia) {
      const media = window.matchMedia("(prefers-color-scheme: dark)");
      const onTheme = function () {
        if (config.getSetting("theme", "system", ["system", "light", "dark"]) === "system") {
          config.applyTheme("system");
          config.update.active();
        }
      };
      /*  */
      if (media.addEventListener) {
        media.addEventListener("change", onTheme);
      } else if (media.addListener) {
        media.addListener(onTheme);
      }
    }
    /*  */
    config.storage.load(config.app.start);
    window.removeEventListener("load", config.load, false);
  },
  "app": {
    "start": function () {
      config.applyTheme(config.getSetting("theme", "system", ["system", "light", "dark"]));
      /*  */
      const finish = function () {
        config.retrieve.interface.metrics();
        config.dropMode = config.storage.read("drop.mode") === "size" ? "size" : "count";
        config.applySettings();
        config.render();
      };
      /*  */
      fetch("resources/map.json").then(function (r) {
        return r.json();
      }).then(function (data) {
        config.buildMap(data);
        finish();
      }).catch(function () {
        config.setStatus("Could not load the MIME type list.");
        finish();
      });
      /*  */
      if (config.port.name === "win") config.resize.clamp(false);
    }
  },
  "listeners": {
    "hash": async function () {
      if (config.job.running) {
        config.setStatus("Please wait for the current operation to finish.");
        return;
      }
      /*  */
      if (!config.files.length) {
        config.setStatus("Please add a file(s) and try again.");
        return;
      }
      /*  */
      let blob = null;
      let label = "";
      /*  */
      if (config.files.length === 1) {
        blob = config.files[0];
        label = config.files[0].name;
      } else {
        blob = new Blob(config.orderedFiles());
        label = "merged result";
      }
      /*  */
      config.beginJob("hash");
      /*  */
      try {
        const hex = await config.hashOf(blob);
        if (hex) config.setStatus("SHA-256 (" + label + "): " + hex);
      } catch (e) {
        config.setStatus("Hashing failed: " + (e && e.message ? e.message : e));
      } finally {
        config.endJob();
      }
    },
    "split": async function () {
      if (config.job.running) {
        if (config.job.running === "split") config.requestCancel();
        return;
      }
      /*  */
      if (!config.files.length) return config.setStatus("Please add a file and try again.");
      if (config.files.length !== 1) return config.setStatus("One file is needed for splitting; removing files down to one switches back.");
      /*  */
      const file = config.files[0];
      /*  */
      if (file.size === 0) {
        return config.setStatus(file.name + " is empty (0 B) and cannot be split.");
      }
      /*  */
      const est = config.partCount(file.size);
      if (!est) {
        return config.setStatus(config.dropMode === "size" ? "Please enter a valid chunk size and try again." : "Please enter a valid number of segments and try again.");
      }
      /*  */
      if (!config.templateValid()) {
        return config.setStatus("The part name template must include {n} or {index}.");
      }
      /*  */
      if (config.isOn("drop.zip") && est > 65535) {
        return config.setStatus("ZIP output supports up to 65,535 parts \u2014 lower the part count or turn ZIP off.");
      }
      /*  */
      if (est > 200 && config.isOn("parts.warning")) {
        if (!window.confirm("This will download " + est + " parts. Continue?")) return;
      }
      /*  */
      if (config.getSetting("drop.engine", "stream", ["stream", "buffered"]) === "buffered" && file.size > 256 * Math.pow(2, 20)) {
        if (!window.confirm("Buffered engine: splitting a " + config.convert.fmt(file.size) + " file needs it fully in memory. Continue?")) {
          return config.setStatus("Split cancelled.");
        }
      }
      /*  */
      const ranges = config.ranges(file.size);
      if (!ranges) {
        return config.setStatus(config.dropMode === "size" ? "Please enter a valid chunk size and try again." : "Please enter a valid number of segments and try again.");
      }
      /*  */
      config.store.interface.metrics();
      const conflict = config.getSetting("drop.conflict", "overwrite", ["overwrite", "uniquify"]);
      config.beginJob("split");
      config.setBusy(config.split.element, true);
      /*  */
      try {
        let buffer = null;
        /*  */
        if (config.getSetting("drop.engine", "stream", ["stream", "buffered"]) === "buffered") {
          config.setStatus("Reading " + file.name + "...");
          buffer = await file.arrayBuffer();
          if (config.job.cancel) throw {"cancelled": true};
        }
        /*  */
        const items = ranges.map(function (range, i) {
          return {"name": config.partName(file, i + 1, ranges.length), "blob": config.partBlob(file, range, buffer)};
        });
        /*  */
        if (config.isOn("drop.zip", "off")) {
          const zip = await config.buildZip(items);
          if (config.job.cancel) throw {"cancelled": true};
          const zipName = config.convert.sanitizeName(config.convert.nameOf(file.name) + ".zip") || "split.zip";
          const result = await config.issueAll([{"name": zipName, "blob": zip}], conflict);
          /*  */
          if (config.job.cancel) throw {"cancelled": true};
          const suffix = result.failed && result.error ? " (" + result.error + ")" : "";
          config.setStatus(result.failed ? "Done with errors: " + result.ok + " of 1 ZIP downloaded" + suffix + "." : "Done: 1 ZIP downloaded.");
        } else {
          const result = await config.issueAll(items, conflict);
          if (config.job.cancel) throw {"cancelled": true};
          const suffix = result.failed && result.error ? " (" + result.error + ")" : "";
          config.setStatus(result.failed ? "Done with errors: " + result.ok + " of " + items.length + " parts downloaded" + suffix + "." : "Done: " + items.length + " parts downloaded.");
        }
      } catch (e) {
        if (e && e.cancelled) {
          config.setStatus("Cancelled.");
        } else {
          config.setStatus("Split failed: " + (e && e.message ? e.message : e));
        }
      } finally {
        config.setBusy(config.split.element, false);
        config.endJob();
      }
    },
    "merge": async function () {
      if (config.job.running) {
        if (config.job.running === "merge") config.requestCancel();
        return;
      }
      /*  */
      if (!config.files.length) return config.setStatus("Please add files and try again.");
      if (config.files.length < 2) return config.setStatus("Merging needs at least two files; add a file to switch to merge mode.");
      /*  */
      if (config.warnText && config.isOn("merge.warning")) {
        if (!window.confirm(config.warnText + ". Merge anyway?")) {
          return config.setStatus("Merge cancelled.");
        }
      }
      /*  */
      if (config.getSetting("drop.engine", "stream", ["stream", "buffered"]) === "buffered") {
        let total = 0;
        for (const f of config.files) {
          total = total + f.size;
        }
        /*  */
        if (total > 256 * Math.pow(2, 20)) {
          if (!window.confirm("Buffered engine: merging " + config.files.length + " files needs " + config.convert.fmt(total) + " in memory. Continue?")) {
            return config.setStatus("Merge cancelled.");
          }
        }
      }
      /*  */
      const type = config.validateMime(config.drop.type.value);
      let filename = config.convert.sanitizeName(config.drop.outname.value);
      /*  */
      if (!filename) {
        const ext = config.inferredExt(type) || config.convert.extOf(config.files[0].name) || "bin";
        filename = "merged." + ext;
      }
      /*  */
      config.store.interface.metrics();
      const conflict = config.getSetting("drop.conflict", "overwrite", ["overwrite", "uniquify"]);
      config.beginJob("merge");
      config.setBusy(config.merge.element, true);
      /*  */
      try {
        const blob = await config.mergedBlob(config.orderedFiles(), type);
        if (config.job.cancel) throw {"cancelled": true};
        /*  */
        let saved = false;
        /*  */
        if (config.isOn("drop.saveas") && window.showSaveFilePicker) {
          try {
            const ext = config.convert.extOf(filename);
            const picker = {"suggestedName": filename};
            /*  */
            if (ext) {
              const accept = {};
              accept[type] = ["." + ext];
              picker.types = [{"description": "Merged file", "accept": accept}];
            }
            /*  */
            const handle = await window.showSaveFilePicker(picker);
            const writable = await handle.createWritable();
            await writable.write(blob);
            await writable.close();
            saved = true;
            config.setStatus("Done: saved " + filename + " (" + config.convert.fmt(blob.size) + ").");
          } catch (err) {
            if (err && err.name === "AbortError") {
              config.setStatus("Save dialog cancelled, downloading instead...");
            } else {
              config.setStatus("Save-as failed, downloading instead...");
            }
          }
        }
        /*  */
        if (!saved) {
          const result = await config.issueAll([{"name": filename, "blob": blob}], conflict, true);
          if (config.job.cancel) throw {"cancelled": true};
          const suffix = result.failed && result.error ? " (" + result.error + ")" : "";
          config.setStatus(result.failed ? "Done with errors: merged file did not download" + suffix + "." : "Done: merged file downloaded.");
        }
      } catch (e) {
        if (e && e.cancelled) {
          config.setStatus("Cancelled.");
        } else {
          config.setStatus("Merge failed: " + (e && e.message ? e.message : e));
        }
      } finally {
        config.setBusy(config.merge.element, false);
        config.endJob();
      }
    },
    "drop": async function () {
      const target = config.drop.element;
      if (!target) return;
      /*  */
      const files = target.files && target.files.length ? [...target.files] : [];
      target.value = "";
      /*  */
      if (files.length) config.loadFiles(files);
    }
  }
};

config.port.connect();

window.addEventListener("load", config.load, false);
window.addEventListener("resize", config.resize.method, false);
