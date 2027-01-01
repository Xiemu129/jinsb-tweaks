// Island Lyrics - show the current lyric in a Dynamic Island style capsule.
const FAIL = {};
function T(o, sel, ...a) { if (!o) return FAIL; try { const r = o.call(sel, ...a); return r === undefined ? null : r; } catch (e) { return FAIL; } }
function Q(o, sel, ...a) { const r = T(o, sel, ...a); return r === FAIL ? null : r; }
function M(o, sel, ...a) { if (!o) return null; try { const r = o.call(sel, ...a); return r === undefined ? null : r; } catch (e) { say(`${sel}: ${e}`); return null; } }
function has(o, sel) { try { return Q(o, "respondsToSelector:", sel) === true; } catch (e) { return false; } }
function S(v) { if (v == null) return null; if (typeof v === "string") return v || null; try { return String(v) || null; } catch (e) { return null; } }
function num(v) { if (v == null) return NaN; if (typeof v === "number") return v; try { const n = Number(v); return isNaN(n) ? NaN : n; } catch (e) { return NaN; } }
function say(...a) { log("[IslandLyrics]", ...a); }
function K(name) { return cls(name); }
function alloc(name) { const k = K(name); return k ? M(k, "alloc") : null; }
function dget(d, k) {
    if (!d) return null;
    const v = Q(d, "objectForKey:", k);
    if (v !== null && v !== undefined) return v;
    try { if (typeof d === "object" && d[k] !== undefined) return d[k]; } catch (e) {}
    return null;
}
function list(a) {
    if (!a) return [];
    if (Array.isArray(a)) return a;
    const n = Q(a, "count") || 0, out = [];
    for (let i = 0; i < n; i++) out.push(Q(a, "objectAtIndex:", i));
    return out;
}
function firstStr(d, keys) { for (const k of keys) { const v = S(dget(d, k)); if (v) return v; } return null; }
function firstNum(d, keys) { for (const k of keys) { const v = num(dget(d, k)); if (isFinite(v)) return v; } return NaN; }
function keysOf(d) {
    const out = [];
    if (!d) return out;
    try { for (const k in d) { if (typeof k === "string" && out.indexOf(k) < 0) out.push(k); } } catch (e) {}
    if (!out.length) {
        try {
            const a = Q(d, "allKeys");
            if (a) for (const k of list(a)) { const sk = S(k); if (sk) out.push(sk); }
        } catch (e) {}
    }
    return out;
}
function pickKey(d, re) {
    for (const k of keysOf(d)) { if (re.test(k)) return k; }
    return null;
}
function byRe(d, re) {
    const k = pickKey(d, re);
    return k ? dget(d, k) : null;
}

const DEF = { enabled: true, extraHeight: 20, extraWidth: 0 };
function P(k) { const v = pref(k); return v === undefined || v === null ? DEF[k] : v; }
function npref(k, lo, hi) { const v = num(P(k)); return Math.max(lo, Math.min(hi, isFinite(v) ? v : DEF[k])); }

let gEnabled = true, gJinsbOn = true;
let gWin = null, gPill = null, gArt = null, gLyric = null, gWave = null;
let gScreenW = 402, gScreenH = 874;
let gLastRaw = null, gLrc = { raw: null, mode: "none", lines: [], plain: [] };
let gLastLine = null, gLastTitle = null, gLastArtKey = null;
let gInfoAt = 0, gElapsed = 0, gDuration = 0, gRate = 1, gPlaying = false;
let gHideAt = 0;
let gMediaLogged = false, gKeysLogged = false, gKeysSig = "";
let gNoDictAt = 0, gEmptyAt = 0;
let gArtist = "", gTitle = "", gBundleId = null;

function mediaController() {
    const mcCls = K("SBMediaController");
    if (mcCls) {
        const mc = M(mcCls, "sharedInstance") || Q(mcCls, "sharedInstance");
        if (mc) return mc;
    }
    return null;
}
function artworkImage(data) {
    if (!data) return null;
    return M(K("UIImage"), "imageWithData:", data);
}
function appIcon(bid) {
    if (!bid) return null;
    const UI = K("UIImage");
    const light = Q(UI, "_applicationIconImageForBundleIdentifier:format:scale:appearance:style:", bid, 2, 3, null, 1);
    if (light) return light;
    return Q(UI, "_applicationIconImageForBundleIdentifier:format:scale:", bid, 2, 3);
}
function systemImage(name) {
    if (!name) return null;
    return Q(K("UIImage"), "systemImageNamed:", name);
}

function parseLyrics(raw) {
    if (!raw) return { mode: "none", lines: [], plain: [] };
    if (gLrc.raw === raw) return gLrc;
    const timed = [];
    const plain = [];
    const re = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
    const rows = raw.split(/\r?\n/);
    for (const row of rows) {
        const text = row.replace(re, "").replace(/\s+/g, " ").trim();
        if (!text) continue;
        re.lastIndex = 0;
        let m, any = false;
        while ((m = re.exec(row)) !== null) {
            any = true;
            const min = parseInt(m[1], 10), sec = parseInt(m[2], 10);
            let frac = 0;
            if (m[3]) frac = parseInt(m[3], 10) / Math.pow(10, m[3].length);
            timed.push({ t: min * 60 + sec + frac, text });
        }
        if (!any) plain.push(text);
    }
    let mode = "plain", lines = [];
    if (timed.length) {
        timed.sort((a, b) => a.t - b.t);
        const dedup = [];
        for (const x of timed) if (!dedup.length || dedup[dedup.length - 1].t !== x.t || dedup[dedup.length - 1].text !== x.text) dedup.push(x);
        lines = dedup; mode = "timed";
    } else if (plain.length) {
        lines = plain.map((text, i) => ({ t: i, text }));
        mode = "plain";
    }
    gLrc = { raw, mode, lines, plain };
    return gLrc;
}
function pickLyric(raw, elapsed, duration) {
    const l = parseLyrics(raw);
    if (!raw) return null;
    if (l.mode === "timed") return lastTimed(l, elapsed);
    if (l.mode === "plain") {
        const arr = l.plain;
        if (!arr.length) return null;
        if (arr.length === 1) return arr[0];
        if (duration > 1) {
            const i = Math.max(0, Math.min(arr.length - 1, Math.floor((elapsed / duration) * arr.length)));
            return arr[i];
        }
        return arr[0];
    }
    return null;
}
function lastTimed(l, elapsed) {
    let cur = null;
    for (const x of l.lines) {
        if (x.t <= elapsed + 0.15) cur = x.text;
        else break;
    }
    return cur || (l.lines.length ? l.lines[0].text : null);
}

function ensureUI() {
    if (gWin) return true;
    try {
        const app = Q(K("UIApplication"), "sharedApplication");
        const wins = app ? list(Q(app, "windows")) : [];
        let scene = null;
        for (const w of wins) {
            const sc = w ? Q(w, "windowScene") : null;
            if (sc) { scene = sc; if (S(Q(w, "class")) === "SBHomeScreenWindow") break; }
        }
        const screen = Q(K("UIScreen"), "mainScreen");
        const b = screen ? Q(screen, "bounds") : null;
        if (Array.isArray(b) && b.length >= 4) { gScreenW = b[2]; gScreenH = b[3]; }
        const winCls = K("UIWindow");
        if (!winCls) { say("no UIWindow"); return false; }
        const w = scene && has(winCls, "alloc") ? (M(M(winCls, "alloc"), "initWithWindowScene:", scene) || M(M(winCls, "alloc"), "initWithFrame:", [0, 0, gScreenW, gScreenH])) : M(M(winCls, "alloc"), "initWithFrame:", [0, 0, gScreenW, gScreenH]);
        if (!w) { say("window create failed"); return false; }
        Q(w, "setFrame:", [0, 0, gScreenW, gScreenH]);
        Q(w, "setBackgroundColor:", Q(K("UIColor"), "clearColor"));
        Q(w, "setWindowLevel:", 10000000);
        Q(w, "setUserInteractionEnabled:", false);
        Q(w, "setOpaque:", false);
        const pill = M(M(K("UIView"), "alloc"), "initWithFrame:", [0, 0, 200, 54]);
        Q(pill, "setBackgroundColor:", Q(K("UIColor"), "blackColor"));
        Q(pill, "setClipsToBounds:", true);
        const layer = Q(pill, "layer");
        if (layer) { Q(layer, "setCornerRadius:", 27); Q(layer, "setCornerCurve:", "continuous"); }
        const art = M(M(K("UIImageView"), "alloc"), "initWithFrame:", [10, 9, 36, 36]);
        Q(art, "setContentMode:", 2);
        Q(art, "setClipsToBounds:", true);
        const al = Q(art, "layer");
        if (al) { Q(al, "setCornerRadius:", 8); Q(al, "setCornerCurve:", "continuous"); }
        const lyric = M(M(K("UILabel"), "alloc"), "initWithFrame:", [54, 0, 100, 54]);
        Q(lyric, "setTextColor:", Q(K("UIColor"), "whiteColor"));
        Q(lyric, "setFont:", Q(K("UIFont"), "systemFontOfSize:weight:", 14, 0.3));
        Q(lyric, "setNumberOfLines:", 1);
        Q(lyric, "setTextAlignment:", 1);
        Q(lyric, "setAdjustsFontSizeToFitWidth:", true);
        Q(lyric, "setMinimumScaleFactor:", 0.65);
        const wave = M(M(K("UIImageView"), "alloc"), "initWithFrame:", [0, 0, 24, 24]);
        Q(wave, "setContentMode:", 1);
        Q(wave, "setTintColor:", Q(K("UIColor"), "whiteColor"));
        const wi = systemImage("waveform");
        if (wi) Q(wave, "setImage:", wi);
        Q(pill, "addSubview:", art); Q(pill, "addSubview:", lyric); Q(pill, "addSubview:", wave);
        Q(w, "addSubview:", pill);
        Q(w, "setHidden:", true);
        gWin = w; gPill = pill; gArt = art; gLyric = lyric; gWave = wave;
        say("window created " + gScreenW + "x" + gScreenH);
        return true;
    } catch (e) { say("ensureUI err=" + e); return false; }
}
function applyFrame() {
    if (!gWin) return;
    const extraH = npref("extraHeight", 0, 60);
    const extraW = npref("extraWidth", 0, 80);
    const h = 34 + extraH;
    let w = 200 + extraW;
    if (w > gScreenW - 24) w = gScreenW - 24;
    const x = Math.round((gScreenW - w) / 2);
    const y = 10;
    Q(gPill, "setFrame:", [x, y, w, h]);
    const layer = Q(gPill, "layer");
    if (layer) Q(layer, "setCornerRadius:", h / 2);
    const size = Math.min(40, Math.max(26, h - 18));
    Q(gArt, "setFrame:", [10, (h - size) / 2, size, size]);
    Q(gWave, "setFrame:", [w - 10 - Math.min(26, size), (h - Math.min(26, size)) / 2, Math.min(26, size), Math.min(26, size)]);
    Q(gLyric, "setFrame:", [10 + size + 8, 0, w - (10 + size + 8) - (10 + Math.min(26, size) + 6), h]);
    say("frame " + w + "x" + h + " extra=" + extraW + "," + extraH);
}
function setArtwork(img, key) {
    if (!gArt) return;
    if (key && key === gLastArtKey) return;
    gLastArtKey = key;
    Q(gArt, "setImage:", img);
    Q(gArt, "setHidden:", !img);
}
function show(visible) {
    if (!gWin) return;
    const h = Q(gWin, "isHidden");
    if (!!h === !visible) Q(gWin, "setHidden:", !visible);
}

// read now playing from MediaRemote's MRNowPlayingRequest (iOS 26/27), falling back to SBMediaController
function readNowPlaying() {
    let dict = null, mc = null, playing = null, bundle = null, item = null, meta = null, src = "none";
    try {
        const R = K("MRNowPlayingRequest");
        if (R) {
            item = Q(R, "localNowPlayingItem");
            if (item) {
                dict = Q(item, "nowPlayingInfo");
                meta = Q(item, "metadata");
                src = "mr";
            }
            const lp = Q(R, "localIsPlaying");
            if (lp === true || lp === false) playing = lp;
            const path = Q(R, "localNowPlayingPlayerPath");
            const client = path ? Q(path, "client") : null;
            if (client) bundle = S(Q(client, "bundleIdentifier"));
        }
    } catch (e) { say("mr err=" + e); }
    try {
        mc = mediaController();
        if (mc) {
            if (!dict) dict = Q(mc, "nowPlayingInfo") || Q(mc, "_nowPlayingInfo") || Q(mc, "valueForKey:", "nowPlayingInfo");
            if (playing === null) playing = Q(mc, "isPlaying");
            const app = Q(mc, "nowPlayingApplication");
            if (app && !bundle) bundle = S(Q(app, "bundleIdentifier"));
        }
    } catch (e) { say("media err=" + e); }
    if (!dict) {
        try {
            const pc = M(Q(K("MPNowPlayingInfoCenter"), "defaultCenter"), "nowPlayingInfo");
            if (pc) { dict = pc; if (src === "none") src = "mp"; }
        } catch (e) {}
    }
    if (!gMediaLogged) {
        gMediaLogged = true;
        say("media class=" + (K("SBMediaController") ? "yes" : "no") + " mrreq=" + (K("MRNowPlayingRequest") ? "yes" : "no") +
            " item=" + (item ? "yes" : "no") + " meta=" + (meta ? "yes" : "no") + " info=" + (dict ? "yes" : "no") + " src=" + src +
            " bundle=" + (bundle || "-") + " playing=" + playing);
    }
    if (!dict && !meta) {
        const t0 = Date.now() / 1000;
        if (t0 - gNoDictAt > 5) { gNoDictAt = t0; say("no dict"); }
        return null;
    }
    let sig0 = "";
    try { sig0 = (meta ? "meta," : "") + (dict ? keysOf(dict).join(",") : ""); } catch (e) {}
    if (!gKeysLogged || sig0 !== gKeysSig) {
        gKeysLogged = true;
        gKeysSig = sig0;
        try {
            if (dict) {
                const ks = keysOf(dict);
                say("dict keys(" + ks.length + ")=" + ks.join(","));
                const parts = [];
                for (const k of ks.slice(0, 30)) {
                    const v = dget(dict, k);
                    let t = typeof v, pv = "";
                    if (typeof v === "string") pv = "=" + v.slice(0, 40);
                    else if (typeof v === "number") pv = "=" + v;
                    else if (v && typeof v === "object") pv = ":" + (S(Q(v, "class")) || "obj");
                    parts.push(k + "(" + t + pv + ")");
                }
                say("dict " + parts.join(" | "));
            }
            if (meta) {
                say("meta title=" + (S(Q(meta, "title")) || "-") + " artist=" + (S(Q(meta, "trackArtistName")) || "-") +
                    " album=" + (S(Q(meta, "albumName")) || "-") + " dur=" + num(Q(meta, "duration")) +
                    " rate=" + num(Q(meta, "playbackRate")) + " pos=" + num(Q(meta, "calculatedPlaybackPosition")) +
                    " lyricsAvailable=" + Q(meta, "lyricsAvailable") + " lyricsURL=" + (S(Q(meta, "lyricsURL")) || "-"));
            }
            if (mc) say("mc sel title=" + has(mc, "nowPlayingTitle") + " artist=" + has(mc, "nowPlayingArtist") + " album=" + has(mc, "nowPlayingAlbum") + " isPlaying=" + has(mc, "isPlaying") + " app=" + has(mc, "nowPlayingApplication"));
        } catch (e) { say("dict log err=" + e); }
    }
    let title = null, artist = null, lyrics = null, elapsed = NaN, duration = NaN, rate = NaN, artData = null, bundleKey = null;
    if (meta) {
        title = S(Q(meta, "title"));
        if (!artist) artist = S(Q(meta, "trackArtistName")) || S(Q(meta, "albumArtistName"));
        duration = num(Q(meta, "duration"));
        rate = num(Q(meta, "playbackRate"));
        elapsed = num(Q(meta, "calculatedPlaybackPosition"));
    }
    if (dict) {
        if (!title) title = firstStr(dict, ["kMRMediaRemoteNowPlayingInfoTitle", "Title", "title"]);
        if (!artist) artist = firstStr(dict, ["kMRMediaRemoteNowPlayingInfoArtist", "Artist", "artist"]);
        if (!lyrics) lyrics = firstStr(dict, ["kMRMediaRemoteNowPlayingInfoLyrics", "Lyrics", "kMRMediaRemoteNowPlayingInfoLyric", "lyric", "lyrics"]);
        if (!isFinite(elapsed)) elapsed = firstNum(dict, ["kMRMediaRemoteNowPlayingInfoElapsedTime", "ElapsedTime"]);
        if (!isFinite(duration)) duration = firstNum(dict, ["kMRMediaRemoteNowPlayingInfoDuration", "Duration"]);
        if (!isFinite(rate)) rate = firstNum(dict, ["kMRMediaRemoteNowPlayingInfoPlaybackRate", "PlaybackRate"]);
        artData = dget(dict, "kMRMediaRemoteNowPlayingInfoArtworkData") || dget(dict, "ArtworkData");
        bundleKey = firstStr(dict, ["kMRMediaRemoteNowPlayingInfoBundleIdentifier", "bundleIdentifier"]);
        if (!title) { const v = byRe(dict, /title/i); if (v != null) title = S(v); }
        if (!artist) { const v = byRe(dict, /artist/i); if (v != null) artist = S(v); }
        if (!lyrics) { const v = byRe(dict, /lyric/i); if (v != null) lyrics = S(v); }
        if (!isFinite(elapsed)) { const v = num(byRe(dict, /elapsed/i)); if (isFinite(v)) elapsed = v; }
        if (!isFinite(duration)) { const v = num(byRe(dict, /duration/i)); if (isFinite(v)) duration = v; }
        if (!isFinite(rate)) { const v = num(byRe(dict, /playbackrate|^rate$/i)); if (isFinite(v)) rate = v; }
        if (!artData) artData = byRe(dict, /artwork/i);
    }
    if (!bundle && bundleKey) bundle = bundleKey;
    if (mc) {
        if (!title && has(mc, "nowPlayingTitle")) title = S(Q(mc, "nowPlayingTitle"));
        if (!artist && has(mc, "nowPlayingArtist")) artist = S(Q(mc, "nowPlayingArtist"));
    }
    let isPlaying = playing === true ? true : (playing === false ? false : (isFinite(rate) ? rate > 0.01 : true));
    if (!title && !lyrics && !artData) {
        const t1 = Date.now() / 1000;
        if (t1 - gEmptyAt > 5) { gEmptyAt = t1; say("empty info keys=" + (dict ? keysOf(dict).join(",") : "-")); }
        return null;
    }
    if (gBundleId !== bundle) { gBundleId = bundle; gLastArtKey = null; }
    return { title, artist, lyrics, elapsed: isFinite(elapsed) ? elapsed : 0, duration: isFinite(duration) ? duration : 0,
             rate: isFinite(rate) ? rate : 1, playing: isPlaying, artData, bundle, time: Date.now() / 1000 };
}
function tick() {
    try {
        if (!gEnabled || !gJinsbOn) { show(false); return; }
        const info = readNowPlaying();
        if (!info) {
            if (gHideAt === 0) gHideAt = Date.now() / 1000 + 1.5;
            if (Date.now() / 1000 >= gHideAt) show(false);
            return;
        }
        gTitle = info.title || "";
        gArtist = info.artist || "";
        gDuration = info.duration || 0;
        gRate = info.rate || 1;
        gPlaying = info.playing;
        gInfoAt = info.time;
        gElapsed = info.elapsed;
        if (!gPlaying) {
            if (gHideAt === 0) gHideAt = Date.now() / 1000 + 1.2;
            if (Date.now() / 1000 >= gHideAt) show(false);
            return;
        }
        gHideAt = 0;
        const now = Date.now() / 1000;
        const cur = info.elapsed + Math.max(0, now - info.time) * (info.rate || 1);
        const lyric = pickLyric(info.lyrics, cur, info.duration) || info.title || "正在播放";
        if (!ensureUI()) return;
        applyFrame();
        const art = artworkImage(info.artData) || appIcon(info.bundle) || systemImage("music.note");
        const artKey = (info.bundle || "") + "|" + (info.title || "") + "|" + (info.artData ? "a" : "i");
        setArtwork(art, artKey);
        if (lyric !== gLastLine) {
            gLastLine = lyric;
            Q(gLyric, "setText:", lyric);
        }
        show(true);
        if (gLastTitle !== info.title) {
            gLastTitle = info.title;
            say("playing title=" + (info.title || "-") + " artist=" + (info.artist || "-") + " lyrics=" + (info.lyrics ? info.lyrics.length : 0) + " line=" + lyric);
        }
    } catch (e) { say("tick err=" + e); }
}

function applyPrefs() {
    gEnabled = P("enabled") === undefined ? true : !!P("enabled");
    if (gEnabled && !gWin) ensureUI();
    if (gWin) applyFrame();
    if (!gEnabled) { show(false); Q(gLyric, "setText:", ""); gLastLine = null; }
}
applyPrefs();
onPrefs(applyPrefs);
onSwitch(function (on) { gJinsbOn = !!on; if (!on) show(false); else { gLastLine = null; tick(); } });
every(0.4, tick);
after(0.5, tick);
