package com.roletalive.app

import android.app.*
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.*
import org.java_websocket.WebSocket
import org.java_websocket.handshake.ClientHandshake
import org.java_websocket.server.WebSocketServer
import org.json.JSONObject
import java.net.InetSocketAddress
import java.util.concurrent.ConcurrentHashMap

object Stats {
    @Volatile var running = false
    @Volatile var status = "Desligado"
    @Volatile var user = ""
    @Volatile var connected = false
    @Volatile var clients = 0
    @Volatile var chats = 0
    @Volatile var gifts = 0
    @Volatile var follows = 0
    @Volatile var shares = 0
    @Volatile var likes = 0
    fun reset() { chats = 0; gifts = 0; follows = 0; shares = 0; likes = 0; connected = false; clients = 0 }
    fun json() = JSONObject(mapOf("tiktokUser" to "@$user", "connectedToLive" to connected, "wsClients" to clients,
        "chats" to chats, "gifts" to gifts, "follows" to follows, "shares" to shares, "likesEntries" to likes)).toString()
}

class LiveBridgeService : Service() {
    private var http: LocalHttpServer? = null
    private var ws: WebSocketServer? = null
    @Volatile private var client: TikTokLiveClient? = null
    private var worker: Thread? = null
    private var wake: PowerManager.WakeLock? = null
    private var wifi: WifiManager.WifiLock? = null
    private val cooldown = ConcurrentHashMap<String, Long>()
    private val likeTotals = ConcurrentHashMap<String, Long>()

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (worker != null) return START_STICKY
        val user = getSharedPreferences("cfg", MODE_PRIVATE).getString("user", "goeuntakata")!!
        getSystemService(NotificationManager::class.java)
            .createNotificationChannel(NotificationChannel("live", "Servidor da live", NotificationManager.IMPORTANCE_LOW))
        Stats.reset(); Stats.user = user; Stats.running = true; Stats.status = "Aguardando live"
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, notification(), ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
        else startForeground(1, notification())
        wake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "roleta:live").apply { acquire() }
        @Suppress("DEPRECATION")
        wifi = (applicationContext.getSystemService(WIFI_SERVICE) as WifiManager)
            .createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "roleta:wifi").apply { acquire() }
        try {
            http = LocalHttpServer(applicationContext).apply { start() }
            ws = object : WebSocketServer(InetSocketAddress(21213)) {
                override fun onOpen(conn: WebSocket, handshake: ClientHandshake) { Stats.clients = connections.size }
                override fun onClose(conn: WebSocket, code: Int, reason: String?, remote: Boolean) { Stats.clients = connections.size }
                override fun onMessage(conn: WebSocket, message: String) {}
                override fun onError(conn: WebSocket?, ex: Exception) {}
                override fun onStart() {}
            }.apply { isReuseAddr = true; connectionLostTimeout = 20; start() }
        } catch (e: Exception) { Stats.status = "Erro: porta ocupada (${e.message})" }

        worker = Thread {
            while (Stats.running) {
                try {
                    val c = TikTokLiveClient(user, ::handle)
                    client = c
                    c.connect { setStatus("Conectado à sala", true) }
                    setStatus("Aguardando live", false)
                } catch (e: Exception) {
                    setStatus("Aguardando live (${e.message})", false)
                }
                try { Thread.sleep(10_000) } catch (_: InterruptedException) { break }
            }
        }.apply { start() }
        return START_STICKY
    }

    private fun setStatus(text: String, connected: Boolean) {
        if (!Stats.running) return
        Stats.status = text; Stats.connected = connected
        getSystemService(NotificationManager::class.java).notify(1, notification())
    }

    private fun notification(): Notification = Notification.Builder(this, "live")
        .setSmallIcon(android.R.drawable.ic_media_play).setContentTitle("Roleta Live @${Stats.user}")
        .setContentText(Stats.status).setOngoing(true)
        .setContentIntent(PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE))
        .build()

    private fun allow(key: String, ms: Long): Boolean {
        val now = System.currentTimeMillis()
        if (now - (cooldown[key] ?: 0L) < ms) return false
        if (cooldown.size > 5000) cooldown.clear()
        cooldown[key] = now
        return true
    }

    private fun send(event: String, u: User, gift: String? = null) {
        val data = JSONObject().put("uniqueId", u.id).put("nickname", u.nick)
            .put("profilePictureUrl", u.avatar).put("isFollower", u.isFollower)
        if (gift != null) data.put("giftName", gift)
        try { ws?.broadcast(JSONObject().put("event", event).put("data", data).toString()) } catch (_: Exception) {}
    }

    private fun handle(method: String, m: Pb) {
        when (method) {
            "WebcastChatMessage" -> {
                val u = User(m.msg(2))
                val t = m.str(3).trim().lowercase()
                val match = listOf("roleta", "girar", "participar").any { it in t } || t in listOf("eu", "!eu", "1")
                if (match && allow("c:${u.id}", 8000)) { Stats.chats++; send("chat_roleta", u) }
            }
            "WebcastGiftMessage" -> {
                val u = User(m.msg(7))
                val g = m.msg(15)
                val name = g.str(16).ifEmpty { "Rose" }
                val ongoing = g.num(11) == 1L && m.num(9) == 0L
                val fresh = allow("g:${u.id}:$name", 2500)
                if (!ongoing || fresh) {
                    Stats.gifts++
                    val low = name.lowercase()
                    if ("dino" in low) {
                        send("pvp_dino", u, name)
                    } else {
                        send("gift", u, name)
                    }
                }
            }
            "WebcastSocialMessage" -> {
                val u = User(m.msg(2))
                val action = m.num(4)
                if (action == 1L) { Stats.follows++; send("follow", u) }
                else if (action in 2L..5L && allow("s:${u.id}", 20000)) { Stats.shares++; send("chat_roleta", u) }
            }
            "WebcastLikeMessage" -> {
                val u = User(m.msg(5))
                val prev = likeTotals[u.id] ?: 0L
                val next = prev + m.num(2).coerceAtLeast(1)
                if (likeTotals.size > 5000) likeTotals.clear()
                likeTotals[u.id] = next
                if (next / 20 > prev / 20) { Stats.likes++; send("chat_roleta", u) }
            }
            "WebcastControlMessage" -> if (m.num(2) == 3L) client?.close()
        }
    }

    override fun onDestroy() {
        Stats.running = false; Stats.connected = false; Stats.status = "Desligado"
        client?.close(); worker?.interrupt()
        http?.stop()
        try { ws?.stop(500) } catch (_: Exception) {}
        wake?.release(); wifi?.release()
    }
}
