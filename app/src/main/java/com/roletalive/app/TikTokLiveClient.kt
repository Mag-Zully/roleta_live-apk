// Port enxuto do protocolo PirateTok live-java (licença 0BSD), o mesmo motor do server.js
package com.roletalive.app

import okhttp3.*
import okio.ByteString
import okio.ByteString.Companion.toByteString
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.util.TimeZone
import java.util.concurrent.*
import java.util.zip.GZIPInputStream

class Pb(b: ByteArray) {
    private val f = HashMap<Int, MutableList<Any>>()
    init {
        var i = 0
        fun varint(): Long {
            var r = 0L; var s = 0
            while (true) { val x = b[i++].toInt(); r = r or ((x and 0x7f).toLong() shl s); if (x >= 0) return r; s += 7 }
        }
        while (i < b.size) {
            val tag = varint().toInt()
            val v: Any = when (tag and 7) {
                0 -> varint()
                1 -> { i += 8; 0L }
                2 -> { val n = varint().toInt(); b.copyOfRange(i, i + n).also { i += n } }
                5 -> { i += 4; 0L }
                else -> break
            }
            f.getOrPut(tag ushr 3) { ArrayList(1) }.add(v)
        }
    }
    fun num(n: Int) = f[n]?.lastOrNull() as? Long ?: 0L
    fun bytes(n: Int) = f[n]?.lastOrNull() as? ByteArray ?: ByteArray(0)
    fun str(n: Int) = String(bytes(n))
    fun msg(n: Int) = Pb(bytes(n))
    fun list(n: Int) = f[n].orEmpty().filterIsInstance<ByteArray>()
}

private fun pb(vararg fields: Pair<Int, Any>): ByteArray {
    val o = ByteArrayOutputStream()
    fun v(x: Long) { var n = x; while (n and 0x7fL.inv() != 0L) { o.write(((n and 0x7f) or 0x80).toInt()); n = n ushr 7 }; o.write(n.toInt()) }
    for ((k, x) in fields) {
        if (x is Long) { v((k shl 3).toLong()); v(x) }
        else { val b = if (x is String) x.toByteArray() else x as ByteArray; v(((k shl 3) or 2).toLong()); v(b.size.toLong()); o.write(b) }
    }
    return o.toByteArray()
}

class User(p: Pb) {
    val id = p.str(38).ifEmpty { p.str(46) }.ifEmpty { p.str(3) }.ifEmpty { "espectador" }
    val nick = p.str(3).ifEmpty { id }
    val avatar = p.msg(9).list(1).firstOrNull()?.let { String(it) } ?: ""
    val isFollower = p.msg(22).num(3) in 1L..2L
}

class TikTokLiveClient(private val username: String, private val onEvent: (String, Pb) -> Unit) {
    private val ua = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"
    private val http = OkHttpClient.Builder().connectTimeout(15, TimeUnit.SECONDS).readTimeout(0, TimeUnit.SECONDS).build()
    @Volatile private var socket: WebSocket? = null
    @Volatile private var closed = false

    fun close() { closed = true; socket?.cancel() }

    private fun get(url: String) = http.newCall(Request.Builder().url(url).header("User-Agent", ua).build()).execute()

    private fun ttwid(): String {
        repeat(8) {
            get("https://www.tiktok.com/").use { r ->
                r.headers("set-cookie").firstOrNull { it.startsWith("ttwid=") }?.let { return it.substringBefore(';') }
            }
            Thread.sleep(750)
        }
        error("TikTok não devolveu o cookie ttwid")
    }

    private fun roomId(): String {
        val url = HttpUrl.Builder().scheme("https").host("www.tiktok.com").addPathSegments("api-live/user/room")
        mapOf("aid" to "1988", "app_name" to "tiktok_web", "device_platform" to "web_pc", "app_language" to "pt",
            "browser_language" to "pt-BR", "region" to "BR", "user_is_login" to "false", "sourceType" to "54",
            "staleTime" to "600000", "uniqueId" to username).forEach { url.addQueryParameter(it.key, it.value) }
        return get(url.build().toString()).use { r ->
            val json = JSONObject(r.body!!.string())
            if (json.optInt("statusCode", -1) != 0) error("usuário não encontrado ou bloqueio do TikTok")
            val data = json.getJSONObject("data")
            val id = data.optJSONObject("user")?.optString("roomId").orEmpty()
            if (id.isEmpty() || id == "0" || data.optJSONObject("liveRoom")?.optInt("status") != 2) error("live offline")
            id
        }
    }

    /** Bloqueia a thread enquanto a conexão estiver aberta. */
    fun connect(onConnected: () -> Unit) {
        val room = roomId()
        val cookie = ttwid()
        val url = HttpUrl.Builder().scheme("https").host("webcast-ws.tiktok.com").addPathSegments("webcast/im/ws_proxy/ws_reuse_supplement/")
        mapOf("version_code" to "180800", "device_platform" to "web", "cookie_enabled" to "true", "screen_width" to "1920",
            "screen_height" to "1080", "browser_language" to "pt-BR", "browser_platform" to "Linux x86_64",
            "browser_name" to "Mozilla", "browser_version" to "5.0 (X11)", "browser_online" to "true",
            "tz_name" to TimeZone.getDefault().id, "app_name" to "tiktok_web", "sup_ws_ds_opt" to "1",
            "update_version_code" to "2.0.0", "compress" to "gzip", "webcast_language" to "pt", "ws_direct" to "1",
            "aid" to "1988", "live_id" to "12", "app_language" to "pt", "client_enter" to "1", "room_id" to room,
            "identity" to "audience", "history_comment_count" to "6", "last_rtt" to "150.000",
            "heartbeat_duration" to "10000", "resp_content_type" to "protobuf", "did_rule" to "3"
        ).forEach { url.addQueryParameter(it.key, it.value) }
        val request = Request.Builder().url(url.build()).header("User-Agent", ua).header("Cookie", cookie)
            .header("Origin", "https://www.tiktok.com").header("Referer", "https://www.tiktok.com/")
            .header("Accept-Language", "pt-BR,pt;q=0.9").build()

        val done = CountDownLatch(1)
        val timer = Executors.newSingleThreadScheduledExecutor()
        var last = System.currentTimeMillis()
        var failure: Throwable? = null
        fun frame(type: String, body: ByteArray) = pb(6 to "pb", 7 to type, 8 to body).toByteString()

        socket = http.newWebSocket(request, object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                val hb = frame("hb", pb(1 to room.toLong()))
                webSocket.send(hb)
                webSocket.send(frame("im_enter_room", pb(1 to room.toLong(), 4 to 12L, 5 to "audience", 9 to "0")))
                timer.scheduleAtFixedRate({
                    if (System.currentTimeMillis() - last > 60_000) webSocket.cancel() else webSocket.send(hb)
                }, 10, 10, TimeUnit.SECONDS)
                onConnected()
            }
            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                try {
                    last = System.currentTimeMillis()
                    val push = Pb(bytes.toByteArray())
                    if (push.str(7) != "msg") return
                    var payload = push.bytes(8)
                    if (payload.size > 2 && payload[0] == 0x1f.toByte() && payload[1] == 0x8b.toByte())
                        payload = GZIPInputStream(payload.inputStream()).readBytes()
                    val resp = Pb(payload)
                    if (resp.num(9) != 0L && resp.bytes(5).isNotEmpty())
                        webSocket.send(pb(2 to push.num(2), 6 to "pb", 7 to "ack", 8 to resp.bytes(5)).toByteString())
                    resp.list(1).forEach { val m = Pb(it); onEvent(m.str(1), m.msg(2)) }
                } catch (_: Exception) { }
            }
            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) { webSocket.close(1000, null); done.countDown() }
            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) { failure = t; done.countDown() }
        })
        try { if (!closed) done.await() } finally { timer.shutdownNow(); socket?.cancel() }
        failure?.let { throw it }
    }
}
