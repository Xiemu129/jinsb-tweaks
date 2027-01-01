// Island Lyrics - show the current lyric inside the native Dynamic Island now playing element.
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

// ---------- online lyrics (NetEase Music public API) ----------
function normText(v) {
    return String(v || "").toLowerCase()
        .replace(/\([^)]*\)|（[^）]*）|\[[^\]]*\]|【[^】]*】/g, "")
        .replace(/\s+/g, "")
        .replace(/[·・.\-_'"’,，、!?！？]/g, "");
}
function isMetaTitle(v) {
    return /^\s*(作词|作曲|编曲|混音|母带|制作人?|出品|监制|和声|录音|吉他|贝斯|鼓|词|曲|OP|SP|原唱|演唱|策划|统筹|发行|填词|谱曲|文案|封面|混音师|录音师|制作公司|音乐统筹)\s*[:：]/.test(String(v || ""));
}
function cjkCount(v) {
    const m = String(v || "").match(/[\u3400-\u4dbf\u4e00-\u9fff]/g);
    return m ? m.length : 0;
}
function looksLyric(v) {
    const t = String(v || "").trim();
    if (!t || t.length < 4) return false;
    if (isMetaTitle(t)) return true;
    if (/[\/&]|feat\.| ft\./i.test(t)) return false;
    if (t.indexOf(" - ") >= 0 || t.indexOf(" — ") >= 0 || t.indexOf(" – ") >= 0) return false;
    if (/[，。！？]/.test(t)) return true;
    if (cjkCount(t) >= 8) return true;
    const words = t.split(/\s+/).filter(Boolean);
    if (words.length >= 5 && t.length >= 20) return true;
    return false;
}
function parseArtistTitle(a) {
    const s = String(a || "");
    let parts = null, kind = "";
    if (s.indexOf(" — ") >= 0) { parts = s.split(" — "); kind = "dash"; }
    else if (s.indexOf(" – ") >= 0) { parts = s.split(" – "); kind = "dash"; }
    else if (s.indexOf(" - ") >= 0) { parts = s.split(" - "); kind = "dash"; }
    else if (s.indexOf("/") >= 0) { parts = s.split("/"); kind = "slash"; }
    else return null;
    parts = parts.map(x => String(x || "").trim()).filter(Boolean);
    if (parts.length < 2) return null;
    return { parts: parts, kind: kind };
}
function splitSongFromArtist(a, title, album) {
    const pt = parseArtistTitle(a);
    if (!pt) return null;
    const nt = normText(title), alb = normText(album), known = normText(gSongTitle || gLiveSong || "");
    if (pt.parts.length === 2) {
        const p0 = pt.parts[0], p1 = pt.parts[1];
        const s0 = normText(p0), s1 = normText(p1);
        let c0 = 0, c1 = 0;
        if (known) { if (s0 === known) c0 += 3; if (s1 === known) c1 += 3; }
        if (nt) { if (s0 === nt) c0 += 2; if (s1 === nt) c1 += 2; }
        if (alb) { if (s0 && alb.indexOf(s0) >= 0) c0 += 2; if (s1 && alb.indexOf(s1) >= 0) c1 += 2; }
        if (pt.kind === "slash") c1 += 1; else c0 += 1;
        return c0 >= c1 ? { songTitle: p0, songArtist: p1 } : { songTitle: p1, songArtist: p0 };
    }
    return { songTitle: pt.parts[pt.parts.length - 1], songArtist: pt.parts.slice(0, -1).join("/") };
}
function playerKind(bundle) {
    const x = String(bundle || "").toLowerCase();
    if (x.indexOf("qqmusic") >= 0) return "qq";
    if (x.indexOf("cloudmusic") >= 0 || x.indexOf("netease") >= 0) return "netease";
    if (x.indexOf("spotify") >= 0 || x === "app.rainbow4409.lilac5094") return "spotify";
    return "other";
}
function detectQQ(t, a, al) {
    if (!t) return null;
    const st = splitSongFromArtist(a, t, al);
    let songTitle = st ? st.songTitle : (gSongTitle || "");
    let songArtist = st ? (st.songArtist || "") : (gSongArtist || "");
    if (!songTitle) return null;
    const nt = normText(t), no = normText(songTitle);
    const isSongName = !!(nt && no && (nt === no || (cjkCount(songTitle) >= 3 && nt.indexOf(no) >= 0)));
    if (isSongName) return { line: null, songTitle: songTitle, songArtist: songArtist, pattern: "qq-title" };
    return { line: t, songTitle: songTitle, songArtist: songArtist, pattern: "qq-title" };
}
function detectSpotify(t, a) {
    if (!a) return null;
    const nt = normText(t), na = normText(a);
    if (nt && na && (na === nt || na.indexOf(nt) >= 0)) return null;
    if (nt && na && nt.indexOf(na) >= 0) return null;
    if (gMode === "artist" || (looksLyric(a) && !looksLyric(t))) {
        return { line: a, songTitle: t || gSongTitle || "", songArtist: "", pattern: "spotify-artist" };
    }
    return null;
}
function detectNetEase(t, a, al) {
    if (!t) return null;
    const nt = normText(t), na = normText(a), nk = normText(gSongTitle || "");
    const titleIsSong = !!(nt && nk && (nt === nk || (cjkCount(gSongTitle || "") >= 3 && nt.indexOf(nk) >= 0)));
    if (gMode === "artist" && a && !(na && nt && (na === nt || na.indexOf(nt) >= 0))) {
        return { line: a, songTitle: t, songArtist: "", pattern: "netease-artist" };
    }
    if (gMode === "title" && t && !titleIsSong) {
        return { line: t, songTitle: gSongTitle || t, songArtist: gSongArtist || "", pattern: "netease-title" };
    }
    if (looksLyric(t) && gSongTitle && normText(gSongTitle) !== nt) {
        return { line: t, songTitle: gSongTitle, songArtist: gSongArtist || "", pattern: "netease-title" };
    }
    if (looksLyric(a) && !looksLyric(t)) {
        return { line: a, songTitle: t || gSongTitle || "", songArtist: "", pattern: "netease-artist" };
    }
    if (looksLyric(al) && !looksLyric(t)) {
        return { line: al, songTitle: t || gSongTitle || "", songArtist: a || "", pattern: "netease-album" };
    }
    return null;
}

function detectLive(info) {
    const kind = playerKind(info.bundle);
    const t = String(info.title || "").trim();
    const a = String(info.artist || "").trim();
    const al = String(info.album || "").trim();
    if (!t) return null;
    const st = splitSongFromArtist(a, t, al);
    if (st && st.songTitle) return detectQQ(t, a, al);   // artist encodes "song — artist": title is the lyric line
    const nt = normText(t), na = normText(a), nk = normText(gSongTitle || "");
    // behavior first: which field changes line by line in this song?
    if (gMode === "artist" && a && !(na && nt && (na === nt || na.indexOf(nt) >= 0))) {
        return { line: a, songTitle: t || gSongTitle || "", songArtist: "", pattern: "artist" };
    }
    if (gMode === "title" && t && !(nk && nt === nk)) {
        return { line: t, songTitle: gSongTitle || t, songArtist: gSongArtist || "", pattern: "title" };
    }
    if (kind === "qq") return detectQQ(t, a, al);
    if (kind === "spotify") return detectSpotify(t, a);
    if (kind === "netease") return detectNetEase(t, a, al);
    if (gMode === "artist" && a) return { line: a, songTitle: t || gSongTitle || "", songArtist: "", pattern: "artist" };
    if (looksLyric(t) && gSongTitle && nk !== nt) {
        return { line: t, songTitle: gSongTitle, songArtist: gSongArtist || "", pattern: "title" };
    }
    return null;
}
function updatePlaybackMode(info) {
    const t = String(info.title || ""), a = String(info.artist || "");
    if (gPrevTitle === null) { gPrevTitle = t; gPrevArtist = a; return; }
    if (t !== gPrevTitle && a === gPrevArtist) {
        gTitleChanges++; gArtistChanges = 0;
        if (gTitleChanges >= 2) gMode = "title";
    } else if (t === gPrevTitle && a !== gPrevArtist) {
        gArtistChanges++; gTitleChanges = 0;
        if (gArtistChanges >= 2) gMode = "artist";
    } else if (t !== gPrevTitle && a !== gPrevArtist) {
        gTitleChanges = 0; gArtistChanges = 0; gMode = "";
    }
    gPrevTitle = t; gPrevArtist = a;
}
function matchSong(s, title, artist, duration) {
    let ts = 0, as = 0, ds = 0;
    const nt = normText(title), ns = normText(s && s.name);
    if (ns && nt) {
        if (ns === nt) ts = 5;
        else if (ns.indexOf(nt) === 0 || nt.indexOf(ns) === 0) ts = 3;
        else if (ns.indexOf(nt) >= 0 || nt.indexOf(ns) >= 0) ts = 2;
    }
    const arts = (s && (s.artists || s.ar) || []).map(x => normText(x && x.name)).filter(Boolean);
    const na = normText(artist);
    if (na && arts.length) {
        const parts = String(artist || "").split(/[\/&,，、]/).map(normText).filter(Boolean);
        if (arts.some(x => x && (x === na || parts.indexOf(x) >= 0))) as = 5;
        else if (arts.some(x => x && (x.indexOf(na) >= 0 || na.indexOf(x) >= 0 || parts.some(p => p && (x.indexOf(p) >= 0 || p.indexOf(x) >= 0))))) as = 3;
    }
    const sd = num(s && s.duration) / 1000;
    if (isFinite(sd) && sd > 0 && duration > 5) {
        if (Math.abs(sd - duration) <= 2.5) ds = 2;
        else if (Math.abs(sd - duration) <= 6) ds = 1;
    }
    return { ts, as, ds, total: ts + as + ds };
}
// sync HTTPS GET through local Foundation classes; runs in the jinsb process on the tweak queue
function netGetText(url) {
    try {
        const U = K("NSURL"), D = K("NSData"), S = K("NSString");
        if (!U || !D || !S) return null;
        const u = Q(U, "URLWithString:", String(url));
        if (!u) return null;
        const data = Q(D, "dataWithContentsOfURL:", u);
        if (!data) return null;
        const str = M(M(S, "alloc"), "initWithData:encoding:", data, 4);
        return (typeof str === "string" && str.length) ? str : null;
    } catch (e) { say("net err=" + e); return null; }
}
function fetchLyricsNetEase(title, artist, duration) {
    if (!title) return null;
    const t0 = Date.now();
    try {
        const queries = [];
        if (artist) queries.push(title + " " + artist);
        queries.push(title);  // title-only fallback also covers a polluted artist field
        for (const q of queries) {
            const txt = netGetText("https://music.163.com/api/search/get/web?s=" + encodeURIComponent(q) + "&type=1&limit=8&offset=0");
            if (!txt) { say("online search failed"); continue; }
            let d = null; try { d = JSON.parse(txt); } catch (e) { say("online json fail"); continue; }
            const songs = d && d.result && d.result.songs;
            if (!songs || !songs.length) { say("online no result " + q); continue; }
            const ranked = [];
            for (const sc0 of songs) {
                const m = matchSong(sc0, title, artist, duration);
                if (m.ts >= 2 && m.total >= 5) ranked.push({ s: sc0, sc: m.total, ts: m.ts, as: m.as, ds: m.ds });
            }
            ranked.sort((a, b) => b.sc - a.sc);
            for (const r of ranked.slice(0, 2)) {
                const id = r.s && r.s.id;
                if (!id) continue;
                const lt = netGetText("https://music.163.com/api/song/lyric?id=" + id + "&lv=1&kv=1&tv=-1");
                if (!lt) continue;
                let ld = null; try { ld = JSON.parse(lt); } catch (e) { continue; }
                const raw = ld && ld.lrc && ld.lrc.lyric;
                if (typeof raw === "string" && raw.replace(/\s+/g, "")) {
                    const an = ((r.s.artists || []).map(x => x && x.name).filter(Boolean)).join("/");
                    say("online matched " + (r.s.name || "") + " by " + an + " sc=" + r.sc + " q=" + (q === title ? "title" : "title+artist") + " len=" + raw.length + " " + (Date.now() - t0) + "ms");
                    return raw;
                }
            }
            say("online no lyric " + q + " cand=" + ranked.length + " " + (Date.now() - t0) + "ms");
        }
    } catch (e) { say("online err=" + e); }
    return null;
}
const DEF = { enabled: true, onlineLyrics: true, extraHeight: 20, extraWidth: 0 };
function P(k) { const v = pref(k); return v === undefined || v === null ? DEF[k] : v; }
function npref(k, lo, hi) { const v = num(P(k)); return Math.max(lo, Math.min(hi, isFinite(v) ? v : DEF[k])); }

let gEnabled = true, gJinsbOn = true, gOnline = true;
let gLrc = { raw: null, mode: "none", lines: [], plain: [] };
let gLastTitle = null;
let gHideAt = 0;
let gMediaLogged = false, gKeysLogged = false, gKeysSig = "";
let gNoDictAt = 0, gEmptyAt = 0;
let gBundleId = null;
let gLyricCache = {}, gLyricTry = {}, gLyricKey = "", gLyricRaw = null;
let gSongTitle = "", gSongArtist = "", gSongDur = 0, gSongSeenAt = 0, gSongBundle = null;
let gDispLine = "", gShowLabel = false;
let gLiveSong = "", gLiveAt = 0, gLastLoggedLine = "";
let gMode = "", gPrevTitle = null, gPrevArtist = null, gTitleChanges = 0, gArtistChanges = 0;

function mediaController() {
    const mcCls = K("SBMediaController");
    if (mcCls) {
        const mc = M(mcCls, "sharedInstance") || Q(mcCls, "sharedInstance");
        if (mc) return mc;
    }
    return null;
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
    let title = null, artist = null, album = null, lyrics = null, elapsed = NaN, duration = NaN, rate = NaN, artData = null, bundleKey = null;
    let mTitle = null, mArtist = null, mAlbum = null, dTitle = null, dArtist = null, dAlbum = null;
    if (meta) {
        mTitle = S(Q(meta, "title"));
        mArtist = S(Q(meta, "trackArtistName")) || S(Q(meta, "albumArtistName"));
        mAlbum = S(Q(meta, "albumName"));
        duration = num(Q(meta, "duration"));
        rate = num(Q(meta, "playbackRate"));
        elapsed = num(Q(meta, "calculatedPlaybackPosition"));
    }
    if (dict) {
        dTitle = firstStr(dict, ["kMRMediaRemoteNowPlayingInfoTitle", "Title", "title"]);
        dArtist = firstStr(dict, ["kMRMediaRemoteNowPlayingInfoArtist", "Artist", "artist"]);
        dAlbum = firstStr(dict, ["kMRMediaRemoteNowPlayingInfoAlbum", "Album", "album"]);
        if (!lyrics) lyrics = firstStr(dict, ["kMRMediaRemoteNowPlayingInfoLyrics", "Lyrics", "kMRMediaRemoteNowPlayingInfoLyric", "lyric", "lyrics"]);
        if (!isFinite(elapsed)) elapsed = firstNum(dict, ["kMRMediaRemoteNowPlayingInfoElapsedTime", "ElapsedTime"]);
        if (!isFinite(duration)) duration = firstNum(dict, ["kMRMediaRemoteNowPlayingInfoDuration", "Duration"]);
        if (!isFinite(rate)) rate = firstNum(dict, ["kMRMediaRemoteNowPlayingInfoPlaybackRate", "PlaybackRate"]);
        artData = dget(dict, "kMRMediaRemoteNowPlayingInfoArtworkData") || dget(dict, "ArtworkData");
        bundleKey = firstStr(dict, ["kMRMediaRemoteNowPlayingInfoBundleIdentifier", "bundleIdentifier"]);
        if (!dTitle) { const v = byRe(dict, /title/i); if (v != null) dTitle = S(v); }
        if (!dArtist) { const v = byRe(dict, /artist/i); if (v != null) dArtist = S(v); }
        if (!lyrics) { const v = byRe(dict, /lyric/i); if (v != null) lyrics = S(v); }
        if (!isFinite(elapsed)) { const v = num(byRe(dict, /elapsed/i)); if (isFinite(v)) elapsed = v; }
        if (!isFinite(duration)) { const v = num(byRe(dict, /duration/i)); if (isFinite(v)) duration = v; }
        if (!isFinite(rate)) { const v = num(byRe(dict, /playbackrate|^rate$/i)); if (isFinite(v)) rate = v; }
        if (!artData) artData = byRe(dict, /artwork/i);
    }
    if (!bundle && bundleKey) bundle = bundleKey;
    // the now playing dictionary is what the system UI shows; but if one source has a lyric-looking value, keep it
    title = dTitle || mTitle || null;
    if (mTitle && looksLyric(mTitle) && !looksLyric(title)) title = mTitle;
    artist = dArtist || mArtist || null;
    if (mArtist && looksLyric(mArtist) && !looksLyric(artist)) artist = mArtist;
    album = dAlbum || mAlbum || null;
    if (gFieldsLogged !== (dTitle || "") + "|" + (dArtist || "") + "|" + (mTitle || "") + "|" + (mArtist || "")) {
        gFieldsLogged = (dTitle || "") + "|" + (dArtist || "") + "|" + (mTitle || "") + "|" + (mArtist || "");
        say("fields player=" + playerKind(bundle) + " bundle=" + (bundle || "-") + " meta(t=" + (mTitle || "-") + " a=" + (mArtist || "-") + " al=" + (mAlbum || "-") + ") dict(t=" + (dTitle || "-") + " a=" + (dArtist || "-") + " al=" + (dAlbum || "-") + ")");
    }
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
    if (gBundleId !== bundle) gBundleId = bundle;
    return { title, artist, album, lyrics, elapsed: isFinite(elapsed) ? elapsed : 0, duration: isFinite(duration) ? duration : 0,
             rate: isFinite(rate) ? rate : 1, playing: isPlaying, artData, bundle, time: Date.now() / 1000 };
}
function updateSongIdentity(info) {
    const t = String(info.title || "").trim(), a = String(info.artist || "").trim();
    if (!t) return;
    const kind = playerKind(info.bundle);
    const now = Date.now() / 1000;
    if (kind === "qq") {
        const st = splitSongFromArtist(a, t, info.album || "");
        if (st && st.songTitle) {
            if (gSongTitle !== st.songTitle || gSongArtist !== (st.songArtist || "")) {
                gSongTitle = st.songTitle; gSongArtist = st.songArtist || ""; gSongDur = info.duration || 0;
                gSongSeenAt = now; gSongBundle = info.bundle || null;
            }
        }
        return;
    }
    if (kind === "spotify") {
        const artist = looksLyric(a) ? "" : a;
        if (gSongTitle !== t || gSongArtist !== artist) {
            gSongTitle = t; gSongArtist = artist; gSongDur = info.duration || 0;
            gSongSeenAt = now; gSongBundle = info.bundle || null;
        }
        return;
    }
    if (kind === "netease") {
        if (looksLyric(a) && !looksLyric(t)) {
            if (gSongTitle !== t || gSongArtist !== "") { gSongTitle = t; gSongArtist = ""; gSongDur = info.duration || 0; gSongSeenAt = now; gSongBundle = info.bundle || null; }
            return;
        }
        if (looksLyric(t) || isMetaTitle(t)) {
            if (gSongTitle && normText(gSongTitle) !== normText(t)) return;
        }
    }
    if (gSongTitle !== t || gSongArtist !== a || gSongBundle !== info.bundle) {
        gSongTitle = t; gSongArtist = a; gSongDur = info.duration || 0;
        gSongSeenAt = now; gSongBundle = info.bundle || null;
    }
}
function ensureSongLyrics(now) {
    if (!gOnline || !gSongTitle || isMetaTitle(gSongTitle)) return null;
    const key = gSongTitle + "|" + gSongArtist + "|" + (gSongBundle || "");
    if (gLyricKey !== key) { gLyricKey = key; gLyricRaw = gLyricCache[key] || null; }
    if (gLyricRaw) return gLyricRaw;
    if (now - gSongSeenAt < 0.8) return null;
    const rec = gLyricTry[key];
    if (rec && now - rec < 30) return null;
    gLyricTry[key] = now;
    const got = fetchLyricsNetEase(gSongTitle, gSongArtist, gSongDur);
    if (got) { gLyricCache[key] = got; gLyricRaw = got; }
    return gLyricRaw;
}
function onlineLyrics(info, now) {
    if (!gOnline) return null;
    updateSongIdentity(info);
    return ensureSongLyrics(now);
}

// ---------- native Dynamic Island (SBSystemApertureSceneElement) ----------
let gLabel = null, gHost = null, gElement = null, gHostTag = "", gLabelAttached = false, gLabelFrameSig = "";
let gLabelShown = false, gAttachLogged = false, gNativeHookOk = false, gOutsetsHookOk = false;
let gNativeErrLogged = false, gOutsetsSig = "", gModeLogged = "", gHooksTried = false, gLineText = null, gHostErrLogged = false, gLayoutLogged = "";

function canInstance(C, sel) { try { return Q(C, "instancesRespondToSelector:", sel) === true; } catch (e) { return false; } }
function identityTag(o) {
    try {
        const d = Q(o, "description");
        const t = d == null ? String(o) : String(d);
        const m = t.match(/0x[0-9a-f]+/i);
        return m ? m[0].toLowerCase() : t;
    } catch (e) { return ""; }
}
function elementId(el) { if (!el) return ""; const v = Q(el, "elementIdentifier"); return v == null ? "" : String(v); }
function isNowPlayingId(id) { return /nowplaying/i.test(String(id || "")); }
function layoutModeOf(el) { const v = Q(el, "layoutMode"); const n = Number(v); return isFinite(n) ? n : NaN; }

function className(o) {
    try {
        const c = Q(o, "class");
        if (!c) return "?";
        const d = Q(c, "description");
        return d == null ? "?" : String(d);
    } catch (e) { return "?"; }
}
function apertureCompact() {
    let found = false, compact = true;
    for (const name of ["SBSystemApertureContainerView", "_SBSystemApertureMagiciansCurtainView"]) {
        let arr = null;
        try { arr = views(name); } catch (e) { continue; }
        if (!Array.isArray(arr)) continue;
        for (const v of arr) {
            try {
                if (has(v, "isHidden") && Q(v, "isHidden")) continue;
                const b = Q(v, "bounds");
                if (!b) continue;
                const w = num(b[2]), h = num(b[3]);
                if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) continue;
                found = true;
                if (w > 300 || h > 100) compact = false;
            } catch (e) {}
        }
    }
    return found ? compact : null;
}
function findIslandHost(view) {
    const hostCls = K("SAUIElementView");
    let cur = view, depth = 0, chain = [];
    if (!hostCls || !cur) return { host: null, chain: chain };
    while (cur && depth < 7) {
        chain.push(className(cur));
        if (Q(cur, "isKindOfClass:", hostCls) === true) return { host: cur, chain: chain };
        cur = Q(cur, "superview");
        depth++;
    }
    return { host: null, chain: chain };
}

function parseColorDesc(desc) {
    const t = String(desc || "");
    const nums = t.match(/-?(?:\d+\.?\d*|\.\d+)/g);
    if (!nums || nums.length < 3) return null;
    const v = nums.map(Number);
    let r = v[0], g = v[1], b = v[2];
    if (Math.max(r, g, b) > 1.5) { r /= 255; g /= 255; b /= 255; }
    if (!isFinite(r) || !isFinite(g) || !isFinite(b)) return null;
    return { r: Math.max(0, Math.min(1, r)), g: Math.max(0, Math.min(1, g)), b: Math.max(0, Math.min(1, b)) };
}
function accentColorScore(c) {
    if (!c) return 0;
    const mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b);
    if (mx < 0.12) return 0;
    if (mn > 0.85) return 0;
    const sat = mx - mn;
    if (sat < 0.10) return 0;
    return sat * 1.6 + 0.35;
}
function inflateZlib(bytes) {
    let pos = 2, bitbuf = 0, bitcnt = 0;
    function getbit() { if (bitcnt === 0) { bitbuf = bytes[pos++]; bitcnt = 8; } const b = bitbuf & 1; bitbuf >>= 1; bitcnt--; return b; }
    function getbits(n) { let v = 0; for (let i = 0; i < n; i++) v |= getbit() << i; return v; }
    function build(lens) {
        let max = 0; for (const l of lens) if (l > max) max = l;
        const counts = new Array(max + 1).fill(0);
        for (const l of lens) if (l) counts[l]++;
        const next = new Array(max + 1).fill(0);
        let code = 0;
        for (let l = 1; l <= max; l++) { code = (code + counts[l - 1]) << 1; next[l] = code; }
        const map = {};
        for (let sym = 0; sym < lens.length; sym++) { const l = lens[sym]; if (l) { map[(l << 16) | next[l]] = sym; next[l]++; } }
        return { map: map, max: max };
    }
    function decodeH(h) { let code = 0; for (let l = 1; l <= h.max; l++) { code = (code << 1) | getbit(); const sym = h.map[(l << 16) | code]; if (sym !== undefined) return sym; } throw new Error("bad huffman"); }
    const out = [];
    function block(lh, dh) {
        const LB = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
        const LE = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
        const DB = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
        const DE = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
        while (true) {
            const sym = decodeH(lh);
            if (sym < 256) out.push(sym);
            else if (sym === 256) return;
            else {
                const li = sym - 257, len = LB[li] + getbits(LE[li]);
                const di = decodeH(dh), dist = DB[di] + getbits(DE[di]);
                for (let i = 0; i < len; i++) out.push(out[out.length - dist]);
            }
        }
    }
    while (true) {
        const fin = getbits(1), type = getbits(2);
        if (type === 0) {
            bitcnt = 0;
            const len = bytes[pos] | (bytes[pos + 1] << 8); pos += 4;
            for (let i = 0; i < len; i++) out.push(bytes[pos++]);
        } else if (type === 1) {
            const ll = [], dl = [];
            for (let i = 0; i < 144; i++) ll[i] = 8;
            for (; i < 256; i++) ll[i] = 9;
            for (; i < 280; i++) ll[i] = 7;
            for (; i < 288; i++) ll[i] = 8;
            for (let i = 0; i < 30; i++) dl[i] = 5;
            block(build(ll), build(dl));
        } else if (type === 2) {
            const hlit = getbits(5) + 257, hdist = getbits(5) + 1, hclen = getbits(4) + 4;
            const order = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
            const cl = new Array(19).fill(0);
            for (let i = 0; i < hclen; i++) cl[order[i]] = getbits(3);
            const ch = build(cl);
            const lens = [];
            while (lens.length < hlit + hdist) {
                const sym = decodeH(ch);
                if (sym < 16) lens.push(sym);
                else if (sym === 16) { const pv = lens[lens.length - 1], rep = getbits(2) + 3; for (let i = 0; i < rep; i++) lens.push(pv); }
                else if (sym === 17) { const rep = getbits(3) + 3; for (let i = 0; i < rep; i++) lens.push(0); }
                else { const rep = getbits(7) + 11; for (let i = 0; i < rep; i++) lens.push(0); }
            }
            block(build(lens.slice(0, hlit)), build(lens.slice(hlit, hlit + hdist)));
        } else throw new Error("bad block");
        if (fin) break;
    }
    return out;
}
function decodePNG(bytes) {
    if (bytes[0] !== 137 || bytes[1] !== 80 || bytes[2] !== 78 || bytes[3] !== 71) return null;
    let p = 8, w = 0, h = 0, bd = 0, ct = 0; const idat = [];
    while (p + 8 <= bytes.length) {
        const len = ((bytes[p] << 24) | (bytes[p + 1] << 16) | (bytes[p + 2] << 8) | bytes[p + 3]) >>> 0;
        const type = String.fromCharCode(bytes[p + 4], bytes[p + 5], bytes[p + 6], bytes[p + 7]);
        const data = bytes.slice(p + 8, p + 8 + len);
        if (type === "IHDR") { w = (data[0] << 24) | (data[1] << 16) | (data[2] << 8) | data[3]; h = (data[4] << 24) | (data[5] << 16) | (data[6] << 8) | data[7]; bd = data[8]; ct = data[9]; }
        else if (type === "IDAT") { for (const b of data) idat.push(b); }
        else if (type === "IEND") break;
        p += 12 + len;
    }
    if (!w || !h || bd !== 8) return null;
    const ch = ct === 6 ? 4 : ct === 2 ? 3 : ct === 0 ? 1 : 0;
    if (!ch) return null;
    const raw = inflateZlib(idat);
    const stride = w * ch;
    if (raw.length < (stride + 1) * h) return null;
    const pixels = new Array(w * h * ch).fill(0);
    let ip = 0, op = 0;
    for (let y = 0; y < h; y++) {
        const ft = raw[ip++];
        for (let x = 0; x < stride; x++) {
            const v = raw[ip++];
            const a = x >= ch ? pixels[op - ch] : 0;
            const b = y > 0 ? pixels[op - stride] : 0;
            const c = (x >= ch && y > 0) ? pixels[op - stride - ch] : 0;
            let rv;
            if (ft === 0) rv = v;
            else if (ft === 1) rv = v + a;
            else if (ft === 2) rv = v + b;
            else if (ft === 3) rv = v + ((a + b) >> 1);
            else if (ft === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); const pr = (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); rv = v + pr; }
            else rv = v;
            pixels[op++] = rv & 255;
        }
    }
    return { w: w, h: h, ch: ch, pixels: pixels };
}
function colorFromImagePixels(dec) {
    const w = dec.w, h = dec.h, ch = dec.ch, px = dec.pixels;
    const bins = {};
    let total = 0, sr = 0, sg = 0, sb = 0;
    for (let i = 0; i < w * h; i++) {
        const at = i * ch;
        const a = ch === 4 ? px[at + 3] / 255 : 1;
        if (!(a > 0.25)) continue;
        const r = px[at] / 255, g = px[at + 1] / 255, b = px[at + 2] / 255;
        total++; sr += r; sg += g; sb += b;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        const sat = mx - mn;
        if (sat < 0.10 || mx < 0.10 || mn > 0.92) continue;
        const qr = Math.min(15, Math.floor(r * 16)), qg = Math.min(15, Math.floor(g * 16)), qb = Math.min(15, Math.floor(b * 16));
        const key = (qr << 8) | (qg << 4) | qb;
        let bin = bins[key];
        if (!bin) { bin = { count: 0, sr: 0, sg: 0, sb: 0, sat: 0 }; bins[key] = bin; }
        bin.count++; bin.sr += r; bin.sg += g; bin.sb += b; bin.sat += sat;
    }
    let r = 0, g = 0, b = 0;
    let best = null, bestScore = -1;
    for (const k in bins) { const bin = bins[k]; const avgSat = bin.sat / bin.count; const score = bin.count * (0.4 + avgSat * 1.6); if (score > bestScore) { bestScore = score; best = bin; } }
    if (best) { r = best.sr / best.count; g = best.sg / best.count; b = best.sb / best.count; }
    else if (total > 0) { r = sr / total; g = sg / total; b = sb / total; }
    else return null;
    return { r: r, g: g, b: b };
}


function findHostArtworkImage(host) {
    let best = null, bestScore = 0;
    const visit = function (v, depth) {
        if (!v || depth > 7) return;
        try {
            if (v === gLabel || Q(v, "isHidden") === true) return;
            const img = Q(v, "image");
            if (img) {
                const rm = Q(img, "renderingMode");
                if (rm !== 2) {
                    const b = Q(v, "bounds");
                    const w = b ? num(b[2]) : 0, h = b ? num(b[3]) : 0;
                    if (w > 8 && h > 8) {
                        const aspect = w / h;
                        const score = w * h * ((aspect >= 0.7 && aspect <= 1.4) ? 2.5 : 0.5);
                        if (score > bestScore) { bestScore = score; best = img; }
                    }
                }
            }
            for (const c of list(Q(v, "subviews"))) visit(c, depth + 1);
        } catch (e) {}
    };
    visit(host, 0);
    return best;
}
function artworkAccentColor(host) {
    try {
        const img = findHostArtworkImage(host);
        if (!img) return null;
        const cg = Q(img, "CGImage");
        if (!cg) return null;
        const CIImage = K("CIImage");
        const ci = CIImage ? Q(CIImage, "imageWithCGImage:", cg) : null;
        if (!ci) return null;
        let sample = ci;
        const ext = Q(ci, "extent");
        const w0 = ext ? num(ext[2]) : 0, h0 = ext ? num(ext[3]) : 0;
        if (!(w0 > 0) || !(h0 > 0)) return null;
        const scale = Math.min(1, 16 / Math.max(w0, h0));
        if (scale < 0.999) {
            const f = Q(K("CIFilter"), "filterWithName:", "CILanczosScaleTransform");
            if (f) {
                Q(f, "setValue:forKey:", ci, "inputImage");
                Q(f, "setValue:forKey:", scale, "inputScale");
                Q(f, "setValue:forKey:", 1.0, "inputAspectRatio");
                const o = Q(f, "outputImage");
                if (o) sample = o;
            }
        }
        const ctx = Q(K("CIContext"), "contextWithOptions:", null);
        if (!ctx) { say("accent no CIContext"); return null; }
        let png = null;
        for (const fmt of [8, 1, 6]) {
            png = Q(ctx, "PNGRepresentationOfImage:format:colorSpace:options:", sample, fmt, null, null);
            if (!png) png = Q(ctx, "pngRepresentationOfImage:format:colorSpace:options:", sample, fmt, null, null);
            if (png) break;
        }
        if (!png) { say("accent png nil"); return null; }
        const str = M(M(K("NSString"), "alloc"), "initWithData:encoding:", png, 5);
        if (typeof str !== "string" || !str.length) { say("accent png str fail"); return null; }
        const bytes = new Array(str.length);
        for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i);
        const dec = decodePNG(bytes);
        if (!dec) { say("accent png decode fail len=" + bytes.length); return null; }
        const col = colorFromImagePixels(dec);
        if (!col) { say("accent no color"); return null; }
        return { c: col, info: "artwork" };
    } catch (e) { say("accent art err=" + e); return null; }
}
function normalizeAccent(c) {
    let r = c.r, g = c.g, b = c.b;
    const mx = Math.max(r, g, b);
    if (mx > 0.001 && mx < 0.6) { const k = 0.72 / mx; r = Math.min(1, r * k); g = Math.min(1, g * k); b = Math.min(1, b * k); }
    return { r: r, g: g, b: b };
}
function mixRGB(c, target, t) {
    return { r: c.r + (target.r - c.r) * t, g: c.g + (target.g - c.g) * t, b: c.b + (target.b - c.b) * t };
}
function bumpBrightness(c, minMax) {
    const mx = Math.max(c.r, c.g, c.b);
    if (mx <= 0.001 || mx >= minMax) return c;
    const k = minMax / mx;
    return { r: Math.min(1, c.r * k), g: Math.min(1, c.g * k), b: Math.min(1, c.b * k) };
}
function buildLyricPattern(height) {
    try {
        if (!gAccentRGB) return null;
        const top = bumpBrightness(mixRGB(gAccentRGB, { r: 1, g: 1, b: 1 }, 0.55), 0.92);
        const bottom = bumpBrightness(mixRGB(gAccentRGB, { r: 0, g: 0, b: 0 }, 0.12), 0.62);
        const CF = K("CIFilter"), CC = K("CIColor"), CV = K("CIVector"), CTX = K("CIContext");
        if (!CF || !CC || !CV || !CTX) return null;
        const f = Q(CF, "filterWithName:", "CILinearGradient");
        if (!f) return null;
        const c0 = Q(CC, "colorWithRed:green:blue:alpha:", bottom.r, bottom.g, bottom.b, 1);
        const c1 = Q(CC, "colorWithRed:green:blue:alpha:", top.r, top.g, top.b, 1);
        const p0 = Q(CV, "vectorWithX:Y:", 0, 0);
        const p1 = Q(CV, "vectorWithX:Y:", 0, 1);
        if (!c0 || !c1 || !p0 || !p1) return null;
        Q(f, "setValue:forKey:", c0, "inputColor0");
        Q(f, "setValue:forKey:", c1, "inputColor1");
        Q(f, "setValue:forKey:", p0, "inputPoint0");
        Q(f, "setValue:forKey:", p1, "inputPoint1");
        let ci = Q(f, "outputImage");
        if (!ci) return null;
        const pxH = Math.max(8, Math.round(height * 3));
        ci = Q(ci, "imageByCroppingToRect:", [0, 0, 1, pxH]);
        if (!ci) return null;
        const ctx = Q(CTX, "contextWithOptions:", null);
        if (!ctx) return null;
        const cg = Q(ctx, "createCGImage:fromRect:", ci, [0, 0, 1, pxH]);
        if (!cg) return null;
        const img = Q(K("UIImage"), "imageWithCGImage:scale:orientation:", cg, 3, 0);
        if (!img) return null;
        return Q(K("UIColor"), "colorWithPatternImage:", img);
    } catch (e) { say("gradient err=" + e); return null; }
}
function applyLyricColor() {
    if (!gLabel) return;
    if (gAccentPref && gAccentColor && gAccentRGB) {
        const fr = Q(gLabel, "frame");
        const lh = fr ? num(fr[3]) : 0;
        if (!(lh > 0)) return;
        const key = gAccentHex + "|" + Math.round(lh);
        if (key !== gLyricColorKey) {
            gLyricColorKey = key;
            gLyricPattern = buildLyricPattern(lh);
            if (!gLyricPattern) say("gradient pattern nil");
        }
        const col = gLyricPattern || gAccentColor;
        if (col) Q(gLabel, "setTextColor:", col);
    } else {
        const c = Q(K("UIColor"), "whiteColor");
        if (c) Q(gLabel, "setTextColor:", c);
    }
}function cgColorFromValue(cg) {
    try {
        if (!cg) return null;
        const u = Q(K("UIColor"), "colorWithCGColor:", cg);
        if (!u) return null;
        return parseColorDesc(S(Q(u, "description")));
    } catch (e) { return null; }
}
function findHostAccentColor(host) {
    let best = null, bestPrio = -1, bestScore = 0, bestInfo = "";
    let hostTint = "";
    try { const ht = Q(host, "tintColor"); if (ht) hostTint = S(Q(ht, "description")) || ""; } catch (e) {}
    const consider = function (c, prio, cls) {
        if (!c) return;
        const sc = accentColorScore(c);
        if (!(sc > 0)) return;
        if (prio > bestPrio || (prio === bestPrio && sc > bestScore)) {
            best = c; bestPrio = prio; bestScore = sc; bestInfo = cls;
        }
    };
    const visit = function (v, depth) {
        if (!v || depth > 7) return;
        try {
            if (v === gLabel || Q(v, "isHidden") === true) return;
            const al = Q(v, "alpha");
            if (al != null && num(al) < 0.05) return;
            const cls = className(v);
            try {
                const img = Q(v, "image");
                if (img) {
                    const rm = Q(img, "renderingMode");
                    const tint = Q(v, "tintColor");
                    if (rm === 2 && tint) {
                        const d = S(Q(tint, "description")) || "";
                        const c = parseColorDesc(d);
                        if (c && d !== hostTint && accentColorScore(c) > 0) consider(c, 4, cls + ".imgTint");
                    }
                }
            } catch (e) {}
            try {
                const tint = Q(v, "tintColor");
                if (tint) {
                    const d = S(Q(tint, "description")) || "";
                    const c = parseColorDesc(d);
                    if (c && d !== hostTint) {
                        const sysBlue = c.b > 0.9 && c.r < 0.12 && c.g > 0.35 && c.g < 0.62;
                        if (!sysBlue && accentColorScore(c) > 0) consider(c, 2, cls + ".tint");
                    }
                }
            } catch (e) {}
            try {
                const bg = Q(v, "backgroundColor");
                if (bg) {
                    const c = parseColorDesc(S(Q(bg, "description")));
                    if (c) consider(c, 1, cls + ".bg");
                }
            } catch (e) {}
            try {
                const layer = Q(v, "layer");
                if (layer) {
                    const layers = [layer];
                    try { for (const sl of list(Q(layer, "sublayers"))) if (sl) layers.push(sl); } catch (e) {}
                    for (const ly of layers) {
                        try {
                            const lbg = Q(ly, "backgroundColor");
                            if (lbg) { const c = cgColorFromValue(lbg); if (c) consider(c, 1, cls + ".layerBg"); }
                            const fill = Q(ly, "fillColor");
                            if (fill) { const c = cgColorFromValue(fill); if (c) consider(c, 5, cls + ".fill"); }
                            const stroke = Q(ly, "strokeColor");
                            if (stroke) { const c = cgColorFromValue(stroke); if (c) consider(c, 5, cls + ".stroke"); }
                            try {
                                const cols = Q(ly, "colors");
                                if (Array.isArray(cols)) for (const col of cols) { const c = cgColorFromValue(col); if (c) consider(c, 5, cls + ".grad"); }
                            } catch (e) {}
                        } catch (e) {}
                    }
                }
            } catch (e) {}
            for (const c of list(Q(v, "subviews"))) visit(c, depth + 1);
        } catch (e) {}
    };
    visit(host, 0);
    if (best) return { c: best, info: bestInfo };
    return artworkAccentColor(host);
}

function ensureAccent(info) {
    if (!gAccentPref) {
        if (gAccentColor) { gAccentColor = null; gAccentKey = ""; gAccentRGB = null; gLyricColorKey = ""; }
        return;
    }
    if (!gHost) return;
    const key = (gSongTitle || "") + "|" + (info.album || "") + "|" + (info.bundle || "");
    if (key === gAccentKey && gAccentColor) return;
    const now = Date.now() / 1000;
    if (key !== gAccentKey) { gAccentKey = key; gAccentColor = null; gAccentTries = 0; gAccentAt = 0; }
    if (gAccentTries >= 25) return;
    if (now - gAccentAt < 0.4) return;
    gAccentAt = now; gAccentTries++;
    const found = findHostAccentColor(gHost);
    if (found && found.c) {
        const c = normalizeAccent(found.c);
        const u = Q(K("UIColor"), "colorWithRed:green:blue:alpha:", c.r, c.g, c.b, 1);
        if (u) {
            gAccentColor = u;
            gAccentRGB = c;
            gLyricColorKey = "";
            gAccentHex = [c.r, c.g, c.b].map(x => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
            say("accent #" + gAccentHex + " src=" + found.info + " song=" + (gSongTitle || "").slice(0, 20));
            applyLyricColor();
        }
    } else if (gAccentTries === 25) {
        say("accent none song=" + (gSongTitle || "").slice(0, 20));
    }
}
function ensureLabel() {
    if (gLabel) return gLabel;
    try {
        const U = K("UILabel");
        if (!U) return null;
        const l = M(M(U, "alloc"), "init");
        if (!l) return null;
        const white = Q(K("UIColor"), "whiteColor");
        if (white) Q(l, "setTextColor:", white);
        const clear = Q(K("UIColor"), "clearColor");
        if (clear) Q(l, "setBackgroundColor:", clear);
        const font = Q(K("UIFont"), "systemFontOfSize:weight:", 11, 0.3);
        if (font) Q(l, "setFont:", font);
        Q(l, "setTextAlignment:", 1);
        Q(l, "setNumberOfLines:", 1);
        Q(l, "setAdjustsFontSizeToFitWidth:", true);
        Q(l, "setMinimumScaleFactor:", 0.25);
        Q(l, "setUserInteractionEnabled:", false);
        Q(l, "setClipsToBounds:", true);
        Q(l, "setHidden:", true);
        gLabel = l;
    } catch (e) { say("label err=" + e); gLabel = null; }
    return gLabel;
}
function setLabelVisible(visible) {
    gShowLabel = !!visible;
    if (!gLabel) return;
    const want = !visible;
    const hidden = Q(gLabel, "isHidden");
    if ((!!hidden) !== want) {
        Q(gLabel, "setHidden:", want);
        say(visible ? "label shown" : "label hidden");
    }
    gLabelShown = !!visible;
}
function applyLabelText() {
    if (!gLabel) return;
    if (gDispLine && gDispLine !== gLineText) { gLineText = gDispLine; Q(gLabel, "setText:", gDispLine); }
}
function contentBottomOf(host) {
    let bottom = 0;
    try {
        const hb = Q(host, "bounds");
        const hw = hb ? num(hb[2]) : 0, hh = hb ? num(hb[3]) : 0;
        const visit = function (v, depth) {
            if (!v || depth > 5) return;
            const arr = list(Q(v, "subviews"));
            for (const c of arr) {
                if (!c || c === gLabel) continue;
                try {
                    if (Q(c, "isHidden") === true) continue;
                    const fr = Q(c, "frame");
                    const fw = fr ? num(fr[2]) : 0, fh = fr ? num(fr[3]) : 0;
                    if (!(fw > 0) || !(fh > 0)) continue;
                    const b = Q(c, "bounds");
                    if (fw >= hw * 0.92 && fh >= hh * 0.92) { visit(c, depth + 1); continue; }
                    let rect = null;
                    if (has(c, "convertRect:toView:")) rect = Q(c, "convertRect:toView:", b, host);
                    if (rect && rect.length >= 4) {
                        const bb = num(rect[1]) + num(rect[3]);
                        if (isFinite(bb) && bb > bottom) bottom = bb;
                    }
                    visit(c, depth + 1);
                } catch (e) {}
            }
        };
        visit(host, 0);
    } catch (e) {}
    return bottom;
}
function attachLabel(host, el) {
    const label = ensureLabel();
    if (!label || !host) return;
    try {
        const tag = identityTag(host);
        if (!gLabelAttached || gHostTag !== tag) {
            if (gHostTag) Q(label, "removeFromSuperview");
            Q(host, "addSubview:", label);
            gLabelAttached = true; gHostTag = tag; gLabelFrameSig = "";
        } else {
            Q(host, "bringSubviewToFront:", label);
        }
        const b = Q(host, "bounds");
        const w = b ? num(b[2]) : 0, h = b ? num(b[3]) : 0;
        if (w > 0 && h > 0) {
            const cb = contentBottomOf(host);
            const c0 = cb > 0 ? cb : h * 0.5;
            const avail = Math.max(0, h - c0);
            const gap = avail >= 16 ? 2 : 0;
            const lh = Math.max(6, Math.min(13, Math.floor(avail - gap - 1)));
            let ly = Math.round(c0 + gap);
            if (ly + lh > h - 1) ly = Math.max(0, h - 1 - lh);
            const lx = 6, lw = Math.max(40, w - 12);
            const fontPt = Math.max(7, Math.min(11, lh - 1));
            if (fontPt !== gLabelFontPt) {
                gLabelFontPt = fontPt;
                const f = Q(K("UIFont"), "systemFontOfSize:weight:", fontPt, 0.3);
                if (f) Q(label, "setFont:", f);
            }
            const sig = tag + "|" + Math.round(w) + "|" + Math.round(h) + "|" + ly + "|" + Math.round(lh) + "|" + Math.round(cb);
            if (sig !== gLabelFrameSig) {
                gLabelFrameSig = sig;
                Q(label, "setFrame:", [lx, ly, lw, lh]);
                if (gAttachLogged && gLayoutLogged !== sig) {
                    gLayoutLogged = sig;
                    say("layout host=" + Math.round(w) + "x" + Math.round(h) + " contentBottom=" + Math.round(cb) + " labelY=" + ly + " labelW=" + Math.round(lw));
                }
            }
        }
        applyLabelText();
        setLabelVisible(gShowLabel);
        if (!gAttachLogged) {
            gAttachLogged = true;
            say("native attached id=" + elementId(el) + " host=" + className(host) + " size=" + Math.round(w) + "x" + Math.round(h) + " label=" + [4, Math.max(0, Math.round(h - 20)), Math.max(0, Math.round(w - 8)), 18].join(",") + " text=" + String(gDispLine || "").slice(0, 16));
        }
    } catch (e) {
        if (!gNativeErrLogged) { gNativeErrLogged = true; say("attach err=" + e); }
    }
}
function onFrameInScene(self, orig, view) {
    const result = orig();
    try {
        if (!gEnabled) { setLabelVisible(false); return result; }
        const id = elementId(self);
        if (!isNowPlayingId(id)) return result;
        if (apertureCompact() === false) {
            gElement = self;
            gWasExpanded = true;
            gLabelFrameSig = "";
            setLabelVisible(false);
            return result;
        }
        const mode = layoutModeOf(self);
        if (isFinite(mode) && mode !== 2) {
            gElement = self;
            gWasExpanded = true;
            gLabelFrameSig = "";
            setLabelVisible(false);
            const mk = "frame:" + mode;
            if (gModeLogged !== mk) { gModeLogged = mk; say("element mode=" + mode + " not compact"); }
            return result;
        }
        if (!view) return result;
        const found = findIslandHost(view);
        if (!found.host) {
            if (!gHostErrLogged) {
                gHostErrLogged = true;
                say("no SAUIElementView host chain=" + found.chain.join(">"));
            }
            return result;
        }
        const hb = Q(found.host, "bounds");
        const hw = hb ? num(hb[2]) : 0, hh = hb ? num(hb[3]) : 0;
        if (!(hw > 0) || !(hh > 0) || hw > 320 || hh > 120) {
            if (!gHostErrLogged) {
                gHostErrLogged = true;
                say("bad host size " + Math.round(hw) + "x" + Math.round(hh) + " chain=" + found.chain.join(">"));
            }
            return result;
        }
        gElement = self; gHost = found.host;
        attachLabel(found.host, self);
    } catch (e) {
        if (!gNativeErrLogged) { gNativeErrLogged = true; say("frame err=" + e); }
    }
    return result;
}
function onPreferredOutsets(self, orig, mode, suggested, maximum) {
    let base = null;
    try { base = orig(); } catch (e) {}
    try {
        if (!gEnabled) return base;
        if (!isNowPlayingId(elementId(self))) return base;
        if (Number(mode) !== 2) return base;
        if (!Array.isArray(base) || base.length < 4) return base;
        const userEh = npref("extraHeight", 0, 60), ew = npref("extraWidth", 0, 80);
        const eh = userEh;
        const out = base.slice();
        out[2] = Number(out[2]) - eh;
        out[1] = Number(out[1]) - ew / 2;
        out[3] = Number(out[3]) - ew / 2;
        const sig = mode + "|" + eh + "|" + ew + "|" + base.map(x => Math.round(Number(x))).join(",");
        if (sig !== gOutsetsSig) {
            gOutsetsSig = sig;
            say("outsets mode=" + mode + " base=" + base.join(",") + " -> " + out.join(","));
        }
        return out;
    } catch (e) { return base; }
}
function installNativeHooks() {
    if (gHooksTried) return;
    gHooksTried = true;
    try {
        const C = K("SBSystemApertureSceneElement");
        if (!C) { say("no SBSystemApertureSceneElement class"); return; }
        if (canInstance(C, "_frameInSceneContainerForView:")) {
            gNativeHookOk = hook("SBSystemApertureSceneElement", "_frameInSceneContainerForView:", onFrameInScene) === true;
        } else say("missing _frameInSceneContainerForView:");
        if (canInstance(C, "preferredEdgeOutsetsForLayoutMode:suggestedOutsets:maximumOutsets:")) {
            gOutsetsHookOk = hook("SBSystemApertureSceneElement", "preferredEdgeOutsetsForLayoutMode:suggestedOutsets:maximumOutsets:", onPreferredOutsets) === true;
        } else say("missing preferredEdgeOutsetsForLayoutMode:suggestedOutsets:maximumOutsets:");
        say("native hooks frame=" + gNativeHookOk + " outsets=" + gOutsetsHookOk);
    } catch (e) { say("native hook err=" + e); }
}
function applyIslandLayoutRefresh() {
    try {
        const el = gElement;
        if (el) {
            const mode = Number(layoutModeOf(el));
            if (isFinite(mode) && has(el, "setLayoutMode:reason:")) {
                Q(el, "setLayoutMode:reason:", mode, 0);
            }
            if (has(el, "view")) {
                const sv = Q(el, "view");
                if (sv) {
                    if (has(sv, "setNeedsLayout")) Q(sv, "setNeedsLayout");
                    if (has(sv, "layoutIfNeeded")) Q(sv, "layoutIfNeeded");
                }
            }
        }
        for (const name of ["SAUIElementView", "SBSystemApertureContainerView", "_SBSystemApertureMagiciansCurtainView"]) {
            const arr = views(name);
            if (!Array.isArray(arr)) continue;
            for (const v of arr) {
                if (has(v, "setNeedsLayout")) Q(v, "setNeedsLayout");
                if (has(v, "layoutIfNeeded")) Q(v, "layoutIfNeeded");
            }
        }
        if (gHost && gLabel) attachLabel(gHost, gElement);
    } catch (e) {}
}
function requestIslandSizeRefresh() {
    applyIslandLayoutRefresh();
    after(0.18, applyIslandLayoutRefresh);
    after(0.55, applyIslandLayoutRefresh);
}

function hostStateSig() {
    const parts = [];
    try {
        if (gHost) {
            const tr = Q(gHost, "transform");
            const al = Q(gHost, "alpha");
            parts.push(tr && tr.length >= 6 ? tr.map(x => Math.round(num(x) * 100)).join(",") : "-");
            parts.push(al == null ? "-" : String(Math.round(num(al) * 100)));
        }
    } catch (e) {}
    for (const name of ["SBSystemApertureContainerView", "_SBSystemApertureMagiciansCurtainView"]) {
        let arr = null;
        try { arr = views(name); } catch (e) { continue; }
        if (!Array.isArray(arr)) continue;
        for (const v of arr) {
            try {
                if (Q(v, "isHidden") === true) continue;
                const b = Q(v, "bounds");
                if (b) parts.push(Math.round(num(b[2])) + "x" + Math.round(num(b[3])));
            } catch (e) {}
        }
    }
    return parts.join("|");
}
function tick() {
    try {
        if (!gEnabled || !gJinsbOn) { setLabelVisible(false); return; }
        const info = readNowPlaying();
        if (!info) {
            if (gHideAt === 0) gHideAt = Date.now() / 1000 + 1.5;
            if (Date.now() / 1000 >= gHideAt) setLabelVisible(false);
            return;
        }
        if (!info.playing) {
            if (gHideAt === 0) gHideAt = Date.now() / 1000 + 1.2;
            if (Date.now() / 1000 >= gHideAt) setLabelVisible(false);
            return;
        }
        gHideAt = 0;
        const now = Date.now() / 1000;
        updatePlaybackMode(info);
        const cur = info.elapsed + Math.max(0, now - info.time) * (info.rate || 1);
        const live = detectLive(info);
        let rawLyrics = info.lyrics || null, lyricSrc = rawLyrics ? "np" : "none";
        let lyric = null;
        if (live && live.songTitle) {
            if (gSongTitle !== live.songTitle || gSongArtist !== (live.songArtist || "")) {
                gSongTitle = live.songTitle;
                gSongArtist = live.songArtist || "";
                gSongDur = info.duration || 0;
                gSongSeenAt = now;
                gSongBundle = info.bundle || null;
            }
            gLiveSong = live.songTitle;
            if (live.line) {
                gLiveAt = now;
                lyric = live.line;
                lyricSrc = "live-" + live.pattern;
            } else {
                if (!rawLyrics) {
                    const ol = ensureSongLyrics(now);
                    if (ol) { rawLyrics = ol; lyricSrc = "online"; }
                }
                lyric = rawLyrics ? pickLyric(rawLyrics, cur, info.duration) : null;
                if (!lyric) { lyric = gDispLine || info.title || "正在播放"; lyricSrc = "hold"; }
            }
        } else {
            if (!rawLyrics) {
                const ol = onlineLyrics(info, now);
                if (ol) { rawLyrics = ol; lyricSrc = "online"; }
            }
            lyric = pickLyric(rawLyrics, cur, info.duration);
            let fromTitle = false, titleSrc = "none";
            if (!lyric) {
                if (gLiveSong && gLiveSong === (info.title || "") && now - gLiveAt < 3600 && gDispLine) {
                    lyric = gDispLine; lyricSrc = "hold";
                } else {
                    lyric = info.title || "正在播放";
                    lyricSrc = "title";
                    fromTitle = true;
                }
            }
            if (fromTitle && gDispLine && lyric !== gDispLine) {
                const nt = normText(info.title || "");
                const prev = normText(gLiveSong || gSongTitle || "");
                if (prev && nt && (prev === nt || nt.indexOf(prev) >= 0 || prev.indexOf(nt) >= 0)) {
                    lyric = gDispLine;
                    lyricSrc = "hold";
                }
            }
        }
        if (lyric !== gLastLoggedLine) {
            gLastLoggedLine = lyric;
            say("line t=" + cur.toFixed(1) + " src=" + lyricSrc + " title=" + (info.title || "-") + " artist=" + (info.artist || "-") + " => " + lyric);
        }
        gDispLine = lyric;
        if (gLabel) applyLabelText();
        ensureAccent(info);
        applyLyricColor();

        // presentation gating: hide only when the island is actually expanded, never on small touch jitter
        let allow = true;
        const compact = apertureCompact();
        if (compact === false) { gWasExpanded = true; allow = false; }
        else if (gElement) {
            const lm = layoutModeOf(gElement);
            if (isFinite(lm) && lm !== 2) allow = false;
        }
        if (gWasExpanded && allow) { gWasExpanded = false; gLabelFrameSig = ""; }
        if (!allow) { setLabelVisible(false); return; }
        gShowLabel = true;
        if (gLabel) {
            if (gHost && gElement) attachLabel(gHost, gElement);
            setLabelVisible(true);
        }
        if (gLastTitle !== info.title && info.title) {
            gLastTitle = info.title;
            say("playing title=" + (info.title || "-") + " artist=" + (info.artist || "-") + " album=" + (info.album || "-") + " lyrics=" + (rawLyrics ? rawLyrics.length : 0) + " src=" + lyricSrc + " line=" + lyric);
        }
    } catch (e) { say("tick err=" + e); }
}

function applyPrefs() {
    gEnabled = P("enabled") === undefined ? true : !!P("enabled");
    gOnline = true;
    gAccentPref = P("accentColor") === undefined ? true : !!P("accentColor");
    if (!gAccentPref) { gAccentColor = null; gAccentKey = ""; }
    if (!gEnabled) setLabelVisible(false);
    applyLyricColor();
    requestIslandSizeRefresh();
}

installNativeHooks();
applyPrefs();
onPrefs(applyPrefs);
onSwitch(function (on) { gJinsbOn = !!on; if (!on) setLabelVisible(false); else { gLineText = null; tick(); } });
every(0.3, tick);
after(0.5, tick);
